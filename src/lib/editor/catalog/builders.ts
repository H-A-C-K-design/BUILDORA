import type { CatalogComponentItem, CatalogComponentSpec } from "./types.ts";

function toSlug(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function toPascalCase(name: string): string {
  const cleaned = name
    .replace(/[^a-zA-Z0-9]+/g, " ")
    .trim()
    .split(/\s+/)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join("");
  return /^[0-9]/.test(cleaned) ? `Ui${cleaned}` : cleaned;
}

function buildCategoryCode(spec: CatalogComponentSpec, exportName: string): string {
  const title = JSON.stringify(spec.name);
  const v = spec.variant;

  switch (spec.category) {
    case "Navigation Bar Components":
      return `import React, { useState } from "react";
import { Home, Layers, Sparkles, User, Menu, X, ChevronDown } from "lucide-react";

const LINKS = [
  { label: "Home", href: "#home", icon: Home },
  { label: "Features", href: "#features", icon: Layers },
  { label: "Showcase", href: "#showcase", icon: Sparkles },
  { label: "Account", href: "#account", icon: User },
];

export function ${exportName}() {
  const [active, setActive] = useState("Home");
  const [open, setOpen] = useState(false);

  const isBottom = ${JSON.stringify(v === "bottom")};
  const isSide = ${JSON.stringify(v === "side" || v === "vertical")};
  const isFloating = ${JSON.stringify(v === "floating")};
  const isSticky = ${JSON.stringify(v === "sticky")};
  const isTransparent = ${JSON.stringify(v === "transparent")};
  const isMega = ${JSON.stringify(v === "mega")};

  if (isSide) {
    return (
      <aside className="w-56 rounded-2xl bg-white border border-slate-200 p-3 space-y-1 shadow-sm">
        <p className="px-3 py-1.5 text-xs font-bold text-slate-900">${spec.name}</p>
        {LINKS.map(({ label, icon: Icon }) => (
          <button
            key={label}
            type="button"
            onClick={() => setActive(label)}
            className={\`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium cursor-pointer transition-colors \${active === label ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100"}\`}
          >
            <Icon className="w-4 h-4 shrink-0" />
            <span>{label}</span>
          </button>
        ))}
      </aside>
    );
  }

  return (
    <nav
      aria-label=${title}
      className={\`\${isFloating ? "rounded-full shadow-lg border border-slate-200/80 mx-auto max-w-2xl bg-white/90 backdrop-blur-md" : isTransparent ? "bg-slate-900/40 backdrop-blur-md text-white border-b border-white/15" : isBottom ? "fixed inset-x-0 bottom-0 bg-white border-t border-slate-200" : isSticky ? "sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200" : "bg-white border-b border-slate-200"} px-4 h-14 flex items-center justify-between gap-4\`}
    >
      <span className={\`font-bold text-sm tracking-tight \${isTransparent ? "text-white" : "text-slate-900"}\`}>${spec.name}</span>
      <div className={\`\${isBottom ? "flex flex-1 justify-around" : "hidden sm:flex items-center gap-1"}\`}>
        {LINKS.map(({ label, icon: Icon }) => (
          <button
            key={label}
            type="button"
            onClick={() => {
              setActive(label);
              if (isMega && label === "Features") setOpen((prev) => !prev);
            }}
            className={\`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium cursor-pointer transition-colors \${active === label ? (isTransparent ? "bg-white text-slate-900" : "bg-slate-900 text-white") : isTransparent ? "text-white/80 hover:bg-white/10" : "text-slate-600 hover:bg-slate-100"}\`}
          >
            {isBottom && <Icon className="w-4 h-4" />}
            <span>{label}</span>
            {isMega && label === "Features" && <ChevronDown className="w-3 h-3" />}
          </button>
        ))}
      </div>
      {!isBottom && (
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          aria-label="Toggle menu"
          className={\`p-2 rounded-lg cursor-pointer \${isTransparent ? "text-white hover:bg-white/10" : "text-slate-700 hover:bg-slate-100"} \${isMega ? "" : "sm:hidden"}\`}
        >
          {open ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
        </button>
      )}
      {open && isMega && (
        <div className="absolute left-4 right-4 top-16 rounded-2xl bg-white border border-slate-200 shadow-xl p-5 grid grid-cols-1 sm:grid-cols-3 gap-4 text-slate-900 z-50">
          {["Design System", "AI Pipeline", "Deployments"].map((group) => (
            <div key={group} className="space-y-1.5">
              <p className="text-xs font-bold">{group}</p>
              <p className="text-[11px] text-slate-500">Modular {group.toLowerCase()} workflows and live checks.</p>
            </div>
          ))}
        </div>
      )}
    </nav>
  );
}
export default ${exportName};`;

    case "Sidebar Components":
      return `import React, { useState } from "react";
import { Home, FolderOpen, Layers, Settings, ChevronRight, ChevronLeft, Menu, X } from "lucide-react";

const ITEMS = [
  { id: "home", label: "Overview", icon: Home, children: [] },
  { id: "projects", label: "Projects", icon: FolderOpen, children: ["Active", "Archived"] },
  { id: "layers", label: "Components", icon: Layers, children: ["Navigation", "Forms"] },
  { id: "settings", label: "Settings", icon: Settings, children: [] },
];

export function ${exportName}() {
  const [collapsed, setCollapsed] = useState(${JSON.stringify(v === "mini" || v === "icon" || v === "expandable")});
  const [active, setActive] = useState("home");
  const [expanded, setExpanded] = useState<string>("projects");
  const [width, setWidth] = useState(232);
  const [overlayOpen, setOverlayOpen] = useState(true);

  const isOverlay = ${JSON.stringify(v === "overlay" || v === "responsive")};
  const isFloating = ${JSON.stringify(v === "floating")};
  const isMulti = ${JSON.stringify(v === "multi-level" || v === "nested")};
  const isResizable = ${JSON.stringify(v === "resizable")};

  if (isOverlay && !overlayOpen) {
    return (
      <button
        type="button"
        onClick={() => setOverlayOpen(true)}
        className="inline-flex items-center gap-2 rounded-full bg-slate-900 text-white px-4 py-2 text-xs font-medium cursor-pointer"
      >
        <Menu className="w-4 h-4" />
        Open ${spec.name}
      </button>
    );
  }

  return (
    <div
      style={isResizable && !collapsed ? { width } : undefined}
      className={\`\${collapsed ? "w-16" : isResizable ? "" : "w-60"} \${isFloating ? "rounded-3xl shadow-xl m-3" : "rounded-2xl"} relative bg-white border border-slate-200 flex flex-col p-2.5 transition-all duration-200\`}
    >
      <div className="flex items-center justify-between px-2 py-2 border-b border-slate-100 mb-2">
        {!collapsed && <span className="text-xs font-bold text-slate-900 truncate">${spec.name}</span>}
        <button
          type="button"
          onClick={() => (isOverlay ? setOverlayOpen(false) : setCollapsed((c) => !c))}
          aria-label="Toggle sidebar"
          className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600 cursor-pointer ml-auto"
        >
          {isOverlay ? <X className="w-3.5 h-3.5" /> : collapsed ? <ChevronRight className="w-3.5 h-3.5" /> : <ChevronLeft className="w-3.5 h-3.5" />}
        </button>
      </div>
      <nav className="space-y-1 flex-1" aria-label=${title}>
        {ITEMS.map(({ id, label, icon: Icon, children }) => (
          <div key={id}>
            <button
              type="button"
              title={collapsed ? label : undefined}
              onClick={() => {
                setActive(id);
                if (isMulti && children.length > 0) setExpanded((e) => (e === id ? "" : id));
              }}
              className={\`w-full flex items-center \${collapsed ? "justify-center" : "justify-between"} gap-2 px-2.5 py-2 rounded-xl text-xs font-medium cursor-pointer \${active === id ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100"}\`}
            >
              <span className="flex items-center gap-2 min-w-0">
                <Icon className="w-4 h-4 shrink-0" />
                {!collapsed && <span className="truncate">{label}</span>}
              </span>
              {!collapsed && isMulti && children.length > 0 && (
                <ChevronRight className={\`w-3 h-3 transition-transform \${expanded === id ? "rotate-90" : ""}\`} />
              )}
            </button>
            {!collapsed && isMulti && expanded === id && children.length > 0 && (
              <div className="pl-8 pt-1 space-y-1">
                {children.map((sub) => (
                  <button
                    key={sub}
                    type="button"
                    onClick={() => setActive(\`\${id}-\${sub}\`)}
                    className="block w-full text-left px-2 py-1 rounded-lg text-[11px] text-slate-600 hover:bg-slate-100 cursor-pointer"
                  >
                    {sub}
                  </button>
                ))}
              </div>
            )}
          </div>
        ))}
      </nav>
      {isResizable && !collapsed && (
        <input
          type="range"
          min={180}
          max={320}
          value={width}
          onChange={(e) => setWidth(Number(e.target.value))}
          aria-label="Resize sidebar width"
          className="mt-2 w-full accent-slate-900"
        />
      )}
    </div>
  );
}
export default ${exportName};`;

    case "Menu Components":
      return `import React, { useEffect, useState } from "react";
import { ChevronDown, Menu, X, Command, Edit3, Copy, Trash2, Sparkles, Plus } from "lucide-react";

const ACTIONS = [
  { label: "Edit Item", shortcut: "E", icon: Edit3 },
  { label: "Duplicate", shortcut: "D", icon: Copy },
  { label: "Enhance with AI", shortcut: "A", icon: Sparkles },
  { label: "Delete", shortcut: "Del", icon: Trash2 },
];

export function ${exportName}() {
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState("Ready");
  const [query, setQuery] = useState("");
  const isRadial = ${JSON.stringify(v === "radial" || v === "circular")};
  const isCommand = ${JSON.stringify(v === "command")};
  const isAccordion = ${JSON.stringify(v === "accordion")};
  const isHover = ${JSON.stringify(v === "hover")};

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  if (isRadial) {
    const angles = [-90, -18, 54, 126];
    return (
      <div className="relative h-40 w-40 flex items-center justify-center">
        {open &&
          ACTIONS.map((act, idx) => {
            const rad = (angles[idx] * Math.PI) / 180;
            const Icon = act.icon;
            return (
              <button
                key={act.label}
                type="button"
                title={act.label}
                onClick={() => {
                  setSelected(act.label);
                  setOpen(false);
                }}
                style={{ transform: \`translate(\${Math.round(Math.cos(rad) * 56)}px, \${Math.round(Math.sin(rad) * 56)}px)\` }}
                className="absolute w-9 h-9 rounded-full bg-white border border-slate-200 shadow-md flex items-center justify-center text-slate-800 hover:bg-slate-900 hover:text-white transition-all cursor-pointer"
              >
                <Icon className="w-4 h-4" />
              </button>
            );
          })}
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-label="Toggle radial menu"
          className="relative z-10 w-11 h-11 rounded-full bg-slate-900 text-white shadow-lg flex items-center justify-center cursor-pointer"
        >
          {open ? <X className="w-4 h-4" /> : <Plus className="w-5 h-5" />}
        </button>
      </div>
    );
  }

  const visible = ACTIONS.filter((a) => a.label.toLowerCase().includes(query.toLowerCase()));

  return (
    <div
      className="relative inline-block text-left"
      onMouseEnter={isHover ? () => setOpen(true) : undefined}
      onMouseLeave={isHover ? () => setOpen(false) : undefined}
    >
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="inline-flex items-center gap-2 rounded-full bg-slate-900 text-white px-4 py-2 text-xs font-semibold cursor-pointer"
      >
        {isCommand ? <Command className="w-3.5 h-3.5" /> : <Menu className="w-3.5 h-3.5" />}
        <span>${spec.name}</span>
        <ChevronDown className={\`w-3.5 h-3.5 transition-transform \${open ? "rotate-180" : ""}\`} />
      </button>
      {open && (
        <div className={\`\${isAccordion ? "mt-2" : "mt-2 shadow-xl"} w-56 rounded-2xl bg-white border border-slate-200 p-2 space-y-1 z-30\`}>
          {isCommand && (
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter commands..."
              className="w-full rounded-xl bg-slate-100 px-3 py-1.5 text-xs mb-1 focus:outline-none"
            />
          )}
          {visible.map(({ label, shortcut, icon: Icon }) => (
            <button
              key={label}
              type="button"
              onClick={() => {
                setSelected(label);
                setOpen(false);
              }}
              className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <Icon className="w-3.5 h-3.5" />
                {label}
              </span>
              <span className="text-[10px] font-mono text-slate-400">{shortcut}</span>
            </button>
          ))}
        </div>
      )}
      <span className="ml-2 text-[11px] text-slate-500">{selected}</span>
    </div>
  );
}
export default ${exportName};`;

    case "Navigation Indicators":
      return `import React, { useState } from "react";
import { ChevronRight, ChevronLeft, Check } from "lucide-react";

const STEPS = ["Brief", "Design", "Build", "Verify", "Launch"];

export function ${exportName}() {
  const [index, setIndex] = useState(1);
  const pct = Math.round(((index + 1) / STEPS.length) * 100);
  const isBreadcrumb = ${JSON.stringify(v === "breadcrumb")};
  const isPagination = ${JSON.stringify(v === "pagination")};
  const isDot = ${JSON.stringify(v === "dot")};
  const isProgress = ${JSON.stringify(v === "progress" || v === "scroll")};

  if (isBreadcrumb) {
    return (
      <nav aria-label=${title} className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
        {STEPS.slice(0, index + 1).map((step, i) => (
          <React.Fragment key={step}>
            {i > 0 && <ChevronRight className="w-3.5 h-3.5 text-slate-300" />}
            <button
              type="button"
              onClick={() => setIndex(i)}
              className={\`cursor-pointer \${i === index ? "font-semibold text-slate-900" : "hover:text-slate-900"}\`}
            >
              {step}
            </button>
          </React.Fragment>
        ))}
      </nav>
    );
  }

  if (isPagination) {
    return (
      <div className="inline-flex items-center gap-1">
        <button
          type="button"
          onClick={() => setIndex((i) => Math.max(0, i - 1))}
          className="p-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 cursor-pointer"
          aria-label="Previous page"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
        </button>
        {STEPS.map((label, i) => (
          <button
            key={label}
            type="button"
            onClick={() => setIndex(i)}
            className={\`w-8 h-8 rounded-lg text-xs font-semibold cursor-pointer \${index === i ? "bg-slate-900 text-white" : "border border-slate-200 bg-white text-slate-600"}\`}
          >
            {i + 1}
          </button>
        ))}
        <button
          type="button"
          onClick={() => setIndex((i) => Math.min(STEPS.length - 1, i + 1))}
          className="p-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 cursor-pointer"
          aria-label="Next page"
        >
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    );
  }

  if (isDot) {
    return (
      <div className="flex items-center gap-2">
        {STEPS.map((label, i) => (
          <button
            key={label}
            type="button"
            aria-label={label}
            onClick={() => setIndex(i)}
            className={\`h-2 rounded-full transition-all cursor-pointer \${index === i ? "w-6 bg-slate-900" : "w-2 bg-slate-300"}\`}
          />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-3 w-full max-w-md">
      {isProgress && (
        <div className="h-2 rounded-full bg-slate-200 overflow-hidden">
          <div className="h-full bg-slate-900 transition-all duration-300" style={{ width: \`\${pct}%\` }} />
        </div>
      )}
      <div className="flex items-center justify-between gap-2">
        {STEPS.map((step, i) => (
          <button
            key={step}
            type="button"
            onClick={() => setIndex(i)}
            className="flex flex-col items-center gap-1 cursor-pointer"
          >
            <span
              className={\`w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-bold transition-colors \${i < index ? "bg-emerald-600 text-white" : i === index ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-500"}\`}
            >
              {i < index ? <Check className="w-3.5 h-3.5" /> : i + 1}
            </span>
            <span className="text-[10px] font-medium text-slate-600">{step}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
export default ${exportName};`;

    case "Tab Components":
      return `import React, { useState } from "react";
import { Home, Layers, Settings, Plus, X } from "lucide-react";

const INITIAL = [
  { id: "overview", label: "Overview", icon: Home, body: "Monitor core KPIs and active deployments." },
  { id: "modules", label: "Modules", icon: Layers, body: "Configure reusable sections and layouts." },
  { id: "settings", label: "Settings", icon: Settings, body: "Tune tokens, domains, and preferences." },
];

export function ${exportName}() {
  const [tabs, setTabs] = useState(INITIAL);
  const [active, setActive] = useState("overview");
  const isVertical = ${JSON.stringify(v === "vertical")};
  const isUnderline = ${JSON.stringify(v === "underline")};
  const isClosable = ${JSON.stringify(v === "closable" || v === "dynamic")};
  const isDynamic = ${JSON.stringify(v === "dynamic")};
  const current = tabs.find((t) => t.id === active) ?? tabs[0];

  return (
    <div className={\`rounded-2xl bg-white border border-slate-200 p-3 \${isVertical ? "flex gap-4" : "space-y-3"}\`}>
      <div className={\`flex gap-1 overflow-x-auto \${isVertical ? "flex-col w-40 shrink-0" : isUnderline ? "border-b border-slate-200" : "bg-slate-100 p-1 rounded-full"}\`}>
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const selected = current?.id === tab.id;
          return (
            <div key={tab.id} className="flex items-center shrink-0">
              <button
                type="button"
                onClick={() => setActive(tab.id)}
                className={\`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium cursor-pointer transition-all \${isUnderline ? \`border-b-2 -mb-px \${selected ? "border-slate-900 text-slate-900" : "border-transparent text-slate-500"}\` : \`rounded-full \${selected ? "bg-white text-slate-900 shadow-sm" : "text-slate-600"}\`}\`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
              {isClosable && tabs.length > 1 && (
                <button
                  type="button"
                  onClick={() => {
                    const next = tabs.filter((item) => item.id !== tab.id);
                    setTabs(next);
                    if (selected && next[0]) setActive(next[0].id);
                  }}
                  aria-label={\`Close \${tab.label}\`}
                  className="p-0.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          );
        })}
        {isDynamic && (
          <button
            type="button"
            onClick={() => {
              const id = \`tab-\${tabs.length + 1}\`;
              setTabs((prev) => [...prev, { id, label: \`Tab \${prev.length + 1}\`, icon: Layers, body: "Custom tab workspace ready." }]);
              setActive(id);
            }}
            aria-label="Add tab"
            className="p-1.5 rounded-full text-slate-500 hover:bg-white cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
      <div className="text-xs text-slate-600 p-2 flex-1">{current?.body}</div>
    </div>
  );
}
export default ${exportName};`;

    case "Page Transition Components":
      return `import React, { useState } from "react";
import { RefreshCw } from "lucide-react";

const SCENES = ["Overview Panel", "Analytics View", "Release Notes"];

export function ${exportName}() {
  const [step, setStep] = useState(0);
  const [ready, setReady] = useState(true);

  const nextScene = () => {
    setReady(false);
    setTimeout(() => {
      setStep((s) => (s + 1) % SCENES.length);
      setReady(true);
    }, 180);
  };

  const hiddenStyle: React.CSSProperties =
    ${JSON.stringify(v === "slide")}
      ? { opacity: 0, transform: "translateX(24px)" }
      : ${JSON.stringify(v === "zoom" || v === "morph")}
      ? { opacity: 0, transform: "scale(0.92)" }
      : ${JSON.stringify(v === "flip")}
      ? { opacity: 0, transform: "perspective(600px) rotateY(16deg)" }
      : ${JSON.stringify(v === "rotate")}
      ? { opacity: 0, transform: "rotate(-3deg) scale(0.96)" }
      : ${JSON.stringify(v === "blur")}
      ? { opacity: 0, filter: "blur(8px)" }
      : ${JSON.stringify(v === "curtain" || v === "wipe")}
      ? { opacity: 0, clipPath: "inset(0 100% 0 0)" }
      : { opacity: 0 };

  return (
    <div className="space-y-3 max-w-sm">
      <div
        className="rounded-2xl bg-slate-900 text-white p-5 transition-all duration-300"
        style={ready ? { opacity: 1, transform: "none", filter: "none", clipPath: "inset(0 0 0 0)" } : hiddenStyle}
      >
        <p className="text-[10px] uppercase tracking-wider text-slate-400">${spec.name}</p>
        <h3 className="text-base font-bold mt-1">{SCENES[step]}</h3>
      </div>
      <button
        type="button"
        onClick={nextScene}
        className="inline-flex items-center gap-1.5 rounded-full bg-white border border-slate-200 px-3.5 py-1.5 text-xs font-medium hover:bg-slate-50 cursor-pointer"
      >
        <RefreshCw className="w-3.5 h-3.5" />
        Preview Transition
      </button>
    </div>
  );
}
export default ${exportName};`;

    case "Navigation Animation Components":
      return `import React, { useState } from "react";
import { Sparkles, Menu, X } from "lucide-react";

const NAV = ["Overview", "Craft", "Motion", "Launch"];

export function ${exportName}() {
  const [active, setActive] = useState("Overview");
  const [hovered, setHovered] = useState<string | null>(null);
  const [burgerOpen, setBurgerOpen] = useState(false);

  return (
    <div className="rounded-2xl bg-white border border-slate-200 p-3 flex items-center justify-between gap-3">
      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900">
        <Sparkles className="w-3.5 h-3.5 text-teal-700" />
        ${spec.name}
      </span>
      <div className="flex items-center gap-1">
        {NAV.map((item) => (
          <button
            key={item}
            type="button"
            onMouseEnter={() => setHovered(item)}
            onMouseLeave={() => setHovered(null)}
            onClick={() => setActive(item)}
            style={{
              transform: hovered === item ? "translateY(-2px) scale(1.04)" : "translateY(0) scale(1)",
            }}
            className={\`px-3 py-1.5 rounded-full text-xs font-medium transition-all duration-200 cursor-pointer \${active === item ? "bg-slate-900 text-white shadow-sm" : "text-slate-600 hover:bg-slate-100"}\`}
          >
            {item}
          </button>
        ))}
      </div>
      <button
        type="button"
        aria-label="Toggle animated menu"
        onClick={() => setBurgerOpen((o) => !o)}
        className="p-2 rounded-full bg-slate-100 text-slate-800 cursor-pointer transition-transform duration-200"
        style={{ transform: burgerOpen ? "rotate(90deg)" : "rotate(0deg)" }}
      >
        {burgerOpen ? <X className="w-3.5 h-3.5" /> : <Menu className="w-3.5 h-3.5" />}
      </button>
    </div>
  );
}
export default ${exportName};`;

    case "Button Components":
      return `import React, { useState } from "react";
import { ArrowRight, Loader2, ChevronDown, Plus, Check } from "lucide-react";

export function ${exportName}() {
  const [loading, setLoading] = useState(false);
  const [toggled, setToggled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  const isSecondary = ${JSON.stringify(v === "secondary")};
  const isGhost = ${JSON.stringify(v === "ghost")};
  const isIcon = ${JSON.stringify(v === "icon" || v === "fab")};
  const isSplit = ${JSON.stringify(v === "split" || v === "dropdown")};
  const isLoading = ${JSON.stringify(v === "loading")};
  const isToggle = ${JSON.stringify(v === "toggle")};

  const baseClass = isSecondary
    ? "bg-white text-slate-900 border border-slate-300 hover:bg-slate-50"
    : isGhost
    ? "bg-transparent text-slate-700 hover:bg-slate-100"
    : isToggle && toggled
    ? "bg-emerald-600 text-white"
    : "bg-slate-900 text-white hover:bg-slate-800";

  return (
    <div className="relative inline-flex items-center gap-1">
      <button
        type="button"
        aria-pressed={isToggle ? toggled : undefined}
        aria-label={isIcon ? ${title} : undefined}
        disabled={loading}
        onClick={() => {
          if (isToggle) setToggled((t) => !t);
          else if (isLoading) {
            setLoading(true);
            setTimeout(() => setLoading(false), 1200);
          }
        }}
        className={\`\${isIcon ? "w-11 h-11 rounded-full shadow-lg justify-center" : "px-4 py-2 rounded-full gap-2"} inline-flex items-center text-xs font-semibold transition-all duration-200 active:scale-95 disabled:opacity-60 cursor-pointer \${baseClass}\`}
      >
        {loading ? (
          <Loader2 className="w-4 h-4 animate-spin" />
        ) : isIcon ? (
          <Plus className="w-4 h-4" />
        ) : isToggle && toggled ? (
          <Check className="w-3.5 h-3.5" />
        ) : null}
        {!isIcon && <span>{loading ? "Working..." : ${title}}</span>}
        {!isIcon && !loading && !isToggle && <ArrowRight className="w-3.5 h-3.5" />}
      </button>
      {isSplit && (
        <button
          type="button"
          aria-label="More options"
          onClick={() => setMenuOpen((o) => !o)}
          className="p-2 rounded-full bg-slate-900 text-white hover:bg-slate-800 cursor-pointer"
        >
          <ChevronDown className="w-3.5 h-3.5" />
        </button>
      )}
      {isSplit && menuOpen && (
        <div className="absolute right-0 top-11 w-40 rounded-xl bg-white border border-slate-200 shadow-lg p-1 text-xs z-20">
          <button type="button" onClick={() => setMenuOpen(false)} className="w-full text-left px-3 py-1.5 rounded-lg hover:bg-slate-100 cursor-pointer">Save Draft</button>
          <button type="button" onClick={() => setMenuOpen(false)} className="w-full text-left px-3 py-1.5 rounded-lg hover:bg-slate-100 cursor-pointer">Publish Now</button>
        </div>
      )}
    </div>
  );
}
export default ${exportName};`;

    case "Header Components":
      return `import React, { useState } from "react";
import { Search, Bell, Sparkles } from "lucide-react";

export function ${exportName}() {
  const [query, setQuery] = useState("");
  const isCentered = ${JSON.stringify(v === "centered")};
  const isMultiRow = ${JSON.stringify(v === "multi-row")};
  const isTransparent = ${JSON.stringify(v === "transparent")};

  return (
    <header className={\`\${isTransparent ? "bg-slate-900/50 text-white backdrop-blur-md" : "bg-white text-slate-900 border-b border-slate-200"} rounded-2xl overflow-hidden\`}>
      {isMultiRow && (
        <div className="bg-slate-900 text-white px-4 py-1 text-[10px] text-center">
          New modular workspace blocks are live
        </div>
      )}
      <div className={\`px-4 h-14 flex items-center \${isCentered ? "justify-center gap-8" : "justify-between gap-4"}\`}>
        <span className="inline-flex items-center gap-1.5 font-bold text-sm">
          <Sparkles className="w-4 h-4 text-teal-600" />
          ${spec.name}
        </span>
        {!isCentered && (
          <div className="relative flex-1 max-w-xs hidden sm:block">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search workspace..."
              className="w-full rounded-full bg-slate-100 text-slate-900 pl-8 pr-3 py-1.5 text-xs focus:outline-none"
            />
          </div>
        )}
        <div className="flex items-center gap-2">
          <button type="button" aria-label="Notifications" className="p-2 rounded-full hover:bg-slate-100 text-slate-600 cursor-pointer">
            <Bell className="w-4 h-4" />
          </button>
          <button type="button" className="rounded-full bg-slate-900 text-white px-3.5 py-1.5 text-xs font-semibold cursor-pointer">
            Action
          </button>
        </div>
      </div>
    </header>
  );
}
export default ${exportName};`;

    case "Footer Components":
      return `import React, { useState } from "react";
import { ChevronDown, Globe } from "lucide-react";

export function ${exportName}() {
  const [email, setEmail] = useState("");
  const [note, setNote] = useState("");
  const [expanded, setExpanded] = useState(true);
  const isExpandable = ${JSON.stringify(v === "expandable")};
  const isMinimal = ${JSON.stringify(v === "minimal" || v === "copyright" || v === "fixed" || v === "sticky")};

  if (isMinimal) {
    return (
      <footer className="rounded-2xl bg-slate-950 text-slate-300 px-5 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
        <span>© {new Date().getFullYear()} ${spec.name}</span>
        <div className="flex items-center gap-4">
          <a href="#privacy" className="hover:text-white">Privacy</a>
          <a href="#terms" className="hover:text-white">Terms</a>
        </div>
      </footer>
    );
  }

  return (
    <footer className="rounded-2xl bg-slate-950 text-slate-300 p-6 space-y-5">
      <div className="flex items-center justify-between">
        <span className="inline-flex items-center gap-2 text-sm font-bold text-white">
          <Globe className="w-4 h-4 text-teal-400" />
          ${spec.name}
        </span>
        {isExpandable && (
          <button
            type="button"
            onClick={() => setExpanded((e) => !e)}
            className="text-xs text-slate-300 inline-flex items-center gap-1 cursor-pointer"
          >
            Links <ChevronDown className={\`w-3.5 h-3.5 transition-transform \${expanded ? "rotate-180" : ""}\`} />
          </button>
        )}
      </div>
      {expanded && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 text-xs">
          <div className="space-y-1.5">
            <p className="text-white font-semibold">Platform</p>
            <a href="#features" className="block hover:text-white">Features</a>
            <a href="#pricing" className="block hover:text-white">Pricing</a>
          </div>
          <div className="space-y-1.5">
            <p className="text-white font-semibold">Resources</p>
            <a href="#docs" className="block hover:text-white">Documentation</a>
            <a href="#security" className="block hover:text-white">Security</a>
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setNote(email.includes("@") ? "Subscribed!" : "Enter a valid email.");
            }}
            className="space-y-2"
          >
            <p className="text-white font-semibold">Updates</p>
            <div className="flex gap-1.5">
              <input
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@domain.com"
                className="flex-1 min-w-0 rounded-full bg-white/10 border border-white/15 px-3 py-1.5 text-white placeholder:text-slate-400 focus:outline-none"
              />
              <button type="submit" className="rounded-full bg-white text-slate-900 px-3 py-1.5 font-semibold cursor-pointer">
                Join
              </button>
            </div>
            {note && <p className="text-[11px] text-emerald-400">{note}</p>}
          </form>
        </div>
      )}
    </footer>
  );
}
export default ${exportName};`;

    case "Search Navigation Components":
      return `import React, { useMemo, useState } from "react";
import { Search, Mic, X, Command } from "lucide-react";

const INDEX = [
  { label: "Dashboard Overview", category: "Pages" },
  { label: "Components Library", category: "Pages" },
  { label: "Security Audit", category: "Tools" },
  { label: "Deploy to Production", category: "Actions" },
];

export function ${exportName}() {
  const [query, setQuery] = useState("");
  const [scope, setScope] = useState("All");
  const isVoice = ${JSON.stringify(v === "voice")};
  const isPalette = ${JSON.stringify(v === "palette" || v === "overlay")};

  const results = useMemo(
    () =>
      INDEX.filter(
        (item) =>
          (scope === "All" || item.category === scope) &&
          item.label.toLowerCase().includes(query.toLowerCase())
      ),
    [query, scope]
  );

  return (
    <div className={\`rounded-2xl bg-white border border-slate-200 p-3 space-y-2.5 \${isPalette ? "shadow-2xl max-w-md" : ""}\`}>
      <div className="relative flex items-center gap-2">
        <Search className="w-4 h-4 text-slate-400 absolute left-3" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search projects, components, actions..."
          className="w-full rounded-full bg-slate-100 pl-9 pr-14 py-2 text-xs focus:outline-none focus:bg-white focus:ring-2 focus:ring-slate-900/15"
        />
        {query && (
          <button type="button" onClick={() => setQuery("")} aria-label="Clear search" className="absolute right-8 text-slate-400 hover:text-slate-700 cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        )}
        {isVoice ? (
          <Mic className="w-4 h-4 text-slate-600 absolute right-3" />
        ) : (
          <Command className="w-3.5 h-3.5 text-slate-400 absolute right-3" />
        )}
      </div>
      <div className="flex gap-1 flex-wrap">
        {["All", "Pages", "Tools", "Actions"].map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setScope(s)}
            className={\`px-2.5 py-0.5 rounded-full text-[10px] font-medium cursor-pointer \${scope === s ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-600"}\`}
          >
            {s}
          </button>
        ))}
      </div>
      <div className="divide-y divide-slate-100 text-xs">
        {results.map((r) => (
          <div key={r.label} className="py-2 px-2 flex items-center justify-between hover:bg-slate-50 rounded-lg">
            <span className="font-medium text-slate-800">{r.label}</span>
            <span className="text-[10px] text-slate-400">{r.category}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
export default ${exportName};`;

    case "Dashboard Navigation":
      return `import React, { useState } from "react";
import { LayoutGrid, FolderOpen, Check, ChevronDown, Sparkles } from "lucide-react";

const SPACES = ["Personal Studio", "Design Team", "Production Org"];

export function ${exportName}() {
  const [selected, setSelected] = useState(SPACES[0]);
  const [open, setOpen] = useState(false);
  const isLauncher = ${JSON.stringify(v === "launcher")};

  if (isLauncher) {
    return (
      <div className="relative inline-block">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          className="p-2.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 cursor-pointer"
          aria-label="Open application launcher"
        >
          <LayoutGrid className="w-4 h-4 text-slate-800" />
        </button>
        {open && (
          <div className="mt-2 w-56 rounded-2xl bg-white border border-slate-200 shadow-xl p-3 grid grid-cols-3 gap-2 text-[10px] font-medium">
            {["Studio", "Library", "Blocks", "Deploy", "Audit", "Usage"].map((app) => (
              <button key={app} type="button" onClick={() => setOpen(false)} className="rounded-xl p-2 bg-slate-50 hover:bg-slate-900 hover:text-white cursor-pointer flex flex-col items-center gap-1">
                <Sparkles className="w-3.5 h-3.5" />
                <span>{app}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="relative inline-block">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="inline-flex items-center gap-2 rounded-full bg-white border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-900 cursor-pointer"
      >
        <FolderOpen className="w-3.5 h-3.5 text-slate-500" />
        <span>{selected}</span>
        <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
      </button>
      {open && (
        <div className="mt-2 w-52 rounded-2xl bg-white border border-slate-200 shadow-xl p-1.5 space-y-0.5 text-xs z-20">
          {SPACES.map((space) => (
            <button
              key={space}
              type="button"
              onClick={() => {
                setSelected(space);
                setOpen(false);
              }}
              className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-slate-100 cursor-pointer"
            >
              <span>{space}</span>
              {selected === space && <Check className="w-3.5 h-3.5 text-emerald-600" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
export default ${exportName};`;

    case "Navigation Interaction Components":
      return `import React, { useState } from "react";
import { ChevronLeft, ChevronRight, GripVertical } from "lucide-react";

const INITIAL = ["Home", "Projects", "Components", "Settings"];

export function ${exportName}() {
  const [items, setItems] = useState(INITIAL);
  const [activeIdx, setActiveIdx] = useState(0);
  const isDrag = ${JSON.stringify(v === "drag")};

  const move = (from: number, to: number) => {
    const copy = [...items];
    const [item] = copy.splice(from, 1);
    copy.splice(to, 0, item);
    setItems(copy);
  };

  return (
    <div
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") setActiveIdx((i) => (i + 1) % items.length);
        if (e.key === "ArrowLeft") setActiveIdx((i) => (i - 1 + items.length) % items.length);
      }}
      className="rounded-2xl bg-white border border-slate-200 p-3 space-y-2 focus:outline-none focus:ring-2 focus:ring-slate-900/15"
    >
      <div className="flex flex-wrap items-center gap-1.5">
        {items.map((label, idx) => (
          <button
            key={label}
            type="button"
            draggable={isDrag}
            onDragOver={isDrag ? (e) => e.preventDefault() : undefined}
            onDrop={isDrag ? () => move(activeIdx, idx) : undefined}
            onDragStart={isDrag ? () => setActiveIdx(idx) : undefined}
            onClick={() => setActiveIdx(idx)}
            className={\`inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-xl text-xs font-medium cursor-pointer transition-colors \${activeIdx === idx ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200"}\`}
          >
            {isDrag && <GripVertical className="w-3.5 h-3.5 opacity-70" />}
            <span>{label}</span>
          </button>
        ))}
      </div>
      <div className="flex items-center justify-between text-[11px] text-slate-500">
        <span>Active: {items[activeIdx]}</span>
        <span className="inline-flex gap-1">
          <button type="button" onClick={() => setActiveIdx((i) => (i - 1 + items.length) % items.length)} aria-label="Previous" className="p-1 rounded hover:bg-slate-100 cursor-pointer"><ChevronLeft className="w-3.5 h-3.5" /></button>
          <button type="button" onClick={() => setActiveIdx((i) => (i + 1) % items.length)} aria-label="Next" className="p-1 rounded hover:bg-slate-100 cursor-pointer"><ChevronRight className="w-3.5 h-3.5" /></button>
        </span>
      </div>
    </div>
  );
}
export default ${exportName};`;

    case "Layout Editing Components":
      return `import React, { useState } from "react";
import { Monitor, Tablet, Smartphone } from "lucide-react";

export function ${exportName}() {
  const [cols, setCols] = useState(3);
  const [gap, setGap] = useState(12);
  const [viewport, setViewport] = useState<"desktop" | "tablet" | "mobile">("desktop");

  return (
    <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-3">
          <label className="flex items-center gap-1.5">
            <span className="text-slate-500">Cols</span>
            <input type="range" min={1} max={4} value={cols} onChange={(e) => setCols(Number(e.target.value))} className="w-20 accent-slate-900" />
            <span className="font-mono font-semibold">{cols}</span>
          </label>
          <label className="flex items-center gap-1.5">
            <span className="text-slate-500">Gap</span>
            <input type="range" min={4} max={24} value={gap} onChange={(e) => setGap(Number(e.target.value))} className="w-20 accent-slate-900" />
            <span className="font-mono font-semibold">{gap}px</span>
          </label>
        </div>
        <div className="flex gap-1 bg-slate-100 p-0.5 rounded-full">
          <button type="button" onClick={() => setViewport("desktop")} aria-label="Desktop" className={\`p-1.5 rounded-full cursor-pointer \${viewport === "desktop" ? "bg-white shadow-sm" : ""}\`}><Monitor className="w-3.5 h-3.5" /></button>
          <button type="button" onClick={() => setViewport("tablet")} aria-label="Tablet" className={\`p-1.5 rounded-full cursor-pointer \${viewport === "tablet" ? "bg-white shadow-sm" : ""}\`}><Tablet className="w-3.5 h-3.5" /></button>
          <button type="button" onClick={() => setViewport("mobile")} aria-label="Mobile" className={\`p-1.5 rounded-full cursor-pointer \${viewport === "mobile" ? "bg-white shadow-sm" : ""}\`}><Smartphone className="w-3.5 h-3.5" /></button>
        </div>
      </div>
      <div
        className={\`mx-auto rounded-xl bg-slate-50 border border-dashed border-slate-300 p-3 grid transition-all \${viewport === "mobile" ? "max-w-[260px]" : viewport === "tablet" ? "max-w-[440px]" : "w-full"}\`}
        style={{ gridTemplateColumns: \`repeat(\${cols}, minmax(0, 1fr))\`, gap: \`\${gap}px\` }}
      >
        {Array.from({ length: cols * 2 }, (_, i) => (
          <div key={i} className="h-12 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-[11px] font-mono text-slate-500">
            Cell {i + 1}
          </div>
        ))}
      </div>
    </div>
  );
}
export default ${exportName};`;

    case "Page Editing Components":
      return `import React, { useState } from "react";
import { Plus, Trash2, Eye } from "lucide-react";

export function ${exportName}() {
  const [blocks, setBlocks] = useState([
    { id: "1", type: "Heading", text: "Welcome to your page" },
    { id: "2", type: "Body", text: "Edit any block inline to update the live preview." },
  ]);
  const [preview, setPreview] = useState(false);

  return (
    <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-bold text-slate-900">${spec.name}</span>
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => setBlocks((prev) => [...prev, { id: String(Date.now()), type: "Block", text: "New content block" }])}
            className="inline-flex items-center gap-1 rounded-full bg-slate-900 text-white px-3 py-1 text-[11px] font-medium cursor-pointer"
          >
            <Plus className="w-3 h-3" /> Add
          </button>
          <button
            type="button"
            onClick={() => setPreview((p) => !p)}
            className="inline-flex items-center gap-1 rounded-full border border-slate-200 px-3 py-1 text-[11px] font-medium cursor-pointer"
          >
            <Eye className="w-3 h-3" /> {preview ? "Edit" : "Preview"}
          </button>
        </div>
      </div>
      <div className="space-y-2">
        {blocks.map((block) =>
          preview ? (
            <div key={block.id} className="rounded-xl bg-slate-50 p-3 text-xs text-slate-800">{block.text}</div>
          ) : (
            <div key={block.id} className="flex items-center gap-2">
              <input
                value={block.text}
                onChange={(e) => setBlocks((prev) => prev.map((b) => (b.id === block.id ? { ...b, text: e.target.value } : b)))}
                className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-xs focus:outline-none"
              />
              <button type="button" aria-label="Remove block" onClick={() => setBlocks((prev) => prev.filter((b) => b.id !== block.id))} className="p-2 text-slate-400 hover:text-rose-600 cursor-pointer">
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          )
        )}
      </div>
    </div>
  );
}
export default ${exportName};`;

    case "Website Customization Components":
      return `import React, { useState } from "react";
import { Palette } from "lucide-react";

const SWATCHES = ["#0D343E", "#6F0D10", "#111827", "#2563EB", "#059669"];

export function ${exportName}() {
  const [accent, setAccent] = useState("#0D343E");
  const [radius, setRadius] = useState(16);
  const [padding, setPadding] = useState(20);
  const [angle, setAngle] = useState(135);

  const isGradient = ${JSON.stringify(v === "gradient")};

  return (
    <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-3">
      <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
        <Palette className="w-4 h-4" />
        ${spec.name}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {SWATCHES.map((hex) => (
          <button
            key={hex}
            type="button"
            aria-label={\`Choose \${hex}\`}
            onClick={() => setAccent(hex)}
            style={{ backgroundColor: hex }}
            className={\`w-6 h-6 rounded-full cursor-pointer ring-offset-2 \${accent === hex ? "ring-2 ring-slate-900" : ""}\`}
          />
        ))}
        <span className="text-[11px] font-mono text-slate-500 ml-1">{accent}</span>
      </div>
      <div className="grid grid-cols-2 gap-3 text-[11px]">
        <label className="space-y-1">
          <span className="text-slate-500">Radius: {radius}px</span>
          <input type="range" min={0} max={32} value={radius} onChange={(e) => setRadius(Number(e.target.value))} className="w-full accent-slate-900" />
        </label>
        <label className="space-y-1">
          <span className="text-slate-500">{isGradient ? \`Angle: \${angle}deg\` : \`Padding: \${padding}px\`}</span>
          <input
            type="range"
            min={isGradient ? 0 : 8}
            max={isGradient ? 360 : 40}
            value={isGradient ? angle : padding}
            onChange={(e) => (isGradient ? setAngle(Number(e.target.value)) : setPadding(Number(e.target.value)))}
            className="w-full accent-slate-900"
          />
        </label>
      </div>
      <div
        style={{
          borderRadius: \`\${radius}px\`,
          padding: \`\${padding}px\`,
          background: isGradient ? \`linear-gradient(\${angle}deg, \${accent}, #111827)\` : accent,
        }}
        className="text-white text-xs font-semibold transition-all"
      >
        Live styled preview surface
      </div>
    </div>
  );
}
export default ${exportName};`;

    case "Advanced UI Components":
      return `import React, { useEffect, useState } from "react";
import { X, ChevronLeft, ChevronRight, Sliders } from "lucide-react";

const SLIDES = ["Slide One — Overview", "Slide Two — Details", "Slide Three — Metrics"];

export function ${exportName}() {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState(${title});
  const [slide, setSlide] = useState(0);
  const isCarousel = ${JSON.stringify(v === "carousel")};

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  if (isCarousel) {
    return (
      <div className="rounded-2xl bg-slate-900 text-white p-5 flex items-center justify-between gap-3">
        <button type="button" onClick={() => setSlide((s) => (s - 1 + SLIDES.length) % SLIDES.length)} aria-label="Previous slide" className="p-1.5 rounded-full bg-white/10 cursor-pointer"><ChevronLeft className="w-4 h-4" /></button>
        <span className="text-xs font-semibold">{SLIDES[slide]}</span>
        <button type="button" onClick={() => setSlide((s) => (s + 1) % SLIDES.length)} aria-label="Next slide" className="p-1.5 rounded-full bg-white/10 cursor-pointer"><ChevronRight className="w-4 h-4" /></button>
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      <div className="flex items-center gap-2">
        <input value={title} onChange={(e) => setTitle(e.target.value)} className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs focus:outline-none" />
        <button type="button" onClick={() => setOpen(true)} className="inline-flex items-center gap-1.5 rounded-full bg-slate-900 text-white px-3.5 py-1.5 text-xs font-semibold cursor-pointer">
          <Sliders className="w-3.5 h-3.5" /> Open
        </button>
      </div>
      {open && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" onClick={() => setOpen(false)}>
          <div className="w-full max-w-sm rounded-3xl bg-white border border-slate-200 p-5 shadow-2xl space-y-3" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">{title}</h3>
              <button type="button" onClick={() => setOpen(false)} aria-label="Close" className="p-1 rounded-full hover:bg-slate-100 cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <p className="text-xs text-slate-600">Interactive dialog configured directly from live editor state.</p>
          </div>
        </div>
      )}
    </div>
  );
}
export default ${exportName};`;

    case "Dashboard Utility Components":
      return `import React, { useState } from "react";
import { Bell, Sun, Moon, Monitor, Check, Maximize2, Minimize2 } from "lucide-react";

export function ${exportName}() {
  const [unread, setUnread] = useState(2);
  const [theme, setTheme] = useState<"light" | "dark" | "system">("light");
  const [enabled, setEnabled] = useState(true);
  const [full, setFull] = useState(false);

  const isTheme = ${JSON.stringify(v === "theme-switch")};
  const isFull = ${JSON.stringify(v === "fullscreen")};

  if (isTheme) {
    return (
      <div className="inline-flex rounded-full bg-slate-100 p-1 border border-slate-200 gap-0.5 text-xs">
        {([
          { id: "light", icon: Sun },
          { id: "dark", icon: Moon },
          { id: "system", icon: Monitor },
        ] as const).map(({ id, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTheme(id)}
            aria-label={id}
            className={\`p-2 rounded-full cursor-pointer \${theme === id ? "bg-white text-slate-900 shadow-sm" : "text-slate-500"}\`}
          >
            <Icon className="w-3.5 h-3.5" />
          </button>
        ))}
      </div>
    );
  }

  if (isFull) {
    return (
      <button
        type="button"
        onClick={() => {
          setFull((f) => !f);
          if (!document.fullscreenElement) {
            void document.documentElement.requestFullscreen?.().catch(() => {});
          } else {
            void document.exitFullscreen?.().catch(() => {});
          }
        }}
        className="inline-flex items-center gap-2 rounded-full bg-slate-900 text-white px-4 py-2 text-xs font-semibold cursor-pointer"
      >
        {full ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
        <span>{full ? "Exit Fullscreen" : "Enter Fullscreen"}</span>
      </button>
    );
  }

  return (
    <div className="rounded-2xl bg-white border border-slate-200 p-3 flex items-center justify-between gap-3 text-xs">
      <div className="flex items-center gap-2">
        <Bell className="w-4 h-4 text-slate-700" />
        <span className="font-semibold text-slate-900">${spec.name}</span>
        {unread > 0 && <span className="rounded-full bg-rose-600 text-white px-1.5 py-0.5 text-[10px] font-bold">{unread}</span>}
      </div>
      <div className="flex items-center gap-2">
        <button type="button" onClick={() => setUnread(0)} className="inline-flex items-center gap-1 rounded-full bg-slate-100 hover:bg-slate-200 px-2.5 py-1 text-[11px] cursor-pointer">
          <Check className="w-3 h-3" /> Read
        </button>
        <button
          type="button"
          aria-pressed={enabled}
          onClick={() => setEnabled((e) => !e)}
          className={\`w-9 h-5 rounded-full p-0.5 transition-colors cursor-pointer \${enabled ? "bg-slate-900" : "bg-slate-300"}\`}
        >
          <span className={\`block w-4 h-4 rounded-full bg-white transition-transform \${enabled ? "translate-x-4" : ""}\`} />
        </button>
      </div>
    </div>
  );
}
export default ${exportName};`;

    case "Advanced Navigation Effects":
      return `import React, { useState } from "react";
import { Home, Search, Layers, Sparkles, Settings, Terminal } from "lucide-react";

const DOCK = [
  { id: "home", label: "Home", icon: Home },
  { id: "search", label: "Search", icon: Search },
  { id: "blocks", label: "Blocks", icon: Layers },
  { id: "ai", label: "Studio", icon: Sparkles },
  { id: "settings", label: "Settings", icon: Settings },
];

export function ${exportName}() {
  const [hovered, setHovered] = useState<number | null>(null);
  const [active, setActive] = useState("home");
  const [cmd, setCmd] = useState("");
  const [output, setOutput] = useState("Type help, home, blocks, or settings");
  const isCli = ${JSON.stringify(v === "cli")};
  const isGlass = ${JSON.stringify(v === "glass")};
  const isNeu = ${JSON.stringify(v === "neumorphism")};

  if (isCli) {
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const clean = cmd.trim().toLowerCase();
          setOutput(clean === "help" ? "Commands: home, blocks, studio, settings" : \`Navigated to: \${clean || "home"}\`);
          setCmd("");
        }}
        className="rounded-2xl bg-slate-950 text-emerald-400 p-4 font-mono text-xs space-y-2"
      >
        <div className="flex items-center gap-2">
          <Terminal className="w-3.5 h-3.5" />
          <input
            value={cmd}
            onChange={(e) => setCmd(e.target.value)}
            placeholder="open blocks"
            className="flex-1 bg-transparent text-white placeholder:text-slate-500 focus:outline-none"
          />
        </div>
        <p className="text-[11px] text-slate-400">{output}</p>
      </form>
    );
  }

  return (
    <div
      className={\`inline-flex items-end gap-2 px-4 py-2.5 rounded-2xl \${isGlass ? "bg-white/30 backdrop-blur-xl border border-white/50 shadow-xl" : isNeu ? "bg-[#E9ECEF] shadow-[8px_8px_16px_#c8cdd4,-8px_-8px_16px_#ffffff]" : "bg-white/90 backdrop-blur-md border border-slate-200 shadow-xl"}\`}
      onMouseLeave={() => setHovered(null)}
    >
      {DOCK.map(({ id, label, icon: Icon }, i) => {
        const dist = hovered === null ? 3 : Math.abs(hovered - i);
        const scale = dist === 0 ? 1.32 : dist === 1 ? 1.14 : 1;
        return (
          <button
            key={id}
            type="button"
            title={label}
            aria-label={label}
            onMouseEnter={() => setHovered(i)}
            onClick={() => setActive(id)}
            style={{ transform: \`scale(\${scale})\` }}
            className={\`w-10 h-10 rounded-xl flex items-center justify-center transition-transform duration-150 cursor-pointer \${active === id ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-700"}\`}
          >
            <Icon className="w-4 h-4" />
          </button>
        );
      })}
    </div>
  );
}
export default ${exportName};`;

    default:
      return `import React, { useState } from "react";
import { Layers, Eye, Lock, Undo2, Redo2, Copy, Check } from "lucide-react";

export function ${exportName}() {
  const [history, setHistory] = useState(["Initial state"]);
  const [cursor, setCursor] = useState(0);
  const [copied, setCopied] = useState(false);
  const [locked, setLocked] = useState(false);
  const [hidden, setHidden] = useState(false);

  const pushState = () => {
    const next = [...history.slice(0, cursor + 1), \`Snapshot \${history.length + 1}\`];
    setHistory(next);
    setCursor(next.length - 1);
  };

  return (
    <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-3 text-xs">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 font-bold text-slate-900">
          <Layers className="w-4 h-4" />
          ${spec.name}
        </span>
        <div className="flex items-center gap-1">
          <button type="button" aria-label="Undo" disabled={cursor <= 0} onClick={() => setCursor((c) => Math.max(0, c - 1))} className="p-1.5 rounded-lg border border-slate-200 disabled:opacity-40 cursor-pointer"><Undo2 className="w-3.5 h-3.5" /></button>
          <button type="button" aria-label="Redo" disabled={cursor >= history.length - 1} onClick={() => setCursor((c) => Math.min(history.length - 1, c + 1))} className="p-1.5 rounded-lg border border-slate-200 disabled:opacity-40 cursor-pointer"><Redo2 className="w-3.5 h-3.5" /></button>
          <button type="button" aria-label="Toggle visibility" onClick={() => setHidden((h) => !h)} className={\`p-1.5 rounded-lg border border-slate-200 cursor-pointer \${hidden ? "opacity-40" : ""}\`}><Eye className="w-3.5 h-3.5" /></button>
          <button type="button" aria-label="Toggle lock" onClick={() => setLocked((l) => !l)} className={\`p-1.5 rounded-lg border border-slate-200 cursor-pointer \${locked ? "bg-slate-900 text-white" : ""}\`}><Lock className="w-3.5 h-3.5" /></button>
        </div>
      </div>
      <div className="rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 flex items-center justify-between">
        <span className="font-mono text-slate-700">{history[cursor]}</span>
        <span className="text-[10px] text-slate-400">#{cursor + 1}/{history.length}</span>
      </div>
      <div className="flex gap-2">
        <button type="button" disabled={locked} onClick={pushState} className="rounded-full bg-slate-900 text-white px-3 py-1.5 text-[11px] font-medium disabled:opacity-40 cursor-pointer">
          Save Snapshot
        </button>
        <button
          type="button"
          onClick={() => {
            void navigator.clipboard?.writeText(history[cursor]).catch(() => {});
            setCopied(true);
            setTimeout(() => setCopied(false), 1200);
          }}
          className="inline-flex items-center gap-1 rounded-full border border-slate-200 px-3 py-1.5 text-[11px] font-medium cursor-pointer"
        >
          {copied ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
    </div>
  );
}
export default ${exportName};`;
  }
}

export function buildCatalogComponent(spec: CatalogComponentSpec): CatalogComponentItem {
  const exportName = toPascalCase(spec.name);
  const slug = toSlug(spec.name);
  return {
    ...spec,
    id: `${String(spec.number).padStart(3, "0")}-${slug}`,
    exportName,
    fileName: `src/components/${exportName}.tsx`,
    code: buildCategoryCode(spec, exportName),
  };
}
