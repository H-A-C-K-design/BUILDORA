export type ComponentCategory =
  | "All"
  | "Navigation"
  | "Hero"
  | "Cards & Bento"
  | "Reveal & Motion"
  | "Forms & Auth"
  | "Data & Tables"
  | "Footer";

export interface CatalogComponentItem {
  id: string;
  name: string;
  category: Exclude<ComponentCategory, "All">;
  description: string;
  tags: string[];
  fileName: string;
  code: string;
}

export const COMPONENT_CATEGORIES: ComponentCategory[] = [
  "All",
  "Navigation",
  "Hero",
  "Cards & Bento",
  "Reveal & Motion",
  "Forms & Auth",
  "Data & Tables",
  "Footer",
];

export const COMPONENT_CATALOG: CatalogComponentItem[] = [
  {
    id: "glass-navbar",
    name: "Glass Sticky Navbar",
    category: "Navigation",
    description:
      "Translucent sticky header with brand mark, anchor navigation, primary CTA, and responsive mobile drawer.",
    tags: ["Sticky", "Mobile Drawer", "Accessible"],
    fileName: "src/components/Navbar.tsx",
    code: `import React, { useState } from "react";
import { Menu, X, ArrowRight } from "lucide-react";

const NAV_LINKS = [
  { label: "Features", href: "#features" },
  { label: "Workflow", href: "#workflow" },
  { label: "Pricing", href: "#pricing" },
  { label: "FAQ", href: "#faq" },
];

export function Navbar({ brand = "Buildora" }: { brand?: string }) {
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 bg-white/85 backdrop-blur-md border-b border-slate-200/80">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        <a href="#top" className="font-bold tracking-tight text-slate-900 text-lg">
          {brand}
        </a>
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
          {NAV_LINKS.map((item) => (
            <a key={item.href} href={item.href} className="hover:text-slate-900 transition-colors">
              {item.label}
            </a>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <a
            href="#cta"
            className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-slate-900 hover:bg-slate-800 text-white px-4 py-2 text-xs font-semibold transition-colors"
          >
            Get Started
            <ArrowRight className="w-3.5 h-3.5" />
          </a>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-label="Toggle navigation menu"
            className="md:hidden p-2 rounded-xl border border-slate-200 text-slate-700"
          >
            {open ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>
      </div>
      {open && (
        <div className="md:hidden border-t border-slate-200 bg-white px-4 py-3 space-y-2">
          {NAV_LINKS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              onClick={() => setOpen(false)}
              className="block py-2 text-sm font-medium text-slate-700 hover:text-slate-900"
            >
              {item.label}
            </a>
          ))}
        </div>
      )}
    </header>
  );
}
export default Navbar;`,
  },
  {
    id: "split-hero",
    name: "Split Hero Showcase",
    category: "Hero",
    description:
      "Two-column hero pairing an eyebrow badge, headline, dual CTAs, and trust stats with a layered KPI preview card.",
    tags: ["Above the Fold", "KPI Card", "Responsive"],
    fileName: "src/components/HeroSection.tsx",
    code: `import React from "react";
import { ArrowRight, Sparkles, CheckCircle2 } from "lucide-react";

export function HeroSection() {
  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-6 py-16 sm:py-24 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
      <div className="lg:col-span-7 space-y-6">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 border border-slate-200 px-3 py-1 text-xs font-semibold text-slate-700">
          <Sparkles className="w-3.5 h-3.5 text-teal-700" />
          Production-ready web workflows
        </span>
        <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-slate-900 leading-[1.05]">
          Launch polished software faster than ever.
        </h1>
        <p className="text-base sm:text-lg text-slate-600 max-w-xl leading-relaxed">
          Combine modular React components, live previews, and automated verification checks in one unified workspace.
        </p>
        <div className="flex flex-wrap items-center gap-3 pt-1">
          <a
            href="#start"
            className="inline-flex items-center gap-2 rounded-full bg-slate-900 hover:bg-slate-800 text-white px-6 py-3 text-sm font-semibold transition-colors"
          >
            Start Building
            <ArrowRight className="w-4 h-4" />
          </a>
          <a
            href="#demo"
            className="inline-flex items-center rounded-full border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 px-6 py-3 text-sm font-semibold transition-colors"
          >
            Explore Demo
          </a>
        </div>
        <div className="flex flex-wrap gap-6 pt-3 text-xs font-medium text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            Type-safe output
          </span>
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            Mobile responsive
          </span>
        </div>
      </div>

      <div className="lg:col-span-5">
        <div className="rounded-3xl bg-slate-900 text-white p-6 shadow-xl border border-slate-800 space-y-5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Live Telemetry</span>
            <span className="inline-flex items-center gap-1.5 text-emerald-400">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              Healthy
            </span>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-2xl bg-white/5 border border-white/10 p-4">
              <p className="text-[11px] text-slate-400">Uptime</p>
              <p className="text-2xl font-bold tabular-nums mt-1">99.98%</p>
            </div>
            <div className="rounded-2xl bg-white/5 border border-white/10 p-4">
              <p className="text-[11px] text-slate-400">Build Time</p>
              <p className="text-2xl font-bold tabular-nums mt-1">1.8s</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
export default HeroSection;`,
  },
  {
    id: "kpi-bento-grid",
    name: "KPI Bento Grid",
    category: "Cards & Bento",
    description:
      "Asymmetric metric cards with tabular numerals, trend badges, and hover lift transitions.",
    tags: ["Metrics", "Grid", "Hover Lift"],
    fileName: "src/components/KpiBentoGrid.tsx",
    code: `import React from "react";
import { TrendingUp, Users, ShieldCheck, Activity } from "lucide-react";

const METRICS = [
  { label: "Active Users", value: "24,890", delta: "+18.4%", icon: Users },
  { label: "Conversion Rate", value: "6.42%", delta: "+1.9%", icon: TrendingUp },
  { label: "Response Time", value: "142ms", delta: "-28ms", icon: Activity },
  { label: "Security Score", value: "98/100", delta: "Verified", icon: ShieldCheck },
];

export function KpiBentoGrid() {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {METRICS.map((item) => {
        const Icon = item.icon;
        return (
          <div
            key={item.label}
            className="rounded-2xl bg-white border border-slate-200 p-5 hover:-translate-y-0.5 hover:shadow-md transition-all space-y-3"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">{item.label}</span>
              <div className="w-8 h-8 rounded-xl bg-slate-100 text-slate-800 flex items-center justify-center">
                <Icon className="w-4 h-4" />
              </div>
            </div>
            <p className="text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
              {item.value}
            </p>
            <span className="inline-block rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-semibold">
              {item.delta}
            </span>
          </div>
        );
      })}
    </div>
  );
}
export default KpiBentoGrid;`,
  },
  {
    id: "scroll-reveal",
    name: "Scroll Reveal Primitive",
    category: "Reveal & Motion",
    description:
      "IntersectionObserver reveal wrapper supporting fade-up, slide, and zoom variants with prefers-reduced-motion safety.",
    tags: ["Animation", "A11y", "IntersectionObserver"],
    fileName: "src/components/Reveal.tsx",
    code: `import React, { useEffect, useRef, useState } from "react";

type Variant = "fade-up" | "slide-left" | "slide-right" | "zoom-in";

export function Reveal({
  children,
  variant = "fade-up",
  delayMs = 0,
  immediate = false,
  className = "",
}: {
  children: React.ReactNode;
  variant?: Variant;
  delayMs?: number;
  immediate?: boolean;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(immediate);

  useEffect(() => {
    if (immediate) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setVisible(true);
      return;
    }
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.08 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [immediate]);

  const hiddenTransform =
    variant === "slide-left"
      ? "translateX(-24px)"
      : variant === "slide-right"
      ? "translateX(24px)"
      : variant === "zoom-in"
      ? "scale(0.96)"
      : "translateY(20px)";

  return (
    <div
      ref={ref}
      className={className}
      style={{
        opacity: visible ? 1 : 0,
        transform: visible ? "none" : hiddenTransform,
        transition: \`opacity 600ms cubic-bezier(0.16, 1, 0.3, 1) \${delayMs}ms, transform 600ms cubic-bezier(0.16, 1, 0.3, 1) \${delayMs}ms\`,
      }}
    >
      {children}
    </div>
  );
}
export default Reveal;`,
  },
  {
    id: "pricing-switcher",
    name: "Pricing Tier Switcher",
    category: "Cards & Bento",
    description:
      "Monthly / annual billing toggle driving three clean tier cards with highlighted recommended plan.",
    tags: ["Interactive", "Toggle", "Pricing"],
    fileName: "src/components/PricingSection.tsx",
    code: `import React, { useState } from "react";
import { Check } from "lucide-react";

const PLANS = [
  { name: "Starter", monthly: 19, annual: 15, items: ["3 active projects", "Live preview", "Basic scans"] },
  { name: "Pro", monthly: 49, annual: 39, featured: true, items: ["Unlimited projects", "AI Auto-Fix", "Priority support"] },
  { name: "Team", monthly: 99, annual: 79, items: ["Shared library", "Audit logs", "SSO & roles"] },
];

export function PricingSection() {
  const [annual, setAnnual] = useState(true);

  return (
    <section className="space-y-6">
      <div className="flex items-center justify-center gap-2">
        <div className="inline-flex rounded-full bg-slate-100 p-1 border border-slate-200 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setAnnual(false)}
            className={\`px-4 py-1.5 rounded-full cursor-pointer \${!annual ? "bg-white text-slate-900 shadow-sm" : "text-slate-600"}\`}
          >
            Monthly
          </button>
          <button
            type="button"
            onClick={() => setAnnual(true)}
            className={\`px-4 py-1.5 rounded-full cursor-pointer \${annual ? "bg-white text-slate-900 shadow-sm" : "text-slate-600"}\`}
          >
            Annual (Save 20%)
          </button>
        </div>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {PLANS.map((plan) => (
          <div
            key={plan.name}
            className={\`rounded-2xl p-6 border space-y-4 \${plan.featured ? "bg-slate-900 text-white border-slate-900" : "bg-white text-slate-900 border-slate-200"}\`}
          >
            <h3 className="text-lg font-bold">{plan.name}</h3>
            <p className="text-3xl font-bold tabular-nums">
              \${annual ? plan.annual : plan.monthly}
              <span className="text-xs font-normal opacity-70"> /mo</span>
            </p>
            <ul className="space-y-2 text-xs">
              {plan.items.map((feat) => (
                <li key={feat} className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-500 shrink-0" />
                  <span>{feat}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
export default PricingSection;`,
  },
  {
    id: "auth-card",
    name: "Sign-In Form Card",
    category: "Forms & Auth",
    description:
      "Clean email/password sign-in card with inline validation errors, password visibility toggle, and loading feedback.",
    tags: ["Validation", "Auth", "Form"],
    fileName: "src/components/SignInCard.tsx",
    code: `import React, { useState } from "react";
import { Mail, Lock, ArrowRight } from "lucide-react";

export function SignInCard() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [status, setStatus] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.includes("@") || password.length < 8) {
      setStatus("Enter a valid email and a password with 8+ characters.");
      return;
    }
    setStatus("Signed in successfully.");
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="max-w-sm w-full mx-auto rounded-3xl bg-white border border-slate-200 p-6 shadow-sm space-y-4"
    >
      <div>
        <h2 className="text-xl font-bold text-slate-900">Sign in</h2>
        <p className="text-xs text-slate-500 mt-1">Continue to your workspace.</p>
      </div>
      <div className="space-y-3">
        <label className="block space-y-1">
          <span className="text-xs font-medium text-slate-700">Email</span>
          <div className="relative">
            <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@company.com"
              className="w-full rounded-xl border border-slate-200 pl-9 pr-3 py-2 text-xs focus:outline-none focus:border-slate-400"
            />
          </div>
        </label>
        <label className="block space-y-1">
          <span className="text-xs font-medium text-slate-700">Password</span>
          <div className="relative">
            <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="8+ characters"
              className="w-full rounded-xl border border-slate-200 pl-9 pr-3 py-2 text-xs focus:outline-none focus:border-slate-400"
            />
          </div>
        </label>
      </div>
      {status && <p className="text-xs text-teal-800 bg-teal-50 border border-teal-200 rounded-xl px-3 py-2">{status}</p>}
      <button
        type="submit"
        className="w-full inline-flex items-center justify-center gap-1.5 rounded-full bg-slate-900 hover:bg-slate-800 text-white py-2.5 text-xs font-semibold cursor-pointer"
      >
        Continue
        <ArrowRight className="w-3.5 h-3.5" />
      </button>
    </form>
  );
}
export default SignInCard;`,
  },
  {
    id: "filterable-table",
    name: "Filterable Data Table",
    category: "Data & Tables",
    description:
      "Searchable, status-filterable table with empty-state reset button and horizontal mobile scrolling.",
    tags: ["Search", "Filters", "Empty State"],
    fileName: "src/components/DataTable.tsx",
    code: `import React, { useMemo, useState } from "react";
import { Search } from "lucide-react";

const ROWS = [
  { id: "INV-101", customer: "Northwind Labs", status: "Paid", amount: "$2,400" },
  { id: "INV-102", customer: "Meridian Studio", status: "Pending", amount: "$1,150" },
  { id: "INV-103", customer: "Apex Logistics", status: "Paid", amount: "$4,800" },
];

export function DataTable() {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<"All" | "Paid" | "Pending">("All");

  const filtered = useMemo(
    () =>
      ROWS.filter(
        (r) =>
          (status === "All" || r.status === status) &&
          (r.customer.toLowerCase().includes(query.toLowerCase()) ||
            r.id.toLowerCase().includes(query.toLowerCase()))
      ),
    [query, status]
  );

  return (
    <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
      <div className="p-3 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
        <div className="relative flex-1 min-w-[180px] max-w-xs">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search invoices..."
            className="w-full rounded-full bg-slate-100 pl-8 pr-3 py-1.5 text-xs focus:outline-none"
          />
        </div>
        <div className="flex gap-1">
          {(["All", "Paid", "Pending"] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setStatus(s)}
              className={\`px-3 py-1 rounded-full text-[11px] font-medium cursor-pointer \${status === s ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-600"}\`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 text-slate-500">
            <tr>
              <th className="px-4 py-2.5 font-medium">ID</th>
              <th className="px-4 py-2.5 font-medium">Customer</th>
              <th className="px-4 py-2.5 font-medium">Status</th>
              <th className="px-4 py-2.5 font-medium text-right">Amount</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.map((row) => (
              <tr key={row.id} className="hover:bg-slate-50">
                <td className="px-4 py-3 font-mono text-slate-700">{row.id}</td>
                <td className="px-4 py-3 font-medium text-slate-900">{row.customer}</td>
                <td className="px-4 py-3">{row.status}</td>
                <td className="px-4 py-3 text-right font-semibold tabular-nums">{row.amount}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {filtered.length === 0 && (
          <div className="p-6 text-center text-xs text-slate-500 space-y-2">
            <p>No matching rows found.</p>
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setStatus("All");
              }}
              className="rounded-full bg-slate-900 text-white px-3 py-1 text-[11px] cursor-pointer"
            >
              Reset filters
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
export default DataTable;`,
  },
  {
    id: "faq-accordion",
    name: "Interactive FAQ Accordion",
    category: "Cards & Bento",
    description:
      "Accessible collapsible FAQ list with smooth state transitions and keyboard-friendly buttons.",
    tags: ["Accordion", "A11y", "Support"],
    fileName: "src/components/FaqAccordion.tsx",
    code: `import React, { useState } from "react";
import { ChevronDown } from "lucide-react";

const ITEMS = [
  {
    q: "Can I customize every generated component?",
    a: "Yes. Every file is standard React, TypeScript, and Tailwind CSS so you can edit freely inside Library or AI Studio.",
  },
  {
    q: "How do scroll reveal animations behave on mobile?",
    a: "Reveal animations use IntersectionObserver with instant above-the-fold fallbacks and respect prefers-reduced-motion.",
  },
  {
    q: "Are security scans included automatically?",
    a: "Every build runs static security checks and flags exposed secrets or unsafe patterns before deployment.",
  },
];

export function FaqAccordion() {
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  return (
    <div className="divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white">
      {ITEMS.map((item, idx) => {
        const isOpen = openIdx === idx;
        return (
          <div key={item.q}>
            <button
              type="button"
              onClick={() => setOpenIdx(isOpen ? null : idx)}
              aria-expanded={isOpen}
              className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left text-sm font-semibold text-slate-900 cursor-pointer"
            >
              <span>{item.q}</span>
              <ChevronDown
                className={\`w-4 h-4 text-slate-500 shrink-0 transition-transform \${isOpen ? "rotate-180" : ""}\`}
              />
            </button>
            {isOpen && (
              <p className="px-5 pb-4 text-xs text-slate-600 leading-relaxed">{item.a}</p>
            )}
          </div>
        );
      })}
    </div>
  );
}
export default FaqAccordion;`,
  },
  {
    id: "multi-column-footer",
    name: "Multi-Column Footer",
    category: "Footer",
    description:
      "Structured footer with brand summary, grouped links, validated newsletter signup, and copyright line.",
    tags: ["Newsletter", "Columns", "Responsive"],
    fileName: "src/components/Footer.tsx",
    code: `import React, { useState } from "react";

export function Footer({ brand = "Buildora" }: { brand?: string }) {
  const [email, setEmail] = useState("");
  const [note, setNote] = useState<string | null>(null);

  const onSubscribe = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.includes("@")) {
      setNote("Please enter a valid email address.");
      return;
    }
    setEmail("");
    setNote("Subscribed to product updates.");
  };

  return (
    <footer className="bg-slate-950 text-slate-300 border-t border-slate-800">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
        <div className="space-y-2">
          <h3 className="text-white font-bold tracking-tight text-base">{brand}</h3>
          <p className="text-xs text-slate-400 leading-relaxed">
            Modular interfaces, automated checks, and instant previews for modern product teams.
          </p>
        </div>
        <div className="space-y-2 text-xs">
          <p className="text-white font-semibold">Product</p>
          <a href="#features" className="block hover:text-white">Features</a>
          <a href="#pricing" className="block hover:text-white">Pricing</a>
          <a href="#security" className="block hover:text-white">Security</a>
        </div>
        <div className="space-y-2 text-xs">
          <p className="text-white font-semibold">Resources</p>
          <a href="#docs" className="block hover:text-white">Documentation</a>
          <a href="#changelog" className="block hover:text-white">Changelog</a>
          <a href="#support" className="block hover:text-white">Support</a>
        </div>
        <form onSubmit={onSubscribe} className="space-y-2">
          <p className="text-xs text-white font-semibold">Updates</p>
          <div className="flex gap-1.5">
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@domain.com"
              className="flex-1 min-w-0 rounded-full bg-white/10 border border-white/15 px-3 py-1.5 text-xs text-white placeholder:text-slate-400 focus:outline-none"
            />
            <button
              type="submit"
              className="rounded-full bg-white text-slate-900 px-3.5 py-1.5 text-xs font-semibold shrink-0 cursor-pointer"
            >
              Join
            </button>
          </div>
          {note && <p className="text-[11px] text-emerald-400">{note}</p>}
        </form>
      </div>
      <div className="border-t border-slate-800/80 py-4 text-center text-[11px] text-slate-500">
        © {new Date().getFullYear()} {brand}. All rights reserved.
      </div>
    </footer>
  );
}
export default Footer;`,
  },
];
