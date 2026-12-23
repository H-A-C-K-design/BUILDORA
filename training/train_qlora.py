#!/usr/bin/env python3
"""
Fine-tune Qwen2.5-Coder-1.5B-Instruct with 4-bit QLoRA (PEFT + bitsandbytes)
using checkpointed chunked cross-entropy before lm_head so full multi-component
websites up to max_seq_len=2560 train cleanly inside 6 GB RTX 3050 VRAM with
zero truncation.
"""
import argparse
import gc
import json
import math
import os
import time
from datetime import datetime, timezone
from pathlib import Path

import bitsandbytes as bnb
import torch
import torch.nn.functional as F
from peft import LoraConfig, PeftModel, get_peft_model, prepare_model_for_kbit_training
from torch.utils.data import DataLoader, Dataset
from torch.utils.checkpoint import checkpoint
from transformers import AutoModelForCausalLM, AutoTokenizer, BitsAndBytesConfig


def normalize_ids(encoded):
    if isinstance(encoded, dict) or hasattr(encoded, "input_ids"):
        ids = encoded["input_ids"]
    else:
        ids = encoded
    if ids and isinstance(ids[0], list):
        ids = ids[0]
    return [int(x) for x in ids]


class BuildoraJsonlDataset(Dataset):
    def __init__(self, jsonl_path: Path, tokenizer, max_seq_len: int):
        self.samples = []
        self.truncated_count = 0
        with jsonl_path.open("r", encoding="utf-8") as f:
            for line in f:
                line = line.strip()
                if not line:
                    continue
                record = json.loads(line)
                messages = record["messages"]

                prompt_ids = normalize_ids(
                    tokenizer.apply_chat_template(
                        messages[:-1],
                        tokenize=True,
                        add_generation_prompt=True,
                    )
                )
                full_ids = normalize_ids(
                    tokenizer.apply_chat_template(
                        messages,
                        tokenize=True,
                        add_generation_prompt=False,
                    )
                )

                if len(prompt_ids) < len(full_ids) and full_ids[: len(prompt_ids)] == prompt_ids:
                    labels = [-100] * len(prompt_ids) + full_ids[len(prompt_ids) :]
                else:
                    split_idx = min(len(prompt_ids), len(full_ids))
                    labels = [-100] * split_idx + full_ids[split_idx:]

                if len(full_ids) > max_seq_len:
                    full_ids = full_ids[:max_seq_len]
                    labels = labels[:max_seq_len]
                    self.truncated_count += 1

                if all(tok == -100 for tok in labels):
                    continue

                self.samples.append(
                    {
                        "id": record.get("id", "unknown"),
                        "input_ids": torch.tensor(full_ids, dtype=torch.long),
                        "labels": torch.tensor(labels, dtype=torch.long),
                        "attention_mask": torch.ones(len(full_ids), dtype=torch.long),
                    }
                )

    def __len__(self):
        return len(self.samples)

    def __getitem__(self, idx):
        return self.samples[idx]


def compute_chunked_causal_loss(peft_model, input_ids, attention_mask, labels, chunk_size: int = 256):
    """
    Runs transformer backbone once, extracts only supervised assistant positions
    (label != -100), and computes checkpointed lm_head + cross_entropy in small
    chunks so a 151k-vocab model fits 2560-token sequences cleanly in 6 GB VRAM.
    """
    qwen_causal = peft_model.base_model.model
    model_dtype = next(qwen_causal.lm_head.parameters()).dtype
    backbone_out = qwen_causal.model(
        input_ids=input_ids,
        attention_mask=None,
        use_cache=False,
    )
    hidden = backbone_out.last_hidden_state[:, :-1, :].reshape(-1, backbone_out.last_hidden_state.size(-1))
    shift_labels = labels[:, 1:].reshape(-1)
    valid_mask = shift_labels != -100
    valid_hidden = hidden[valid_mask]
    valid_labels = shift_labels[valid_mask]
    total_valid = valid_labels.numel()
    if total_valid == 0:
        return hidden.sum() * 0.0

    lm_head = qwen_causal.lm_head

    def chunk_ce(h_slice, y_slice):
        logits = lm_head(h_slice.to(model_dtype)).float()
        return F.cross_entropy(logits, y_slice, reduction="sum")

    total_nll = None
    for start in range(0, total_valid, chunk_size):
        end = min(start + chunk_size, total_valid)
        h_chunk = valid_hidden[start:end]
        y_chunk = valid_labels[start:end]
        if torch.is_grad_enabled():
            part_loss = checkpoint(chunk_ce, h_chunk, y_chunk, use_reentrant=False)
        else:
            part_loss = chunk_ce(h_chunk, y_chunk)
        total_nll = part_loss if total_nll is None else (total_nll + part_loss)

    return total_nll / float(total_valid)


