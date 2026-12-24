import { createBuildoraGpuClient } from "../sdk/buildora-gpu-client.mjs";

const client = createBuildoraGpuClient({
  baseUrl: process.env.BUILDORA_API_URL || "http://localhost:8088/v1",
  apiKey: process.env.BUILDORA_API_KEY || "YOUR_BUILDORA_API_KEY",
  model: process.env.BUILDORA_MODEL || "buildora-web-1.5b-local",
});

const models = await client.listModels();
console.log("Available GPU models:", models.data?.map((m) => m.id));

const reply = await client.chat({
  messages: [{ role: "user", content: "Write a clean responsive React card component with Tailwind." }],
});
console.log("\nGenerated output:\n", reply);
