const CONTROL_OR_INVALID_PATH_RE = /[\u0000-\u001f\u007f\\:]|^[A-Za-z]:/;

/**
 * Normalizes and validates a relative workspace/archive file path against traversal (..),
 * backslashes, control chars, null bytes, and drive-letter prefixes.
 */
export function sanitizeRelativeProjectPath(rawPath: string): string {
  const trimmed = rawPath.trim().replace(/^\/+/, "");
  if (!trimmed || trimmed.length > 260) {
    throw new Error("Invalid file path length.");
  }
  if (CONTROL_OR_INVALID_PATH_RE.test(trimmed)) {
    throw new Error("Invalid characters in file path.");
  }
  const segments = trimmed.split("/");
  if (segments.some((seg) => !seg || seg === "." || seg === "..")) {
    throw new Error("Path traversal segments are not allowed.");
  }
  return segments.join("/");
}

/**
 * Parses and strictly validates a GitHub repository URL (`https://github.com/<owner>/<repo>`).
 */
export function validateGithubRepoUrl(rawUrl: string): { owner: string; repo: string } {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new Error("Invalid GitHub repository URL. Expected https://github.com/owner/repo");
  }

  if (parsed.protocol !== "https:" || parsed.hostname.toLowerCase() !== "github.com") {
    throw new Error("Only https://github.com repository URLs are permitted.");
  }

  const parts = parsed.pathname.replace(/^\/+|\/+$/g, "").split("/").filter(Boolean);
  if (parts.length < 2) {
    throw new Error("Invalid GitHub repository URL. Expected https://github.com/owner/repo");
  }

  const owner = parts[0];
  const repo = parts[1].replace(/\.git$/i, "");
  const slugSegmentRe = /^[A-Za-z0-9_.-]{1,100}$/;
  if (!slugSegmentRe.test(owner) || !slugSegmentRe.test(repo) || owner === ".." || repo === "..") {
    throw new Error("GitHub owner or repository name contains invalid characters.");
  }

  return { owner, repo };
}

/**
 * Restricts download slugs used inside Content-Disposition filenames to safe ASCII characters.
 */
export function sanitizeDownloadFilename(slug: string, fallback = "project"): string {
  const clean = slug.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 80);
  return clean || fallback;
}
