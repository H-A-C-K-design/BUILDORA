---
name: buildora-gpu-api
description: Connect to a remote or local Buildora NGINX GPU AI Gateway to list available models, run code/chat completions, or generate full-stack React/HTML websites using issued partner API credentials.
---

# Buildora GPU AI Gateway Skill

When this plugin is enabled with `BUILDORA_API_URL` and `BUILDORA_API_KEY`, use the `buildora-gpu-gateway` MCP tools (`buildora_gpu_list_models`, `buildora_gpu_chat`, `buildora_gpu_generate_website`) or the included ESM SDK (`sdk/buildora-gpu-client.mjs`).

## Setup Variables
- `BUILDORA_API_URL`: Gateway `/v1` base URL (for example `http://localhost:8088/v1` or `https://api.yourdomain.com/v1`).
- `BUILDORA_API_KEY`: Scoped partner credential (`bld_live_...`) issued in Buildora Dashboard -> API Gateway & Plugin.
- `BUILDORA_MODEL`: Default GPU model (`buildora-web-1.5b-local` or `qwen2.5-coder-7b-local`).
