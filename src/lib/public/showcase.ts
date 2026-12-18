import { checkFirebaseHealth, getAdminDb } from "@/lib/firebase/admin";
import { getEnvHealth } from "@/lib/env";
import type { FirestoreAgentTask, FirestoreProject } from "@/lib/db/firestore-store";

export interface HomepageTelemetry {
  connected: boolean;
  configured: boolean;
  firebaseClientConfigured: boolean;
  geminiConfigured: boolean;
  openaiConfigured: boolean;
  anthropicConfigured: boolean;
  metrics: {
    activeBuilders: number;
    projectsBuilt: number;
    deploymentsLive: number;
    securityScansRun: number;
    generatedFiles: number;
    frameworksUsed: number;
  };
  featuredProjects: Array<{
    id: string;
    name: string;
    description: string;
    applicationType: string;
    framework: string;
    deploymentStatus: string;
    previewUrl: string | null;
    productionUrl: string | null;
    updatedAt: string;
  }>;
  recentActivity: Array<{
    projectName: string;
    agentName: string;
    status: string;
    summary: string;
    createdAt: string;
  }>;
}

export async function getHomepageTelemetry(): Promise<HomepageTelemetry> {
  const env = getEnvHealth();
  const fb = await checkFirebaseHealth();

  if (!fb.connected) {
    return {
      connected: false,
      configured: fb.configured,
      firebaseClientConfigured: env.firebaseClientConfigured,
      geminiConfigured: env.geminiConfigured,
      openaiConfigured: env.openaiConfigured,
      anthropicConfigured: env.anthropicConfigured,
      metrics: {
        activeBuilders: 0,
        projectsBuilt: 0,
        deploymentsLive: 0,
        securityScansRun: 0,
        generatedFiles: 0,
        frameworksUsed: 0,
      },
      featuredProjects: [],
      recentActivity: [],
    };
  }

  const db = getAdminDb();
  const [
    usersCountSnap,
    projectsSnap,
    filesCountSnap,
    liveDeploysCountSnap,
    scansCountSnap,
    tasksSnap,
  ] = await Promise.all([
    db.collection("users").count().get(),
    db.collection("projects").get(),
    db.collection("project_files").count().get(),
    db.collection("deployments").where("status", "==", "live").count().get(),
    db.collection("security_scans").where("status", "==", "completed").count().get(),
    db.collection("agent_tasks").limit(20).get(),
  ]);

  const allProjects = projectsSnap.docs.map((d) => ({
    id: d.id,
    ...(d.data() as Omit<FirestoreProject, "id">),
  }));

  const projectMap = new Map(allProjects.map((p) => [p.id, p]));
  const featured = allProjects
    .filter((p) => p.is_featured_on_home !== false)
    .sort((a, b) => (b.last_activity_at || "").localeCompare(a.last_activity_at || ""))
    .slice(0, 3);

  const tasks = tasksSnap.docs
    .map((d) => d.data() as Omit<FirestoreAgentTask, "id">)
    .sort((a, b) => (b.created_at || "").localeCompare(a.created_at || ""))
    .slice(0, 4);

  return {
    connected: true,
    configured: true,
    firebaseClientConfigured: env.firebaseClientConfigured,
    geminiConfigured: env.geminiConfigured,
    openaiConfigured: env.openaiConfigured,
    anthropicConfigured: env.anthropicConfigured,
    metrics: {
      activeBuilders: usersCountSnap.data().count,
      projectsBuilt: allProjects.length,
      deploymentsLive: liveDeploysCountSnap.data().count,
      securityScansRun: scansCountSnap.data().count,
      generatedFiles: filesCountSnap.data().count,
      frameworksUsed: new Set(allProjects.map((p) => p.framework)).size,
    },
    featuredProjects: featured.map((r) => ({
      id: r.id,
      name: r.name,
      description: r.description || "",
      applicationType: r.application_type,
      framework: r.framework,
      deploymentStatus: r.deployment_status,
      previewUrl: r.preview_url,
      productionUrl: r.production_url,
      updatedAt: r.updated_at,
    })),
    recentActivity: tasks.map((t) => ({
      projectName: projectMap.get(t.project_id)?.name || t.project_name || "Project",
      agentName: t.agent_name,
      status: t.status,
      summary: t.summary,
      createdAt: t.created_at,
    })),
  };
}
