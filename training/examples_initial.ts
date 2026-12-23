import { wrapBuildoraFiles, type WebsiteSpec } from "./prompt_templates.ts";

export const INITIAL_WEBSITE_EXAMPLES: WebsiteSpec[] = [
  {
    id: "init-saas-analytics",
    taskType: "initial_site",
    projectName: "PulseMetrics SaaS",
    applicationType: "SaaS Platform",
    framework: "Next.js (TypeScript)",
    databasePreference: "PostgreSQL",
    authRequired: true,
    userRequest: "Create a SaaS revenue analytics dashboard with MRR metrics, billing plan toggle, and customer table search.",
    planSummary: "Build an interactive SaaS analytics workspace with KPI strip, billing switch, and filterable accounts table.",
    assistantResponse: wrapBuildoraFiles(
      "Built the PulseMetrics SaaS revenue dashboard with live billing-cycle toggle, KPI summary cards, and instant customer filtering in `src/App.tsx`.",
      [
        {
          path: "src/App.tsx",
          content: `import React, { useState } from "react";
import { TrendingUp, Users, CreditCard, Search, ArrowUpRight, Layers } from "lucide-react";

const ACCOUNTS = [
  { name: "Vanguard Systems", plan: "Enterprise", mrr: 2400, seats: 48, status: "Healthy" },
  { name: "Northstar Bio", plan: "Pro", mrr: 790, seats: 14, status: "Healthy" },
  { name: "Kestrel Freight", plan: "Pro", mrr: 490, seats: 9, status: "Trial" },
  { name: "Obsidian Studio", plan: "Starter", mrr: 140, seats: 3, status: "Past Due" },
];

export default function App() {
  const [annual, setAnnual] = useState(true);
  const [query, setQuery] = useState("");
  const discount = annual ? 0.85 : 1;
  const visible = ACCOUNTS.filter((a) => a.name.toLowerCase().includes(query.toLowerCase()) || a.plan.toLowerCase().includes(query.toLowerCase()));
  const totalMrr = Math.round(ACCOUNTS.reduce((acc, item) => acc + item.mrr * discount, 0));

  return (
    <div className="min-h-screen bg-[#0B0F17] text-slate-100 p-6 md:p-10 font-sans">
      <div className="max-w-6xl mx-auto">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-6 mb-8">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-400/30 flex items-center justify-center">
              <Layers className="w-5 h-5 text-emerald-400" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight">PulseMetrics Revenue</h1>
              <p className="text-xs text-slate-400">Real-time SaaS subscription telemetry</p>
            </div>
          </div>
          <div className="flex items-center gap-2 bg-slate-900 p-1 rounded-xl border border-white/10">
            <button onClick={() => setAnnual(false)} className={\`px-3 py-1.5 text-xs rounded-lg \${!annual ? "bg-emerald-500 text-slate-950 font-semibold" : "text-slate-300"}\`}>Monthly</button>
            <button onClick={() => setAnnual(true)} className={\`px-3 py-1.5 text-xs rounded-lg \${annual ? "bg-emerald-500 text-slate-950 font-semibold" : "text-slate-300"}\`}>Annual (-15%)</button>
          </div>
        </header>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 mb-8">
          <div className="p-5 rounded-2xl bg-slate-900/70 border border-white/10">
            <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
              <span>Net MRR</span><TrendingUp className="w-4 h-4 text-emerald-400" />
            </div>
            <p className="text-3xl font-bold">\${totalMrr.toLocaleString()}</p>
            <span className="text-xs text-emerald-400 mt-1 inline-flex items-center gap-1">+18.4% MoM <ArrowUpRight className="w-3 h-3" /></span>
          </div>
          <div className="p-5 rounded-2xl bg-slate-900/70 border border-white/10">
            <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
              <span>Active Seats</span><Users className="w-4 h-4 text-sky-400" />
            </div>
            <p className="text-3xl font-bold">74</p>
            <span className="text-xs text-slate-400 mt-1 block">Across 4 organizations</span>
          </div>
          <div className="p-5 rounded-2xl bg-slate-900/70 border border-white/10">
            <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
              <span>Collection Rate</span><CreditCard className="w-4 h-4 text-amber-400" />
            </div>
            <p className="text-3xl font-bold">98.6%</p>
            <span className="text-xs text-slate-400 mt-1 block">Automated Stripe webhooks</span>
          </div>
        </div>

        <section className="rounded-2xl bg-slate-900/60 border border-white/10 overflow-hidden">
          <div className="p-4 border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-sm font-semibold">Tenant Accounts</h2>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search company or tier..." className="bg-slate-950 border border-white/10 rounded-xl pl-9 pr-3 py-1.5 text-sm focus:outline-none focus:border-emerald-400" />
            </div>
          </div>
          <div className="divide-y divide-white/10">
            {visible.map((row) => (
              <div key={row.name} className="p-4 flex flex-wrap items-center justify-between gap-4 hover:bg-white/[0.02]">
                <div>
                  <p className="font-medium">{row.name}</p>
                  <p className="text-xs text-slate-400">{row.plan} Tier · {row.seats} seats</p>
                </div>
                <div className="flex items-center gap-4">
                  <span className="font-mono text-sm">\${Math.round(row.mrr * discount)}/mo</span>
                  <span className={\`text-xs px-2.5 py-1 rounded-full border \${row.status === "Healthy" ? "border-emerald-400/30 text-emerald-300 bg-emerald-500/10" : "border-amber-400/30 text-amber-300 bg-amber-500/10"}\`}>{row.status}</span>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}`,
        },
      ]
    ),
  },
  {
    id: "init-ecommerce-store",
    taskType: "initial_site",
    projectName: "Veloce Apparel",
    applicationType: "E-commerce",
    framework: "React + TypeScript",
    databasePreference: "Cloud Firestore",
    authRequired: true,
    userRequest: "Build a minimalist e-commerce storefront with category tabs, product cards, and a live slide-over shopping bag.",
    planSummary: "Create an e-commerce catalog with category filtering and an interactive cart drawer in src/App.tsx.",
    assistantResponse: wrapBuildoraFiles(
      "Created the Veloce Apparel e-commerce storefront with live category filtering and an interactive cart drawer in `src/App.tsx`.",
      [
        {
          path: "src/App.tsx",
          content: `import React, { useState } from "react";
import { ShoppingBag, Plus, Minus, X, Star, ArrowRight } from "lucide-react";

const PRODUCTS = [
  { id: 1, name: "Merino Field Jacket", category: "Outerwear", price: 240, rating: "4.9", tag: "Bestseller" },
  { id: 2, name: "Selvedge Utility Pant", category: "Apparel", price: 165, rating: "4.8", tag: "Limited" },
  { id: 3, name: "Monolith Leather Tote", category: "Accessories", price: 310, rating: "5.0", tag: "New" },
  { id: 4, name: "Heavyweight Knit Crew", category: "Apparel", price: 135, rating: "4.7", tag: "Core" },
];

export default function App() {
  const [category, setCategory] = useState("All");
  const [cartOpen, setCartOpen] = useState(false);
  const [cart, setCart] = useState<Array<{ id: number; name: string; price: number; qty: number }>>([
    { id: 1, name: "Merino Field Jacket", price: 240, qty: 1 },
  ]);

  const items = PRODUCTS.filter((p) => category === "All" || p.category === category);
  const addItem = (p: (typeof PRODUCTS)[number]) => {
    setCart((prev) => {
      const existing = prev.find((i) => i.id === p.id);
      return existing ? prev.map((i) => (i.id === p.id ? { ...i, qty: i.qty + 1 } : i)) : [...prev, { id: p.id, name: p.name, price: p.price, qty: 1 }];
    });
    setCartOpen(true);
  };
  const updateQty = (id: number, delta: number) => {
    setCart((prev) => prev.map((i) => (i.id === id ? { ...i, qty: i.qty + delta } : i)).filter((i) => i.qty > 0));
  };
  const total = cart.reduce((sum, item) => sum + item.price * item.qty, 0);

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#171717] font-sans">
      <nav className="border-b border-black/10 px-6 py-4 flex items-center justify-between max-w-6xl mx-auto">
        <span className="font-bold tracking-widest uppercase text-lg">VELOCE</span>
        <div className="flex gap-2">
          {["All", "Outerwear", "Apparel", "Accessories"].map((cat) => (
            <button key={cat} onClick={() => setCategory(cat)} className={\`px-3 py-1.5 text-xs uppercase tracking-wider transition \${category === cat ? "bg-[#171717] text-white" : "hover:bg-black/5"}\`}>{cat}</button>
          ))}
        </div>
        <button onClick={() => setCartOpen(true)} className="flex items-center gap-2 px-4 py-2 bg-[#171717] text-white text-xs uppercase tracking-wider">
          <ShoppingBag className="w-4 h-4" /> Bag ({cart.reduce((s, i) => s + i.qty, 0)})
        </button>
      </nav>

      <main className="max-w-6xl mx-auto px-6 py-10">
        <div className="mb-10 bg-[#171717] text-[#FAF8F5] p-8 md:p-12 flex flex-col md:flex-row justify-between items-start md:items-end gap-6">
          <div>
            <p className="text-xs font-mono uppercase tracking-widest text-amber-300 mb-2">Winter Archive 04</p>
            <h1 className="text-4xl md:text-5xl font-bold uppercase tracking-tight">Architectural Essentials</h1>
          </div>
          <span className="text-xs uppercase tracking-widest inline-flex items-center gap-2 border-b border-white/40 pb-1">Free Express Dispatch <ArrowRight className="w-3.5 h-3.5" /></span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {items.map((p) => (
            <div key={p.id} className="bg-white border border-black/10 p-5 flex flex-col justify-between">
              <div>
                <div className="h-44 bg-gradient-to-br from-stone-200 to-stone-300 mb-4 flex items-start justify-between p-3">
                  <span className="text-[10px] font-mono uppercase px-2 py-0.5 bg-white text-black">{p.tag}</span>
                  <span className="text-xs inline-flex items-center gap-1 font-medium"><Star className="w-3 h-3 fill-amber-400 text-amber-400" /> {p.rating}</span>
                </div>
                <p className="text-xs text-stone-500 uppercase tracking-wider">{p.category}</p>
                <h2 className="font-semibold text-base mt-1">{p.name}</h2>
              </div>
              <div className="mt-5 pt-4 border-t border-black/10 flex items-center justify-between">
                <span className="font-mono font-bold">\${p.price}</span>
                <button onClick={() => addItem(p)} className="px-3 py-1.5 bg-[#171717] text-white text-xs uppercase tracking-wider hover:opacity-85">Add to Bag</button>
              </div>
            </div>
          ))}
        </div>
      </main>

      {cartOpen && (
        <div className="fixed inset-0 bg-black/40 flex justify-end z-50">
          <div className="w-full max-w-md bg-white h-full p-6 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between border-b border-black/10 pb-4 mb-4">
                <h3 className="font-bold uppercase tracking-wider">Shopping Bag</h3>
                <button onClick={() => setCartOpen(false)}><X className="w-5 h-5" /></button>
              </div>
              <div className="space-y-4">
                {cart.map((item) => (
                  <div key={item.id} className="flex items-center justify-between border-b border-black/5 pb-3">
                    <div>
                      <p className="font-medium text-sm">{item.name}</p>
                      <p className="text-xs text-stone-500">\${item.price} each</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button onClick={() => updateQty(item.id, -1)} className="p-1 border border-black/15"><Minus className="w-3 h-3" /></button>
                      <span className="text-sm font-mono w-5 text-center">{item.qty}</span>
                      <button onClick={() => updateQty(item.id, 1)} className="p-1 border border-black/15"><Plus className="w-3 h-3" /></button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div className="border-t border-black/10 pt-4">
              <div className="flex justify-between font-bold mb-4"><span>Subtotal</span><span>\${total}</span></div>
              <button className="w-full py-3 bg-[#171717] text-white text-xs uppercase tracking-widest font-semibold">Proceed to Checkout</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}`,
        },
      ]
    ),
  },
  {
    id: "init-student-admin",
    taskType: "initial_site",
    projectName: "CampusFlow LMS",
    applicationType: "Educational Platform",
    framework: "Next.js (TypeScript)",
    databasePreference: "PostgreSQL",
    authRequired: true,
    userRequest: "Create a student management portal with student directory, attendance marking, and course enrollment counts.",
    planSummary: "Build an educational admin portal with interactive attendance toggles and new student registration.",
    assistantResponse: wrapBuildoraFiles(
      "Created the CampusFlow Student Management Portal with live attendance toggling and quick enrollment creation in `src/App.tsx`.",
      [
        {
          path: "src/App.tsx",
          content: `import React, { useState } from "react";
import { BookOpen, Users, CheckCircle2, Plus, GraduationCap } from "lucide-react";

interface Student {
  id: string;
  name: string;
  course: string;
  present: boolean;
  grade: string;
}

const INITIAL: Student[] = [
  { id: "ST-101", name: "Aarav Kulkarni", course: "Full-Stack AI Systems", present: true, grade: "A" },
  { id: "ST-102", name: "Maya Deshmukh", course: "Cloud Security Architecture", present: true, grade: "A-" },
  { id: "ST-103", name: "Liam O'Connor", course: "Distributed Databases", present: false, grade: "B+" },
];

export default function App() {
  const [students, setStudents] = useState<Student[]>(INITIAL);
  const [newName, setNewName] = useState("");
  const [newCourse, setNewCourse] = useState("Full-Stack AI Systems");

  const toggleAttendance = (id: string) => {
    setStudents((prev) => prev.map((s) => (s.id === id ? { ...s, present: !s.present } : s)));
  };

  const enrollStudent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setStudents((prev) => [
      { id: \`ST-\${104 + prev.length}\`, name: newName.trim(), course: newCourse, present: true, grade: "Pending" },
      ...prev,
    ]);
    setNewName("");
  };

  const presentCount = students.filter((s) => s.present).length;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 p-6 md:p-10 font-sans">
      <div className="max-w-5xl mx-auto">
        <header className="flex flex-wrap items-center justify-between gap-4 mb-8">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-indigo-600 text-white"><GraduationCap className="w-6 h-6" /></div>
            <div>
              <h1 className="text-2xl font-bold">CampusFlow Academic Admin</h1>
              <p className="text-sm text-slate-500">Student roster, attendance, and course progress</p>
            </div>
          </div>
          <div className="flex gap-3 text-sm">
            <span className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 font-medium inline-flex items-center gap-1.5"><Users className="w-4 h-4 text-indigo-600" /> {students.length} Enrolled</span>
            <span className="px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 font-medium inline-flex items-center gap-1.5"><CheckCircle2 className="w-4 h-4" /> {presentCount} Present</span>
          </div>
        </header>

        <form onSubmit={enrollStudent} className="bg-white p-4 rounded-xl border border-slate-200 flex flex-wrap gap-3 mb-6">
          <input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Student full name..." className="flex-1 min-w-[200px] border border-slate-200 rounded-lg px-3 py-2 text-sm" />
          <select value={newCourse} onChange={(e) => setNewCourse(e.target.value)} className="border border-slate-200 rounded-lg px-3 py-2 text-sm bg-white">
            <option>Full-Stack AI Systems</option>
            <option>Cloud Security Architecture</option>
            <option>Distributed Databases</option>
          </select>
          <button type="submit" className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium inline-flex items-center gap-1.5 hover:bg-indigo-700">
            <Plus className="w-4 h-4" /> Enroll Student
          </button>
        </form>

        <div className="bg-white rounded-xl border border-slate-200 divide-y divide-slate-100">
          {students.map((st) => (
            <div key={st.id} className="p-4 flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs text-slate-400">{st.id}</span>
                  <span className="font-semibold">{st.name}</span>
                </div>
                <p className="text-xs text-slate-500 mt-0.5 inline-flex items-center gap-1"><BookOpen className="w-3.5 h-3.5" /> {st.course} · Grade: {st.grade}</p>
              </div>
              <button onClick={() => toggleAttendance(st.id)} className={\`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition \${st.present ? "bg-emerald-100 text-emerald-800" : "bg-rose-100 text-rose-800"}\`}>
                {st.present ? "Present" : "Absent"}
              </button>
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
    id: "init-cyber-auth-portal",
    taskType: "initial_site",
    projectName: "SentinelZero Portal",
    applicationType: "Cybersecurity Platform",
    framework: "Next.js (TypeScript)",
    databasePreference: "Cloud Firestore",
    authRequired: true,
    userRequest: "Create a cybersecurity dashboard with login view, user access role controls, and real-time firewall audit feed.",
    planSummary: "Build a switchable login and zero-trust admin view with user RBAC management.",
    assistantResponse: wrapBuildoraFiles(
      "Built SentinelZero Security Console with an interactive sign-in gate, RBAC user management, and firewall audit log in `src/App.tsx`.",
      [
        {
          path: "src/App.tsx",
          content: `import React, { useState } from "react";
import { Shield, Lock, Users, Activity, LogOut } from "lucide-react";

const USERS_INIT = [
  { email: "secops@sentinel.io", role: "Admin", mfa: true },
  { email: "auditor@sentinel.io", role: "Auditor", mfa: true },
  { email: "deploy@sentinel.io", role: "Operator", mfa: false },
];

export default function App() {
  const [signedIn, setSignedIn] = useState(true);
  const [email, setEmail] = useState("secops@sentinel.io");
  const [team, setTeam] = useState(USERS_INIT);

  const cycleRole = (targetEmail: string) => {
    const order = ["Admin", "Operator", "Auditor"];
    setTeam((prev) =>
      prev.map((u) => (u.email === targetEmail ? { ...u, role: order[(order.indexOf(u.role) + 1) % order.length] } : u))
    );
  };

  if (!signedIn) {
    return (
      <div className="min-h-screen bg-[#070B10] text-slate-100 flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-[#0E1520] border border-cyan-500/20 p-8 rounded-2xl">
          <div className="flex items-center gap-3 mb-6">
            <Shield className="w-7 h-7 text-cyan-400" />
            <h1 className="text-xl font-bold tracking-tight">SentinelZero Sign In</h1>
          </div>
          <label className="text-xs uppercase tracking-wider text-slate-400 block mb-2">Security Operator Email</label>
          <input value={email} onChange={(e) => setEmail(e.target.value)} className="w-full bg-[#070B10] border border-white/15 rounded-xl px-4 py-2.5 text-sm mb-4" />
          <button onClick={() => setSignedIn(true)} className="w-full py-2.5 rounded-xl bg-cyan-500 text-slate-950 font-semibold text-sm flex items-center justify-center gap-2">
            <Lock className="w-4 h-4" /> Enter Zero-Trust Console
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#070B10] text-slate-100 p-6 md:p-10 font-sans">
      <div className="max-w-5xl mx-auto">
        <header className="flex items-center justify-between border-b border-white/10 pb-5 mb-8">
          <div className="flex items-center gap-3">
            <Shield className="w-6 h-6 text-cyan-400" />
            <div>
              <h1 className="text-lg font-bold">SentinelZero Access &amp; Firewall</h1>
              <p className="text-xs text-slate-400">Operator: {email}</p>
            </div>
          </div>
          <button onClick={() => setSignedIn(false)} className="px-3 py-1.5 rounded-lg border border-white/15 text-xs inline-flex items-center gap-1.5 hover:bg-white/5">
            <LogOut className="w-3.5 h-3.5" /> Lock Session
          </button>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <section className="bg-[#0E1520] border border-white/10 rounded-2xl p-5">
            <h2 className="text-sm font-semibold flex items-center gap-2 mb-4"><Users className="w-4 h-4 text-cyan-400" /> Identity &amp; Role Governance</h2>
            <div className="space-y-3">
              {team.map((member) => (
                <div key={member.email} className="p-3 bg-[#070B10] rounded-xl border border-white/10 flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium">{member.email}</p>
                    <span className="text-xs text-slate-400">MFA: {member.mfa ? "Hardware Verified" : "Pending Setup"}</span>
                  </div>
                  <button onClick={() => cycleRole(member.email)} className="px-3 py-1 text-xs rounded-lg bg-cyan-500/15 text-cyan-300 border border-cyan-400/30">{member.role}</button>
                </div>
              ))}
            </div>
          </section>

          <section className="bg-[#0E1520] border border-white/10 rounded-2xl p-5">
            <h2 className="text-sm font-semibold flex items-center gap-2 mb-4"><Activity className="w-4 h-4 text-emerald-400" /> Policy Enforcement Telemetry</h2>
            <ul className="space-y-3 text-sm text-slate-300">
              <li className="p-3 bg-[#070B10] rounded-xl border border-white/10 flex justify-between"><span>TLS 1.3 Strict Mode</span><span className="text-emerald-400 font-mono text-xs">ACTIVE</span></li>
              <li className="p-3 bg-[#070B10] rounded-xl border border-white/10 flex justify-between"><span>Firestore Owner Rules</span><span className="text-emerald-400 font-mono text-xs">VERIFIED</span></li>
              <li className="p-3 bg-[#070B10] rounded-xl border border-white/10 flex justify-between"><span>Brute-Force Rate Limiter</span><span className="text-cyan-400 font-mono text-xs">10 req/min</span></li>
            </ul>
          </section>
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
    id: "init-fintech-wealth",
    taskType: "initial_site",
    projectName: "Aurelia Wealth",
    applicationType: "Custom Application",
    framework: "React + TypeScript",
    databasePreference: "PostgreSQL",
    authRequired: true,
    userRequest: "Build a personal finance and investment allocation tracker with risk slider and transaction feed.",
    planSummary: "Create an interactive portfolio dashboard with dynamic asset allocation calculator.",
    assistantResponse: wrapBuildoraFiles(
      "Created the Aurelia Wealth portfolio tracker with interactive risk allocation sliders and ledger entries in `src/App.tsx`.",
      [
        {
          path: "src/App.tsx",
          content: `import React, { useState } from "react";
import { TrendingUp, CreditCard, Sliders, ArrowUpRight } from "lucide-react";

export default function App() {
  const [equityPct, setEquityPct] = useState(65);
  const bondPct = 100 - equityPct;
  const totalValue = 148500;
  const equityVal = Math.round((totalValue * equityPct) / 100);
  const bondVal = totalValue - equityVal;

  return (
    <div className="min-h-screen bg-[#0D1117] text-stone-100 p-6 md:p-10 font-sans">
      <div className="max-w-5xl mx-auto">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-6 mb-8">
          <div>
            <p className="text-xs font-mono uppercase tracking-widest text-amber-400">Private Treasury</p>
            <h1 className="text-2xl font-bold mt-1">Aurelia Wealth Desk</h1>
          </div>
          <div className="text-right">
            <span className="text-xs text-stone-400">Total Net Assets</span>
            <p className="text-3xl font-bold text-emerald-400">\${totalValue.toLocaleString()}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
          <div className="p-6 rounded-2xl bg-[#161B22] border border-white/10">
            <h2 className="text-sm font-semibold flex items-center gap-2 mb-4"><Sliders className="w-4 h-4 text-amber-400" /> Rebalance Allocation ({equityPct}% / {bondPct}%)</h2>
            <input type="range" min={10} max={90} value={equityPct} onChange={(e) => setEquityPct(Number(e.target.value))} className="w-full accent-amber-400 mb-5" />
            <div className="grid grid-cols-2 gap-4">
              <div className="p-4 rounded-xl bg-black/30 border border-white/5">
                <span className="text-xs text-stone-400">Global Equities</span>
                <p className="text-xl font-bold mt-1">\${equityVal.toLocaleString()}</p>
              </div>
              <div className="p-4 rounded-xl bg-black/30 border border-white/5">
                <span className="text-xs text-stone-400">Treasury Bonds</span>
                <p className="text-xl font-bold mt-1">\${bondVal.toLocaleString()}</p>
              </div>
            </div>
          </div>

          <div className="p-6 rounded-2xl bg-[#161B22] border border-white/10 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold flex items-center gap-2"><TrendingUp className="w-4 h-4 text-emerald-400" /> Projected Yield</h2>
              <span className="text-xs text-emerald-400 inline-flex items-center gap-1">+{(4.2 + equityPct * 0.06).toFixed(1)}% APY <ArrowUpRight className="w-3 h-3" /></span>
            </div>
            <div className="mt-6 space-y-3 text-sm">
              <div className="flex justify-between p-3 rounded-xl bg-black/30"><span className="inline-flex items-center gap-2"><CreditCard className="w-4 h-4 text-stone-400" /> Index Auto-Deposit</span><span className="text-emerald-400 font-mono">+$2,500</span></div>
              <div className="flex justify-between p-3 rounded-xl bg-black/30"><span className="inline-flex items-center gap-2"><CreditCard className="w-4 h-4 text-stone-400" /> Quarterly Dividend</span><span className="text-emerald-400 font-mono">+$840</span></div>
            </div>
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
    id: "init-kanban-sprint",
    taskType: "initial_site",
    projectName: "SprintCraft Board",
    applicationType: "Admin Dashboard",
    framework: "React + TypeScript",
    databasePreference: "Cloud Firestore",
    authRequired: true,
    userRequest: "Build a sprint kanban board where users can add tasks and move cards across Backlog, In Progress, and Done.",
    planSummary: "Implement a 3-column kanban workflow with live card transitions and new ticket creation.",
    assistantResponse: wrapBuildoraFiles(
      "Built the SprintCraft Kanban Board with interactive status transitions and new task creation in `src/App.tsx`.",
      [
        {
          path: "src/App.tsx",
          content: `import React, { useState } from "react";
import { Plus, ChevronRight, Layers } from "lucide-react";

type Status = "Backlog" | "In Progress" | "Done";
interface Task { id: number; title: string; priority: string; status: Status }

const INITIAL: Task[] = [
  { id: 1, title: "Integrate OAuth session cookies", priority: "High", status: "Done" },
  { id: 2, title: "Build monaco editor toolbar", priority: "Medium", status: "In Progress" },
  { id: 3, title: "Add CSV export endpoint", priority: "Low", status: "Backlog" },
];

export default function App() {
  const [tasks, setTasks] = useState<Task[]>(INITIAL);
  const [title, setTitle] = useState("");

  const addTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setTasks((prev) => [...prev, { id: Date.now(), title: title.trim(), priority: "Medium", status: "Backlog" }]);
    setTitle("");
  };

  const advance = (id: number) => {
    const nextMap: Record<Status, Status> = { Backlog: "In Progress", "In Progress": "Done", Done: "Backlog" };
    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, status: nextMap[t.status] } : t)));
  };

  return (
    <div className="min-h-screen bg-[#F5F5F4] text-stone-900 p-6 md:p-10 font-sans">
      <div className="max-w-6xl mx-auto">
        <header className="flex flex-wrap items-center justify-between gap-4 mb-8">
          <div className="flex items-center gap-2.5">
            <Layers className="w-6 h-6 text-rose-700" />
            <h1 className="text-2xl font-bold tracking-tight">SprintCraft Workspace</h1>
          </div>
          <form onSubmit={addTask} className="flex gap-2">
            <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="New sprint ticket..." className="bg-white border border-stone-300 rounded-xl px-3.5 py-2 text-sm w-60" />
            <button type="submit" className="px-4 py-2 bg-stone-900 text-white rounded-xl text-sm font-medium inline-flex items-center gap-1"><Plus className="w-4 h-4" /> Add</button>
          </form>
        </header>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {(["Backlog", "In Progress", "Done"] as Status[]).map((col) => (
            <div key={col} className="bg-stone-200/70 rounded-2xl p-4">
              <h2 className="text-xs font-bold uppercase tracking-wider text-stone-600 mb-3 flex justify-between">
                <span>{col}</span><span>{tasks.filter((t) => t.status === col).length}</span>
              </h2>
              <div className="space-y-3">
                {tasks.filter((t) => t.status === col).map((t) => (
                  <div key={t.id} className="bg-white p-4 rounded-xl border border-stone-200 shadow-xs">
                    <span className="text-[11px] font-mono px-2 py-0.5 bg-stone-100 rounded text-stone-600">{t.priority}</span>
                    <p className="font-medium text-sm mt-2 mb-3">{t.title}</p>
                    <button onClick={() => advance(t.id)} className="text-xs font-semibold text-rose-700 inline-flex items-center gap-1 hover:underline">
                      Move Stage <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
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
    id: "init-dining-reservation",
    taskType: "initial_site",
    projectName: "Saffron & Ember",
    applicationType: "Business Website",
    framework: "React + TypeScript",
    databasePreference: "Cloud Firestore",
    authRequired: false,
    userRequest: "Design a fine dining restaurant landing page with interactive tasting menu filter and table reservation confirmation.",
    planSummary: "Create an editorial restaurant site with dietary menu filters and booking state.",
    assistantResponse: wrapBuildoraFiles(
      "Built the Saffron & Ember fine dining website with interactive tasting menu filters and instant reservation booking in `src/App.tsx`.",
      [
        {
          path: "src/App.tsx",
          content: `import React, { useState } from "react";
import { Calendar, Clock, MapPin, Users, CheckCircle2 } from "lucide-react";

const MENU = [
  { dish: "Charred Heirloom Carrot Tartare", course: "Starter", dietary: "Vegan", price: 22 },
  { dish: "Wood-Fired Sea Bass & Saffron Emulsion", course: "Main", dietary: "Gluten-Free", price: 46 },
  { dish: "Black Truffle Brioche Mille-Feuille", course: "Main", dietary: "Chef Signature", price: 54 },
  { dish: "Roasted Fig & Smoked Honey Custard", course: "Dessert", dietary: "Vegetarian", price: 19 },
];

export default function App() {
  const [course, setCourse] = useState("All");
  const [guests, setGuests] = useState(2);
  const [timeSlot, setTimeSlot] = useState("7:30 PM");
  const [confirmed, setConfirmed] = useState(false);

  const visible = MENU.filter((m) => course === "All" || m.course === course);

  return (
    <div className="min-h-screen bg-[#1A1614] text-[#F4EFE6] p-6 md:p-12 font-sans">
      <div className="max-w-5xl mx-auto">
        <header className="border-b border-white/10 pb-8 mb-10 flex flex-wrap justify-between items-end gap-6">
          <div>
            <p className="font-mono text-xs tracking-widest uppercase text-amber-400">Open Hearth Bistro · Mumbai</p>
            <h1 className="text-4xl md:text-6xl font-bold tracking-tight mt-2">SAFFRON &amp; EMBER</h1>
          </div>
          <span className="text-xs text-stone-400 inline-flex items-center gap-1.5"><MapPin className="w-4 h-4 text-amber-400" /> Kala Ghoda Arts District</span>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-7">
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-xl font-semibold">Seasonal Tasting</h2>
              <div className="flex gap-2">
                {["All", "Starter", "Main", "Dessert"].map((c) => (
                  <button key={c} onClick={() => setCourse(c)} className={\`px-3 py-1 text-xs uppercase border \${course === c ? "bg-amber-400 text-black border-amber-400 font-semibold" : "border-white/20"}\`}>{c}</button>
                ))}
              </div>
            </div>
            <div className="divide-y divide-white/10 border-y border-white/10">
              {visible.map((item) => (
                <div key={item.dish} className="py-4 flex justify-between items-center gap-4">
                  <div>
                    <p className="font-medium">{item.dish}</p>
                    <span className="text-xs text-amber-300/80">{item.course} · {item.dietary}</span>
                  </div>
                  <span className="font-mono">\${item.price}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 bg-[#241E1B] border border-white/10 p-6 h-fit">
            <h3 className="text-lg font-semibold mb-4">Reserve a Table</h3>
            {confirmed ? (
              <div className="p-4 bg-emerald-500/10 border border-emerald-400/30 text-emerald-300 text-sm space-y-2">
                <p className="font-semibold inline-flex items-center gap-2"><CheckCircle2 className="w-4 h-4" /> Table Confirmed</p>
                <p>{guests} guests reserved for {timeSlot} tonight.</p>
                <button onClick={() => setConfirmed(false)} className="text-xs underline">Modify Booking</button>
              </div>
            ) : (
              <div className="space-y-4 text-sm">
                <div className="flex items-center justify-between border border-white/15 p-3">
                  <span className="inline-flex items-center gap-2 text-stone-300"><Users className="w-4 h-4" /> Guests</span>
                  <div className="flex gap-2">
                    {[2, 4, 6].map((n) => (
                      <button key={n} onClick={() => setGuests(n)} className={\`px-2.5 py-0.5 border text-xs \${guests === n ? "bg-amber-400 text-black border-amber-400" : "border-white/20"}\`}>{n}</button>
                    ))}
                  </div>
                </div>
                <div className="flex items-center justify-between border border-white/15 p-3">
                  <span className="inline-flex items-center gap-2 text-stone-300"><Clock className="w-4 h-4" /> Seating</span>
                  <select value={timeSlot} onChange={(e) => setTimeSlot(e.target.value)} className="bg-[#1A1614] border border-white/20 px-2 py-1 text-xs">
                    <option>6:30 PM</option><option>7:30 PM</option><option>9:00 PM</option>
                  </select>
                </div>
                <button onClick={() => setConfirmed(true)} className="w-full py-3 bg-amber-400 text-black font-bold uppercase tracking-widest text-xs inline-flex items-center justify-center gap-2">
                  <Calendar className="w-4 h-4" /> Confirm Seating
                </button>
              </div>
            )}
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
    id: "init-multifile-studio",
    taskType: "initial_site",
    projectName: "Modular Editorial App",
    applicationType: "Business Website",
    framework: "Next.js (TypeScript)",
    databasePreference: "None",
    authRequired: false,
    userRequest: "Create a clean modular AI agency website with separate Navbar and HeroShowcase components imported into src/App.tsx.",
    planSummary: "Split Navbar, HeroShowcase, and root App into clean reusable TypeScript components.",
    assistantResponse: wrapBuildoraFiles(
      "Created a clean modular multi-file AI agency site with `src/App.tsx`, `src/components/Navbar.tsx`, and `src/components/Capabilities.tsx`.",
      [
        {
          path: "src/App.tsx",
          content: `import React, { useState } from "react";
import { ArrowRight } from "lucide-react";
import { Navbar } from "./components/Navbar";
import { Capabilities } from "./components/Capabilities";

export default function App() {
  const [activeTrack, setActiveTrack] = useState("Product");

  return (
    <div className="min-h-screen bg-[#EFECE6] text-[#141414] font-sans">
      <Navbar activeTrack={activeTrack} onSelectTrack={setActiveTrack} />
      <main className="max-w-6xl mx-auto px-6 py-14">
        <p className="font-mono text-xs tracking-widest uppercase text-[#6F0D10] mb-3">/ MODULAR ARCHITECTURE · {activeTrack}</p>
        <h1 className="text-5xl md:text-7xl font-bold uppercase tracking-tight leading-none mb-6">
          SYSTEMS BUILT FOR VELOCITY.
        </h1>
        <p className="max-w-xl text-base text-[#141414]/75 mb-8">
          Full-stack engineering, AI workflow automation, and tactile digital brand architecture crafted under one roof.
        </p>
        <button className="px-6 py-3 bg-[#141414] text-[#EFECE6] text-xs font-mono uppercase tracking-widest inline-flex items-center gap-2 hover:bg-[#6F0D10] transition">
          Launch Architecture Review <ArrowRight className="w-4 h-4" />
        </button>
        <Capabilities selected={activeTrack} />
      </main>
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
    <header className="border-b border-[#141414]/15 px-6 py-4 max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-4">
      <div className="flex items-center gap-2 font-bold tracking-widest uppercase">
        <Sparkles className="w-4 h-4 text-[#6F0D10]" />
        <span>KINETIC LABS</span>
      </div>
      <div className="flex gap-2">
        {["Product", "Design", "AI Agents"].map((item) => (
          <button
            key={item}
            onClick={() => onSelectTrack(item)}
            className={\`px-3 py-1.5 text-xs font-mono uppercase tracking-wider \${activeTrack === item ? "bg-[#0D343E] text-[#EFECE6]" : "hover:bg-black/5"}\`}
          >
            {item}
          </button>
        ))}
      </div>
    </header>
  );
}`,
        },
        {
          path: "src/components/Capabilities.tsx",
          content: `import React from "react";
import { Code2, Database, Shield } from "lucide-react";

const CARDS = [
  { track: "Product", title: "Production React UI", desc: "Modular TypeScript views compiled with zero bundle bloat.", icon: Code2 },
  { track: "Design", title: "Editorial Grids", desc: "Swiss-inspired typography paired with crisp contrast tokens.", icon: Shield },
  { track: "AI Agents", title: "Multi-Agent Pipelines", desc: "Planner, Schema, and Verification steps with strict safety checks.", icon: Database },
];

export function Capabilities({ selected }: { selected: string }) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-5 mt-12">
      {CARDS.map((card) => {
        const Icon = card.icon;
        const active = card.track === selected;
        return (
          <div key={card.title} className={\`p-6 border transition \${active ? "bg-[#0D343E] text-[#EFECE6] border-[#0D343E]" : "bg-white/70 border-[#141414]/15"}\`}>
            <Icon className="w-5 h-5 mb-4" />
            <h2 className="font-bold uppercase tracking-tight mb-2">{card.title}</h2>
            <p className="text-sm opacity-80">{card.desc}</p>
          </div>
        );
      })}
    </div>
  );
}`,
        },
      ]
    ),
  },
  {
    id: "init-clinic-healthcare",
    taskType: "initial_site",
    projectName: "CarePulse Clinic",
    applicationType: "Business Website",
    framework: "Next.js (TypeScript)",
    databasePreference: "PostgreSQL",
    authRequired: true,
    userRequest: "Create a medical clinic patient booking website with doctor specialization filter and appointment confirmation.",
    planSummary: "Build a healthcare appointment interface with specialist filtering and slot booking.",
    assistantResponse: wrapBuildoraFiles(
      "Created the CarePulse Clinic booking portal with department filters and live appointment slot confirmation in `src/App.tsx`.",
      [
        {
          path: "src/App.tsx",
          content: `import React, { useState } from "react";
import { Calendar, Clock, CheckCircle2, Activity, Users } from "lucide-react";

const DOCTORS = [
  { id: 1, name: "Dr. Elena Rao", specialty: "Cardiology", slot: "10:30 AM", fee: 120 },
  { id: 2, name: "Dr. Marcus Chen", specialty: "Dermatology", slot: "02:15 PM", fee: 95 },
  { id: 3, name: "Dr. Priya Nair", specialty: "Pediatrics", slot: "04:00 PM", fee: 85 },
];

export default function App() {
  const [specialty, setSpecialty] = useState("All");
  const [bookedId, setBookedId] = useState<number | null>(null);
  const visible = DOCTORS.filter((d) => specialty === "All" || d.specialty === specialty);

  return (
    <div className="min-h-screen bg-[#F4F9F9] text-slate-900 p-6 md:p-10 font-sans">
      <div className="max-w-5xl mx-auto">
        <header className="flex flex-wrap items-center justify-between gap-4 mb-8 bg-white p-6 rounded-2xl border border-teal-100">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-teal-600 text-white flex items-center justify-center"><Activity className="w-5 h-5" /></div>
            <div>
              <h1 className="text-xl font-bold">CarePulse Medical Center</h1>
              <p className="text-xs text-slate-500">Same-day specialist consultations</p>
            </div>
          </div>
          <div className="flex gap-2">
            {["All", "Cardiology", "Dermatology", "Pediatrics"].map((sp) => (
              <button key={sp} onClick={() => setSpecialty(sp)} className={\`px-3 py-1.5 rounded-lg text-xs font-medium \${specialty === sp ? "bg-teal-600 text-white" : "bg-teal-50 text-teal-800"}\`}>{sp}</button>
            ))}
          </div>
        </header>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {visible.map((doc) => (
            <div key={doc.id} className="bg-white rounded-2xl border border-slate-200 p-6 flex flex-col justify-between">
              <div>
                <div className="w-12 h-12 rounded-full bg-teal-50 text-teal-700 flex items-center justify-center mb-4"><Users className="w-5 h-5" /></div>
                <span className="text-xs font-semibold uppercase tracking-wider text-teal-600">{doc.specialty}</span>
                <h2 className="text-lg font-bold mt-1">{doc.name}</h2>
                <p className="text-xs text-slate-500 mt-2 inline-flex items-center gap-1.5"><Clock className="w-3.5 h-3.5" /> Next slot: {doc.slot} · \${doc.fee}</p>
              </div>
              <button
                onClick={() => setBookedId(doc.id)}
                className={\`mt-6 w-full py-2.5 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 \${bookedId === doc.id ? "bg-emerald-100 text-emerald-800" : "bg-teal-600 text-white hover:bg-teal-700"}\`}
              >
                {bookedId === doc.id ? <><CheckCircle2 className="w-4 h-4" /> Booked</> : <><Calendar className="w-4 h-4" /> Reserve Slot</>}
              </button>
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
    id: "init-devops-status",
    taskType: "initial_site",
    projectName: "CloudBeacon Status",
    applicationType: "Admin Dashboard",
    framework: "Next.js (TypeScript)",
    databasePreference: "PostgreSQL",
    authRequired: false,
    userRequest: "Build a cloud infrastructure status page showing region uptime percentages, incident timeline, and manual health refresh.",
    planSummary: "Implement live region uptime monitors and incident filter tabs.",
    assistantResponse: wrapBuildoraFiles(
      "Built the CloudBeacon infrastructure status dashboard with live latency refresh and regional uptime monitors in `src/App.tsx`.",
      [
        {
          path: "src/App.tsx",
          content: `import React, { useState } from "react";
import { Globe, CheckCircle2, Activity, RefreshCw } from "lucide-react";

const REGIONS = [
  { region: "us-east-1 (Virginia)", latency: 19, uptime: "99.99%", healthy: true },
  { region: "eu-central-1 (Frankfurt)", latency: 34, uptime: "99.98%", healthy: true },
  { region: "ap-south-1 (Mumbai)", latency: 41, uptime: "99.95%", healthy: true },
];

export default function App() {
  const [regions, setRegions] = useState(REGIONS);
  const [checkedAt, setCheckedAt] = useState("Just now");

  const recheck = () => {
    setRegions((prev) => prev.map((r) => ({ ...r, latency: Math.max(12, r.latency + (r.latency % 5) - 2) })));
    setCheckedAt(new Date().toLocaleTimeString());
  };

  return (
    <div className="min-h-screen bg-[#0B1118] text-slate-100 p-6 md:p-10 font-sans">
      <div className="max-w-4xl mx-auto">
        <div className="p-6 rounded-2xl bg-emerald-500/10 border border-emerald-400/25 flex flex-wrap items-center justify-between gap-4 mb-8">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="w-7 h-7 text-emerald-400" />
            <div>
              <h1 className="text-xl font-bold">All Systems Operational</h1>
              <p className="text-xs text-slate-400">Last telemetry check: {checkedAt}</p>
            </div>
          </div>
          <button onClick={recheck} className="px-4 py-2 rounded-xl bg-slate-900 border border-white/15 text-xs font-semibold inline-flex items-center gap-2 hover:bg-slate-800">
            <RefreshCw className="w-3.5 h-3.5" /> Ping Regions
          </button>
        </div>

        <div className="space-y-3">
          {regions.map((item) => (
            <div key={item.region} className="p-5 rounded-xl bg-slate-900/70 border border-white/10 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <Globe className="w-4 h-4 text-sky-400" />
                <span className="font-medium text-sm">{item.region}</span>
              </div>
              <div className="flex items-center gap-5 text-xs font-mono">
                <span className="text-slate-400 inline-flex items-center gap-1"><Activity className="w-3.5 h-3.5 text-emerald-400" /> {item.latency} ms</span>
                <span className="text-emerald-400">{item.uptime} SLA</span>
              </div>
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
    id: "init-ev-configurator",
    taskType: "initial_site",
    projectName: "VoltDrive Studio",
    applicationType: "Custom Application",
    framework: "React + TypeScript",
    databasePreference: "None",
    authRequired: false,
    userRequest: "Create an electric vehicle configurator allowing trim level, exterior color, and dual-motor upgrade selection with live pricing.",
    planSummary: "Build an interactive EV pricing configurator with color swatches and performance specs.",
    assistantResponse: wrapBuildoraFiles(
      "Created the VoltDrive EV Configurator with interactive trim, paint, and range calculations in `src/App.tsx`.",
      [
        {
          path: "src/App.tsx",
          content: `import React, { useState } from "react";
import { Zap, ArrowRight, CheckCircle2 } from "lucide-react";

const TRIMS = [
  { id: "rwd", name: "Standard Range RWD", price: 42900, range: 285, zeroToSixty: "5.2s" },
  { id: "awd", name: "Long Range Dual-Motor", price: 51900, range: 358, zeroToSixty: "3.7s" },
  { id: "perf", name: "Apex Performance AWD", price: 61400, range: 325, zeroToSixty: "2.8s" },
];

const COLORS = [
  { name: "Obsidian Metallic", swatch: "#18181B", extra: 0 },
  { name: "Glacier Silver", swatch: "#D4D4D8", extra: 1000 },
  { name: "Crimson Lacquer", swatch: "#7F1D1D", extra: 1800 },
];

export default function App() {
  const [trim, setTrim] = useState(TRIMS[1]);
  const [paint, setPaint] = useState(COLORS[0]);
  const [reserved, setReserved] = useState(false);
  const total = trim.price + paint.extra;

  return (
    <div className="min-h-screen bg-[#101214] text-zinc-100 p-6 md:p-12 font-sans">
      <div className="max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 bg-[#181B20] border border-white/10 rounded-3xl p-8">
          <div className="flex items-center justify-between mb-8">
            <span className="font-mono text-xs tracking-widest uppercase text-sky-400 inline-flex items-center gap-1.5"><Zap className="w-4 h-4" /> VoltDrive Series S</span>
            <span className="text-xs text-zinc-400">{paint.name}</span>
          </div>
          <div className="h-52 rounded-2xl border border-white/10 flex items-center justify-center mb-8" style={{ background: \`radial-gradient(circle at 30% 30%, \${paint.swatch}, #090A0C)\` }}>
            <span className="text-3xl font-bold tracking-tight uppercase">{trim.name}</span>
          </div>
          <div className="grid grid-cols-3 gap-4 text-center">
            <div className="p-4 bg-black/30 rounded-xl"><p className="text-2xl font-bold">{trim.range} mi</p><span className="text-xs text-zinc-400">EPA Range</span></div>
            <div className="p-4 bg-black/30 rounded-xl"><p className="text-2xl font-bold">{trim.zeroToSixty}</p><span className="text-xs text-zinc-400">0-60 mph</span></div>
            <div className="p-4 bg-black/30 rounded-xl"><p className="text-2xl font-bold">250 kW</p><span className="text-xs text-zinc-400">Peak Charge</span></div>
          </div>
        </div>

        <div className="lg:col-span-5 space-y-6">
          <div>
            <h2 className="text-xs font-mono uppercase tracking-widest text-zinc-400 mb-3">1. Select Powertrain</h2>
            <div className="space-y-2.5">
              {TRIMS.map((t) => (
                <button key={t.id} onClick={() => setTrim(t)} className={\`w-full p-4 rounded-xl border text-left flex justify-between items-center \${trim.id === t.id ? "border-sky-400 bg-sky-500/10" : "border-white/10 bg-[#181B20]"}\`}>
                  <span className="font-semibold text-sm">{t.name}</span>
                  <span className="font-mono text-sm">\${t.price.toLocaleString()}</span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <h2 className="text-xs font-mono uppercase tracking-widest text-zinc-400 mb-3">2. Exterior Finish</h2>
            <div className="flex gap-3">
              {COLORS.map((c) => (
                <button key={c.name} onClick={() => setPaint(c)} className={\`flex-1 p-3 rounded-xl border text-left \${paint.name === c.name ? "border-sky-400" : "border-white/10"}\`}>
                  <div className="w-6 h-6 rounded-full border border-white/25 mb-2" style={{ backgroundColor: c.swatch }} />
                  <p className="text-xs font-medium">{c.name}</p>
                </button>
              ))}
            </div>
          </div>

          <div className="p-5 rounded-2xl bg-[#181B20] border border-white/10">
            <div className="flex justify-between items-baseline mb-4">
              <span className="text-sm text-zinc-400">Configured Price</span>
              <span className="text-3xl font-bold font-mono">\${total.toLocaleString()}</span>
            </div>
            <button onClick={() => setReserved(true)} className="w-full py-3 rounded-xl bg-sky-400 text-black font-bold text-xs uppercase tracking-widest inline-flex items-center justify-center gap-2">
              {reserved ? <><CheckCircle2 className="w-4 h-4" /> Build Reserved</> : <>Order Configuration <ArrowRight className="w-4 h-4" /></>}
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
    id: "init-music-studio",
    taskType: "initial_site",
    projectName: "SonarWave Audio",
    applicationType: "Custom Application",
    framework: "React + TypeScript",
    databasePreference: "None",
    authRequired: false,
    userRequest: "Create a podcast and audio studio player with track queue selection and play/pause controls.",
    planSummary: "Build a dark audio player UI with interactive playlist selection and playback state.",
    assistantResponse: wrapBuildoraFiles(
      "Built the SonarWave Audio player with interactive queue selection and play/pause transport state in `src/App.tsx`.",
      [
        {
          path: "src/App.tsx",
          content: `import React, { useState } from "react";
import { Play, Pause, Activity, Star } from "lucide-react";

const TRACKS = [
  { id: 1, title: "Ep 42: Local LLMs on Edge GPUs", host: "Buildora Engineering", duration: "38:15", bpm: "118" },
  { id: 2, title: "Ep 41: Zero-Trust Web Architecture", host: "Security Deep Dive", duration: "44:02", bpm: "124" },
  { id: 3, title: "Ep 40: Editorial Typography Systems", host: "Design Craft", duration: "29:40", bpm: "96" },
];

export default function App() {
  const [current, setCurrent] = useState(TRACKS[0]);
  const [playing, setPlaying] = useState(false);

  return (
    <div className="min-h-screen bg-[#0D0B14] text-zinc-100 p-6 md:p-12 font-sans">
      <div className="max-w-3xl mx-auto">
        <div className="p-8 rounded-3xl bg-gradient-to-br from-violet-950/60 to-slate-900 border border-violet-400/20 mb-8">
          <div className="flex items-center justify-between text-xs uppercase tracking-widest text-violet-300 mb-4">
            <span className="inline-flex items-center gap-1.5"><Activity className="w-4 h-4" /> Studio Stream</span>
            <span>{current.duration}</span>
          </div>
          <h1 className="text-2xl md:text-3xl font-bold mb-1">{current.title}</h1>
          <p className="text-sm text-zinc-400 mb-6">{current.host}</p>
          <button onClick={() => setPlaying((p) => !p)} className="px-6 py-3 rounded-full bg-violet-500 text-white font-semibold text-sm inline-flex items-center gap-2 hover:bg-violet-400 transition">
            {playing ? <><Pause className="w-4 h-4" /> Pause Playback</> : <><Play className="w-4 h-4" /> Play Episode</>}
          </button>
        </div>

        <div className="space-y-2.5">
          {TRACKS.map((track) => (
            <button key={track.id} onClick={() => { setCurrent(track); setPlaying(true); }} className={\`w-full p-4 rounded-2xl border text-left flex items-center justify-between transition \${current.id === track.id ? "bg-violet-500/15 border-violet-400/40" : "bg-white/[0.03] border-white/10 hover:bg-white/[0.06]"}\`}>
              <div>
                <p className="font-semibold text-sm">{track.title}</p>
                <p className="text-xs text-zinc-400">{track.host}</p>
              </div>
              <span className="text-xs font-mono text-zinc-400 inline-flex items-center gap-2"><Star className="w-3.5 h-3.5 text-amber-400" /> {track.duration}</span>
            </button>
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
    id: "init-warehouse-inventory",
    taskType: "initial_site",
    projectName: "StockForge ERP",
    applicationType: "Admin Dashboard",
    framework: "Next.js (TypeScript)",
    databasePreference: "PostgreSQL",
    authRequired: true,
    userRequest: "Create a warehouse inventory ERP dashboard with low-stock warning badges and one-click restock quantity buttons.",
    planSummary: "Implement inventory SKU stock counters with low-stock filters and live restock updates.",
    assistantResponse: wrapBuildoraFiles(
      "Built the StockForge Inventory ERP dashboard with live low-stock alerts and restock controls in `src/App.tsx`.",
      [
        {
          path: "src/App.tsx",
          content: `import React, { useState } from "react";
import { Database, AlertTriangle, Plus, Search } from "lucide-react";

const SKUS = [
  { sku: "NV-RTX-3050", name: "GPU Compute Module", stock: 4, reorderAt: 10, aisle: "A-12" },
  { sku: "SSD-NVME-2T", name: "2TB Enterprise NVMe", stock: 28, reorderAt: 12, aisle: "B-04" },
  { sku: "PSU-850G", name: "850W Modular Supply", stock: 7, reorderAt: 10, aisle: "C-08" },
];

export default function App() {
  const [items, setItems] = useState(SKUS);
  const [query, setQuery] = useState("");

  const restock = (sku: string) => {
    setItems((prev) => prev.map((it) => (it.sku === sku ? { ...it, stock: it.stock + 10 } : it)));
  };

  const visible = items.filter((i) => i.name.toLowerCase().includes(query.toLowerCase()) || i.sku.toLowerCase().includes(query.toLowerCase()));

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 p-6 md:p-10 font-sans">
      <div className="max-w-5xl mx-auto">
        <header className="flex flex-wrap items-center justify-between gap-4 mb-8">
          <div className="flex items-center gap-3">
            <Database className="w-6 h-6 text-slate-900" />
            <h1 className="text-2xl font-bold">StockForge Warehouse ERP</h1>
          </div>
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Filter SKU or item..." className="bg-white border border-slate-300 rounded-xl pl-9 pr-3 py-1.5 text-sm" />
          </div>
        </header>

        <div className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100">
          {visible.map((item) => {
            const low = item.stock < item.reorderAt;
            return (
              <div key={item.sku} className="p-5 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2.5">
                    <span className="font-mono text-xs text-slate-500">{item.sku}</span>
                    <span className="font-semibold">{item.name}</span>
                    {low && <span className="text-xs px-2 py-0.5 bg-amber-100 text-amber-800 rounded-full inline-flex items-center gap-1"><AlertTriangle className="w-3 h-3" /> Low Stock</span>}
                  </div>
                  <p className="text-xs text-slate-500 mt-1">Aisle {item.aisle} · Threshold {item.reorderAt} units</p>
                </div>
                <div className="flex items-center gap-4">
                  <span className="font-mono font-bold text-lg">{item.stock} units</span>
                  <button onClick={() => restock(item.sku)} className="px-3.5 py-2 bg-slate-900 text-white rounded-xl text-xs font-semibold inline-flex items-center gap-1 hover:bg-slate-800">
                    <Plus className="w-3.5 h-3.5" /> Restock +10
                  </button>
                </div>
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
  {
    id: "init-event-conference",
    taskType: "initial_site",
    projectName: "BuildConf 2027",
    applicationType: "Business Website",
    framework: "React + TypeScript",
    databasePreference: "None",
    authRequired: false,
    userRequest: "Create a developer conference website with day schedule tabs, speaker roster, and pass tier selector.",
    planSummary: "Build an engineering summit landing page with day filter tabs and ticket checkout preview.",
    assistantResponse: wrapBuildoraFiles(
      "Created the BuildConf Developer Summit landing page with interactive schedule tabs and pass selector in `src/App.tsx`.",
      [
        {
          path: "src/App.tsx",
          content: `import React, { useState } from "react";
import { Calendar, Code2, MapPin, CheckCircle2 } from "lucide-react";

const SESSIONS = [
  { day: "Day 1", time: "09:30", title: "Autonomous Multi-Agent Codegen", speaker: "Dr. Meera Patel" },
  { day: "Day 1", time: "14:00", title: "Local Quantized GGUF Runtimes", speaker: "Alexei Volkov" },
  { day: "Day 2", time: "10:15", title: "Zero-Trust Sandbox Previews", speaker: "Hannah Lind" },
];

export default function App() {
  const [day, setDay] = useState("Day 1");
  const [pass, setPass] = useState("Builder Pass ($199)");
  const visible = SESSIONS.filter((s) => s.day === day);

  return (
    <div className="min-h-screen bg-[#0D141C] text-[#EFECE6] p-6 md:p-12 font-sans">
      <div className="max-w-5xl mx-auto">
        <div className="border-b border-white/15 pb-8 mb-8 flex flex-wrap justify-between items-end gap-4">
          <div>
            <span className="text-xs font-mono uppercase tracking-widest text-rose-400 inline-flex items-center gap-1.5"><Code2 className="w-4 h-4" /> Annual Engineering Summit</span>
            <h1 className="text-4xl md:text-6xl font-bold uppercase tracking-tight mt-2">BUILDCONF 2027</h1>
          </div>
          <span className="text-xs text-white/70 inline-flex items-center gap-1.5"><MapPin className="w-4 h-4 text-rose-400" /> Bengaluru · Oct 14-15</span>
        </div>

        <div className="flex gap-2 mb-6">
          {["Day 1", "Day 2"].map((d) => (
            <button key={d} onClick={() => setDay(d)} className={\`px-4 py-2 text-xs uppercase tracking-widest border \${day === d ? "bg-[#6F0D10] border-[#6F0D10] font-bold" : "border-white/20"}\`}>{d}</button>
          ))}
        </div>

        <div className="space-y-3 mb-10">
          {visible.map((s) => (
            <div key={s.title} className="p-5 bg-[#121D27] border border-white/10 flex flex-wrap items-center justify-between gap-4">
              <div>
                <span className="font-mono text-xs text-rose-300 inline-flex items-center gap-1.5"><Calendar className="w-3.5 h-3.5" /> {s.time} IST</span>
                <h2 className="text-lg font-semibold mt-1">{s.title}</h2>
              </div>
              <span className="text-sm text-white/75">{s.speaker}</span>
            </div>
          ))}
        </div>

        <div className="p-6 bg-[#121D27] border border-white/15 flex flex-wrap items-center justify-between gap-4">
          <div className="flex gap-2">
            {["Builder Pass ($199)", "Team Pass ($499)"].map((tier) => (
              <button key={tier} onClick={() => setPass(tier)} className={\`px-4 py-2 text-xs border \${pass === tier ? "bg-white text-black border-white font-semibold" : "border-white/20"}\`}>{tier}</button>
            ))}
          </div>
          <span className="text-xs font-mono text-emerald-300 inline-flex items-center gap-1.5"><CheckCircle2 className="w-4 h-4" /> Selected: {pass}</span>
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
    id: "init-lms-quiz",
    taskType: "initial_site",
    projectName: "CodeForge Academy",
    applicationType: "Educational Platform",
    framework: "React + TypeScript",
    databasePreference: "None",
    authRequired: false,
    userRequest: "Build an interactive coding lesson and knowledge check quiz UI tracking completed modules and score.",
    planSummary: "Create a split lesson curriculum and live interactive quiz validator.",
    assistantResponse: wrapBuildoraFiles(
      "Created the CodeForge Academy lesson & quiz workspace with module completion tracking in `src/App.tsx`.",
      [
        {
          path: "src/App.tsx",
          content: `import React, { useState } from "react";
import { BookOpen, CheckCircle2, Award } from "lucide-react";

const MODULES = [
  { id: 1, title: "1. TypeScript Strict Generics", question: "Which utility constructs a read-only object type?", choices: ["Partial<T>", "Readonly<T>", "Pick<T, K>"], answer: 1 },
  { id: 2, title: "2. React State Batching", question: "When should functional state updates setCount(c => c + 1) be used?", choices: ["Never", "When new state depends on previous state", "Only in CSS"], answer: 1 },
];

export default function App() {
  const [activeIdx, setActiveIdx] = useState(0);
  const [completed, setCompleted] = useState<number[]>([]);
  const [feedback, setFeedback] = useState<string | null>(null);
  const mod = MODULES[activeIdx];

  const selectChoice = (idx: number) => {
    if (idx === mod.answer) {
      setFeedback("Correct! Module marked complete.");
      setCompleted((prev) => (prev.includes(mod.id) ? prev : [...prev, mod.id]));
    } else {
      setFeedback("Not quite — review the concept and try again.");
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-6 md:p-10 font-sans">
      <div className="max-w-4xl mx-auto">
        <header className="flex items-center justify-between border-b border-white/10 pb-5 mb-8">
          <div className="flex items-center gap-2.5"><BookOpen className="w-5 h-5 text-amber-400" /><h1 className="text-xl font-bold">CodeForge Interactive Lab</h1></div>
          <span className="text-xs font-mono px-3 py-1 rounded-full bg-amber-400/15 text-amber-300 inline-flex items-center gap-1.5"><Award className="w-3.5 h-3.5" /> {completed.length}/{MODULES.length} Completed</span>
        </header>

        <div className="flex gap-3 mb-6">
          {MODULES.map((m, i) => (
            <button key={m.id} onClick={() => { setActiveIdx(i); setFeedback(null); }} className={\`px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 \${activeIdx === i ? "bg-amber-400 text-black" : "bg-slate-900 border border-white/10"}\`}>
              {completed.includes(m.id) && <CheckCircle2 className="w-3.5 h-3.5" />} {m.title}
            </button>
          ))}
        </div>

        <div className="p-6 rounded-2xl bg-slate-900 border border-white/10">
          <h2 className="text-lg font-semibold mb-4">{mod.question}</h2>
          <div className="space-y-2.5">
            {mod.choices.map((c, idx) => (
              <button key={c} onClick={() => selectChoice(idx)} className="w-full p-3.5 rounded-xl bg-slate-950 border border-white/10 text-left text-sm hover:border-amber-400 transition">
                {c}
              </button>
            ))}
          </div>
          {feedback && <p className="mt-4 text-sm text-amber-300 font-medium">{feedback}</p>}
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
    id: "init-realestate-listings",
    taskType: "initial_site",
    projectName: "Vanguard Estates",
    applicationType: "Business Website",
    framework: "React + TypeScript",
    databasePreference: "PostgreSQL",
    authRequired: false,
    userRequest: "Build a real estate marketplace with wishlist hearting, price filter slider, and city selector.",
    planSummary: "Create property cards with max-budget filter slider and saved shortlist counter.",
    assistantResponse: wrapBuildoraFiles(
      "Built the Vanguard Estates property explorer with budget filtering and saved shortlist tracking in `src/App.tsx`.",
      [
        {
          path: "src/App.tsx",
          content: `import React, { useState } from "react";
import { MapPin, Star, Sliders } from "lucide-react";

const HOMES = [
  { id: 1, title: "Glass Courtyard Villa", city: "Austin", price: 890000, beds: 4 },
  { id: 2, title: "Skyline Corner Loft", city: "Seattle", price: 620000, beds: 2 },
  { id: 3, title: "Cedar Ridge Residence", city: "Austin", price: 540000, beds: 3 },
];

export default function App() {
  const [maxPrice, setMaxPrice] = useState(950000);
  const [saved, setSaved] = useState<number[]>([]);
  const visible = HOMES.filter((h) => h.price <= maxPrice);

  const toggleSave = (id: number) => {
    setSaved((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  return (
    <div className="min-h-screen bg-[#EFECE6] text-[#141414] p-6 md:p-10 font-sans">
      <div className="max-w-5xl mx-auto">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-black/15 pb-6 mb-8">
          <h1 className="text-2xl font-bold uppercase tracking-tight">Vanguard Estates</h1>
          <div className="flex items-center gap-4 text-sm">
            <span className="inline-flex items-center gap-1.5 font-mono text-xs"><Sliders className="w-3.5 h-3.5" /> Max \${(maxPrice / 1000).toFixed(0)}k</span>
            <input type="range" min={500000} max={1000000} step={20000} value={maxPrice} onChange={(e) => setMaxPrice(Number(e.target.value))} className="accent-[#6F0D10]" />
            <span className="px-3 py-1 bg-[#141414] text-[#EFECE6] text-xs font-mono">Saved: {saved.length}</span>
          </div>
        </header>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {visible.map((h) => (
            <div key={h.id} className="bg-white border border-black/10 p-5 flex flex-col justify-between">
              <div>
                <div className="h-36 bg-[#0D343E] text-[#EFECE6] p-4 flex items-end mb-4">
                  <span className="font-mono text-xs inline-flex items-center gap-1"><MapPin className="w-3.5 h-3.5" /> {h.city} · {h.beds} Beds</span>
                </div>
                <h2 className="font-bold text-lg">{h.title}</h2>
                <p className="font-mono text-sm text-[#6F0D10] mt-1">\${h.price.toLocaleString()}</p>
              </div>
              <button onClick={() => toggleSave(h.id)} className={\`mt-5 py-2 text-xs uppercase tracking-wider font-semibold border flex items-center justify-center gap-1.5 \${saved.includes(h.id) ? "bg-[#6F0D10] text-white border-[#6F0D10]" : "border-black/20"}\`}>
                <Star className="w-3.5 h-3.5" /> {saved.includes(h.id) ? "Saved" : "Save Home"}
              </button>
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
    id: "init-editorial-brand",
    taskType: "initial_site",
    projectName: "Buildora Studio Landing",
    applicationType: "Portfolio",
    framework: "Next.js (TypeScript)",
    databasePreference: "None",
    authRequired: false,
    userRequest: "Create a bold editorial studio website with warm bone background, crimson CTA, dark teal hero card, and metrics band.",
    planSummary: "Build an editorial design-engineering homepage with high-contrast band layout.",
    assistantResponse: wrapBuildoraFiles(
      "Created the editorial studio landing page with warm stone surfaces, dark teal hero panel, and crimson metric strip in `src/App.tsx`.",
      [
        {
          path: "src/App.tsx",
          content: `import React, { useState } from "react";
import { ArrowRight, Sparkles } from "lucide-react";

const METRICS = [
  { value: "50+", label: "Global Brands" },
  { value: "150+", label: "Production Ships" },
  { value: "25+", label: "Countries Reached" },
];

export default function App() {
  const [selected, setSelected] = useState("Identity");

  return (
    <div className="min-h-screen bg-[#EFECE6] text-[#141414] font-sans">
      <nav className="max-w-6xl mx-auto px-6 py-5 flex items-center justify-between border-b border-[#141414]/15">
        <span className="font-bold tracking-widest uppercase">AURORA STUDIO</span>
        <div className="flex gap-2 text-xs font-mono">
          {["Identity", "Product", "Engineering"].map((tab) => (
            <button key={tab} onClick={() => setSelected(tab)} className={\`px-3 py-1.5 uppercase \${selected === tab ? "bg-[#141414] text-[#EFECE6]" : "hover:bg-black/5"}\`}>{tab}</button>
          ))}
        </div>
      </nav>

      <section className="max-w-6xl mx-auto px-6 pt-12 pb-8">
        <p className="font-mono text-xs tracking-widest uppercase mb-3">/ CRAFTING DIGITAL EXPERIENCES BEYOND ORDINARY</p>
        <h1 className="text-6xl md:text-8xl font-bold uppercase tracking-tight leading-none">AURORA <Sparkles className="inline w-8 h-8 text-[#6F0D10]" /></h1>
      </section>

      <section className="bg-[#0B3942] text-[#EFECE6] py-14 px-6">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-6">
          <div>
            <p className="font-mono text-xs uppercase tracking-widest text-white/70 mb-2">Focused Practice: {selected}</p>
            <h2 className="text-3xl font-bold uppercase max-w-xl">Bold identities, modern web systems, and tactile motion.</h2>
          </div>
          <button className="px-6 py-3 bg-[#EFECE6] text-[#141414] text-xs font-mono uppercase tracking-widest inline-flex items-center gap-2 hover:bg-[#6F0D10] hover:text-white transition">
            Explore Our Work <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </section>

      <section className="bg-[#6F0D10] text-[#EFECE6] py-10 px-6">
        <div className="max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-6">
          {METRICS.map((m) => (
            <div key={m.label} className="border-l border-white/25 pl-5">
              <p className="text-4xl font-bold">{m.value}</p>
              <p className="text-xs font-mono uppercase tracking-widest opacity-80 mt-1">{m.label}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}`,
        },
      ]
    ),
  },
];
