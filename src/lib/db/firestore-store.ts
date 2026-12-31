import crypto from "node:crypto";
import { FieldValue } from "firebase-admin/firestore";
import { getAdminDb } from "@/lib/firebase/admin";
import {
  deductCreditInWindow,
  evaluateCreditWindow,
  getCreditPlan,
  getPlanCredits,
  MAX_WINDOW_CREDITS,
  normalizePlanId,
  type PlanId,
} from "@/lib/credits";
import {
  consumeImagesInWindow,
  evaluateImageQuotaWindow,
  MAX_WINDOW_IMAGES,
} from "@/lib/image-quota";

export function nowIso(): string {
  return new Date().toISOString();
}

export function fileDocId(projectId: string, filePath: string): string {
  const clean = filePath.replace(/^\/+/, "");
  const hash = crypto.createHash("sha1").update(clean).digest("hex").slice(0, 16);
  return `${projectId}__${hash}`;
}

export function integrationDocId(userId: string, provider: string): string {
  return `${userId}__${provider}`;
}

export interface FirestoreUser {
  id: string;
  email: string;
  role: "user" | "admin";
  plan_id?: PlanId;
  plan_updated_at?: string | null;
  plan_expires_at?: string | null;
  credit_limit_override?: number | null;
  credits_remaining: number;
  credits_used: number;
  credits_reset_at?: string | null;
  images_remaining?: number;
  images_used?: number;
  images_reset_at?: string | null;
  email_verified: boolean;
  created_at: string;
  updated_at: string;
}

export interface FirestoreProfile {
  id: string;
  user_id: string;
  full_name: string;
  avatar_url: string | null;
  company: string | null;
  bio: string | null;
  preferred_model: string;
  theme_preference: string;
  created_at: string;
  updated_at: string;
}

export interface FirestoreProject {
  id: string;
  user_id: string;
  owner_name: string | null;
  name: string;
  slug: string;
  description: string;
  application_type: string;
  framework: string;
  preferred_model: string;
  database_preference: string;
  auth_required: boolean;
  creation_source: "prompt" | "github" | "upload" | "template";
  source_repo_url: string | null;
  status: "draft" | "building" | "ready" | "deployed" | "error";
  deployment_status: "not_deployed" | "building" | "live" | "failed" | "rolled_back";
  preview_url: string | null;
  production_url: string | null;
  is_featured_on_home: boolean;
  file_count: number;
  locked_paths?: string[];
  last_activity_at: string;
  created_at: string;
  updated_at: string;
}

export interface FirestoreProjectFile {
  id: string;
  project_id: string;
  user_id: string;
  path: string;
  language: string;
  content: string;
  size_bytes: number;
  is_binary: boolean;
  created_at: string;
  updated_at: string;
}

export interface FirestoreProjectVersion {
  id: string;
  project_id: string;
  user_id: string;
  version_number: number;
  label: string;
  commit_message: string;
  snapshot_type: "auto" | "manual" | "restore";
  files_snapshot: Array<{ path: string; language: string; content: string }>;
  file_count: number;
  created_at: string;
}

