"use client";

import React, { useState } from "react";
import { Check, HelpCircle, SkipForward, Sparkles } from "lucide-react";
import type { ClarificationQuestion } from "@/lib/architect/types";

interface AnswerSubmission {
  questionId: string;
  skipped?: boolean;
  value?: string | string[] | number | boolean | null;
}

export default function ClarificationQuestionCard({
  questions,
  disabled = false,
  onSubmit,
}: {
  questions: ClarificationQuestion[];
  disabled?: boolean;
  onSubmit: (answers: AnswerSubmission[]) => void;
}) {
  const [drafts, setDrafts] = useState<
    Record<string, string | string[] | number | boolean | null>
  >(() => {
    const init: Record<string, string | string[] | number | boolean | null> = {};
    for (const q of questions) {
      if (q.answer !== undefined && q.answer !== null) {
        init[q.id] = q.answer;
      } else if (q.recommendedValue !== undefined && q.recommendedValue !== null) {
        init[q.id] = q.recommendedValue;
      } else if (q.inputType === "multiple") {
        init[q.id] = [];
      } else {
        init[q.id] = "";
      }
    }
    return init;
  });
  const [skippedIds, setSkippedIds] = useState<Set<string>>(new Set());

  const toggleMulti = (qId: string, val: string) => {
    setSkippedIds((prev) => {
      const n = new Set(prev);
      n.delete(qId);
      return n;
    });
    setDrafts((prev) => {
      const cur = Array.isArray(prev[qId]) ? [...(prev[qId] as string[])] : [];
      const idx = cur.indexOf(val);
      if (idx >= 0) cur.splice(idx, 1);
      else cur.push(val);
      return { ...prev, [qId]: cur };
    });
  };

  const setSingle = (qId: string, val: string | number) => {
    setSkippedIds((prev) => {
      const n = new Set(prev);
      n.delete(qId);
      return n;
    });
    setDrafts((prev) => ({ ...prev, [qId]: val }));
  };

  const toggleSkip = (qId: string) => {
    setSkippedIds((prev) => {
      const next = new Set(prev);
      if (next.has(qId)) next.delete(qId);
      else next.add(qId);
      return next;
    });
  };

  const handleSubmit = () => {
    const payload: AnswerSubmission[] = questions.map((q) => {
      if (skippedIds.has(q.id)) {
        return { questionId: q.id, skipped: true, value: q.recommendedValue ?? null };
      }
      return { questionId: q.id, value: drafts[q.id] ?? null };
    });
    onSubmit(payload);
  };

  const isAnswered = questions.every((q) => q.status !== "pending");

  return (
    <div className="rounded-2xl border border-[#0D343E]/20 bg-[#F9FAFB] p-3.5 space-y-3 text-xs">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#0D343E]">
          <HelpCircle className="w-3.5 h-3.5" />
          Quick Clarification ({questions.length})
        </span>
        {isAnswered && (
          <span className="text-[10px] font-medium text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
            Saved
          </span>
        )}
      </div>

      <div className="space-y-3">
        {questions.map((q, idx) => {
          const isSkipped = skippedIds.has(q.id) || q.status === "skipped";
          const current = drafts[q.id];
          return (
            <div
              key={q.id}
              className={`rounded-xl bg-white border p-3 space-y-2 ${
                isSkipped ? "border-[#E5E7EB] opacity-75" : "border-[#E5E7EB]"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="space-y-0.5 min-w-0">
                  <p className="font-semibold text-[#111827] leading-snug">
                    {idx + 1}. {q.title}
                  </p>
                  <p className="text-[11px] text-[#6B7280] leading-snug">{q.explanation}</p>
                </div>
                {!isAnswered && !q.required && (
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => toggleSkip(q.id)}
                    className="inline-flex items-center gap-0.5 text-[10px] text-[#6B7280] hover:text-[#111827] shrink-0 cursor-pointer"
                    title="Skip optional question"
                  >
                    <SkipForward className="w-3 h-3" />
                    {isSkipped ? "Undo" : "Skip"}
                  </button>
                )}
              </div>

              {(q.inputType === "single" ||
                q.inputType === "yes_no" ||
                q.inputType === "technology") && (
                <div className="flex flex-wrap gap-1.5">
                  {q.options.map((opt) => {
                    const selected = !isSkipped && String(current ?? "") === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        disabled={disabled || isAnswered}
                        onClick={() => setSingle(q.id, opt.value)}
                        className={`rounded-full px-2.5 py-1 text-[11px] font-medium border transition-colors cursor-pointer inline-flex items-center gap-1 ${
                          selected
                            ? "bg-[#111827] text-white border-[#111827]"
                            : "bg-white text-[#374151] border-[#E5E7EB] hover:border-[#9CA3AF]"
                        }`}
                      >
                        {selected && <Check className="w-3 h-3" />}
                        <span>{opt.label}</span>
                        {opt.recommended && (
                          <span
                            className={`text-[9px] px-1.5 py-0.5 rounded-full ${
                              selected ? "bg-white/20 text-white" : "bg-[#0D343E]/10 text-[#0D343E]"
                            }`}
                          >
                            Recommended
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}

              {q.inputType === "multiple" && (
                <div className="flex flex-wrap gap-1.5">
                  {q.options.map((opt) => {
                    const arr = Array.isArray(current) ? current : [];
                    const selected = !isSkipped && arr.includes(opt.value);
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        disabled={disabled || isAnswered}
                        onClick={() => toggleMulti(q.id, opt.value)}
                        className={`rounded-full px-2.5 py-1 text-[11px] font-medium border transition-colors cursor-pointer inline-flex items-center gap-1 ${
                          selected
                            ? "bg-[#0D343E] text-white border-[#0D343E]"
                            : "bg-white text-[#374151] border-[#E5E7EB] hover:border-[#9CA3AF]"
                        }`}
                      >
                        {selected && <Check className="w-3 h-3" />}
                        <span>{opt.label}</span>
                        {opt.recommended && !selected && (
                          <span className="text-[9px] text-[#0D343E]">*</span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}

              {q.inputType === "text" && (
                <input
                  type="text"
                  disabled={disabled || isAnswered || isSkipped}
                  value={String(current ?? "")}
                  onChange={(e) => setSingle(q.id, e.target.value)}
                  placeholder="Type your preference..."
                  className="w-full rounded-lg border border-[#E5E7EB] px-2.5 py-1.5 text-[11px] text-[#111827] focus:outline-none focus:border-[#0D343E]"
                />
              )}

              {q.inputType === "number" && (
                <input
                  type="number"
                  disabled={disabled || isAnswered || isSkipped}
                  value={String(current ?? "")}
                  onChange={(e) => setSingle(q.id, e.target.value ? Number(e.target.value) : "")}
                  placeholder="Enter a number..."
                  className="w-36 rounded-lg border border-[#E5E7EB] px-2.5 py-1.5 text-[11px] text-[#111827] focus:outline-none focus:border-[#0D343E]"
                />
              )}
            </div>
          );
        })}
      </div>

      {!isAnswered && (
        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            disabled={disabled}
            onClick={handleSubmit}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#111827] hover:bg-[#1F2937] disabled:opacity-40 text-white px-4 py-1.5 text-[11px] font-semibold cursor-pointer"
          >
            <Sparkles className="w-3 h-3" />
            {disabled ? "Building Plan..." : "Submit Answers & Continue"}
          </button>
        </div>
      )}
    </div>
  );
}
