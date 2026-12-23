import { STARTER_TEMPLATES } from "../src/lib/projects/templates.ts";
import { wrapBuildoraFiles, type WebsiteSpec } from "./prompt_templates.ts";

const EXTRA_INITIAL_SITES: WebsiteSpec[] = [
  {
    id: "init-ai-workflow-studio",
    taskType: "initial_site",
    projectName: "NexusAgent Flow",
    applicationType: "SaaS Platform",
    framework: "Next.js (TypeScript)",
    databasePreference: "PostgreSQL",
    authRequired: true,
    userRequest: "Build an AI multi-agent workflow studio showing Planner, Frontend, Database, and Security nodes with run simulation.",
    planSummary: "Create an AI agent pipeline studio with interactive stage selector and inspector panel.",
    assistantResponse: wrapBuildoraFiles(
      "Built the NexusAgent Flow multi-agent studio with interactive node inspection and execution status controls in `src/App.tsx`.",
      [
        {
          path: "src/App.tsx",
          content: `import React, { useState } from "react";
import { Cpu, Shield, Database, Code2, Play, CheckCircle2 } from "lucide-react";

const NODES = [
  { id: "planner", name: "Planner Agent", role: "Architecture & File DAG", latency: "0.9s", status: "Ready", icon: Cpu },
  { id: "db", name: "Database Agent", role: "SQL / Firestore Migrations", latency: "1.2s", status: "Ready", icon: Database },
  { id: "frontend", name: "Frontend Agent", role: "React TSX & Tailwind Streaming", latency: "4.1s", status: "Ready", icon: Code2 },
  { id: "security", name: "Security Agent", role: "SAST & Secret Audit", latency: "0.6s", status: "Ready", icon: Shield },
];

export default function App() {
  const [selectedId, setSelectedId] = useState("planner");
  const [completed, setCompleted] = useState<string[]>([]);
  const active = NODES.find((n) => n.id === selectedId) ?? NODES[0];

  const runStep = (id: string) => {
    setCompleted((prev) => (prev.includes(id) ? prev : [...prev, id]));
  };

  return (
    <div className="min-h-screen bg-[#090D16] text-slate-100 p-6 md:p-10 font-sans">
      <div className="max-w-5xl mx-auto">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-6 mb-8">
          <div>
            <p className="font-mono text-xs uppercase tracking-widest text-indigo-400">Multi-Agent Pipeline</p>
            <h1 className="text-2xl font-bold mt-1">NexusAgent Orchestrator</h1>
          </div>
          <span className="text-xs font-mono px-3 py-1.5 rounded-xl bg-indigo-500/15 text-indigo-300 border border-indigo-400/30">
            {completed.length}/{NODES.length} Stages Verified
          </span>
        </header>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
          <div className="md:col-span-7 space-y-3">
            {NODES.map((node) => {
              const Icon = node.icon;
              const isDone = completed.includes(node.id);
              return (
                <button key={node.id} onClick={() => setSelectedId(node.id)} className={\`w-full p-4 rounded-2xl border text-left flex items-center justify-between transition \${selectedId === node.id ? "bg-indigo-500/15 border-indigo-400" : "bg-slate-900/70 border-white/10 hover:bg-slate-900"}\`}>
                  <div className="flex items-center gap-3">
                    <div className="p-2.5 rounded-xl bg-slate-950 border border-white/10"><Icon className="w-5 h-5 text-indigo-400" /></div>
                    <div>
                      <p className="font-semibold text-sm">{node.name}</p>
                      <p className="text-xs text-slate-400">{node.role}</p>
                    </div>
                  </div>
                  <span className="text-xs font-mono inline-flex items-center gap-1.5">
                    {isDone ? <CheckCircle2 className="w-4 h-4 text-emerald-400" /> : null}
                    {isDone ? "Verified" : node.latency}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="md:col-span-5 bg-slate-900/80 border border-white/10 rounded-2xl p-6 flex flex-col justify-between">
            <div>
              <span className="text-xs font-mono uppercase text-indigo-400">Inspector</span>
              <h2 className="text-xl font-bold mt-1">{active.name}</h2>
              <p className="text-sm text-slate-400 mt-2">{active.role}</p>
              <div className="mt-5 p-4 rounded-xl bg-slate-950 border border-white/10 text-xs font-mono text-slate-300">
                Mode: Tool-calling JSON + Streaming TSX validation
              </div>
            </div>
            <button onClick={() => runStep(active.id)} className="mt-6 w-full py-2.5 rounded-xl bg-indigo-500 text-white font-semibold text-sm inline-flex items-center justify-center gap-2 hover:bg-indigo-400">
              <Play className="w-4 h-4" /> Verify {active.name}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}`,
        },
      ]
    ),
  },
  {
    id: "init-fitness-planner",
    taskType: "initial_site",
    projectName: "IronPulse Fitness",
    applicationType: "Custom Application",
    framework: "React + TypeScript",
    databasePreference: "None",
    authRequired: false,
    userRequest: "Create a workout split planner allowing day selection and exercise completion checkmarks.",
    planSummary: "Implement push/pull/legs workout day tabs with exercise checklist progress.",
    assistantResponse: wrapBuildoraFiles(
      "Created the IronPulse Workout Planner with split tabs and set completion tracking in `src/App.tsx`.",
      [
        {
          path: "src/App.tsx",
          content: `import React, { useState } from "react";
import { CheckCircle2, Activity, Flame } from "lucide-react";

const ROUTINES: Record<string, Array<{ id: number; name: string; sets: string }>> = {
  Push: [
    { id: 1, name: "Incline Dumbbell Press", sets: "4 x 8-10" },
    { id: 2, name: "Overhead Barbell Press", sets: "3 x 8" },
  ],
  Pull: [
    { id: 3, name: "Weighted Pull-Ups", sets: "4 x 6-8" },
    { id: 4, name: "Seated Cable Row", sets: "3 x 10-12" },
  ],
  Legs: [
    { id: 5, name: "Barbell Back Squat", sets: "4 x 6" },
    { id: 6, name: "Romanian Deadlift", sets: "3 x 10" },
  ],
};

export default function App() {
  const [split, setSplit] = useState("Push");
  const [done, setDone] = useState<number[]>([]);

  const toggle = (id: number) => {
    setDone((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  return (
    <div className="min-h-screen bg-[#111315] text-zinc-100 p-6 md:p-10 font-sans">
      <div className="max-w-3xl mx-auto">
        <header className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-2.5"><Flame className="w-6 h-6 text-orange-500" /><h1 className="text-2xl font-bold">IronPulse Training</h1></div>
          <span className="text-xs font-mono text-orange-400 inline-flex items-center gap-1.5"><Activity className="w-4 h-4" /> {done.length} Sets Complete</span>
        </header>

        <div className="flex gap-2 mb-6">
          {Object.keys(ROUTINES).map((tab) => (
            <button key={tab} onClick={() => setSplit(tab)} className={\`px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider \${split === tab ? "bg-orange-500 text-black" : "bg-zinc-900 border border-white/10"}\`}>{tab}</button>
          ))}
        </div>

        <div className="space-y-3">
          {ROUTINES[split].map((ex) => {
            const isDone = done.includes(ex.id);
            return (
              <button key={ex.id} onClick={() => toggle(ex.id)} className={\`w-full p-5 rounded-2xl border text-left flex items-center justify-between \${isDone ? "bg-emerald-500/10 border-emerald-400/35" : "bg-zinc-900 border-white/10"}\`}>
                <div>
                  <p className={\`font-semibold \${isDone ? "line-through text-zinc-400" : ""}\`}>{ex.name}</p>
                  <p className="text-xs font-mono text-zinc-400 mt-1">{ex.sets}</p>
                </div>
                <CheckCircle2 className={\`w-5 h-5 \${isDone ? "text-emerald-400" : "text-zinc-600"}\`} />
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}`,
        },
      ]
    ),
  },
  {
    id: "init-legal-consulting",
    taskType: "initial_site",
    projectName: "Sterling Counsel",
    applicationType: "Business Website",
    framework: "Next.js (TypeScript)",
    databasePreference: "None",
    authRequired: false,
    userRequest: "Create a modern corporate law and compliance advisory landing page with practice areas and consultation intake form.",
    planSummary: "Design a trustworthy corporate advisory landing page with interactive inquiry confirmation.",
    assistantResponse: wrapBuildoraFiles(
      "Built the Sterling Counsel corporate law advisory website with practice selector and intake confirmation in `src/App.tsx`.",
      [
        {
          path: "src/App.tsx",
          content: `import React, { useState } from "react";
import { Shield, Briefcase, CheckCircle2, ArrowRight } from "lucide-react";

export default function App() {
  const [practice, setPractice] = useState("AI Governance");
  const [email, setEmail] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setSubmitted(true);
  };

  return (
    <div className="min-h-screen bg-[#F7F5F0] text-[#1C1B18] p-6 md:p-12 font-sans">
      <div className="max-w-5xl mx-auto">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-black/15 pb-6 mb-10">
          <div className="flex items-center gap-2 font-bold uppercase tracking-widest">
            <Shield className="w-5 h-5 text-[#6F0D10]" /> Sterling Counsel
          </div>
          <span className="text-xs font-mono uppercase tracking-widest text-stone-500">Corporate &amp; Technology Law</span>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7">
            <h1 className="text-4xl md:text-5xl font-bold tracking-tight leading-tight mb-4">Clarity across AI regulation, cross-border M&amp;A, and IP.</h1>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-8">
              {["AI Governance", "M&A Structuring", "Privacy & SOC2"].map((area) => (
                <button key={area} onClick={() => setPractice(area)} className={\`p-4 border text-left transition \${practice === area ? "bg-[#0D343E] text-white border-[#0D343E]" : "bg-white border-black/10"}\`}>
                  <Briefcase className="w-4 h-4 mb-2" />
                  <p className="font-semibold text-sm">{area}</p>
                </button>
              ))}
            </div>
          </div>

          <form onSubmit={handleSubmit} className="lg:col-span-5 bg-white border border-black/15 p-6 space-y-4">
            <h2 className="font-bold text-lg">Request Consultation</h2>
            <p className="text-xs text-stone-500">Selected practice: {practice}</p>
            {submitted ? (
              <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm inline-flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4" /> Partner brief scheduled for {email}.
              </div>
            ) : (
              <>
                <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="counsel@company.com" className="w-full border border-black/20 px-3 py-2.5 text-sm" />
                <button type="submit" className="w-full py-3 bg-[#6F0D10] text-white text-xs font-mono uppercase tracking-widest inline-flex items-center justify-center gap-2">
                  Schedule Review <ArrowRight className="w-4 h-4" />
                </button>
              </>
            )}
          </form>
        </div>
      </div>
    </div>
  );
}`,
        },
      ]
    ),
  },
  {
    id: "init-saas-pricing-landing",
    taskType: "initial_site",
    projectName: "LaunchPad Cloud",
    applicationType: "SaaS Platform",
    framework: "Next.js (TypeScript)",
    databasePreference: "None",
    authRequired: false,
    userRequest: "Create a clean developer hosting SaaS landing page with monthly/yearly pricing comparison and one-click plan selection.",
    planSummary: "Build a crisp developer hosting hero and interactive pricing tier comparison.",
    assistantResponse: wrapBuildoraFiles(
      "Created the LaunchPad Cloud developer hosting landing page with dynamic annual discount pricing in `src/App.tsx`.",
      [
        {
          path: "src/App.tsx",
          content: `import React, { useState } from "react";
import { Terminal, CheckCircle2, Zap } from "lucide-react";

const PLANS = [
  { name: "Hobby", monthly: 0, features: ["3 Edge Deployments", "Automatic SSL", "Preview URLs"] },
  { name: "Pro", monthly: 24, features: ["Unlimited Deploys", "Custom Domains", "Team RBAC"] },
  { name: "Scale", monthly: 99, features: ["Dedicated Containers", "SOC2 Audit Export", "24/7 SLA"] },
];

export default function App() {
  const [annual, setAnnual] = useState(true);
  const [chosen, setChosen] = useState("Pro");

  return (
    <div className="min-h-screen bg-white text-slate-900 p-6 md:p-12 font-sans">
      <div className="max-w-5xl mx-auto text-center">
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 text-xs font-mono mb-4"><Terminal className="w-3.5 h-3.5" /> Zero-Config Edge Runtime</span>
        <h1 className="text-4xl md:text-6xl font-bold tracking-tight mb-4">Deploy full-stack apps in seconds.</h1>
        <div className="inline-flex items-center gap-2 bg-slate-100 p-1 rounded-xl mb-10">
          <button onClick={() => setAnnual(false)} className={\`px-4 py-1.5 rounded-lg text-xs font-semibold \${!annual ? "bg-white shadow-xs" : "text-slate-600"}\`}>Monthly</button>
          <button onClick={() => setAnnual(true)} className={\`px-4 py-1.5 rounded-lg text-xs font-semibold \${annual ? "bg-slate-900 text-white" : "text-slate-600"}\`}>Annual (Save 20%)</button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-left">
          {PLANS.map((p) => {
            const price = annual ? Math.round(p.monthly * 0.8) : p.monthly;
            const active = chosen === p.name;
            return (
              <div key={p.name} className={\`p-6 rounded-2xl border flex flex-col justify-between \${active ? "border-slate-900 bg-slate-900 text-white" : "border-slate-200 bg-slate-50"}\`}>
                <div>
                  <h2 className="font-bold text-lg">{p.name}</h2>
                  <p className="text-4xl font-bold font-mono my-4">\${price}<span className="text-xs font-normal opacity-70">/mo</span></p>
                  <ul className="space-y-2 text-sm opacity-85 mb-6">
                    {p.features.map((f) => <li key={f} className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-emerald-400" /> {f}</li>)}
                  </ul>
                </div>
                <button onClick={() => setChosen(p.name)} className={\`w-full py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider inline-flex items-center justify-center gap-1.5 \${active ? "bg-white text-slate-900" : "bg-slate-900 text-white"}\`}>
                  <Zap className="w-3.5 h-3.5" /> {active ? "Selected Plan" : "Choose " + p.name}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}`,
        },
      ]
    ),
  },
];