export interface FirestoreConversation {
  id: string;
  project_id: string;
  user_id: string;
  title: string;
  last_interaction_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface FirestoreMessage {
  id: string;
  conversation_id: string;
  project_id: string;
  user_id: string;
  role: "user" | "assistant" | "system";
  content: string;
  attachments: Array<{ name: string; mimeType: string }>;
  agent_steps: Record<string, unknown>;
  model_used: string | null;
  tokens_used: number;
  created_at: string;
}

export interface FirestoreAgentTask {
  id: string;
  project_id: string;
  project_name?: string;
  user_id: string;
  conversation_id: string | null;
  agent_name: "Planner" | "Frontend" | "Backend" | "Database" | "Testing" | "Security";
  status: "queued" | "running" | "completed" | "failed";
  summary: string;
  output: Record<string, unknown>;
  error_message: string | null;
  duration_ms: number | null;
  created_at: string;
  completed_at: string | null;
}

export interface FirestoreProjectRequirements {
  id: string;
  project_id: string;
  user_id: string;
  conversation_id: string | null;
  state: string;
  completeness_status: string;
  requirements: Record<string, unknown>;
  plan: Record<string, unknown> | null;
  updated_at: string;
  created_at: string;
}

export interface FirestoreClarificationQuestion {
  id: string;
  project_id: string;
  user_id: string;
  conversation_id: string;
  batch_id: string;
  field: string;
  title: string;
  explanation: string;
  input_type: string;
  options: Array<{ value: string; label: string; description?: string; recommended?: boolean }>;
  recommended_value: string | string[] | null;
  required: boolean;
  status: "pending" | "answered" | "skipped";
  answer: string | string[] | number | boolean | null;
  created_at: string;
  updated_at: string;
}

export interface FirestoreGenerationJob {
  id: string;
  project_id: string;
  user_id: string;
  conversation_id: string;
  state: string;
  summary: string;
  changed_files: string[];
  error_message: string | null;
  created_at: string;
  updated_at: string;
}

export interface FirestoreUpgradeRequest {
  id: string;
  user_id: string;
  email: string;
  current_plan_id: PlanId;
  requested_plan_id: Exclude<PlanId, "free">;
  amount_inr: number;
  status: "pending_payment" | "approved" | "rejected";
  payment_reference: string | null;
  created_at: string;
  updated_at: string;
}

export interface FirestorePaymentOrder {
  id: string;
  order_id: string;
  user_id: string;
  email: string;
  plan_id: Exclude<PlanId, "free">;
  amount_inr: number;
  amount_paise: number;
  provider: "phonepe-v2" | "phonepe" | "paytm" | "upi-qr";
  verification_mode: "psp_auto" | "manual_admin";
  status:
    | "awaiting_payment"
    | "pending_verification"
    | "verified"
    | "failed"
    | "rejected"
    | "expired";
  utr: string | null;
  provider_transaction_id: string | null;
  payment_url: string | null;
  upi_uri: string | null;
  rejection_reason: string | null;
  verified_by: string | null;
  verified_at: string | null;
  created_at: string;
  updated_at: string;
  expires_at: string;
}

export function resolveUserMaxCredits(userData: Partial<FirestoreUser>): number {
  const override = userData.credit_limit_override;
  if (typeof override === "number" && Number.isFinite(override) && override >= 1) {
    return Math.floor(override);
  }
  return getPlanCredits(userData.plan_id);
}

export async function ensureUserDocuments(opts: {
  uid: string;
  email: string;
  fullName?: string;
  company?: string | null;
  emailVerified?: boolean;
}) {
  const db = getAdminDb();
  const userRef = db.collection("users").doc(opts.uid);
  const profileRef = db.collection("profiles").doc(opts.uid);

  const [userSnap, profileSnap] = await Promise.all([userRef.get(), profileRef.get()]);
  const ts = nowIso();

  if (!userSnap.exists) {
    await userRef.set({
      email: opts.email.toLowerCase(),
      role: "user",
      plan_id: "free",
      plan_updated_at: ts,
      credits_remaining: MAX_WINDOW_CREDITS,
      credits_used: 0,
      credits_reset_at: ts,
      images_remaining: MAX_WINDOW_IMAGES,
      images_used: 0,
      images_reset_at: ts,
      email_verified: Boolean(opts.emailVerified),
      created_at: ts,
      updated_at: ts,
    });
  } else {
    const existing = userSnap.data() as Partial<FirestoreUser>;
    const planId = normalizePlanId(existing.plan_id);
    const maxCredits = resolveUserMaxCredits(existing);
    const quota = evaluateCreditWindow({
      creditsRemaining: existing.credits_remaining,
      creditsResetAt: existing.credits_reset_at ?? null,
      maxCredits,
    });
    const imageQuota = evaluateImageQuotaWindow({
      imagesRemaining: existing.images_remaining,
      imagesResetAt: existing.images_reset_at ?? null,
    });
    const updates: Record<string, unknown> = {};
    if (opts.emailVerified && !existing.email_verified) {
      updates.email_verified = true;
    }
    if (!existing.plan_id) {
      updates.plan_id = planId;
    }
    if (quota.changed) {
      updates.credits_remaining = quota.creditsRemaining;
      updates.credits_reset_at = quota.creditsResetAt;
    }
    if (imageQuota.changed) {
      updates.images_remaining = imageQuota.imagesRemaining;
      updates.images_reset_at = imageQuota.imagesResetAt;
    }
    if (Object.keys(updates).length > 0) {
      updates.updated_at = ts;
      await userRef.update(updates);
    }
  }

  if (!profileSnap.exists) {
    await profileRef.set({
      user_id: opts.uid,
      full_name: opts.fullName?.trim() || opts.email.split("@")[0],
      avatar_url: null,
      company: opts.company?.trim() || null,
      bio: null,
      preferred_model: "gemini-4-hydrogen",
      theme_preference: "editorial",
      created_at: ts,
      updated_at: ts,
    });
  }
}

export async function listUserProjects(userId: string): Promise<FirestoreProject[]> {
  const db = getAdminDb();
  const snap = await db.collection("projects").where("user_id", "==", userId).get();
  const items = snap.docs.map((d) => ({
    id: d.id,
    ...(d.data() as Omit<FirestoreProject, "id">),
  }));
  return items.sort((a, b) =>
    (b.last_activity_at || "").localeCompare(a.last_activity_at || "")
  );
}

export async function getOwnedProject(
  projectId: string,
  userId: string
): Promise<FirestoreProject | null> {
  const db = getAdminDb();
  const doc = await db.collection("projects").doc(projectId).get();
  if (!doc.exists) return null;
  const data = doc.data() as Omit<FirestoreProject, "id">;
  if (data.user_id !== userId) return null;
  return { id: doc.id, ...data };
}

export async function setProjectLockedPaths(
  projectId: string,
  userId: string,
  lockedPaths: string[]
): Promise<string[]> {
  const db = getAdminDb();
  const ref = db.collection("projects").doc(projectId);
  const doc = await ref.get();
  if (!doc.exists) return [];
  const data = doc.data() as Omit<FirestoreProject, "id">;
  if (data.user_id !== userId) return [];
  const unique = Array.from(new Set(lockedPaths)).sort((a, b) => a.localeCompare(b));
  await ref.update({
    locked_paths: unique,
    updated_at: nowIso(),
  });
  return unique;
}

export async function listProjectFiles(
  projectId: string,
  ownerUserId?: string
): Promise<FirestoreProjectFile[]> {
  const db = getAdminDb();
  const snap = await db
    .collection("project_files")
    .where("project_id", "==", projectId)
    .get();
  return snap.docs
    .map((d) => ({ id: d.id, ...(d.data() as Omit<FirestoreProjectFile, "id">) }))
    .filter((f) => !ownerUserId || f.user_id === ownerUserId)
    .sort((a, b) => a.path.localeCompare(b.path));
}

export async function listUserProjectFiles(
  userId: string
): Promise<FirestoreProjectFile[]> {
  const db = getAdminDb();
  const snap = await db
    .collection("project_files")
    .where("user_id", "==", userId)
    .get();
  return snap.docs
    .map((d) => ({ id: d.id, ...(d.data() as Omit<FirestoreProjectFile, "id">) }))
    .sort((a, b) => a.path.localeCompare(b.path));
}

export async function upsertProjectFile(opts: {
  projectId: string;
  userId: string;
  path: string;
  language: string;
  content: string;
}) {
  const db = getAdminDb();
  const cleanPath = opts.path.replace(/^\/+/, "");
  const id = fileDocId(opts.projectId, cleanPath);
  const ref = db.collection("project_files").doc(id);
  const existing = await ref.get();
  const ts = nowIso();
  const bytes = Buffer.byteLength(opts.content, "utf8");

  await ref.set({
    project_id: opts.projectId,
    user_id: opts.userId,
    path: cleanPath,
    language: opts.language,
    content: opts.content,
    size_bytes: bytes,
    is_binary: false,
    created_at: existing.exists ? (existing.data()?.created_at as string) || ts : ts,
    updated_at: ts,
  });

  await syncProjectFileCount(opts.projectId);
}

export async function deleteProjectFile(projectId: string, filePath: string) {
  const db = getAdminDb();
  const cleanPath = filePath.replace(/^\/+/, "");
  await db.collection("project_files").doc(fileDocId(projectId, cleanPath)).delete();
  await syncProjectFileCount(projectId);
}

export async function syncProjectFileCount(projectId: string) {
  const db = getAdminDb();
  const countSnap = await db
    .collection("project_files")
    .where("project_id", "==", projectId)
    .count()
    .get();
  await db
    .collection("projects")
    .doc(projectId)
    .update({
      file_count: countSnap.data().count,
      last_activity_at: nowIso(),
      updated_at: nowIso(),
    })
    .catch(() => {});
}

export async function listProjectVersions(
  projectId: string,
  ownerUserId?: string
): Promise<FirestoreProjectVersion[]> {
  const db = getAdminDb();
  const snap = await db
    .collection("project_versions")
    .where("project_id", "==", projectId)
    .get();
  return snap.docs
    .map((d) => ({ id: d.id, ...(d.data() as Omit<FirestoreProjectVersion, "id">) }))
    .filter((v) => !ownerUserId || v.user_id === ownerUserId)
    .sort((a, b) => b.version_number - a.version_number);
}

export async function createProjectVersionSnapshot(opts: {
  projectId: string;
  userId: string;
  label: string;
  commitMessage: string;
  snapshotType: "auto" | "manual" | "restore";
  files?: Array<{ path: string; language: string; content: string }>;
}): Promise<FirestoreProjectVersion> {
  const db = getAdminDb();
  const existing = await listProjectVersions(opts.projectId, opts.userId);
  const nextNum = (existing[0]?.version_number ?? 0) + 1;
  const filesList =
    opts.files ??
    (await listProjectFiles(opts.projectId, opts.userId)).map((f) => ({
      path: f.path,
      language: f.language,
      content: f.content,
    }));

  const ts = nowIso();
  const docData: Omit<FirestoreProjectVersion, "id"> = {
    project_id: opts.projectId,
    user_id: opts.userId,
    version_number: nextNum,
    label: opts.label || `v${nextNum}`,
    commit_message: opts.commitMessage,
    snapshot_type: opts.snapshotType,
    files_snapshot: filesList,
    file_count: filesList.length,
    created_at: ts,
  };
  const ref = await db.collection("project_versions").add(docData);
  return { id: ref.id, ...docData };
}

export async function deleteProjectCascade(projectId: string) {
  const db = getAdminDb();
  const collections = [
    "project_files",
    "project_versions",
    "conversations",
    "messages",
    "agent_tasks",
    "project_requirements",
    "clarification_questions",
    "clarification_answers",
    "generation_jobs",
    "database_connections",
    "deployments",
    "security_scans",
    "security_findings",
  ];

  for (const col of collections) {
    const snap = await db.collection(col).where("project_id", "==", projectId).get();
    if (snap.empty) continue;
    const batch = db.batch();
    snap.docs.forEach((doc) => batch.delete(doc.ref));
    await batch.commit();
  }

  await db.collection("projects").doc(projectId).delete();
}

export async function syncUserCreditWindow(
  userId: string,
  userData: Partial<FirestoreUser>
): Promise<{
  creditsRemaining: number;
  creditsResetAt: string;
  nextResetAt: string | null;
  maxCredits: number;
  planId: PlanId;
  planExpiresAt: string | null;
}> {
  let planId = normalizePlanId(userData.plan_id);
  let planExpiresAt = userData.plan_expires_at ?? null;
  const expiredPaidPlan =
    planId !== "free" &&
    planExpiresAt !== null &&
    Number.isFinite(Date.parse(planExpiresAt)) &&
    Date.parse(planExpiresAt) <= Date.now();
  if (expiredPaidPlan) {
    planId = "free";
    planExpiresAt = null;
  }

  const maxCredits = resolveUserMaxCredits({
    ...userData,
    plan_id: planId,
    ...(expiredPaidPlan ? { credit_limit_override: null } : {}),
  });
  const quota = evaluateCreditWindow({
    creditsRemaining: userData.credits_remaining,
    creditsResetAt: userData.credits_reset_at ?? null,
    maxCredits,
  });
  if (quota.changed || !userData.plan_id || expiredPaidPlan) {
    const db = getAdminDb();
    await db
      .collection("users")
      .doc(userId)
      .update({
        ...(!userData.plan_id || expiredPaidPlan ? { plan_id: planId } : {}),
        ...(expiredPaidPlan ? { plan_expires_at: null, plan_updated_at: nowIso() } : {}),
        ...(quota.changed
          ? {
              credits_remaining: quota.creditsRemaining,
              credits_reset_at: quota.creditsResetAt,
            }
          : {}),
        updated_at: nowIso(),
      })
      .catch(() => {});
  }
  return {
    creditsRemaining: quota.creditsRemaining,
    creditsResetAt: quota.creditsResetAt,
    nextResetAt: quota.nextResetAt,
    maxCredits,
    planId,
    planExpiresAt,
  };
}

export async function syncUserImageQuotaWindow(
  userId: string,
  userData: Partial<FirestoreUser>
): Promise<{
  imagesRemaining: number;
  imagesResetAt: string;
  nextImageResetAt: string | null;
}> {
  const quota = evaluateImageQuotaWindow({
    imagesRemaining: userData.images_remaining,
    imagesResetAt: userData.images_reset_at ?? null,
  });
  if (quota.changed) {
    const db = getAdminDb();
    await db
      .collection("users")
      .doc(userId)
      .update({
        images_remaining: quota.imagesRemaining,
        images_reset_at: quota.imagesResetAt,
        updated_at: nowIso(),
      })
      .catch(() => {});
  }
  return {
    imagesRemaining: quota.imagesRemaining,
    imagesResetAt: quota.imagesResetAt,
    nextImageResetAt: quota.nextResetAt,
  };
}

export async function reserveUserImageQuota(
  userId: string,
  imageCount: number
): Promise<{
  allowed: boolean;
  imagesRemaining: number;
  nextImageResetAt: string | null;
}> {
  if (imageCount <= 0) {
    return { allowed: true, imagesRemaining: MAX_WINDOW_IMAGES, nextImageResetAt: null };
  }
  const db = getAdminDb();
  const userRef = db.collection("users").doc(userId);
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(userRef);
    const data = (snap.exists ? snap.data() : {}) as Partial<FirestoreUser>;
    const result = consumeImagesInWindow({
      imagesRemaining: data.images_remaining,
      imagesResetAt: data.images_reset_at ?? null,
      count: imageCount,
    });
    if (!result.allowed) {
      if (snap.exists) {
        const evaluated = evaluateImageQuotaWindow({
          imagesRemaining: data.images_remaining,
          imagesResetAt: data.images_reset_at ?? null,
        });
        if (evaluated.changed) {
          tx.update(userRef, {
            images_remaining: evaluated.imagesRemaining,
            images_reset_at: evaluated.imagesResetAt,
            updated_at: nowIso(),
          });
        }
      }
      return {
        allowed: false,
        imagesRemaining: result.imagesRemaining,
        nextImageResetAt: result.nextResetAt,
      };
    }
    tx.update(userRef, {
      images_remaining: result.imagesRemaining,
      images_reset_at: result.imagesResetAt,
      images_used: FieldValue.increment(result.consumed),
      updated_at: nowIso(),
    });
    return {
      allowed: true,
      imagesRemaining: result.imagesRemaining,
      nextImageResetAt: result.nextResetAt,
    };
  });
}

