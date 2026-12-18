"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Sparkles,
  Github,
  Upload,
  LayoutTemplate,
  ArrowRight,
  AlertCircle,
} from "lucide-react";
import { STARTER_TEMPLATES } from "@/lib/projects/templates";
import { SELECTABLE_MODEL_OPTIONS } from "@/lib/ai/models";

const APP_TYPES = [
  "Business Website",
  "Portfolio",
  "E-commerce",
  "SaaS Platform",
  "Admin Dashboard",
  "Educational Platform",
  "Cybersecurity Platform",
  "Custom Application",
] as const;

export default function CreateProjectPage() {
  const router = useRouter();
  const [source, setSource] = useState<"prompt" | "github" | "upload" | "template">(
    "prompt"
  );
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [applicationType, setApplicationType] = useState<string>("SaaS Platform");
  const [framework, setFramework] = useState("Next.js (TypeScript)");
  const [preferredModel, setPreferredModel] = useState("gemini-4-hydrogen");
  const [databasePreference, setDatabasePreference] = useState("Firebase Firestore");
  const [authRequired, setAuthRequired] = useState(true);
  const [initialPrompt, setInitialPrompt] = useState("");
  const [githubRepoUrl, setGithubRepoUrl] = useState("");
  const [templateId, setTemplateId] = useState(STARTER_TEMPLATES[0].id);
  const [uploadedFiles, setUploadedFiles] = useState<
    Array<{ path: string; content: string }>
  >([]);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(e.target.files ?? []);
    const parsed: Array<{ path: string; content: string }> = [];
    for (const f of picked) {
      const content = await f.text();
      parsed.push({
        path: f.webkitRelativePath || f.name,
        content: content.slice(0, 350_000),
      });
    }
    setUploadedFiles((prev) => [...prev, ...parsed]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          description,
          applicationType,
          framework,
          preferredModel,
          databasePreference,
          authRequired,
          creationSource: source,
          initialPrompt: source === "prompt" ? initialPrompt : undefined,
          githubRepoUrl: source === "github" ? githubRepoUrl : undefined,
          templateId: source === "template" ? templateId : undefined,
          uploadedFiles: source === "upload" ? uploadedFiles : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error || "Failed to create project");
        return;
      }

      const nextUrl =
        source === "prompt" && initialPrompt.trim()
          ? `/dashboard/projects/${data.project.id}/builder?prompt=${encodeURIComponent(
              initialPrompt.trim()
            )}`
          : `/dashboard/projects/${data.project.id}/builder`;

      router.push(nextUrl);
      router.refresh();
    } catch {
      setError("Network error creating project.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="border-b border-[#141414]/15 pb-5">
        <p className="font-mono-label text-[10px] tracking-[0.18em] uppercase text-[#6F0D10]">
          / CREATE PROJECT MODULE
        </p>
        <h1 className="font-display text-4xl font-bold uppercase tracking-tight">
          INITIALIZE NEW APPLICATION
        </h1>
      </div>

      {/* Source Tabs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { id: "prompt", label: "Natural Prompt", icon: Sparkles },
          { id: "github", label: "GitHub Repo", icon: Github },
          { id: "upload", label: "Upload Files", icon: Upload },
          { id: "template", label: "Starter Template", icon: LayoutTemplate },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = source === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSource(tab.id as typeof source)}
              className={`p-4 border text-left transition-colors cursor-pointer ${
                active
                  ? "bg-[#0D343E] text-white border-[#0D343E]"
                  : "bg-[#F6F4EF] border-[#141414]/15 hover:border-[#6F0D10]"
              }`}
            >
              <Icon className="w-4 h-4 mb-2" />
              <p className="font-mono-label text-[11px] uppercase tracking-[0.12em]">
                {tab.label}
              </p>
            </button>
          );
        })}
      </div>

      {error && (
        <div className="p-4 border border-[#6F0D10] bg-[#6F0D10]/10 text-xs text-[#6F0D10] flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="bg-[#F6F4EF] border border-[#141414]/15 p-6 md:p-8 space-y-6"
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="space-y-1.5">
            <label className="block font-mono-label text-[10px] uppercase tracking-[0.14em]">
              Project Name *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Sentinel Security Console"
              className="w-full bg-white border border-[#141414]/20 px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#6F0D10]"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block font-mono-label text-[10px] uppercase tracking-[0.14em]">
              Application Type
            </label>
            <select
              value={applicationType}
              onChange={(e) => setApplicationType(e.target.value)}
              className="w-full bg-white border border-[#141414]/20 px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#6F0D10]"
            >
              {APP_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="block font-mono-label text-[10px] uppercase tracking-[0.14em]">
            Project Description
          </label>
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Brief technical overview of the application..."
            className="w-full bg-white border border-[#141414]/20 px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#6F0D10]"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="space-y-1.5">
            <label className="block font-mono-label text-[10px] uppercase tracking-[0.14em]">
              Preferred Framework
            </label>
            <select
              value={framework}
              onChange={(e) => setFramework(e.target.value)}
              className="w-full bg-white border border-[#141414]/20 px-3 py-2.5 text-xs"
            >
              <option>Next.js (TypeScript)</option>
              <option>React + TypeScript</option>
              <option>HTML / CSS / JS</option>
              <option>Python FastAPI + React</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="block font-mono-label text-[10px] uppercase tracking-[0.14em]">
              Preferred AI Model
            </label>
            <select
              value={preferredModel}
              onChange={(e) => setPreferredModel(e.target.value)}
              className="w-full bg-white border border-[#141414]/20 px-3 py-2.5 text-xs font-mono"
            >
              {SELECTABLE_MODEL_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="block font-mono-label text-[10px] uppercase tracking-[0.14em]">
              Database Preference
            </label>
            <select
              value={databasePreference}
              onChange={(e) => setDatabasePreference(e.target.value)}
              className="w-full bg-white border border-[#141414]/20 px-3 py-2.5 text-xs"
            >
              <option>Firebase Firestore</option>
              <option>PostgreSQL</option>
              <option>Supabase</option>
              <option>None (Frontend Only)</option>
            </select>
          </div>
        </div>

        <label className="flex items-center gap-2.5 text-xs cursor-pointer">
          <input
            type="checkbox"
            checked={authRequired}
            onChange={(e) => setAuthRequired(e.target.checked)}
            className="w-4 h-4 accent-[#6F0D10]"
          />
          <span>Include user authentication, session protection, and role-based access control</span>
        </label>

        {/* Source-specific fields */}
        {source === "prompt" && (
          <div className="space-y-1.5 pt-2 border-t border-[#141414]/10">
            <label className="block font-mono-label text-[10px] uppercase tracking-[0.14em] text-[#6F0D10]">
              Initial Natural-Language Build Prompt
            </label>
            <textarea
              rows={4}
              value={initialPrompt}
              onChange={(e) => setInitialPrompt(e.target.value)}
              placeholder="e.g. Create a cybersecurity dashboard with login, registration, user management and a database."
              className="w-full bg-white border border-[#141414]/20 p-3.5 text-sm focus:outline-none focus:border-[#6F0D10]"
            />
          </div>
        )}

        {source === "github" && (
          <div className="space-y-1.5 pt-2 border-t border-[#141414]/10">
            <label className="block font-mono-label text-[10px] uppercase tracking-[0.14em] text-[#6F0D10]">
              GitHub Repository URL
            </label>
            <input
              type="url"
              required
              value={githubRepoUrl}
              onChange={(e) => setGithubRepoUrl(e.target.value)}
              placeholder="https://github.com/owner/repository"
              className="w-full bg-white border border-[#141414]/20 px-3.5 py-2.5 text-sm font-mono focus:outline-none focus:border-[#6F0D10]"
            />
          </div>
        )}

        {source === "upload" && (
          <div className="space-y-2 pt-2 border-t border-[#141414]/10">
            <label className="block font-mono-label text-[10px] uppercase tracking-[0.14em] text-[#6F0D10]">
              Upload Project Source Files
            </label>
            <input
              type="file"
              multiple
              onChange={(e) => void handleFileUpload(e)}
              className="block w-full text-xs border border-dashed border-[#141414]/30 bg-white p-4 cursor-pointer"
            />
            {uploadedFiles.length > 0 && (
              <p className="text-xs font-mono text-[#0D343E]">
                Staged {uploadedFiles.length} file(s): {uploadedFiles.map((f) => f.path).join(", ")}
              </p>
            )}
          </div>
        )}

        {source === "template" && (
          <div className="space-y-2 pt-2 border-t border-[#141414]/10">
            <label className="block font-mono-label text-[10px] uppercase tracking-[0.14em] text-[#6F0D10]">
              Select Starter Architecture
            </label>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {STARTER_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => setTemplateId(tpl.id)}
                  className={`p-3.5 border text-left cursor-pointer ${
                    templateId === tpl.id
                      ? "bg-[#0D343E] text-white border-[#0D343E]"
                      : "bg-white border-[#141414]/15"
                  }`}
                >
                  <p className="font-semibold text-xs">{tpl.name}</p>
                  <p className="text-[11px] opacity-75 mt-1">{tpl.description}</p>
                </button>
              ))}
            </div>
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="w-full md:w-auto bg-[#6F0D10] hover:bg-[#891115] disabled:opacity-50 text-white px-7 py-3.5 font-mono-label text-xs uppercase tracking-[0.16em] inline-flex items-center justify-center gap-3 cursor-pointer"
        >
          <span>{submitting ? "CREATING IN FIRESTORE..." : "CREATE PROJECT & LAUNCH WORKSPACE"}</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
}
