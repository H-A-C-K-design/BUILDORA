/**
 * Zero-dependency ESM Client SDK for Buildora NGINX / GPU AI Gateway
 */
export function createBuildoraGpuClient({
  baseUrl = "http://localhost:8088/v1",
  apiKey,
  model = "buildora-web-1.5b-local",
}) {
  if (!apiKey || !String(apiKey).trim()) {
    throw new Error("Buildora GPU SDK requires an issued apiKey (e.g., bld_live_...).");
  }
  const cleanBase = String(baseUrl).replace(/\/+$/, "");
  const headers = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${apiKey.trim()}`,
  };

  return {
    async listModels() {
      const res = await fetch(`${cleanBase}/models`, { headers });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error?.message || `HTTP ${res.status}`);
      return data;
    },

    async chat({ messages, model: overrideModel = model, temperature = 0.2, maxTokens = 4096 }) {
      const res = await fetch(`${cleanBase}/chat/completions`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          model: overrideModel,
          messages,
          temperature,
          max_tokens: maxTokens,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error?.message || `HTTP ${res.status}`);
      return data?.choices?.[0]?.message?.content ?? "";
    },

    async generateWebsite(prompt, overrideModel = model) {
      return this.chat({
        model: overrideModel,
        messages: [
          {
            role: "system",
            content:
              'You are the Buildora AI Engineering Engine. Output structured <buildora_file path="..." action="upsert">...</buildora_file> blocks using modular React/TSX components or clean HTML/CSS/JS.',
          },
          { role: "user", content: prompt },
        ],
      });
    },
  };
}