export async function recordAiUsage(opts: {
  userId: string;
  projectId: string;
  actionType: string;
  model: string;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  creditsCost?: number;
}) {
  const db = getAdminDb();
  const userRef = db.collection("users").doc(opts.userId);
  const requestedCost = opts.creditsCost ?? 1;

  const actualDeducted = await db.runTransaction(async (tx) => {
    const snap = await tx.get(userRef);
    if (!snap.exists) return 0;
    const data = snap.data() as Partial<FirestoreUser>;
    const maxCredits = resolveUserMaxCredits(data);
    const deduction = deductCreditInWindow({
      creditsRemaining: data.credits_remaining,
      creditsResetAt: data.credits_reset_at ?? null,
      maxCredits,
      cost: requestedCost,
    });
    tx.update(userRef, {
      credits_remaining: deduction.creditsRemaining,
      credits_reset_at: deduction.creditsResetAt,
      ...(deduction.actualDeducted > 0
        ? { credits_used: FieldValue.increment(deduction.actualDeducted) }
        : {}),
      updated_at: nowIso(),
    });
    return deduction.actualDeducted;
  });

  await db.collection("usage_records").add({
    user_id: opts.userId,
    project_id: opts.projectId,
    action_type: opts.actionType,
    model: opts.model,
    prompt_tokens: opts.promptTokens,
    completion_tokens: opts.completionTokens,
    total_tokens: opts.totalTokens,
    credits_delta: actualDeducted,
    created_at: nowIso(),
  });
}

