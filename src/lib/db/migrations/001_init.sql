-- Buildora AI Initial PostgreSQL / Supabase Migration
-- Creates all 14 core tables + password reset tokens, indexes, triggers, and RLS policies.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. users
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  credits_remaining INTEGER NOT NULL DEFAULT 8,
  credits_used INTEGER NOT NULL DEFAULT 0,
  credits_reset_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  email_verified BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. profiles
CREATE TABLE IF NOT EXISTS profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  avatar_url TEXT,
  company TEXT,
  bio TEXT,
  preferred_model TEXT NOT NULL DEFAULT 'gemini-4-hydrogen',
  theme_preference TEXT NOT NULL DEFAULT 'editorial',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Password recovery tokens
CREATE TABLE IF NOT EXISTS password_reset_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. projects
CREATE TABLE IF NOT EXISTS projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  slug TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  application_type TEXT NOT NULL DEFAULT 'Custom Application',
  framework TEXT NOT NULL DEFAULT 'Next.js (TypeScript)',
  preferred_model TEXT NOT NULL DEFAULT 'gemini-4-hydrogen',
  database_preference TEXT NOT NULL DEFAULT 'PostgreSQL',
  auth_required BOOLEAN NOT NULL DEFAULT TRUE,
  creation_source TEXT NOT NULL DEFAULT 'prompt' CHECK (creation_source IN ('prompt', 'github', 'upload', 'template')),
  source_repo_url TEXT,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'building', 'ready', 'deployed', 'error')),
  deployment_status TEXT NOT NULL DEFAULT 'not_deployed' CHECK (deployment_status IN ('not_deployed', 'building', 'live', 'failed', 'rolled_back')),
  preview_url TEXT,
  production_url TEXT,
  is_featured_on_home BOOLEAN NOT NULL DEFAULT TRUE,
  last_activity_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, slug)
);

CREATE INDEX IF NOT EXISTS idx_projects_user_id ON projects(user_id);
CREATE INDEX IF NOT EXISTS idx_projects_last_activity ON projects(last_activity_at DESC);

-- 4. project_files
CREATE TABLE IF NOT EXISTS project_files (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  path TEXT NOT NULL,
  language TEXT NOT NULL DEFAULT 'plaintext',
  content TEXT NOT NULL DEFAULT '',
  size_bytes INTEGER NOT NULL DEFAULT 0,
  is_binary BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (project_id, path)
);

CREATE INDEX IF NOT EXISTS idx_project_files_project_id ON project_files(project_id);

-- 5. project_versions
CREATE TABLE IF NOT EXISTS project_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  version_number INTEGER NOT NULL,
  label TEXT NOT NULL,
  commit_message TEXT NOT NULL DEFAULT '',
  snapshot_type TEXT NOT NULL DEFAULT 'manual' CHECK (snapshot_type IN ('auto', 'manual', 'restore')),
  files_snapshot JSONB NOT NULL DEFAULT '[]'::jsonb,
  file_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (project_id, version_number)
);

CREATE INDEX IF NOT EXISTS idx_project_versions_project_id ON project_versions(project_id, version_number DESC);

-- 6. conversations
CREATE TABLE IF NOT EXISTS conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL DEFAULT 'Workspace Conversation',
  last_interaction_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_conversations_project_id ON conversations(project_id);

-- 7. messages
CREATE TABLE IF NOT EXISTS messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant', 'system')),
  content TEXT NOT NULL,
  attachments JSONB NOT NULL DEFAULT '[]'::jsonb,
  agent_steps JSONB NOT NULL DEFAULT '[]'::jsonb,
  model_used TEXT,
  tokens_used INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_messages_conversation_id ON messages(conversation_id, created_at ASC);

-- 8. agent_tasks
CREATE TABLE IF NOT EXISTS agent_tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  conversation_id UUID REFERENCES conversations(id) ON DELETE SET NULL,
  agent_name TEXT NOT NULL CHECK (agent_name IN ('Planner', 'Frontend', 'Backend', 'Database', 'Testing', 'Security')),
  status TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'running', 'completed', 'failed')),
  summary TEXT NOT NULL DEFAULT '',
  output JSONB NOT NULL DEFAULT '{}'::jsonb,
  error_message TEXT,
  duration_ms INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_agent_tasks_project_id ON agent_tasks(project_id, created_at DESC);

