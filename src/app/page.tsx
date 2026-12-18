import { getHomepageTelemetry } from "@/lib/public/showcase";
import { getCurrentUser } from "@/lib/auth/session";
import HomeClient from "@/components/home/HomeClient";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [telemetry, user] = await Promise.all([
    getHomepageTelemetry(),
    getCurrentUser(),
  ]);

  return (
    <HomeClient
      initialTelemetry={telemetry}
      isAuthenticated={Boolean(user)}
    />
  );
}