export async function getProjectRequirementsDoc(
  projectId: string,
  userId: string
): Promise<FirestoreProjectRequirements | null> {
  const db = getAdminDb();
  const doc = await db.collection("project_requirements").doc(projectId).get();
  if (!doc.exists) return null;
  const data = doc.data() as Omit<FirestoreProjectRequirements, "id">;
  if (data.user_id !== userId) return null;
  return { id: doc.id, ...data };
}

export async function upsertProjectRequirementsDoc(opts: {
  projectId: string;
  userId: string;
  conversationId: string | null;
  state: string;
  completenessStatus: string;
  requirements: Record<string, unknown>;
  plan: Record<string, unknown> | null;
}): Promise<FirestoreProjectRequirements> {
  const db = getAdminDb();
  const ref = db.collection("project_requirements").doc(opts.projectId);
  const existing = await ref.get();
  const ts = nowIso();
  const docData: Omit<FirestoreProjectRequirements, "id"> = {
    project_id: opts.projectId,
    user_id: opts.userId,
    conversation_id: opts.conversationId,
    state: opts.state,
    completeness_status: opts.completenessStatus,
    requirements: opts.requirements,
    plan: opts.plan,
    created_at: existing.exists ? (existing.data()?.created_at as string) || ts : ts,
    updated_at: ts,
  };
  await ref.set(docData);
  return { id: opts.projectId, ...docData };
}