const FOLLOWUP_EXAMPLES: WebsiteSpec[] = [
  {
    id: "followup-silver-gold-theme",
    taskType: "followup_edit",
    projectName: "CyberShield Admin",
    applicationType: "Cybersecurity Platform",
    framework: "Next.js (TypeScript)",
    databasePreference: "PostgreSQL",
    authRequired: true,
    userRequest: "Change the dashboard theme to silver and gold.",
    planSummary: "Update existing dashboard palette to brushed silver and metallic gold without altering core alert logic.",
    existingFiles: [
      {
        path: "src/App.tsx",
        content: `import React, { useState } from "react";
import { Shield, Lock } from "lucide-react";

export default function App() {
  const [locked, setLocked] = useState(false);
  return (
    <div className="min-h-screen bg-slate-950 text-white p-8">
      <header className="flex justify-between items-center border-b border-white/10 pb-4 mb-6">
        <div className="flex items-center gap-2"><Shield className="w-5 h-5 text-cyan-400" /><h1 className="font-bold">CyberShield Admin</h1></div>
        <button onClick={() => setLocked(!locked)} className="px-4 py-2 bg-cyan-500 text-black text-xs font-bold rounded-lg">{locked ? "Unlock Vault" : "Lock Vault"}</button>
      </header>
      <div className="p-6 bg-slate-900 border border-white/10 rounded-xl flex items-center gap-3">
        <Lock className="w-5 h-5 text-cyan-400" />
        <span>Firewall Status: {locked ? "Lockdown Mode" : "Standard Inspection"}</span>
      </div>
    </div>
  );
}`,
      },
    ],
    assistantResponse: wrapBuildoraFiles(
      "Updated `src/App.tsx` in place to a brushed silver and metallic gold color theme while preserving the interactive vault lock toggle.",
      [
        {
          path: "src/App.tsx",
          content: `import React, { useState } from "react";
import { Shield, Lock } from "lucide-react";

export default function App() {
  const [locked, setLocked] = useState(false);
  return (
    <div className="min-h-screen bg-gradient-to-br from-[#E5E7EB] via-[#F3F4F6] to-[#D1D5DB] text-[#1F2937] p-8 font-sans">
      <header className="flex justify-between items-center border-b border-[#B8860B]/30 pb-4 mb-6">
        <div className="flex items-center gap-2">
          <Shield className="w-5 h-5 text-[#B8860B]" />
          <h1 className="font-bold tracking-wide text-[#111827]">CyberShield Admin</h1>
        </div>
        <button
          onClick={() => setLocked(!locked)}
          className="px-4 py-2 bg-gradient-to-r from-[#D4AF37] to-[#B8860B] text-white text-xs font-bold rounded-lg shadow-xs hover:opacity-95 transition"
        >
          {locked ? "Unlock Vault" : "Lock Vault"}
        </button>
      </header>
      <div className="p-6 bg-white/80 border border-[#D4AF37]/40 rounded-xl flex items-center gap-3 shadow-xs">
        <Lock className="w-5 h-5 text-[#B8860B]" />
        <span className="font-medium">Firewall Status: {locked ? "Lockdown Mode" : "Standard Inspection"}</span>
      </div>
    </div>
  );
}`,
        },
      ]
    ),
  },
  {
    id: "followup-add-search-filter",
    taskType: "followup_edit",
    projectName: "Team Directory",
    applicationType: "Admin Dashboard",
    framework: "React + TypeScript",
    databasePreference: "None",
    authRequired: false,
    userRequest: "Add a search box to filter team members by name or role.",
    planSummary: "Add controlled search input and filtered list rendering to existing Team Directory.",
    existingFiles: [
      {
        path: "src/App.tsx",
        content: `import React from "react";
import { Users } from "lucide-react";

const MEMBERS = [
  { name: "Ananya Verma", role: "Frontend Architect" },
  { name: "Devon Brooks", role: "Security Lead" },
  { name: "Kenji Sato", role: "Database Engineer" },
];

export default function App() {
  return (
    <div className="min-h-screen bg-slate-50 p-8 text-slate-900">
      <h1 className="text-xl font-bold mb-4 flex items-center gap-2"><Users className="w-5 h-5" /> Engineering Team</h1>
      <div className="space-y-2">
        {MEMBERS.map((m) => (
          <div key={m.name} className="p-4 bg-white border border-slate-200 rounded-xl flex justify-between">
            <span className="font-medium">{m.name}</span><span className="text-sm text-slate-500">{m.role}</span>
          </div>
        ))}
      </div>
    </div>
  );
}`,
      },
    ],
    assistantResponse: wrapBuildoraFiles(
      "Added live name and role search filtering directly to `src/App.tsx` while keeping existing layout and styling intact.",
      [
        {
          path: "src/App.tsx",
          content: `import React, { useState } from "react";
import { Users, Search } from "lucide-react";

const MEMBERS = [
  { name: "Ananya Verma", role: "Frontend Architect" },
  { name: "Devon Brooks", role: "Security Lead" },
  { name: "Kenji Sato", role: "Database Engineer" },
];

export default function App() {
  const [query, setQuery] = useState("");
  const visible = MEMBERS.filter(
    (m) => m.name.toLowerCase().includes(query.toLowerCase()) || m.role.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-slate-50 p-8 text-slate-900 font-sans">
      <div className="max-w-2xl mx-auto">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
          <h1 className="text-xl font-bold flex items-center gap-2"><Users className="w-5 h-5" /> Engineering Team</h1>
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search name or role..." className="bg-white border border-slate-200 rounded-xl pl-9 pr-3 py-1.5 text-sm" />
          </div>
        </div>
        <div className="space-y-2">
          {visible.map((m) => (
            <div key={m.name} className="p-4 bg-white border border-slate-200 rounded-xl flex justify-between">
              <span className="font-medium">{m.name}</span><span className="text-sm text-slate-500">{m.role}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}`,
        },
      ]
    ),
  },
  {
    id: "followup-dark-mode-toggle",
    taskType: "followup_edit",
    projectName: "Notes Studio",
    applicationType: "Custom Application",
    framework: "React + TypeScript",
    databasePreference: "None",
    authRequired: false,
    userRequest: "Add a dark and light theme toggle button in the top bar.",
    planSummary: "Add dark state toggle to switch header and card surfaces cleanly.",
    existingFiles: [
      {
        path: "src/App.tsx",
        content: `import React, { useState } from "react";
import { Plus } from "lucide-react";

export default function App() {
  const [notes, setNotes] = useState(["Architect database indexes"]);
  const [text, setText] = useState("");
  return (
    <div className="min-h-screen bg-stone-50 text-stone-900 p-8">
      <div className="max-w-xl mx-auto">
        <h1 className="text-2xl font-bold mb-4">Quick Notes</h1>
        <div className="flex gap-2 mb-4">
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Write note..." className="flex-1 border px-3 py-2 rounded-lg" />
          <button onClick={() => { if (text.trim()) { setNotes([...notes, text.trim()]); setText(""); } }} className="px-4 py-2 bg-stone-900 text-white rounded-lg inline-flex items-center gap-1"><Plus className="w-4 h-4" /> Add</button>
        </div>
        <ul className="space-y-2">{notes.map((n, i) => <li key={i} className="p-3 bg-white border rounded-lg">{n}</li>)}</ul>
      </div>
    </div>
  );
}`,
      },
    ],
    assistantResponse: wrapBuildoraFiles(
      "Added a dark/light mode toggle button using `Sun` and `Moon` icons in `src/App.tsx` while preserving note creation.",
      [
        {
          path: "src/App.tsx",
          content: `import React, { useState } from "react";
import { Plus, Sun, Moon } from "lucide-react";

export default function App() {
  const [notes, setNotes] = useState(["Architect database indexes"]);
  const [text, setText] = useState("");
  const [dark, setDark] = useState(false);

  return (
    <div className={\`min-h-screen p-8 transition \${dark ? "bg-zinc-950 text-zinc-100" : "bg-stone-50 text-stone-900"}\`}>
      <div className="max-w-xl mx-auto">
        <div className="flex items-center justify-between mb-4">
          <h1 className="text-2xl font-bold">Quick Notes</h1>
          <button onClick={() => setDark((d) => !d)} className={\`px-3 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 \${dark ? "border-white/20 bg-zinc-900" : "border-stone-300 bg-white"}\`}>
            {dark ? <><Sun className="w-3.5 h-3.5 text-amber-400" /> Light</> : <><Moon className="w-3.5 h-3.5" /> Dark</>}
          </button>
        </div>
        <div className="flex gap-2 mb-4">
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Write note..." className={\`flex-1 border px-3 py-2 rounded-lg \${dark ? "bg-zinc-900 border-white/15" : "bg-white border-stone-300"}\`} />
          <button onClick={() => { if (text.trim()) { setNotes([...notes, text.trim()]); setText(""); } }} className="px-4 py-2 bg-rose-700 text-white rounded-lg inline-flex items-center gap-1"><Plus className="w-4 h-4" /> Add</button>
        </div>
        <ul className="space-y-2">{notes.map((n, i) => <li key={i} className={\`p-3 border rounded-lg \${dark ? "bg-zinc-900 border-white/10" : "bg-white border-stone-200"}\`}>{n}</li>)}</ul>
      </div>
    </div>
  );
}`,
        },
      ]
    ),
  },
  {
    id: "followup-mobile-drawer",
    taskType: "followup_edit",
    projectName: "Modular Editorial App",
    applicationType: "Business Website",
    framework: "Next.js (TypeScript)",
    databasePreference: "None",
    authRequired: false,
    userRequest: "Update Navbar to include a responsive mobile menu drawer button using Menu and X icons.",
    planSummary: "Update only src/components/Navbar.tsx to add toggleable mobile menu drawer.",
    existingFiles: [
      {
        path: "src/App.tsx",
        content: `import React, { useState } from "react";
import { Navbar } from "./components/Navbar";

export default function App() {
  const [activeTrack, setActiveTrack] = useState("Product");
  return (
    <div className="min-h-screen bg-[#EFECE6] text-[#141414]">
      <Navbar activeTrack={activeTrack} onSelectTrack={setActiveTrack} />
      <main className="p-8 max-w-5xl mx-auto"><h1 className="text-4xl font-bold">Track: {activeTrack}</h1></main>
    </div>
  );
}`,
      },
      {
        path: "src/components/Navbar.tsx",
        content: `import React from "react";
import { Sparkles } from "lucide-react";

export function Navbar({ activeTrack, onSelectTrack }: { activeTrack: string; onSelectTrack: (track: string) => void }) {
  return (
    <header className="border-b border-[#141414]/15 px-6 py-4 flex justify-between items-center">
      <div className="flex items-center gap-2 font-bold"><Sparkles className="w-4 h-4" /> KINETIC</div>
      <div className="flex gap-2">{["Product", "Design"].map((t) => <button key={t} onClick={() => onSelectTrack(t)} className="px-3 py-1 text-xs">{t}</button>)}</div>
    </header>
  );
}`,
      },
    ],
    assistantResponse: wrapBuildoraFiles(
      "Updated only `src/components/Navbar.tsx` to add a mobile toggle drawer while leaving `src/App.tsx` untouched.",
      [
        {
          path: "src/components/Navbar.tsx",
          content: `import React, { useState } from "react";
import { Sparkles, Menu, X } from "lucide-react";

export function Navbar({ activeTrack, onSelectTrack }: { activeTrack: string; onSelectTrack: (track: string) => void }) {
  const [open, setOpen] = useState(false);
  const tracks = ["Product", "Design", "AI Agents"];

  return (
    <header className="border-b border-[#141414]/15 px-6 py-4 max-w-6xl mx-auto">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 font-bold uppercase tracking-widest">
          <Sparkles className="w-4 h-4 text-[#6F0D10]" /> KINETIC
        </div>
        <div className="hidden md:flex gap-2">
          {tracks.map((t) => (
            <button key={t} onClick={() => onSelectTrack(t)} className={\`px-3 py-1.5 text-xs uppercase font-mono \${activeTrack === t ? "bg-[#0D343E] text-white" : ""}\`}>{t}</button>
          ))}
        </div>
        <button onClick={() => setOpen((v) => !v)} className="md:hidden p-2 border border-black/15">
          {open ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
        </button>
      </div>
      {open && (
        <div className="md:hidden mt-3 pt-3 border-t border-black/10 flex flex-col gap-2">
          {tracks.map((t) => (
            <button key={t} onClick={() => { onSelectTrack(t); setOpen(false); }} className="text-left px-3 py-2 text-xs font-mono uppercase bg-white/70">{t}</button>
          ))}
        </div>
      )}
    </header>
  );
}`,
        },
      ]
    ),
  },
];

