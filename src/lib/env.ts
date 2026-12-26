export interface EnvHealth {
  firebaseClientConfigured: boolean;
  firebaseAdminConfigured: boolean;
  databaseConfigured: boolean;
  postgresConfigured: boolean;
  geminiConfigured: boolean;
  opencodeConfigured: boolean;
  openaiConfigured: boolean;
  anthropicConfigured: boolean;
  githubConfigured: boolean;
  vercelConfigured: boolean;
  jwtConfigured: boolean;
  missingRequired: string[];
  missingOptional: string[];
}

export function isFirebaseClientConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_FIREBASE_API_KEY?.trim() &&
      process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID?.trim()
  );
}

export function isFirebaseAdminConfigured(): boolean {
  const hasJson = Boolean(process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim());
  const hasFields = Boolean(
    (process.env.FIREBASE_PROJECT_ID?.trim() ||
      process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID?.trim()) &&
      process.env.FIREBASE_CLIENT_EMAIL?.trim() &&
      process.env.FIREBASE_PRIVATE_KEY?.trim()
  );
  const hasAdcPath = Boolean(process.env.GOOGLE_APPLICATION_CREDENTIALS?.trim());
  return hasJson || hasFields || hasAdcPath;
}

export function getEnvHealth(): EnvHealth {
  const firebaseClientConfigured = isFirebaseClientConfigured();
  const firebaseAdminConfigured = isFirebaseAdminConfigured();
  const databaseConfigured = firebaseAdminConfigured;
  const postgresConfigured = Boolean(process.env.DATABASE_URL?.trim());
  const geminiConfigured = Boolean(
    process.env.GEMINI_API_KEY?.trim() || process.env.GOOGLE_API_KEY?.trim()
  );
  const opencodeConfigured = Boolean(
    process.env.OPENCODE_API_KEY?.trim() || process.env.OPENCODE_ZEN_API_KEY?.trim()
  );
  const openaiConfigured = Boolean(process.env.OPENAI_API_KEY?.trim());
  const anthropicConfigured = Boolean(process.env.ANTHROPIC_API_KEY?.trim());
  const githubConfigured = Boolean(process.env.GITHUB_TOKEN?.trim());
  const vercelConfigured = Boolean(
    process.env.BUILDORA_VERCEL_TOKEN?.trim() || process.env.VERCEL_TOKEN?.trim()
  );
  const jwtConfigured = Boolean(process.env.JWT_SECRET?.trim());

  const missingRequired: string[] = [];
  if (!firebaseClientConfigured) {
    missingRequired.push("NEXT_PUBLIC_FIREBASE_API_KEY", "NEXT_PUBLIC_FIREBASE_PROJECT_ID");
  }
  if (!firebaseAdminConfigured) {
    missingRequired.push(
      "FIREBASE_SERVICE_ACCOUNT_JSON (or FIREBASE_CLIENT_EMAIL + FIREBASE_PRIVATE_KEY)"
    );
  }
  if (!geminiConfigured) {
    missingRequired.push("GEMINI_API_KEY");
  }

  const missingOptional: string[] = [];
  if (!jwtConfigured) missingOptional.push("JWT_SECRET");
  if (!githubConfigured) missingOptional.push("GITHUB_TOKEN");
  if (!vercelConfigured) missingOptional.push("BUILDORA_VERCEL_TOKEN");
  if (!postgresConfigured) missingOptional.push("DATABASE_URL");

  return {
    firebaseClientConfigured,
    firebaseAdminConfigured,
    databaseConfigured,
    postgresConfigured,
    geminiConfigured,
    opencodeConfigured,
    openaiConfigured,
    anthropicConfigured,
    githubConfigured,
    vercelConfigured,
    jwtConfigured,
    missingRequired,
    missingOptional,
  };
}