export async function listClarificationQuestions(
  projectId: string,
  userId: string
): Promise<FirestoreClarificationQuestion[]> {
  const db = getAdminDb();
  const snap = await db
    .collection("clarification_questions")
    .where("project_id", "==", projectId)
    .get();
  return snap.docs
    .map((d) => ({
      id: d.id,
      ...(d.data() as Omit<FirestoreClarificationQuestion, "id">),
    }))
    .filter((q) => q.user_id === userId)
    .sort((a, b) => (a.created_at || "").localeCompare(b.created_at || ""));
}

export async function saveClarificationQuestions(opts: {
  projectId: string;
  userId: string;
  conversationId: string;
  questions: Array<{
    id: string;
    batchId: string;
    field: string;
    title: string;
    explanation: string;
    inputType: string;
    options: Array<{ value: string; label: string; description?: string; recommended?: boolean }>;
    recommendedValue?: string | string[] | null;
    required: boolean;
    status: "pending" | "answered" | "skipped";
    answer?: string | string[] | number | boolean | null;
  }>;
}): Promise<void> {
  if (opts.questions.length === 0) return;
  const db = getAdminDb();
  const ts = nowIso();
  const batch = db.batch();
  for (const q of opts.questions) {
    const docId = `${opts.projectId}__${q.id}`.replace(/[^a-zA-Z0-9_-]/g, "_");
    batch.set(db.collection("clarification_questions").doc(docId), {
      project_id: opts.projectId,
      user_id: opts.userId,
      conversation_id: opts.conversationId,
      batch_id: q.batchId,
      field: q.field,
      title: q.title,
      explanation: q.explanation,
      input_type: q.inputType,
      options: q.options,
      recommended_value: q.recommendedValue ?? null,
      required: Boolean(q.required),
      status: q.status,
      answer: q.answer ?? null,
      created_at: ts,
      updated_at: ts,
    });
  }
  await batch.commit();
}

export async function recordClarificationAnswers(opts: {
  projectId: string;
  userId: string;
  conversationId: string;
  answers: Array<{
    questionId: string;
    skipped?: boolean;
    value?: string | string[] | number | boolean | null;
  }>;
}): Promise<void> {
  if (opts.answers.length === 0) return;
  const db = getAdminDb();
  const ts = nowIso();
  const batch = db.batch();
  for (const ans of opts.answers) {
    const qDocId = `${opts.projectId}__${ans.questionId}`.replace(/[^a-zA-Z0-9_-]/g, "_");
    batch.set(
      db.collection("clarification_questions").doc(qDocId),
      {
        status: ans.skipped ? "skipped" : "answered",
        answer: ans.skipped ? null : (ans.value ?? null),
        updated_at: ts,
      },
      { merge: true }
    );
    const ansRef = db.collection("clarification_answers").doc();
    batch.set(ansRef, {
      project_id: opts.projectId,
      user_id: opts.userId,
      conversation_id: opts.conversationId,
      question_id: ans.questionId,
      skipped: Boolean(ans.skipped),
      value: ans.value ?? null,
      created_at: ts,
    });
  }
  await batch.commit();
}

export async function createGenerationJob(opts: {
  projectId: string;
  userId: string;
  conversationId: string;
  state: string;
  summary: string;
}): Promise<FirestoreGenerationJob> {
  const db = getAdminDb();
  const ts = nowIso();
  const data: Omit<FirestoreGenerationJob, "id"> = {
    project_id: opts.projectId,
    user_id: opts.userId,
    conversation_id: opts.conversationId,
    state: opts.state,
    summary: opts.summary,
    changed_files: [],
    error_message: null,
    created_at: ts,
    updated_at: ts,
  };
  const ref = await db.collection("generation_jobs").add(data);
  return { id: ref.id, ...data };
}

export async function updateGenerationJob(
  jobId: string,
  updates: Partial<{
    state: string;
    summary: string;
    changed_files: string[];
    error_message: string | null;
  }>
): Promise<void> {
  const db = getAdminDb();
  await db
    .collection("generation_jobs")
    .doc(jobId)
    .update({
      ...updates,
      updated_at: nowIso(),
    })
    .catch(() => {});
}

const layoutSummaryCache = new Map<
  string,
  {
    expiresAt: number;
    projects: Array<{
      id: string;
      name: string;
      status: string;
      framework: string;
      fileCount: number;
    }>;
    openAlertsCount: number;
  }