const AGENT_AND_DB_EXAMPLES: WebsiteSpec[] = [
  {
    id: "planner-cybersecurity-db",
    taskType: "planner_json",
    projectName: "Aegis SOC",
    applicationType: "Cybersecurity Platform",
    framework: "Next.js (TypeScript)",
    databasePreference: "PostgreSQL",
    authRequired: true,
    userRequest: "Create a cybersecurity dashboard with login, user management, and PostgreSQL audit database.",
    assistantResponse: JSON.stringify({
      summary: "Plan zero-trust SOC dashboard with authentication, RBAC panel, and audit log storage.",
      isIncrementalModification: false,
      pages: ["/", "/login", "/users"],
      apis: ["/api/auth", "/api/users", "/api/alerts"],
      databaseTables: ["users", "security_alerts", "audit_logs"],
      dependencies: ["lucide-react"],
      filesToWrite: ["src/App.tsx", "db/schema.sql"],
    }),
  },
  {
    id: "planner-ecommerce",
    taskType: "planner_json",
    projectName: "Atelier Shop",
    applicationType: "E-commerce",
    framework: "Next.js (TypeScript)",
    databasePreference: "Cloud Firestore",
    authRequired: true,
    userRequest: "Create a modern storefront with product filtering, cart drawer, and checkout orders.",
    assistantResponse: JSON.stringify({
      summary: "Build storefront catalog, cart drawer, and Firestore checkout order tracking.",
      isIncrementalModification: false,
      pages: ["/", "/checkout"],
      apis: ["/api/products", "/api/orders"],
      databaseTables: ["products", "orders", "order_items"],
      dependencies: ["lucide-react"],
      filesToWrite: ["src/App.tsx", "db/firestore-schema.sql"],
    }),
  },
  {
    id: "planner-followup-theme",
    taskType: "planner_json",
    projectName: "Analytics Pro",
    applicationType: "SaaS Platform",
    framework: "Next.js (TypeScript)",
    databasePreference: "None",
    authRequired: false,
    userRequest: "Change the dashboard theme to silver and gold.",
    existingFiles: [{ path: "src/App.tsx", content: "export default function App() { return <div>Dashboard</div>; }" }],
    assistantResponse: JSON.stringify({
      summary: "Update src/App.tsx styling tokens to silver and gold without altering logic.",
      isIncrementalModification: true,
      pages: ["/"],
      apis: [],
      databaseTables: [],
      dependencies: [],
      filesToWrite: ["src/App.tsx"],
    }),
  },
  {
    id: "planner-portfolio-no-db",
    taskType: "planner_json",
    projectName: "Mono Studio",
    applicationType: "Portfolio",
    framework: "React + TypeScript",
    databasePreference: "None",
    authRequired: false,
    userRequest: "Create an architectural portfolio website with interactive case study preview.",
    assistantResponse: JSON.stringify({
      summary: "Create editorial portfolio showcase in src/App.tsx with interactive project switcher.",
      isIncrementalModification: false,
      pages: ["/"],
      apis: [],
      databaseTables: [],
      dependencies: ["lucide-react"],
      filesToWrite: ["src/App.tsx"],
    }),
  },
  {
    id: "db-student-management",
    taskType: "database_sql",
    projectName: "CampusFlow LMS",
    applicationType: "Educational Platform",
    framework: "Next.js (TypeScript)",
    databasePreference: "PostgreSQL",
    authRequired: true,
    userRequest: "Create a student management application with users, students, teachers, courses, enrollments, and attendance.",
    assistantResponse: JSON.stringify({
      summary: "Created relational PostgreSQL schema with users, students, teachers, courses, enrollments, and attendance tables.",
      tables: ["users", "students", "teachers", "courses", "enrollments", "attendance"],
      migrationSql: `CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT UNIQUE NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('admin', 'teacher', 'student')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS teachers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  department TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS students (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  enrollment_no TEXT UNIQUE NOT NULL
);

CREATE TABLE IF NOT EXISTS courses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  teacher_id UUID REFERENCES teachers(id)
);

CREATE TABLE IF NOT EXISTS enrollments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  course_id UUID NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  UNIQUE(student_id, course_id)
);

CREATE TABLE IF NOT EXISTS attendance (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  enrollment_id UUID NOT NULL REFERENCES enrollments(id) ON DELETE CASCADE,
  attended_on DATE NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('present', 'absent', 'late'))
);`,
    }),
  },
  {
    id: "db-ecommerce-orders",
    taskType: "database_sql",
    projectName: "Veloce Store",
    applicationType: "E-commerce",
    framework: "Next.js (TypeScript)",
    databasePreference: "PostgreSQL",
    authRequired: true,
    userRequest: "Create e-commerce tables for products, carts, orders, and order line items.",
    assistantResponse: JSON.stringify({
      summary: "Created e-commerce PostgreSQL schema linking products, customer orders, and order line items.",
      tables: ["products", "orders", "order_items"],
      migrationSql: `CREATE TABLE IF NOT EXISTS products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sku TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  price_cents INTEGER NOT NULL CHECK (price_cents >= 0),
  stock INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_email TEXT NOT NULL,
  total_cents INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES products(id),
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  unit_price_cents INTEGER NOT NULL
);`,
    }),
  },
];

