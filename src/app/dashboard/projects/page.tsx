"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Plus,
  ExternalLink,
  Copy,
  Edit3,
  Trash2,
  Download,
  Rocket,
  FolderOpen,
  Star,
} from "lucide-react";

interface ProjectItem {
  id: string;
  name: string;
  description: string;
  application_type: string;
  framework: string;
  status: string;
  deployment_status: string;
  is_featured_on_home: boolean;
  fileCount: number;
  owner_name: string | null;
  created_at: string;
  updated_at: string;
  last_activity_at: string;
}

export default function MyProjectsPage() {
  const router = useRouter();
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("");

  const loadProjects = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/projects", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setProjects(data.projects ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => {
      if (active) void loadProjects();
    });
    return () => {
      active = false;
    };
  }, [loadProjects]);

  const handleRename = async (p: ProjectItem) => {
    const next = window.prompt("New project name:", p.name);
    if (!next || next.trim() === p.name) return;
    await fetch(`/api/projects/${p.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: next.trim() }),
    });
    await loadProjects();
  };

  const handleToggleFeatured = async (p: ProjectItem) => {
    await fetch(`/api/projects/${p.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isFeaturedOnHome: !p.is_featured_on_home }),
    });
    await loadProjects();
  };

  const handleDuplicate = async (p: ProjectItem) => {
    const res = await fetch(`/api/projects/${p.id}/duplicate`, { method: "POST" });
    if (res.ok) {
      await loadProjects();
    }
  };

  const handleDelete = async (p: ProjectItem) => {
    if (!window.confirm(`Permanently delete project "${p.name}" and all files/versions?`)) {
      return;
    }
    await fetch(`/api/projects/${p.id}`, { method: "DELETE" });
    await loadProjects();
  };

  const visible = projects.filter(
    (p) =>
      p.name.toLowerCase().includes(filter.toLowerCase()) ||
      p.application_type.toLowerCase().includes(filter.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#141414]/15 pb-5">
        <div>
          <p className="font-mono-label text-[10px] tracking-[0.18em] uppercase text-[#6F0D10]">
            / MY PROJECTS · CLOUD FIRESTORE RECORDS
          </p>
          <h1 className="font-display text-4xl font-bold uppercase tracking-tight">
            APPLICATION PORTFOLIO
          </h1>
        </div>

        <div className="flex items-center gap-3">
          <input
            type="text"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Filter projects..."
            className="bg-[#F6F4EF] border border-[#141414]/20 px-3 py-2 text-xs focus:outline-none focus:border-[#6F0D10]"
          />
          <Link
            href="/dashboard/projects/new"
            className="inline-flex items-center gap-2 bg-[#6F0D10] hover:bg-[#891115] text-white px-4 py-2.5 font-mono-label text-xs uppercase tracking-[0.14em]"
          >
            <Plus className="w-4 h-4" />
            New Project
          </Link>
        </div>
      </div>

      {loading ? (
        <p className="text-xs font-mono-label uppercase text-[#5C5953]">Loading projects...</p>
      ) : visible.length === 0 ? (
        <div className="border border-[#141414]/15 bg-[#F6F4EF] p-12 text-center space-y-4">
          <p className="font-display text-2xl uppercase">No Projects Found</p>
          <p className="text-xs text-[#5C5953]">
            Create a project via prompt, GitHub repository import, file upload, or starter template.
          </p>
          <Link
            href="/dashboard/projects/new"
            className="inline-flex items-center gap-2 bg-[#6F0D10] text-white px-5 py-2.5 font-mono-label text-xs uppercase"
          >
            Create Project
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {visible.map((p) => (
            <article
              key={p.id}
              className="bg-[#F6F4EF] border border-[#141414]/15 flex flex-col justify-between p-5 space-y-4"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="font-mono-label text-[10px] uppercase tracking-[0.14em] text-[#6F0D10]">
                      {p.application_type}
                    </span>
                    <h2 className="font-display text-2xl font-bold uppercase tracking-tight">
                      {p.name}
                    </h2>
                  </div>
                  <button
                    onClick={() => void handleToggleFeatured(p)}
                    title={
                      p.is_featured_on_home
                        ? "Featured on Homepage Selected Work"
                        : "Feature on Homepage"
                    }
                    className={`p-1.5 border cursor-pointer ${
                      p.is_featured_on_home
                        ? "bg-[#6F0D10] text-white border-[#6F0D10]"
                        : "border-[#141414]/20 text-[#5C5953]"
                    }`}
                  >
                    <Star className="w-3.5 h-3.5" />
                  </button>
                </div>

                <p className="text-xs text-[#4A4843] line-clamp-2 min-h-[32px]">
                  {p.description || "No description provided."}
                </p>

                <div className="grid grid-cols-2 gap-2 text-[11px] font-mono bg-[#EFECE6] p-3 border border-[#141414]/10">
                  <div>
                    <span className="text-[#76726A] block text-[9px] uppercase">Framework</span>
                    <span>{p.framework}</span>
                  </div>
                  <div>
                    <span className="text-[#76726A] block text-[9px] uppercase">Deployment</span>
                    <span className="uppercase">{p.deployment_status.replace("_", " ")}</span>
                  </div>
                  <div>
                    <span className="text-[#76726A] block text-[9px] uppercase">Owner</span>
                    <span>{p.owner_name || "You"}</span>
                  </div>
                  <div>
                    <span className="text-[#76726A] block text-[9px] uppercase">Files</span>
                    <span>{p.fileCount} files</span>
                  </div>
                  <div>
                    <span className="text-[#76726A] block text-[9px] uppercase">Created</span>
                    <span>{new Date(p.created_at).toLocaleDateString()}</span>
                  </div>
                  <div>
                    <span className="text-[#76726A] block text-[9px] uppercase">Modified</span>
                    <span>{new Date(p.updated_at).toLocaleDateString()}</span>
                  </div>
                </div>
              </div>

              <div className="pt-2 border-t border-[#141414]/10 flex flex-wrap gap-1.5">
                <Link
                  href={`/dashboard/projects/${p.id}/builder`}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 bg-[#0D343E] hover:bg-[#141414] text-white py-2 px-3 font-mono-label text-[10px] uppercase tracking-[0.12em]"
                >
                  <FolderOpen className="w-3.5 h-3.5" />
                  Open
                </Link>
                <button
                  onClick={() => router.push(`/dashboard/projects/${p.id}/builder`)}
                  className="p-2 border border-[#141414]/20 hover:bg-[#141414] hover:text-white cursor-pointer"
                  title="Edit"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => void handleRename(p)}
                  className="p-2 border border-[#141414]/20 hover:bg-[#141414] hover:text-white cursor-pointer"
                  title="Rename"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => void handleDuplicate(p)}
                  className="p-2 border border-[#141414]/20 hover:bg-[#141414] hover:text-white cursor-pointer"
                  title="Duplicate"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
                <a
                  href={`/api/projects/${p.id}/export`}
                  className="p-2 border border-[#141414]/20 hover:bg-[#141414] hover:text-white"
                  title="Export ZIP"
                >
                  <Download className="w-3.5 h-3.5" />
                </a>
                <Link
                  href="/dashboard/deployments"
                  className="p-2 border border-[#141414]/20 hover:bg-[#6F0D10] hover:text-white"
                  title="Deploy"
                >
                  <Rocket className="w-3.5 h-3.5" />
                </Link>
                <button
                  onClick={() => void handleDelete(p)}
                  className="p-2 border border-[#6F0D10]/30 text-[#6F0D10] hover:bg-[#6F0D10] hover:text-white cursor-pointer"
                  title="Delete"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