-- 9. database_connections
CREATE TABLE IF NOT EXISTS database_connections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  provider TEXT NOT NULL DEFAULT 'postgresql' CHECK (provider IN ('postgresql', 'supabase')),
  encrypted_connection_url TEXT NOT NULL,
  host TEXT NOT NULL DEFAULT '',
  database_name TEXT NOT NULL DEFAULT '',
  ssl_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  status TEXT NOT NULL DEFAULT 'disconnected' CHECK (status IN ('connected', 'disconnected', 'error')),
  last_checked_at TIMESTAMPTZ,
  proposed_migrations JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_db_connections_project_id ON database_connections(project_id);

-- 10. deployments
CREATE TABLE IF NOT EXISTS deployments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  provider TEXT NOT NULL DEFAULT 'vercel' CHECK (provider IN ('vercel', 'github', 'local-sandbox', 'container')),
  environment TEXT NOT NULL DEFAULT 'preview' CHECK (environment IN ('preview', 'production')),
  status TEXT NOT NULL DEFAULT 'pending_approval' CHECK (status IN ('pending_approval', 'building', 'live', 'failed', 'rolled_back')),
  approved_by_user BOOLEAN NOT NULL DEFAULT FALSE,
  approved_at TIMESTAMPTZ,
  deployment_url TEXT,
  external_id TEXT,
  commit_sha TEXT,
  build_logs TEXT NOT NULL DEFAULT '',
  env_var_keys JSONB NOT NULL DEFAULT '[]'::jsonb,
  encrypted_env_vars TEXT,
  version_id UUID REFERENCES project_versions(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_deployments_project_id ON deployments(project_id, created_at DESC);

-- 11. security_scans
CREATE TABLE IF NOT EXISTS security_scans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'running' CHECK (status IN ('running', 'completed', 'failed')),
  overall_risk TEXT NOT NULL DEFAULT 'clean' CHECK (overall_risk IN ('critical', 'high', 'medium', 'low', 'informational', 'clean')),
  summary TEXT NOT NULL DEFAULT '',
  files_scanned INTEGER NOT NULL DEFAULT 0,
  confirmed_count INTEGER NOT NULL DEFAULT 0,
  suspected_count INTEGER NOT NULL DEFAULT 0,
  retest_of_scan_id UUID REFERENCES security_scans(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_security_scans_project_id ON security_scans(project_id, created_at DESC);

-- 12. security_findings
CREATE TABLE IF NOT EXISTS security_findings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  scan_id UUID NOT NULL REFERENCES security_scans(id) ON DELETE CASCADE,
  project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  severity TEXT NOT NULL CHECK (severity IN ('critical', 'high', 'medium', 'low', 'informational')),
  confidence TEXT NOT NULL CHECK (confidence IN ('confirmed', 'suspected')),
  category TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  file_path TEXT NOT NULL,
  line_number INTEGER,
  code_snippet TEXT,
  remediation TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'fixed', 'retested_clean')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_security_findings_scan_id ON security_findings(scan_id);

-- 13. integrations
CREATE TABLE IF NOT EXISTS integrations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  provider TEXT NOT NULL CHECK (provider IN ('gemini', 'openai', 'anthropic', 'github', 'vercel', 'supabase', 'docker')),
  status TEXT NOT NULL DEFAULT 'disconnected' CHECK (status IN ('connected', 'disconnected', 'error')),
  account_label TEXT,
  encrypted_credentials TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  last_verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, provider)
);

-- 14. usage_records
CREATE TABLE IF NOT EXISTS usage_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  project_id UUID REFERENCES projects(id) ON DELETE SET NULL,
  action_type TEXT NOT NULL,
  model TEXT NOT NULL,
  prompt_tokens INTEGER NOT NULL DEFAULT 0,
  completion_tokens INTEGER NOT NULL DEFAULT 0,
  total_tokens INTEGER NOT NULL DEFAULT 0,
  credits_delta INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_usage_records_user_id ON usage_records(user_id, created_at DESC);

-- Updated-at trigger helper
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DO $$
DECLARE
  t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY['users', 'profiles', 'projects', 'project_files', 'conversations', 'database_connections', 'deployments', 'integrations']
  LOOP
    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_' || t || '_updated_at') THEN
      EXECUTE format('CREATE TRIGGER trg_%I_updated_at BEFORE UPDATE ON %I FOR EACH ROW EXECUTE FUNCTION set_updated_at()', t, t);
    END IF;
  END LOOP;
