# BUILDORA

Buildora AI is a full-stack AI website and application builder powered by Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS, Monaco Editor, esbuild live previews, Firebase Authentication, Cloud Firestore, and multi-provider AI orchestration (Google Gemini Interactions API, OpenAI, and Anthropic Claude).

## Core Stack

- **Frontend**: Next.js 16, React 19, TypeScript, Tailwind CSS v4, Monaco Editor
- **Database & Auth**: Firebase Authentication (Email/Password, Google, GitHub), Cloud Firestore (`firebase-admin` + Web SDK), plus optional PostgreSQL / Supabase project database management
- **AI Orchestration**: Multi-agent system (`Planner`, `Frontend`, `Backend`, `Database`, `Testing`, `Security`) via `@google/genai`, OpenAI, and Anthropic Claude
- **Live Preview & Security**: Virtual-FS `esbuild` bundling for live app previews, static and AI code security scanning, version snapshots, and ZIP export

## Local Setup

1. Copy `.env.example` to `.env.local` and fill in your Firebase, AI provider keys (`GEMINI_API_KEY`, `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`), `JWT_SECRET`, and `ENCRYPTION_KEY`.
2. Install dependencies:

   ```bash
   npm install
   ```

3. Run verification checks:

   ```bash
   npm run typecheck
   npm test
   npm run build
   ```

4. Start the application:

   ```bash
   npm run dev
   # or production mode after build:
   npm run start
   ```