@torch.no_grad()
def evaluate_loss(model, val_loader, device, amp_dtype):
    model.eval()
    total_loss = 0.0
    total_batches = 0
    for batch in val_loader:
        input_ids = batch["input_ids"].to(device)
        labels = batch["labels"].to(device)
        attention_mask = batch["attention_mask"].to(device)
        with torch.amp.autocast("cuda", dtype=amp_dtype):
            loss = compute_chunked_causal_loss(model, input_ids, attention_mask, labels)
        total_loss += float(loss.item())
        total_batches += 1
    model.train()
    return total_loss / max(1, total_batches)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--base-model", default=r"D:\build ai\.buildora-models\Qwen2.5-Coder-1.5B-Instruct")
    parser.add_argument("--train-file", default=r"D:\build ai\.buildora-models\training\dataset\train.jsonl")
    parser.add_argument("--val-file", default=r"D:\build ai\.buildora-models\training\dataset\val.jsonl")
    parser.add_argument("--output-dir", default=r"D:\build ai\.buildora-models\buildora-web-1.5b-lora")
    parser.add_argument("--merged-dir", default=r"D:\build ai\.buildora-models\buildora-web-1.5b-merged")
    parser.add_argument("--epochs", type=int, default=8)
    parser.add_argument("--grad-accum", type=int, default=4)
    parser.add_argument("--lr", type=float, default=1.5e-4)
    parser.add_argument("--max-seq-len", type=int, default=3840)
    args = parser.parse_args()

    if not torch.cuda.is_available():
        raise RuntimeError("CUDA GPU is required for 4-bit QLoRA training.")

    base_path = Path(args.base_model)
    out_dir = Path(args.output_dir)
    merged_dir = Path(args.merged_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    merged_dir.mkdir(parents=True, exist_ok=True)
    lock_path = out_dir.parent / ".training-lock.json"
    lock_path.write_text(
        json.dumps(
            {
                "pid": os.getpid(),
                "script": "training/train_qlora.py",
                "startedAt": datetime.now(timezone.utc).isoformat(),
            },
            indent=2,
        ),
        encoding="utf-8",
    )

    try:
        _run_training_and_merge(args, base_path, out_dir, merged_dir)
    finally:
        try:
            if lock_path.exists():
                lock_path.unlink()
        except OSError:
            pass


def _run_training_and_merge(args, base_path: Path, out_dir: Path, merged_dir: Path):

    amp_dtype = torch.bfloat16 if torch.cuda.is_bf16_supported() else torch.float16
    print(f"[train] Device={torch.cuda.get_device_name(0)} dtype={amp_dtype} max_seq_len={args.max_seq_len} epochs={args.epochs}")

    tokenizer = AutoTokenizer.from_pretrained(str(base_path), local_files_only=True)
    if tokenizer.pad_token is None:
        tokenizer.pad_token = tokenizer.eos_token

    train_ds = BuildoraJsonlDataset(Path(args.train_file), tokenizer, args.max_seq_len)
    val_ds = BuildoraJsonlDataset(Path(args.val_file), tokenizer, args.max_seq_len)
    max_tok_seen = max(len(s["input_ids"]) for s in train_ds.samples + val_ds.samples)
    print(
        f"[train] Loaded train={len(train_ds)} val={len(val_ds)} "
        f"(truncated train={train_ds.truncated_count}, val={val_ds.truncated_count}, max_len_seen={max_tok_seen})"
    )

    train_loader = DataLoader(train_ds, batch_size=1, shuffle=True)
    val_loader = DataLoader(val_ds, batch_size=1, shuffle=False)

    bnb_config = BitsAndBytesConfig(
        load_in_4bit=True,
        bnb_4bit_quant_type="nf4",
        bnb_4bit_use_double_quant=True,
        bnb_4bit_compute_dtype=amp_dtype,
    )

    model = AutoModelForCausalLM.from_pretrained(
        str(base_path),
        quantization_config=bnb_config,
        device_map={"": 0},
        dtype=amp_dtype,
        local_files_only=True,
    )
    model.config.use_cache = False
    model = prepare_model_for_kbit_training(
        model,
        use_gradient_checkpointing=True,
        gradient_checkpointing_kwargs={"use_reentrant": False},
    )
    model.model.embed_tokens.to(amp_dtype)
    model.lm_head.to(amp_dtype)
    model.enable_input_require_grads()

    lora_cfg = LoraConfig(
        r=24,
        lora_alpha=48,
        lora_dropout=0.05,
        bias="none",
        task_type="CAUSAL_LM",
        target_modules=["q_proj", "k_proj", "v_proj", "o_proj", "gate_proj", "up_proj", "down_proj"],
    )
    model = get_peft_model(model, lora_cfg)
    model.print_trainable_parameters()

    trainable_params = [p for p in model.parameters() if p.requires_grad]
    optimizer = bnb.optim.PagedAdamW8bit(trainable_params, lr=args.lr, weight_decay=0.01)

    total_opt_steps = max(1, math.ceil(len(train_loader) / args.grad_accum) * args.epochs)
    warmup_steps = max(1, int(total_opt_steps * 0.1))

    def lr_lambda(step: int) -> float:
        if step < warmup_steps:
            return float(step + 1) / float(warmup_steps)
        progress = float(step - warmup_steps) / float(max(1, total_opt_steps - warmup_steps))
        return max(0.08, 0.5 * (1.0 + math.cos(math.pi * progress)))

    scheduler = torch.optim.lr_scheduler.LambdaLR(optimizer, lr_lambda)

    baseline_val_loss = evaluate_loss(model, val_loader, "cuda", amp_dtype)
    print(f"[train] Baseline val_loss={baseline_val_loss:.4f}")

    best_val_loss = baseline_val_loss
    history = []
    start_time = time.time()

    model.train()
    optimizer.zero_grad()

    for epoch in range(1, args.epochs + 1):
        running_loss = 0.0
        for step_idx, batch in enumerate(train_loader, start=1):
            input_ids = batch["input_ids"].to("cuda")
            labels = batch["labels"].to("cuda")
            attention_mask = batch["attention_mask"].to("cuda")

            with torch.amp.autocast("cuda", dtype=amp_dtype):
                loss = compute_chunked_causal_loss(model, input_ids, attention_mask, labels)
                scaled_loss = loss / args.grad_accum

            scaled_loss.backward()
            running_loss += float(loss.item())

            if step_idx % args.grad_accum == 0 or step_idx == len(train_loader):
                torch.nn.utils.clip_grad_norm_(trainable_params, 1.0)
                optimizer.step()
                scheduler.step()
                optimizer.zero_grad()

        avg_train_loss = running_loss / max(1, len(train_loader))
        val_loss = evaluate_loss(model, val_loader, "cuda", amp_dtype)
        elapsed = time.time() - start_time
        peak_vram_mb = torch.cuda.max_memory_allocated() / (1024 * 1024)
        print(
            f"[train] Epoch {epoch}/{args.epochs} | train_loss={avg_train_loss:.4f} | "
            f"val_loss={val_loss:.4f} | peak_vram={peak_vram_mb:.0f}MiB | elapsed={elapsed:.1f}s"
        )
        history.append(
            {
                "epoch": epoch,
                "train_loss": round(avg_train_loss, 4),
                "val_loss": round(val_loss, 4),
                "peak_vram_mib": round(peak_vram_mb, 1),
                "elapsed_sec": round(elapsed, 1),
            }
        )
        if val_loss <= best_val_loss:
            best_val_loss = val_loss
            model.save_pretrained(str(out_dir))
            tokenizer.save_pretrained(str(out_dir))
            print(f"[train] Saved improved LoRA checkpoint (val_loss={best_val_loss:.4f}) -> {out_dir}")

    if not (out_dir / "adapter_config.json").exists():
        model.save_pretrained(str(out_dir))
        tokenizer.save_pretrained(str(out_dir))

    metrics = {
        "baseModel": str(base_path),
        "baselineValLoss": round(baseline_val_loss, 4),
        "bestValLoss": round(best_val_loss, 4),
        "epochs": args.epochs,
        "maxSeqLen": args.max_seq_len,
        "history": history,
    }
    (out_dir / "training_metrics.json").write_text(json.dumps(metrics, indent=2), encoding="utf-8")

    del model, optimizer, scheduler, train_loader, val_loader
    gc.collect()
    torch.cuda.empty_cache()

    print(f"[merge] Merging LoRA adapter into CPU float16 model -> {merged_dir}")
    base_fp16 = AutoModelForCausalLM.from_pretrained(
        str(base_path),
        torch_dtype=torch.float16,
        device_map="cpu",
        local_files_only=True,
    )
    peft_loaded = PeftModel.from_pretrained(base_fp16, str(out_dir))
    merged = peft_loaded.merge_and_unload()
    merged.save_pretrained(str(merged_dir), safe_serialization=True)
    tokenizer.save_pretrained(str(merged_dir))
    print("[merge] Merged model saved successfully.")


if __name__ == "__main__":
    main()