END;
$$;

-- Row-Level Security Policies (enforced whenever app.current_user_id is set on session)
ALTER TABLE projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE project_files ENABLE ROW LEVEL SECURITY;
ALTER TABLE project_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE agent_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE database_connections ENABLE ROW LEVEL SECURITY;
ALTER TABLE deployments ENABLE ROW LEVEL SECURITY;
ALTER TABLE security_scans ENABLE ROW LEVEL SECURITY;
ALTER TABLE security_findings ENABLE ROW LEVEL SECURITY;
ALTER TABLE integrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE usage_records ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'projects_owner_policy') THEN
    CREATE POLICY projects_owner_policy ON projects
      USING (current_setting('app.current_user_id', true) IS NULL OR current_setting('app.current_user_id', true) = '' OR user_id::text = current_setting('app.current_user_id', true));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'project_files_owner_policy') THEN
    CREATE POLICY project_files_owner_policy ON project_files
      USING (current_setting('app.current_user_id', true) IS NULL OR current_setting('app.current_user_id', true) = '' OR EXISTS (
        SELECT 1 FROM projects p WHERE p.id = project_files.project_id AND p.user_id::text = current_setting('app.current_user_id', true)
      ));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'project_versions_owner_policy') THEN
    CREATE POLICY project_versions_owner_policy ON project_versions
      USING (current_setting('app.current_user_id', true) IS NULL OR current_setting('app.current_user_id', true) = '' OR user_id::text = current_setting('app.current_user_id', true));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'conversations_owner_policy') THEN
    CREATE POLICY conversations_owner_policy ON conversations
      USING (current_setting('app.current_user_id', true) IS NULL OR current_setting('app.current_user_id', true) = '' OR user_id::text = current_setting('app.current_user_id', true));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'messages_owner_policy') THEN
    CREATE POLICY messages_owner_policy ON messages
      USING (current_setting('app.current_user_id', true) IS NULL OR current_setting('app.current_user_id', true) = '' OR EXISTS (
        SELECT 1 FROM conversations c WHERE c.id = messages.conversation_id AND c.user_id::text = current_setting('app.current_user_id', true)
      ));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'agent_tasks_owner_policy') THEN
    CREATE POLICY agent_tasks_owner_policy ON agent_tasks
      USING (current_setting('app.current_user_id', true) IS NULL OR current_setting('app.current_user_id', true) = '' OR EXISTS (
        SELECT 1 FROM projects p WHERE p.id = agent_tasks.project_id AND p.user_id::text = current_setting('app.current_user_id', true)
      ));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'db_connections_owner_policy') THEN
    CREATE POLICY db_connections_owner_policy ON database_connections
      USING (current_setting('app.current_user_id', true) IS NULL OR current_setting('app.current_user_id', true) = '' OR user_id::text = current_setting('app.current_user_id', true));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'deployments_owner_policy') THEN
    CREATE POLICY deployments_owner_policy ON deployments
      USING (current_setting('app.current_user_id', true) IS NULL OR current_setting('app.current_user_id', true) = '' OR user_id::text = current_setting('app.current_user_id', true));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'security_scans_owner_policy') THEN
    CREATE POLICY security_scans_owner_policy ON security_scans
      USING (current_setting('app.current_user_id', true) IS NULL OR current_setting('app.current_user_id', true) = '' OR user_id::text = current_setting('app.current_user_id', true));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'security_findings_owner_policy') THEN
    CREATE POLICY security_findings_owner_policy ON security_findings
      USING (current_setting('app.current_user_id', true) IS NULL OR current_setting('app.current_user_id', true) = '' OR EXISTS (
        SELECT 1 FROM projects p WHERE p.id = security_findings.project_id AND p.user_id::text = current_setting('app.current_user_id', true)
      ));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'integrations_owner_policy') THEN
    CREATE POLICY integrations_owner_policy ON integrations
      USING (current_setting('app.current_user_id', true) IS NULL OR current_setting('app.current_user_id', true) = '' OR user_id::text = current_setting('app.current_user_id', true));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'usage_records_owner_policy') THEN
    CREATE POLICY usage_records_owner_policy ON usage_records
      USING (current_setting('app.current_user_id', true) IS NULL OR current_setting('app.current_user_id', true) = '' OR user_id::text = current_setting('app.current_user_id', true));
  END IF;
END;
$$;
