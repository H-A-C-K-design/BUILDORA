export interface ProjectFileInput {
  path: string;
  language: string;
  content: string;
}

export interface SecurityFindingDraft {
  severity: "critical" | "high" | "medium" | "low" | "informational";
  confidence: "confirmed" | "suspected";
  category: string;
  title: string;
  description: string;
  filePath: string;
  lineNumber: number | null;
  codeSnippet: string | null;
  remediation: string;
}

interface StaticRule {
  id: string;
  regex: RegExp;
  severity: SecurityFindingDraft["severity"];
  confidence: SecurityFindingDraft["confidence"];
  category: string;
  title: string;
  description: string;
  remediation: string;
  fileFilter?: (path: string) => boolean;
}

const STATIC_RULES: StaticRule[] = [
  {
    id: "hardcoded-gemini-key",
    regex: /AIza[0-9A-Za-z\-_]{30,}/,
    severity: "critical",
    confidence: "confirmed",
    category: "Secret Exposure",
    title: "Hardcoded Google / Gemini API Key Detected",
    description:
      "A Google API key literal matching AIza... is embedded directly in source code.",
    remediation:
      "Move the API key to server-side environment variables (process.env.GEMINI_API_KEY) and rotate the exposed credential immediately.",
  },
  {
    id: "hardcoded-openai-key",
    regex: /sk-(?:proj-)?[A-Za-z0-9\-_]{24,}/,
    severity: "critical",
    confidence: "confirmed",
    category: "Secret Exposure",
    title: "Hardcoded OpenAI Secret Key Detected",
    description:
      "An API secret matching sk-... is committed inside application code.",
    remediation:
      "Remove the secret literal, load it exclusively from server environment variables, and revoke the compromised key.",
  },
  {
    id: "hardcoded-github-token",
    regex: /gh[pousr]_[A-Za-z0-9]{25,}/,
    severity: "critical",
    confidence: "confirmed",
    category: "Secret Exposure",
    title: "Hardcoded GitHub Personal Access Token",
    description: "A GitHub token literal is present in source code.",
    remediation: "Store tokens in encrypted server credentials or environment variables.",
  },
  {
    id: "hardcoded-db-url",
    regex: /postgres(?:ql)?:\/\/[^:\s]+:[^@\s]+@[^\s"'`]+/i,
    severity: "critical",
    confidence: "confirmed",
    category: "Credential Exposure",
    title: "Hardcoded Database Connection String with Password",
    description:
      "A PostgreSQL connection URI containing embedded credentials appears in source code.",
    remediation:
      "Reference process.env.DATABASE_URL on the server only and never include credentials in client bundles.",
  },
  {
    id: "sql-string-interpolation",
    regex: /\.(?:query|execute)\s*\(\s*`[^`]*\$\{[^}]+\}[^`]*`/,
    severity: "high",
    confidence: "confirmed",
    category: "SQL Injection",
    title: "Interpolated SQL Query Detected",
    description:
      "Template literal interpolation inside database query execution can expose SQL injection.",
    remediation:
      "Use parameterized placeholders ($1, $2) with an explicit parameter array instead of string interpolation.",
  },
  {
    id: "unsafe-eval",
    regex: /\b(?:eval|Function)\s*\(/,
    severity: "high",
    confidence: "confirmed",
    category: "Code Injection",
    title: "Dynamic Code Execution (eval / Function)",
    description:
      "Calling eval() or new Function() allows arbitrary JavaScript execution if user data reaches it.",
    remediation:
      "Replace dynamic code evaluation with declarative JSON parsing or explicit dispatch tables.",
  },
  {
    id: "xss-dangerously-set",
    regex: /dangerouslySetInnerHTML\s*=\s*\{\s*\{\s*__html/,
    severity: "high",
    confidence: "confirmed",
    category: "Cross-Site Scripting (XSS)",
    title: "Unescaped HTML Injection via dangerouslySetInnerHTML",
    description:
      "Rendering raw HTML strings with dangerouslySetInnerHTML risks DOM-based XSS if input is not sanitized.",
    remediation:
      "Render structured JSX elements instead, or sanitize HTML strictly with DOMPurify before rendering.",
  },
  {
    id: "tls-disable-verify",
    regex: /rejectUnauthorized\s*:\s*false/,
    severity: "medium",
    confidence: "suspected",
    category: "Transport Security",
    title: "TLS Certificate Verification Disabled",
    description:
      "Setting rejectUnauthorized: false disables certificate verification and may permit MITM attacks outside managed dev tunnels.",
    remediation:
      "Provide the proper CA certificate via ssl.ca in production rather than disabling certificate verification.",
  },
  {
    id: "weak-hash",
    regex: /createHash\s*\(\s*['"](?:md5|sha1)['"]\s*\)/i,
    severity: "medium",
    confidence: "confirmed",
    category: "Cryptography",
    title: "Weak Cryptographic Hash Algorithm (MD5 / SHA-1)",
    description:
      "MD5 and SHA-1 are collision-vulnerable and unsuitable for passwords or integrity signatures.",
    remediation:
      "Use bcrypt/argon2 for password hashing and SHA-256/SHA-512 for digests.",
  },
  {
    id: "wildcard-cors",
    regex: /Access-Control-Allow-Origin['"]?\s*[:=]\s*['"]\*['"]/,
    severity: "low",
    confidence: "suspected",
    category: "Access Control",
    title: "Permissive Wildcard CORS Policy",
    description:
      "Wildcard Access-Control-Allow-Origin: * exposes API responses to any third-party origin.",
    remediation:
      "Restrict CORS allowed origins to trusted application domains.",
  },
  {
    id: "localstorage-jwt",
    regex: /localStorage\.setItem\s*\(\s*['"][^'"]*(?:token|jwt|auth|secret)[^'"]*['"]/i,
    severity: "medium",
    confidence: "suspected",
    category: "Authentication",
    title: "Sensitive Token Stored in Browser localStorage",
    description:
      "Storing authentication tokens in localStorage makes them accessible to any script running on the page.",
    remediation:
      "Store session JWTs inside HttpOnly, SameSite=Lax cookies issued by the server.",
  },
];

const KNOWN_RISKY_PACKAGES: Record<string, { severity: SecurityFindingDraft["severity"]; reason: string }> = {
  "node-serialize": {
    severity: "critical",
    reason: "Known remote code execution vulnerabilities via untrusted deserialization.",
  },
  "lodash": {
    severity: "informational",
    reason: "Ensure lodash >= 4.17.21 to avoid prototype pollution CVEs.",
  },
  "jsonwebtoken": {
    severity: "informational",
    reason: "Ensure explicit algorithm verification (algorithms allowlist) when calling jwt.verify().",
  },
};

/**
 * Redacts literal API keys, tokens, and database connection credentials inside text/code snippets.
 */
export function redactSecretsInText(input: string): string {
  return input
    .replace(/AIza[0-9A-Za-z\-_]{30,}/g, "[REDACTED_GOOGLE_KEY]")
    .replace(/sk-(?:ant|proj)-[A-Za-z0-9\-_]{20,}/g, "[REDACTED_API_KEY]")
    .replace(/sk-[A-Za-z0-9\-_]{24,}/g, "[REDACTED_API_KEY]")
    .replace(/AQ\.[A-Za-z0-9._-]{20,}/g, "[REDACTED_GEMINI_KEY]")
    .replace(/gh[pousr]_[A-Za-z0-9]{25,}/g, "[REDACTED_GITHUB_TOKEN]")
    .replace(
      /(postgres(?:ql)?:\/\/[^:\s"']+:)[^@\s"']+(@)/gi,
      "$1[REDACTED_PASSWORD]$2"
    )
    .replace(/-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g, "[REDACTED_PRIVATE_KEY]");
}

export function runStaticSecurityScan(files: ProjectFileInput[]): SecurityFindingDraft[] {
  const findings: SecurityFindingDraft[] = [];

  for (const file of files) {
    const lines = file.content.split(/\r?\n/);

    // Line-by-line pattern analysis
    lines.forEach((line, index) => {
      for (const rule of STATIC_RULES) {
        if (rule.fileFilter && !rule.fileFilter(file.path)) continue;
        if (rule.regex.test(line)) {
          findings.push({
            severity: rule.severity,
            confidence: rule.confidence,
            category: rule.category,
            title: rule.title,
            description: rule.description,
            filePath: file.path,
            lineNumber: index + 1,
            codeSnippet: redactSecretsInText(line.trim()).slice(0, 180),
            remediation: rule.remediation,
          });
        }
      }
    });

    // Dependency manifest check for package.json
    if (file.path.endsWith("package.json")) {
      try {
        const pkg = JSON.parse(file.content) as {
          dependencies?: Record<string, string>;
          devDependencies?: Record<string, string>;
        };
        const allDeps = { ...(pkg.dependencies ?? {}), ...(pkg.devDependencies ?? {}) };
        for (const [dep, version] of Object.entries(allDeps)) {
          if (KNOWN_RISKY_PACKAGES[dep]) {
            const info = KNOWN_RISKY_PACKAGES[dep];
            findings.push({
              severity: info.severity,
              confidence: "suspected",
              category: "Dependency Audit",
              title: `Dependency Advisory: ${dep} (${version})`,
              description: info.reason,
              filePath: file.path,
              lineNumber: null,
              codeSnippet: `"${dep}": "${version}"`,
              remediation: `Review and pin ${dep} to the latest patched release or replace with a modern alternative.`,
            });
          }
        }
      } catch {
        findings.push({
          severity: "low",
          confidence: "confirmed",
          category: "Configuration",
          title: "Malformed package.json",
          description: "package.json cannot be parsed as valid JSON.",
          filePath: file.path,
          lineNumber: 1,
          codeSnippet: null,
          remediation: "Fix JSON syntax errors in package.json.",
        });
      }
    }
  }

  return findings;
}

export function computeOverallRisk(
  findings: SecurityFindingDraft[]
): "critical" | "high" | "medium" | "low" | "informational" | "clean" {
  const rank = {
    critical: 5,
    high: 4,
    medium: 3,
    low: 2,
    informational: 1,
    clean: 0,
  } as const;
  let maxKey: keyof typeof rank = "clean";
  for (const f of findings) {
    if (rank[f.severity] > rank[maxKey]) {
      maxKey = f.severity;
    }
  }
  return maxKey;
}
