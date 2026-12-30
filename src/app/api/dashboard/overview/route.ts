import { requireAuthenticatedUser } from "@/lib/auth/session";
import { getAdminDb } from "@/lib/firebase/admin";
import { listUserProjects, type FirestoreAgentTask } from "@/lib/db/firestore-store";
import { handleApiError, jsonOk } from "@/lib/api/responses";
import { getEnvHealth } from "@/lib/env";

export const dynamic = "force-dynamic";

const overviewCache = new Map<string, { expiresAt: number; payload: Record<string, unknown> }>();

export async function GET() {
  try {
    const user = await requireAuthenticatedUser();
    const cached = overviewCache.get(user.id);
    if (cached && Date.now() < cached.expiresAt) {
      return jsonOk(cached.payload);
    }

    const env = getEnvHealth();
    const db = getAdminDb();

    const [projects, tasksSnap, deploysSnap, usageSnap, findingsSnap] =
      await Promise.all([
        listUserProjects(user.id),
        db.collection("agent_tasks").where("user_id", "==", user.id).limit(50).get(),
        db.collection("deployments").where("user_id", "==", user.id).limit(25).get(),
        db
          .collection("usage_records")
          .where("user_id", "==", user.id)
          .select("total_tokens", "credits_delta")
          .limit(300)
          .get(),
        db
          .collection("security_findings")
          .where("user_id", "==", user.id)
          .select("status", "severity")
          .limit(200)
          .get(),
      ]);

    const projectNameMap = new Map(projects.map((p) => [p.id, p.name]));

    const activities = tasksSnap.docs
      .map((d) => ({
        id: d.id,
        ...(d.data() as Omit<FirestoreAgentTask, "id">),
      }))
      .sort((a, b) => (b.created_at || "").localeCompare(a.created_at || ""))
      .slice(0, 12)
      .map((a) => ({
        ...a,
        project_name: a.project_name || projectNameMap.get(a.project_id) || "Project",
      }));

    const deployments = deploysSnap.docs
      .map((d) => {
        const raw = d.data() as {
          project_id: string;
          provider: string;
          environment: string;
          status: string;
          deployment_url: string | null;
          created_at: string;
        };
        return {
          id: d.id,
          project_id: raw.project_id,
          project_name: projectNameMap.get(raw.project_id) || "Project",
          provider: raw.provider,
          environment: raw.environment,
          status: raw.status,
          deployment_url: raw.deployment_url ?? null,
          created_at: raw.created_at,
        };
      })
      .sort((a, b) => (b.created_at || "").localeCompare(a.created_at || ""))
      .slice(0, 8);

    let totalTokens = 0;
    let creditsSpent = 0;
    usageSnap.docs.forEach((d) => {
      const u = d.data() as { total_tokens?: number; credits_delta?: number };
      totalTokens += u.total_tokens ?? 0;
      creditsSpent += u.credits_delta ?? 0;
    });

    let openCritical = 0;
    let openHigh = 0;
    let totalOpen = 0;
    findingsSnap.docs.forEach((d) => {
      const f = d.data() as { status?: string; severity?: string };
      if (f.status === "open") {
        totalOpen += 1;
        if (f.severity === "critical") openCritical += 1;
        if (f.severity === "high") openHigh += 1;
      }
    });

    const payload: Record<string, unknown> = {
      user,
      env,
      projects: projects.map((p) => ({
        ...p,
        fileCount: p.file_count ?? 0,
      })),
      activities,
      deployments,
      usage: {
        totalTokens,
        totalRequests: usageSnap.size,
        creditsSpent,
        creditsRemaining: user.creditsRemaining,
        maxCredits: user.maxCredits,
        planId: user.planId,
        planName: user.planName,
        nextCreditResetAt: user.nextCreditResetAt,
      },
      securitySummary: {
        openCritical,
        openHigh,
        totalOpen,
      },
    };
    overviewCache.set(user.id, { expiresAt: Date.now() + 45_000, payload });
    return jsonOk(payload);
  } catch (err) {
    return handleApiError(err);
  }
}