>();

export async function getDashboardLayoutSummary(userId: string) {
  const cached = layoutSummaryCache.get(userId);
  if (cached && Date.now() < cached.expiresAt) {
    return { projects: cached.projects, openAlertsCount: cached.openAlertsCount };
  }
  const db = getAdminDb();
  const [projects, findingsSnap] = await Promise.all([
    listUserProjects(userId),
    db
      .collection("security_findings")
      .where("user_id", "==", userId)
      .select("status", "severity")
      .limit(200)
      .get(),
  ]);

  const openAlertsCount = findingsSnap.docs.filter((d) => {
    const f = d.data() as { status?: string; severity?: string };
    return f.status === "open" && (f.severity === "critical" || f.severity === "high");
  }).length;

  const projectsSummary = projects.map((p) => ({
    id: p.id,
    name: p.name,
    status: p.status,
    framework: p.framework,
    fileCount: p.file_count ?? 0,
  }));

  layoutSummaryCache.set(userId, {
    expiresAt: Date.now() + 60_000,
    projects: projectsSummary,
    openAlertsCount,
  });

  return { projects: projectsSummary, openAlertsCount };
}

export async function getLatestGenerationJob(
  projectId: string,
  userId: string
): Promise<FirestoreGenerationJob | null> {
  const db = getAdminDb();
  const snap = await db
    .collection("generation_jobs")
    .where("project_id", "==", projectId)
    .get();
  const items = snap.docs
    .map((d) => ({ id: d.id, ...(d.data() as Omit<FirestoreGenerationJob, "id">) }))
    .filter((j) => j.user_id === userId)
    .sort((a, b) => (b.updated_at || "").localeCompare(a.updated_at || ""));
  return items[0] ?? null;
}

export async function listUserUpgradeRequests(
  userId: string
): Promise<FirestoreUpgradeRequest[]> {
  const db = getAdminDb();
  const snap = await db
    .collection("upgrade_requests")
    .where("user_id", "==", userId)
    .limit(20)
    .get();
  return snap.docs
    .map((d) => ({
      id: d.id,
      ...(d.data() as Omit<FirestoreUpgradeRequest, "id">),
    }))
    .sort((a, b) => (b.created_at || "").localeCompare(a.created_at || ""));
}

export async function createUpgradeRequest(opts: {
  userId: string;
  email: string;
  currentPlanId: PlanId;
  requestedPlanId: Exclude<PlanId, "free">;
  paymentReference?: string | null;
}): Promise<{ request: FirestoreUpgradeRequest; alreadyPending: boolean }> {
  const db = getAdminDb();
  const plan = getCreditPlan(opts.requestedPlanId);
  const ts = nowIso();
  const normalizedRef = opts.paymentReference?.trim() || null;

  const existing = await listUserUpgradeRequests(opts.userId);
  const pendingMatch = existing.find(
    (r) => r.status === "pending_payment" && r.requested_plan_id === opts.requestedPlanId
  );

  if (pendingMatch) {
    if (normalizedRef && normalizedRef !== pendingMatch.payment_reference) {
      await db.collection("upgrade_requests").doc(pendingMatch.id).update({
        payment_reference: normalizedRef,
        updated_at: ts,
      });
      return {
        request: { ...pendingMatch, payment_reference: normalizedRef, updated_at: ts },
        alreadyPending: true,
      };
    }
    return { request: pendingMatch, alreadyPending: true };
  }

  const docData: Omit<FirestoreUpgradeRequest, "id"> = {
    user_id: opts.userId,
    email: opts.email.toLowerCase(),
    current_plan_id: opts.currentPlanId,
    requested_plan_id: opts.requestedPlanId,
    amount_inr: plan.priceInr,
    status: "pending_payment",
    payment_reference: normalizedRef,
    created_at: ts,
    updated_at: ts,
  };
  const ref = await db.collection("upgrade_requests").add(docData);
  return { request: { id: ref.id, ...docData }, alreadyPending: false };
}

export async function switchUserPlanToFree(userId: string): Promise<{
  creditsRemaining: number;
  creditsResetAt: string;
  nextResetAt: string | null;
}> {
  const db = getAdminDb();
  const userRef = db.collection("users").doc(userId);
  const freeMax = getPlanCredits("free");
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(userRef);
    const data = (snap.exists ? snap.data() : {}) as Partial<FirestoreUser>;
    const evaluated = evaluateCreditWindow({
      creditsRemaining: data.credits_remaining,
      creditsResetAt: data.credits_reset_at ?? null,
      maxCredits: freeMax,
    });
    const ts = nowIso();
    tx.update(userRef, {
      plan_id: "free",
      plan_updated_at: ts,
      plan_expires_at: null,
      credits_remaining: evaluated.creditsRemaining,
      credits_reset_at: evaluated.creditsResetAt,
      updated_at: ts,
    });
    return {
      creditsRemaining: evaluated.creditsRemaining,
      creditsResetAt: evaluated.creditsResetAt,
      nextResetAt: evaluated.nextResetAt,
    };
  });
}

const PAID_PLAN_DURATION_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
const ORDER_EXPIRY_MS = 60 * 60 * 1000; // 60 minutes