const STARTER_DERIVED_EXAMPLES: WebsiteSpec[] = STARTER_TEMPLATES.map((tpl) => {
  const uiFiles = tpl.files.filter((f) => !f.path.endsWith(".sql"));
  return {
    id: `starter-${tpl.id}`,
    taskType: "initial_site",
    projectName: tpl.name,
    applicationType: tpl.applicationType,
    framework: tpl.framework,
    databasePreference: tpl.files.some((f) => f.path.endsWith(".sql")) ? "PostgreSQL" : "None",
    authRequired: tpl.id === "cybersecurity-soc" || tpl.id === "saas-workspace",
    userRequest: `Create a ${tpl.name} web application. ${tpl.description}`,
    planSummary: tpl.description,
    assistantResponse: wrapBuildoraFiles(
      `Built the ${tpl.name} application in ${uiFiles.map((f) => `\`${f.path}\``).join(", ")}.`,
      uiFiles.map((f) => ({ path: f.path, content: f.content }))
    ),
  };
});

export function getAllTrainingExamples(): WebsiteSpec[] {
  return [...EXTRA_INITIAL_SITES, ...FOLLOWUP_EXAMPLES, ...AGENT_AND_DB_EXAMPLES, ...STARTER_DERIVED_EXAMPLES];
}
