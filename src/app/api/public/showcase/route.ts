import { jsonOk } from "@/lib/api/responses";
import { getHomepageTelemetry } from "@/lib/public/showcase";

export const dynamic = "force-dynamic";

export async function GET() {
  const telemetry = await getHomepageTelemetry();
  return jsonOk(telemetry);
}