export async function createPaymentOrder(opts: {
  orderId: string;
  userId: string;
  email: string;
  planId: Exclude<PlanId, "free">;
  amountInr: number;
  amountPaise: number;
  provider: FirestorePaymentOrder["provider"];
  verificationMode: FirestorePaymentOrder["verification_mode"];
  paymentUrl?: string | null;
  upiUri?: string | null;
}): Promise<FirestorePaymentOrder> {
  const db = getAdminDb();
  const ts = nowIso();
  const expiresAt = new Date(Date.now() + ORDER_EXPIRY_MS).toISOString();
  const docData: Omit<FirestorePaymentOrder, "id"> = {
    order_id: opts.orderId,
    user_id: opts.userId,
    email: opts.email.toLowerCase(),
    plan_id: opts.planId,
    amount_inr: opts.amountInr,
    amount_paise: opts.amountPaise,
    provider: opts.provider,
    verification_mode: opts.verificationMode,
    status: "awaiting_payment",
    utr: null,
    provider_transaction_id: null,
    payment_url: opts.paymentUrl ?? null,
    upi_uri: opts.upiUri ?? null,
    rejection_reason: null,
    verified_by: null,
    verified_at: null,
    created_at: ts,
    updated_at: ts,
    expires_at: expiresAt,
  };
  await db.collection("payment_orders").doc(opts.orderId).set(docData);
  return { id: opts.orderId, ...docData };
}

export async function getPaymentOrder(
  orderId: string
): Promise<FirestorePaymentOrder | null> {
  const db = getAdminDb();
  const snap = await db.collection("payment_orders").doc(orderId).get();
  if (!snap.exists) return null;
  return {
    id: snap.id,
    ...(snap.data() as Omit<FirestorePaymentOrder, "id">),
  };
}

export async function listUserPaymentOrders(
  userId: string
): Promise<FirestorePaymentOrder[]> {
  const db = getAdminDb();
  const snap = await db
    .collection("payment_orders")
    .where("user_id", "==", userId)
    .limit(30)
    .get();
  return snap.docs
    .map((d) => ({
      id: d.id,
      ...(d.data() as Omit<FirestorePaymentOrder, "id">),
    }))
    .sort((a, b) => (b.created_at || "").localeCompare(a.created_at || ""));
}

export async function listPaymentOrdersForAdmin(
  limitCount = 60
): Promise<FirestorePaymentOrder[]> {
  const db = getAdminDb();
  const snap = await db.collection("payment_orders").limit(limitCount).get();
  return snap.docs
    .map((d) => ({
      id: d.id,
      ...(d.data() as Omit<FirestorePaymentOrder, "id">),
    }))
    .sort((a, b) => {
      const rank = (s: FirestorePaymentOrder["status"]) =>
        s === "pending_verification" ? 0 : s === "awaiting_payment" ? 1 : 2;
      const diff = rank(a.status) - rank(b.status);
      if (diff !== 0) return diff;
      return (b.updated_at || b.created_at || "").localeCompare(
        a.updated_at || a.created_at || ""
      );
    });
}

export async function submitPaymentOrderUtr(opts: {
  orderId: string;
  userId: string;
  utr: string;
}): Promise<
  | { ok: true; order: FirestorePaymentOrder }
  | { ok: false; status: number; error: string }
> {
  const db = getAdminDb();
  const normalized = opts.utr.replace(/\s+/g, "").toUpperCase();
  const utrHash = crypto
    .createHash("sha256")
    .update(`upi-qr:${normalized}`)
    .digest("hex");

  const [orderSnap, lockSnap, dupSnap] = await Promise.all([
    db.collection("payment_orders").doc(opts.orderId).get(),
    db.collection("processed_transactions").doc(utrHash).get(),
    db
      .collection("payment_orders")
      .where("utr", "==", normalized)
      .limit(5)
      .get(),
  ]);

  if (!orderSnap.exists) {
    return { ok: false, status: 404, error: "Payment order not found." };
  }
  const order = {
    id: orderSnap.id,
    ...(orderSnap.data() as Omit<FirestorePaymentOrder, "id">),
  };
  if (order.user_id !== opts.userId) {
    return { ok: false, status: 404, error: "Payment order not found." };
  }
  if (order.status === "verified") {
    return { ok: false, status: 400, error: "This order is already verified." };
  }
  if (order.status === "rejected" || order.status === "expired") {
    return {
      ok: false,
      status: 400,
      error: `This order is ${order.status}. Please create a new payment order.`,
    };
  }
  if (Date.parse(order.expires_at) <= Date.now()) {
    await db
      .collection("payment_orders")
      .doc(opts.orderId)
      .update({ status: "expired", updated_at: nowIso() })
      .catch(() => {});
    return {
      ok: false,
      status: 400,
      error: "Payment order expired. Please start a new payment.",
    };
  }
  if (lockSnap.exists) {
    return {
      ok: false,
      status: 409,
      error: "This UTR / transaction reference has already been used.",
    };
  }
  const usedByOther = dupSnap.docs.some((d) => {
    if (d.id === opts.orderId) return false;
    const status = (d.data() as { status?: string }).status;
    return status === "pending_verification" || status === "verified";
  });
  if (usedByOther) {
    return {
      ok: false,
      status: 409,
      error: "This UTR / transaction reference is already submitted on another order.",
    };
  }

  const ts = nowIso();
  await db.collection("payment_orders").doc(opts.orderId).update({
    utr: normalized,
    status: "pending_verification",
    updated_at: ts,
  });

  return {
    ok: true,
    order: {
      ...order,
      utr: normalized,
      status: "pending_verification",
      updated_at: ts,
    },
  };
}

