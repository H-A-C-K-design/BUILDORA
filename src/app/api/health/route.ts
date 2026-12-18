import { jsonOk } from "@/lib/api/responses";
import { checkFirebaseHealth } from "@/lib/firebase/admin";
import { getEnvHealth } from "@/lib/env";

export const dynamic = "force-dynamic";

export async function GET() {
  const env = getEnvHealth();
  const firebase = await checkFirebaseHealth();
  const aiReady = env.geminiConfigured || env.openaiConfigured || env.anthropicConfigured;

  return jsonOk({
    status:
      firebase.connected && env.firebaseClientConfigured && aiReady
        ? "ready"
        : "configuration_required",
    timestamp: new Date().toISOString(),
    env,
    firebase,
  });
}
