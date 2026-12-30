import { z } from "zod";
import { requireAuthenticatedUser } from "@/lib/auth/session";
import { getAdminDb } from "@/lib/firebase/admin";
import { getOwnedProject, listProjectFiles } from "@/lib/db/firestore-store";
import { handleApiError, jsonError, jsonOk } from "@/lib/api/responses";
import { executeProjectSecurityScan } from "@/lib/ai/agents";
import { sanitizeDownloadFilename } from "@/lib/security/paths";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { formatCreditExhaustedMessage } from "@/lib/credits";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const runScanSchema = z.object({
  retestOfScanId: z.string().min(1).optional(),
  useAiReview: z.boolean().default(true),
});

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuthenticatedUser();
    const { id: projectId } = await context.params;
    const { searchParams } = new URL(req.url);
    const format = searchParams.get("format");

    const project = await getOwnedProject(projectId, user.id);
    if (!project) return jsonError("Project not found", 404);

    const db = getAdminDb();
    const [scansSnap, findingsSnap] = await Promise.all([
      db.collection("security_scans").where("project_id", "==", projectId).get(),
      db.collection("security_findings").where("project_id", "==", projectId).get(),
    ]);

    const scans = scansSnap.docs
      .map((d) => ({
        id: d.id,
        ...(d.data() as {
          user_id: string;
          status: string;
          overall_risk: string;
          summary: string;
          files_scanned: number;
          confirmed_count: number;
          suspected_count: number;
          retest_of_scan_id: string | null;
          created_at: string;
          completed_at: string | null;
        }),
      }))
      .filter((s) => s.user_id === user.id)
      .sort((a, b) => (b.created_at || "").localeCompare(a.created_at || ""))
      .slice(0, 15);

    const findings = findingsSnap.docs
      .map((d) => ({
        id: d.id,
        ...(d.data() as {
          scan_id: string;
          user_id: string;
          severity: string;
          confidence: string;
          category: string;
          title: string;
          description: string;
          file_path: string;
          line_number: number | null;
          code_snippet: string | null;
          remediation: string;
          status: string;
          created_at: string;
        }),
      }))
      .filter((f) => f.user_id === user.id)
      .sort((a, b) => (b.created_at || "").localeCompare(a.created_at || ""))
      .slice(0, 100);

    if (format === "report") {
      const latest = scans[0];
      const latestFindings = latest
        ? findings.filter((f) => f.scan_id === latest.id)
        : [];
      const mdLines = [
        `# Buildora Security Assessment Report — ${project.name}`,
        `Generated: ${new Date().toISOString()}`,
        latest
          ? `Latest Scan ID: ${latest.id} | Overall Risk: ${latest.overall_risk.toUpperCase()} | Files Scanned: ${latest.files_scanned}`
          : "No security scans executed yet.",
        "",
        `## Summary`,
        latest?.summary ?? "Run a scan to inspect findings.",
        "",
        `## Findings (${latestFindings.length})`,
        ...latestFindings.map(
          (f, idx) =>
            `### ${idx + 1}. [${f.severity.toUpperCase()} | ${f.confidence.toUpperCase()}] ${f.title}\n` +
            `- **Category:** ${f.category}\n` +
            `- **Location:** \`${f.file_path}${f.line_number ? `:${f.line_number}` : ""}\`\n` +
            `- **Status:** ${f.status}\n` +
            `- **Description:** ${f.description}\n` +
            `- **Remediation:** ${f.remediation}\n`
        ),
      ];

      return new Response(mdLines.join("\n"), {
        status: 200,
        headers: {
          "Content-Type": "text/markdown; charset=utf-8",
          "Content-Disposition": `attachment; filename="${sanitizeDownloadFilename(project.slug)}-security-report.md"`,
        },
      });
    }

    return jsonOk({ scans, findings });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuthenticatedUser();
    const { id: projectId } = await context.params;
    const body = runScanSchema.parse(await req.json().catch(() => ({})));

    const rl = checkRateLimit({ key: `security_scan:${user.id}`, limit: 15, windowMs: 300_000 });
    if (!rl.allowed) {
      return jsonError("Rate limit exceeded for security scans. Please wait before retrying.", 429);
    }

    const project = await getOwnedProject(projectId, user.id);
    if (!project) return jsonError("Project not found", 404);
    if (body.useAiReview && user.creditsRemaining <= 0) {
      const creditsUsed = Math.max(0, user.maxCredits - user.creditsRemaining);
      return jsonError(
        `${formatCreditExhaustedMessage({
          planId: user.planId,
          creditsUsed,
          maxCredits: user.maxCredits,
          nextResetAt: user.nextCreditResetAt,
        })} You can still run static-only checks for free.`,
        402
      );
    }

    const files = await listProjectFiles(projectId, user.id);
    const scanResult = await executeProjectSecurityScan({
      userId: user.id,
      projectId,
      files: files.map((f) => ({ path: f.path, language: f.language, content: f.content })),
      requestedModel: project.preferred_model,
      retestOfScanId: body.retestOfScanId ?? null,
      useAiReview: body.useAiReview,
    });

    return jsonOk({ scan: scanResult }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
