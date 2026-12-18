import { jsonOk } from "@/lib/api/responses";
import { checkFirebaseHealth } from "@/lib/firebase/admin";
import { getCurrentUser } from "@/lib/auth/session";
import { getEnvHealth } from "@/lib/env";

export const dynamic = "force-dynamic";

export async function GET() {
  const env = getEnvHealth();
  const firebase = await checkFirebaseHealth();
  const aiReady = env.geminiConfigured || env.openaiConfigured || env.anthropicConfigured;
  const status =
    firebase.connected && env.firebaseClientConfigured && aiReady
      ? "ready"
      : "configuration_required";

  const user = await getCurrentUser().catch(() => null);
  if (!user) {
    return jsonOk({
      status,
      timestamp: new Date().toISOString(),
      env: {
        firebaseClientConfigured: env.firebaseClientConfigured,
      },
      firebase: {
        configured: firebase.configured,
        connected: firebase.connected,
      },
    });
  }

  return jsonOk({
    status,
    timestamp: new Date().toISOString(),
    env,
    firebase,
  });
}
