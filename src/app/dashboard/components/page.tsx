import { requireAuthenticatedUser } from "@/lib/auth/session";
import ComponentsCatalogClient from "@/components/dashboard/ComponentsCatalogClient";

export const dynamic = "force-dynamic";

export default async function ComponentsPage() {
  await requireAuthenticatedUser();
  return <ComponentsCatalogClient />;
}
