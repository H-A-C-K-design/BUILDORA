# Buildora GPU AI Gateway Plugin

Connect external IDE agents (Antigravity, Cursor, Claude Code), Node/TypeScript apps, or any website to your GPU-accelerated Buildora LLM server behind NGINX / Reverse-Proxy API credentials.

## 1. Quick Start (Set Your Partner API Key)

Set environment variables using the credential issued from Buildora Dashboard -> **API & Plugin**:

```bash
export BUILDORA_API_URL="http://localhost:8088/v1"
export BUILDORA_API_KEY="bld_live_..."
export BUILDORA_MODEL="buildora-web-1.5b-local"
```

## 2. Use in OpenAI-Compatible SDK or `curl`

```bash
curl -s http://localhost:8088/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $BUILDORA_API_KEY" \
  -d '{
    "model": "buildora-web-1.5b-local",
    "messages": [{"role": "user", "content": "Build a modern navbar in React"}]
  }'
```

## 3. Use in Node / TypeScript Apps

```js
import { createBuildoraGpuClient } from "./sdk/buildora-gpu-client.mjs";

const ai = createBuildoraGpuClient({
  baseUrl: process.env.BUILDORA_API_URL,
  apiKey: process.env.BUILDORA_API_KEY,
});

const htmlOrCode = await ai.generateWebsite("Create an analytics dashboard landing page with reveal animations.");
console.log(htmlOrCode);
```

## 4. Embed Website Widget

```html
<script src="http://localhost:8088/plugin/widget.js"></script>
<script>
  BuildoraWidget.mount({
    baseUrl: "http://localhost:8088/v1",
    apiKey: "bld_live_...",
    model: "buildora-web-1.5b-local",
  });
</script>
```

## 5. Install as an Antigravity / MCP Plugin

1. Extract this folder to `~/.gemini/config/plugins/buildora-gpu-plugin/` (or `%USERPROFILE%\.gemini\config\plugins\buildora-gpu-plugin\` on Windows).
2. Configure `BUILDORA_API_URL` and `BUILDORA_API_KEY` in the plugin settings / environment.
3. Enable the plugin to unlock `buildora_gpu_list_models`, `buildora_gpu_chat`, and `buildora_gpu_generate_website`.
