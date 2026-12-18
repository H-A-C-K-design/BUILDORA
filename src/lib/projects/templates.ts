import type { ProjectFileInput } from "@/lib/security/scanner";

export interface StarterTemplateDefinition {
  id: string;
  name: string;
  applicationType: string;
  framework: string;
  description: string;
  files: ProjectFileInput[];
}

export const STARTER_TEMPLATES: StarterTemplateDefinition[] = [
  {
    id: "cybersecurity-soc",
    name: "Cybersecurity SOC Platform",
    applicationType: "Cybersecurity Platform",
    framework: "Next.js (TypeScript)",
    description:
      "Security operations dashboard with threat telemetry, identity review, and audit logs.",
    files: [
      {
        path: "src/App.tsx",
        language: "typescript",
        content: `import React, { useState } from "react";
import { Shield, AlertTriangle, Lock, Activity, CheckCircle2 } from "lucide-react";

interface AlertItem {
  id: string;
  service: string;
  severity: "Critical" | "High" | "Medium";
  status: "Open" | "Mitigated";
  detail: string;
}

const INITIAL_ALERTS: AlertItem[] = [
  { id: "AL-104", service: "Auth Gateway", severity: "High", status: "Open", detail: "Elevated token refresh rate from edge subnet" },
  { id: "AL-103", service: "Postgres Cluster", severity: "Medium", status: "Open", detail: "Unindexed sequential scan on audit_events" },
  { id: "AL-102", service: "API Ingress", severity: "Critical", status: "Mitigated", detail: "Blocked malformed payload spike on /v1/webhook" },
];

export default function App() {
  const [alerts, setAlerts] = useState<AlertItem[]>(INITIAL_ALERTS);
  const [filter, setFilter] = useState<string>("All");

  const toggleMitigate = (id: string) => {
    setAlerts((prev) =>
      prev.map((item) =>
        item.id === id
          ? { ...item, status: item.status === "Open" ? "Mitigated" : "Open" }
          : item
      )
    );
  };

  const visible = alerts.filter((a) => filter === "All" || a.severity === filter);

  return (
    <div className="min-h-screen bg-[#0D1318] text-[#EFECE6] p-6 md:p-10 font-sans">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-white/15 pb-6 mb-8">
        <div className="flex items-center gap-3">
          <Shield className="w-7 h-7 text-[#E04F54]" />
          <div>
            <h1 className="text-xl font-bold tracking-wider uppercase">Aegis SOC Console</h1>
            <p className="text-xs text-white/60">Zero-Trust Threat Monitoring &amp; Access Control</p>
          </div>
        </div>
        <div className="flex gap-2">
          {["All", "Critical", "High", "Medium"].map((tab) => (
            <button
              key={tab}
              onClick={() => setFilter(tab)}
              className={\`px-3 py-1.5 text-xs uppercase tracking-wider border transition \${filter === tab ? "bg-[#6F0D10] border-[#6F0D10]" : "border-white/20 hover:bg-white/10"}\`}
            >
              {tab}
            </button>
          ))}
        </div>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
        <div className="p-5 bg-[#121C24] border border-white/10">
          <div className="flex items-center justify-between text-white/60 text-xs uppercase mb-2">
            <span>Open Alerts</span>
            <AlertTriangle className="w-4 h-4 text-amber-400" />
          </div>
          <p className="text-3xl font-bold">{alerts.filter((a) => a.status === "Open").length}</p>
        </div>
        <div className="p-5 bg-[#121C24] border border-white/10">
          <div className="flex items-center justify-between text-white/60 text-xs uppercase mb-2">
            <span>Mitigated Incidents</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          </div>
          <p className="text-3xl font-bold">{alerts.filter((a) => a.status === "Mitigated").length}</p>
        </div>
        <div className="p-5 bg-[#121C24] border border-white/10">
          <div className="flex items-center justify-between text-white/60 text-xs uppercase mb-2">
            <span>TLS &amp; RLS Posture</span>
            <Lock className="w-4 h-4 text-sky-400" />
          </div>
          <p className="text-3xl font-bold">Enforced</p>
        </div>
      </div>

      <section className="bg-[#121C24] border border-white/10">
        <div className="px-5 py-4 border-b border-white/10 flex items-center gap-2 text-xs uppercase tracking-wider text-white/75">
          <Activity className="w-4 h-4" />
          <span>Active Incident Queue</span>
        </div>
        <div className="divide-y divide-white/10">
          {visible.map((alert) => (
            <div key={alert.id} className="p-5 flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-3">
                  <span className="text-xs font-mono text-white/50">{alert.id}</span>
                  <span className="font-semibold">{alert.service}</span>
                  <span className="text-[11px] px-2 py-0.5 bg-[#6F0D10]/40 border border-[#6F0D10]">{alert.severity}</span>
                </div>
                <p className="text-sm text-white/70 mt-1">{alert.detail}</p>
              </div>
              <button
                onClick={() => toggleMitigate(alert.id)}
                className="px-4 py-2 text-xs uppercase tracking-wider border border-white/25 hover:bg-white hover:text-[#141414] transition"
              >
                {alert.status === "Open" ? "Mark Mitigated" : "Reopen"}
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
`,
      },
      {
        path: "db/schema.sql",
        language: "sql",
        content: `CREATE TABLE IF NOT EXISTS security_incidents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  service TEXT NOT NULL,
  severity TEXT NOT NULL CHECK (severity IN ('Critical', 'High', 'Medium', 'Low')),
  status TEXT NOT NULL DEFAULT 'Open',
  detail TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);`,
      },
    ],
  },
  {
    id: "saas-workspace",
    name: "SaaS Analytics & Workspace",
    applicationType: "SaaS Platform",
    framework: "Next.js (TypeScript)",
    description:
      "Multi-tenant SaaS application shell with billing tiers, team management, and metrics.",
    files: [
      {
        path: "src/App.tsx",
        language: "typescript",
        content: `import React, { useState } from "react";
import { Layers, Users, ArrowUpRight } from "lucide-react";

export default function App() {
  const [plan, setPlan] = useState<"Starter" | "Pro" | "Enterprise">("Pro");

  return (
    <div className="min-h-screen bg-[#EFECE6] text-[#141414] p-6 md:p-12">
      <div className="max-w-5xl mx-auto">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#141414]/15 pb-6 mb-8">
          <div className="flex items-center gap-3">
            <Layers className="w-6 h-6 text-[#6F0D10]" />
            <h1 className="text-2xl font-bold uppercase tracking-tight">Atlas SaaS Workspace</h1>
          </div>
          <span className="text-xs font-mono uppercase tracking-widest px-3 py-1 bg-[#0D343E] text-[#EFECE6]">
            Active Tier: {plan}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {(["Starter", "Pro", "Enterprise"] as const).map((tier) => (
            <div
              key={tier}
              className={\`p-6 border transition \${plan === tier ? "bg-[#0D343E] text-[#EFECE6] border-[#0D343E]" : "bg-white/70 border-[#141414]/15"}\`}
            >
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-bold uppercase">{tier}</h2>
                <Users className="w-4 h-4 opacity-70" />
              </div>
              <p className="text-sm opacity-80 mb-6">
                Dedicated PostgreSQL environment, role-based access control, and automated deploys.
              </p>
              <button
                onClick={() => setPlan(tier)}
                className="w-full py-2.5 text-xs uppercase tracking-widest font-semibold flex items-center justify-center gap-2 bg-[#6F0D10] text-white hover:opacity-90"
              >
                <span>{plan === tier ? "Current Plan" : "Switch Plan"}</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
`,
      },
    ],
  },
  {
    id: "editorial-portfolio",
    name: "Editorial Studio & Portfolio",
    applicationType: "Portfolio",
    framework: "React + TypeScript",
    description:
      "Minimalist architectural portfolio website with interactive project showcase.",
    files: [
      {
        path: "src/App.tsx",
        language: "typescript",
        content: `import React, { useState } from "react";
import { ArrowRight } from "lucide-react";

const WORKS = [
  { num: "01", title: "Monolith Identity", discipline: "Brand Systems" },
  { num: "02", title: "Obsidian Commerce", discipline: "Digital Product" },
  { num: "03", title: "Atelier Architecture", discipline: "Web Experience" },
];

export default function App() {
  const [selected, setSelected] = useState(WORKS[0]);

  return (
    <div className="min-h-screen bg-[#EFECE6] text-[#141414] p-8 md:p-14">
      <p className="font-mono text-xs tracking-widest uppercase text-[#6F0D10] mb-3">/ SELECTED WORKS</p>
      <h1 className="text-5xl md:text-7xl font-bold uppercase tracking-tight leading-none mb-10">
        CRAFTING DIGITAL FORM.
      </h1>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
        <div className="md:col-span-5 divide-y divide-[#141414]/15 border-y border-[#141414]/15">
          {WORKS.map((w) => (
            <button
              key={w.num}
              onClick={() => setSelected(w)}
              className={\`w-full py-5 px-3 text-left flex items-center justify-between transition \${selected.num === w.num ? "bg-[#141414] text-[#EFECE6]" : "hover:bg-black/5"}\`}
            >
              <div>
                <span className="text-xs font-mono opacity-60">{w.num}</span>
                <p className="text-xl font-bold uppercase">{w.title}</p>
              </div>
              <ArrowRight className="w-4 h-4" />
            </button>
          ))}
        </div>

        <div className="md:col-span-7 bg-[#0D343E] text-[#EFECE6] p-10 flex flex-col justify-between min-h-[280px]">
          <span className="font-mono text-xs tracking-widest uppercase opacity-75">{selected.num} / {selected.discipline}</span>
          <div>
            <h2 className="text-4xl font-bold uppercase mb-3">{selected.title}</h2>
            <p className="text-sm opacity-80">Full-bleed editorial craftsmanship engineered with responsive grids and smooth motion.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
`,
      },
    ],
  },
];

export function detectLanguageFromPath(filePath: string): string {
  const ext = filePath.split(".").pop()?.toLowerCase() ?? "";
  switch (ext) {
    case "ts":
    case "tsx":
      return "typescript";
    case "js":
    case "jsx":
      return "javascript";
    case "html":
      return "html";
    case "css":
      return "css";
    case "json":
      return "json";
    case "py":
      return "python";
    case "sql":
      return "sql";
    case "md":
      return "markdown";
    default:
      return "plaintext";
  }
}