export async function markPaymentOrderFailed(opts: {
  orderId: string;
  reason?: string | null;
}) {
  const db = getAdminDb();
  const snap = await db.collection("payment_orders").doc(opts.orderId).get();
  if (!snap.exists) return;
  const cur = snap.data() as Partial<FirestorePaymentOrder>;
  if (cur.status === "verified") return;
  await db
    .collection("payment_orders")
    .doc(opts.orderId)
    .update({
      status: "failed",
      rejection_reason: opts.reason ?? "Payment failed at UPI provider.",
      updated_at: nowIso(),
    })
    .catch(() => {});
}

export async function rejectPaymentOrder(opts: {
  orderId: string;
  adminEmail: string;
  reason?: string | null;
}): Promise<
  | { ok: true; order: FirestorePaymentOrder }
  | { ok: false; status: number; error: string }
> {
  const db = getAdminDb();
  const orderRef = db.collection("payment_orders").doc(opts.orderId);
  const snap = await orderRef.get();
  if (!snap.exists) {
    return { ok: false, status: 404, error: "Payment order not found." };
  }
  const order = {
    id: snap.id,
    ...(snap.data() as Omit<FirestorePaymentOrder, "id">),
  };
  if (order.status === "verified") {
    return {
      ok: false,
      status: 400,
      error: "Cannot reject an already verified payment order.",
    };
  }
  const ts = nowIso();
  const reason = opts.reason?.trim() || "Payment could not be verified in bank/UPI statement.";
  await orderRef.update({
    status: "rejected",
    rejection_reason: reason,
    verified_by: opts.adminEmail,
    verified_at: ts,
    updated_at: ts,
  });
  return {
    ok: true,
    order: {
      ...order,
      status: "rejected",
      rejection_reason: reason,
      verified_by: opts.adminEmail,
      verified_at: ts,
      updated_at: ts,
    },
  };
}

export async function activatePlanFromVerifiedOrder(opts: {
  orderId: string;
  provider: FirestorePaymentOrder["provider"];
  transactionRef: string;
  amountPaise: number;
  verifiedBy: string;
}): Promise<
  | { ok: true; alreadyVerified: boolean; order: FirestorePaymentOrder; planExpiresAt: string | null }
  | { ok: false; status: number; error: string }
> {
  const db = getAdminDb();
  const orderRef = db.collection("payment_orders").doc(opts.orderId);
  const normalizedRef = opts.transactionRef.replace(/\s+/g, "").toUpperCase();
  if (!normalizedRef) {
    return { ok: false, status: 400, error: "Missing transaction reference for verification." };
  }

  const lockId = crypto
    .createHash("sha256")
    .update(`${opts.provider.toLowerCase()}:${normalizedRef}`)
    .digest("hex");
  const lockRef = db.collection("processed_transactions").doc(lockId);

  return db.runTransaction(async (tx) => {
    const [orderSnap, lockSnap] = await Promise.all([
      tx.get(orderRef),
      tx.get(lockRef),
    ]);

    if (!orderSnap.exists) {
      return { ok: false, status: 404, error: "Payment order not found." };
    }

    const order = {
      id: orderSnap.id,
      ...(orderSnap.data() as Omit<FirestorePaymentOrder, "id">),
    };

    if (order.status === "verified") {
      return {
        ok: true,
        alreadyVerified: true,
        order,
        planExpiresAt: null,
      };
    }

    if (order.status === "rejected" || order.status === "expired") {
      return {
        ok: false,
        status: 400,
        error: `Cannot verify an order in status "${order.status}".`,
      };
    }

    if (opts.amountPaise !== order.amount_paise) {
      return {
        ok: false,
        status: 400,
        error: `Amount mismatch: expected ${order.amount_paise} paise, got ${opts.amountPaise} paise.`,
      };
    }

    if (lockSnap.exists) {
      const existingLock = lockSnap.data() as { order_id?: string };
      if (existingLock.order_id !== order.order_id) {
        return {
          ok: false,
          status: 409,
          error: "Replay detected: this transaction reference was already used for another order.",
        };
      }
    }

    const userRef = db.collection("users").doc(order.user_id);
    const userSnap = await tx.get(userRef);
    if (!userSnap.exists) {
      return { ok: false, status: 404, error: "User account not found." };
    }

    const ts = nowIso();
    const expiresAt = new Date(Date.now() + PAID_PLAN_DURATION_MS).toISOString();
    const plan = getCreditPlan(order.plan_id);

    tx.set(lockRef, {
      provider: opts.provider,
      order_id: order.order_id,
      user_id: order.user_id,
      amount_paise: opts.amountPaise,
      created_at: ts,
    });

    tx.update(orderRef, {
      status: "verified",
      provider_transaction_id: normalizedRef,
      verified_by: opts.verifiedBy,
      verified_at: ts,
      rejection_reason: null,
      updated_at: ts,
    });

    tx.update(userRef, {
      plan_id: plan.id,
      plan_updated_at: ts,
      plan_expires_at: expiresAt,
      credits_remaining: plan.maxCredits,
      credits_reset_at: ts,
      updated_at: ts,
    });

    return {
      ok: true,
      alreadyVerified: false,
      order: {
        ...order,
        status: "verified",
        provider_transaction_id: normalizedRef,
        verified_by: opts.verifiedBy,
        verified_at: ts,
        rejection_reason: null,
        updated_at: ts,
      },
      planExpiresAt: expiresAt,
    };
  });
}
