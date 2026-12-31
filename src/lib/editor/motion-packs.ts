export type MotionPackId = "reactbits" | "magicui" | "animateui";

export interface MotionPackMeta {
  id: MotionPackId;
  name: string;
  repoUrl: string;
  websiteUrl: string;
  license: string;
  tagline: string;
  accentHex: string;
}

export interface MotionPackItem {
  id: string;
  pack: MotionPackId;
  packName: string;
  repoUrl: string;
  name: string;
  category: string;
  description: string;
  exportName: string;
  fileName: string;
  tags: string[];
  code: string;
}

export const MOTION_PACK_META: readonly MotionPackMeta[] = [
  {
    id: "reactbits",
    name: "React Bits",
    repoUrl: "https://github.com/DavidHDev/react-bits",
    websiteUrl: "https://reactbits.dev/",
    license: "Original MIT-safe implementations (upstream is MIT + Commons Clause)",
    tagline: "Kinetic text reveals, spotlight/3D cards, magnets, sparks & aurora surfaces",
    accentHex: "#0D343E",
  },
  {
    id: "magicui",
    name: "Magic UI",
    repoUrl: "https://github.com/magicuidesign/magicui",
    websiteUrl: "https://magicui.design/",
    license: "Original MIT-safe implementations (upstream is MIT)",
    tagline: "Border beams, shimmer CTAs, marquees, tickers, orbiting rings, grids & meteors",
    accentHex: "#6F0D10",
  },
  {
    id: "animateui",
    name: "Animate UI",
    repoUrl: "https://github.com/imskyleen/animate-ui",
    websiteUrl: "https://animate-ui.com/",
    license: "Original MIT-safe implementations (upstream is MIT + Commons Clause)",
    tagline: "Animated tabs, accordions, spring switches, docks, counters & micro-primitives",
    accentHex: "#1D4ED8",
  },
] as const;

export const MOTION_PACK_ITEMS: readonly MotionPackItem[] = [
  // ═══════════════════════════════════════════════════════════════════════
  // 1. REACT BITS-STYLE PACK (12 original components)
  // ═══════════════════════════════════════════════════════════════════════
  {
    id: "rb-blur-text",
    pack: "reactbits",
    packName: "React Bits",
    repoUrl: "https://github.com/DavidHDev/react-bits",
    name: "Blur Text Reveal",
    category: "Text Animations",
    description: "Staggered word-by-word blur-to-sharp entrance animation for hero headlines.",
    exportName: "BlurText",
    fileName: "src/components/motion/BlurText.tsx",
    tags: ["text", "blur", "reveal", "hero"],
    code: `import React, { useEffect, useState } from "react";

export function BlurText({
  text,
  className = "",
  delayMs = 70,
}: {
  text: string;
  className?: string;
  delayMs?: number;
}) {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const t = requestAnimationFrame(() => setVisible(true));
    return () => cancelAnimationFrame(t);
  }, []);
  const words = text.split(" ");
  return (
    <span className={\`inline-flex flex-wrap gap-x-[0.28em] \${className}\`}>
      {words.map((word, idx) => (
        <span
          key={\`\${word}-\${idx}\`}
          className="inline-block transition-all duration-500 ease-out"
          style={{
            opacity: visible ? 1 : 0,
            filter: visible ? "blur(0px)" : "blur(8px)",
            transform: visible ? "translateY(0)" : "translateY(10px)",
            transitionDelay: \`\${idx * delayMs}ms\`,
          }}
        >
          {word}
        </span>
      ))}
    </span>
  );
}
export default BlurText;`,
  },
  {
    id: "rb-shiny-text",
    pack: "reactbits",
    packName: "React Bits",
    repoUrl: "https://github.com/DavidHDev/react-bits",
    name: "Shiny Metallic Text",
    category: "Text Animations",
    description: "Smooth sweeping metallic sheen passing continuously across headlines or badges.",
    exportName: "ShinyText",
    fileName: "src/components/motion/ShinyText.tsx",
    tags: ["text", "shine", "metallic", "badge"],
    code: `import React from "react";
import "../../styles/motion-packs.css";

export function ShinyText({
  text,
  className = "",
}: {
  text: string;
  className?: string;
}) {
  return (
    <span className={\`mp-shiny-text font-semibold inline-block \${className}\`}>
      {text}
    </span>
  );
}
export default ShinyText;`,
  },
  {
    id: "rb-gradient-text",
    pack: "reactbits",
    packName: "React Bits",
    repoUrl: "https://github.com/DavidHDev/react-bits",
    name: "Flowing Gradient Text",
    category: "Text Animations",
    description: "Animated multi-stop color gradient gliding smoothly across display typography.",
    exportName: "GradientText",
    fileName: "src/components/motion/GradientText.tsx",
    tags: ["text", "gradient", "headline", "hero"],
    code: `import React from "react";
import "../../styles/motion-packs.css";

export function GradientText({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span className={\`mp-gradient-text font-bold inline-block \${className}\`}>
      {children}
    </span>
  );
}
export default GradientText;`,
  },
  {
    id: "rb-decrypted-text",
    pack: "reactbits",
    packName: "React Bits",
    repoUrl: "https://github.com/DavidHDev/react-bits",
    name: "Decrypted Scramble Text",
    category: "Text Animations",
    description: "Cyber-scramble character reveal triggered on hover or mount.",
    exportName: "DecryptedText",
    fileName: "src/components/motion/DecryptedText.tsx",
    tags: ["text", "scramble", "decrypt", "hover"],
    code: `import React, { useCallback, useEffect, useState } from "react";

const GLYPHS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#$%";

export function DecryptedText({
  text,
  className = "",
}: {
  text: string;
  className?: string;
}) {
  const [display, setDisplay] = useState(text);
  const run = useCallback(() => {
    let frame = 0;
    const timer = window.setInterval(() => {
      frame += 1;
      setDisplay(
        text
          .split("")
          .map((ch, idx) => {
            if (ch === " " || idx < frame / 2) return ch;
            return GLYPHS[(idx + frame * 3) % GLYPHS.length];
          })
          .join("")
      );
      if (frame >= text.length * 2) window.clearInterval(timer);
    }, 28);
    return () => window.clearInterval(timer);
  }, [text]);

  useEffect(() => run(), [run]);

  return (
    <span onMouseEnter={run} className={\`font-mono cursor-default \${className}\`}>
      {display}
    </span>
  );
}
export default DecryptedText;`,
  },
  {
    id: "rb-split-reveal",
    pack: "reactbits",
    packName: "React Bits",
    repoUrl: "https://github.com/DavidHDev/react-bits",
    name: "Split Mask Text Reveal",
    category: "Text Animations",
    description: "Masked staggered letter rise with crisp editorial easing.",
    exportName: "SplitRevealText",
    fileName: "src/components/motion/SplitRevealText.tsx",
    tags: ["text", "split", "mask", "editorial"],
    code: `import React, { useEffect, useState } from "react";

export function SplitRevealText({
  text,
  className = "",
}: {
  text: string;
  className?: string;
}) {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setShown(true));
    return () => cancelAnimationFrame(id);
  }, []);
  return (
    <span className={\`inline-flex overflow-hidden \${className}\`}>
      {text.split("").map((ch, idx) => (
        <span
          key={\`\${ch}-\${idx}\`}
          className="inline-block transition-transform duration-500 ease-out"
          style={{
            transform: shown ? "translateY(0)" : "translateY(115%)",
            transitionDelay: \`\${idx * 25}ms\`,
          }}
        >
          {ch === " " ? "\\u00A0" : ch}
        </span>
      ))}
    </span>
  );
}
export default SplitRevealText;`,
  },
  {
    id: "rb-spotlight-card",
    pack: "reactbits",
    packName: "React Bits",
    repoUrl: "https://github.com/DavidHDev/react-bits",
    name: "Spotlight Glow Card",
    category: "Cards & Surfaces",
    description: "Interactive card featuring a cursor-following radial spotlight sheen.",
    exportName: "SpotlightCard",
    fileName: "src/components/motion/SpotlightCard.tsx",
    tags: ["card", "spotlight", "hover", "pointer"],
    code: `import React, { useState } from "react";

export function SpotlightCard({
  children,
  className = "",
  spotColor = "rgba(13, 52, 62, 0.16)",
}: {
  children: React.ReactNode;
  className?: string;
  spotColor?: string;
}) {
  const [pos, setPos] = useState<{ x: number; y: number; active: boolean }>({
    x: 50,
    y: 50,
    active: false,
  });
  return (
    <div
      onMouseMove={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        setPos({
          x: e.clientX - rect.left,
          y: e.clientY - rect.top,
          active: true,
        });
      }}
      onMouseLeave={() => setPos((p) => ({ ...p, active: false }))}
      className={\`relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-6 \${className}\`}
    >
      <div
        className="pointer-events-none absolute inset-0 transition-opacity duration-300"
        style={{
          opacity: pos.active ? 1 : 0,
          background: \`radial-gradient(240px circle at \${pos.x}px \${pos.y}px, \${spotColor}, transparent 72%)\`,
        }}
      />
      <div className="relative z-10">{children}</div>
    </div>
  );
}
export default SpotlightCard;`,
  },
  {
    id: "rb-tilted-card",
    pack: "reactbits",
    packName: "React Bits",
    repoUrl: "https://github.com/DavidHDev/react-bits",
    name: "3D Tilted Showcase Card",
    category: "Cards & Surfaces",
    description: "Smooth perspective 3D tilt responding dynamically to pointer coordinates.",
    exportName: "TiltedCard",
    fileName: "src/components/motion/TiltedCard.tsx",
    tags: ["card", "3d", "tilt", "perspective"],
    code: `import React, { useState } from "react";

export function TiltedCard({
  children,
  className = "",
  maxDeg = 10,
}: {
  children: React.ReactNode;
  className?: string;
  maxDeg?: number;
}) {
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });
  return (
    <div
      onMouseMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width - 0.5;
        const py = (e.clientY - r.top) / r.height - 0.5;
        setTilt({ rx: -py * maxDeg * 2, ry: px * maxDeg * 2 });
      }}
      onMouseLeave={() => setTilt({ rx: 0, ry: 0 })}
      className={\`rounded-2xl transition-transform duration-200 ease-out \${className}\`}
      style={{
        transform: \`perspective(700px) rotateX(\${tilt.rx.toFixed(2)}deg) rotateY(\${tilt.ry.toFixed(2)}deg)\`,
      }}
    >
      {children}
    </div>
  );
}
export default TiltedCard;`,
  },
  {
    id: "rb-magnet-button",
    pack: "reactbits",
    packName: "React Bits",
    repoUrl: "https://github.com/DavidHDev/react-bits",
    name: "Magnetic Pull Button",
    category: "Interactions",
    description: "Playful magnetic wrapper subtly pulling CTAs toward the approaching cursor.",
    exportName: "MagnetButton",
    fileName: "src/components/motion/MagnetButton.tsx",
    tags: ["button", "magnet", "cursor", "cta"],
    code: `import React, { useState } from "react";

export function MagnetButton({
  children,
  className = "",
  strength = 0.28,
}: {
  children: React.ReactNode;
  className?: string;
  strength?: number;
}) {
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  return (
    <div
      className="inline-block"
      onMouseMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        setOffset({
          x: (e.clientX - (r.left + r.width / 2)) * strength,
          y: (e.clientY - (r.top + r.height / 2)) * strength,
        });
      }}
      onMouseLeave={() => setOffset({ x: 0, y: 0 })}
    >
      <div
        className={\`transition-transform duration-200 ease-out \${className}\`}
        style={{ transform: \`translate3d(\${offset.x}px, \${offset.y}px, 0)\` }}
      >
        {children}
      </div>
    </div>
  );
}
export default MagnetButton;`,
  },
  {
    id: "rb-click-spark",
    pack: "reactbits",
    packName: "React Bits",
    repoUrl: "https://github.com/DavidHDev/react-bits",
    name: "Click Spark Burst",
    category: "Interactions",
    description: "Radiating micro-spark burst emitted from the exact click location.",
    exportName: "ClickSpark",
    fileName: "src/components/motion/ClickSpark.tsx",
    tags: ["click", "spark", "burst", "micro"],
    code: `import React, { useState } from "react";
import "../../styles/motion-packs.css";

interface Spark { id: number; x: number; y: number; }

export function ClickSpark({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const [sparks, setSparks] = useState<Spark[]>([]);
  const trigger = (e: React.MouseEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const id = Date.now() + Math.random();
    const s = { id, x: e.clientX - r.left, y: e.clientY - r.top };
    setSparks((prev) => [...prev.slice(-4), s]);
    window.setTimeout(() => {
      setSparks((prev) => prev.filter((item) => item.id !== id));
    }, 520);
  };
  return (
    <div onClick={trigger} className={\`relative overflow-hidden cursor-pointer \${className}\`}>
      {children}
      {sparks.map((s) =>
        [0, 45, 90, 135, 180, 225, 270, 315].map((ang) => (
          <span
            key={\`\${s.id}-\${ang}\`}
            className="mp-spark pointer-events-none absolute w-2.5 h-0.5 rounded-full bg-amber-500"
            style={{
              left: s.x,
              top: s.y,
              ["--mp-ang" as string]: \`\${ang}deg\`,
            }}
          />
        ))
      )}
    </div>
  );
}
export default ClickSpark;`,
  },
  {
    id: "rb-glare-hover",
    pack: "reactbits",
    packName: "React Bits",
    repoUrl: "https://github.com/DavidHDev/react-bits",
    name: "Diagonal Glare Hover",
    category: "Cards & Surfaces",
    description: "Crisp glass specular glare sweep crossing a surface on hover.",
    exportName: "GlareHover",
    fileName: "src/components/motion/GlareHover.tsx",
    tags: ["glare", "glass", "hover", "card"],
    code: `import React from "react";

export function GlareHover({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={\`group relative overflow-hidden rounded-2xl \${className}\`}>
      {children}
      <div
        className="pointer-events-none absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-700 ease-out"
        style={{
          background:
            "linear-gradient(115deg, transparent 35%, rgba(255,255,255,0.45) 50%, transparent 65%)",
        }}
      />
    </div>
  );
}
export default GlareHover;`,
  },
  {
    id: "rb-aurora-surface",
    pack: "reactbits",
    packName: "React Bits",
    repoUrl: "https://github.com/DavidHDev/react-bits",
    name: "Aurora Mesh Surface",
    category: "Backgrounds",
    description: "Soft GPU-composited drifting aurora backdrop for hero sections.",
    exportName: "AuroraSurface",
    fileName: "src/components/motion/AuroraSurface.tsx",
    tags: ["background", "aurora", "mesh", "hero"],
    code: `import React from "react";
import "../../styles/motion-packs.css";

export function AuroraSurface({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={\`relative overflow-hidden rounded-2xl bg-slate-950 text-white \${className}\`}>
      <div
        className="mp-aurora-blob pointer-events-none absolute -top-1/2 -left-1/4 w-[130%] h-[140%] opacity-55 blur-2xl"
        style={{
          background:
            "radial-gradient(circle at 30% 40%, #0d9488 0%, transparent 48%), radial-gradient(circle at 70% 55%, #0284c7 0%, transparent 50%), radial-gradient(circle at 50% 80%, #d97706 0%, transparent 45%)",
        }}
      />
      <div className="relative z-10">{children}</div>
    </div>
  );
}
export default AuroraSurface;`,
  },
  {
    id: "rb-dot-grid",
    pack: "reactbits",
    packName: "React Bits",
    repoUrl: "https://github.com/DavidHDev/react-bits",
    name: "Interactive Dot Grid",
    category: "Backgrounds",
    description: "Architectural dot grid lighting up subtly underneath the cursor.",
    exportName: "DotGridBackdrop",
    fileName: "src/components/motion/DotGridBackdrop.tsx",
    tags: ["background", "dots", "grid", "interactive"],
    code: `import React, { useState } from "react";
import "../../styles/motion-packs.css";

export function DotGridBackdrop({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const [p, setP] = useState({ x: 50, y: 50 });
  return (
    <div
      onMouseMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        setP({
          x: ((e.clientX - r.left) / r.width) * 100,
          y: ((e.clientY - r.top) / r.height) * 100,
        });
      }}
      className={\`relative overflow-hidden rounded-2xl bg-slate-50 border border-slate-200 \${className}\`}
    >
      <div
        className="mp-dot-pattern pointer-events-none absolute inset-0"
        style={{
          maskImage: \`radial-gradient(circle 140px at \${p.x}% \${p.y}%, #000 10%, rgba(0,0,0,0.22) 100%)\`,
          WebkitMaskImage: \`radial-gradient(circle 140px at \${p.x}% \${p.y}%, #000 10%, rgba(0,0,0,0.22) 100%)\`,
        }}
      />
      <div className="relative z-10">{children}</div>
    </div>
  );
}
export default DotGridBackdrop;`,
  },

  // ═══════════════════════════════════════════════════════════════════════
  // 2. MAGIC UI-STYLE PACK (12 original MIT components)
  // ═══════════════════════════════════════════════════════════════════════
  {
    id: "mu-border-beam",
    pack: "magicui",
    packName: "Magic UI",
    repoUrl: "https://github.com/magicuidesign/magicui",
    name: "Border Beam Card",
    category: "Cards & Surfaces",
    description: "Animated luminous conic beam orbiting gracefully around a card border.",
    exportName: "BorderBeamCard",
    fileName: "src/components/motion/BorderBeamCard.tsx",
    tags: ["border", "beam", "card", "saas"],
    code: `import React from "react";
import "../../styles/motion-packs.css";

export function BorderBeamCard({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={\`relative overflow-hidden rounded-2xl p-[1.5px] \${className}\`}>
      <div
        className="mp-border-beam-conic absolute -inset-[100%]"
        style={{
          background:
            "conic-gradient(from 0deg, transparent 0deg 260deg, #0d343e 305deg, #d97706 340deg, transparent 360deg)",
        }}
      />
      <div className="relative z-10 rounded-[14.5px] bg-white p-5 h-full">{children}</div>
    </div>
  );
}
export default BorderBeamCard;`,
  },
  {
    id: "mu-shimmer-btn",
    pack: "magicui",
    packName: "Magic UI",
    repoUrl: "https://github.com/magicuidesign/magicui",
    name: "Shimmer CTA Button",
    category: "Buttons & CTAs",
    description: "High-conversion dark CTA button with a sleek diagonal shimmer highlight.",
    exportName: "ShimmerButton",
    fileName: "src/components/motion/ShimmerButton.tsx",
    tags: ["button", "shimmer", "cta", "saas"],
    code: `import React from "react";
import "../../styles/motion-packs.css";

export function ShimmerButton({
  children,
  onClick,
  className = "",
}: {
  children: React.ReactNode;
  onClick?: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={\`relative overflow-hidden rounded-full bg-slate-900 px-6 py-2.5 text-sm font-semibold text-white transition-transform hover:scale-[1.02] active:scale-[0.98] cursor-pointer \${className}\`}
    >
      <span className="mp-shimmer-bar pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/30 to-transparent" />
      <span className="relative z-10">{children}</span>
    </button>
  );
}
export default ShimmerButton;`,
  },
  {
    id: "mu-marquee",
    pack: "magicui",
    packName: "Magic UI",
    repoUrl: "https://github.com/magicuidesign/magicui",
    name: "Infinite Marquee Strip",
    category: "Layout & Flow",
    description: "Seamless looping marquee for partner logos, reviews, or feature pills (pauses on hover).",
    exportName: "MarqueeStrip",
    fileName: "src/components/motion/MarqueeStrip.tsx",
    tags: ["marquee", "logos", "scroll", "infinite"],
    code: `import React from "react";
import "../../styles/motion-packs.css";

export function MarqueeStrip({
  items,
  className = "",
}: {
  items: string[];
  className?: string;
}) {
  const doubled = [...items, ...items];
  return (
    <div className={\`mp-marquee-wrap overflow-hidden w-full \${className}\`}>
      <div className="mp-marquee-track gap-3">
        {doubled.map((item, idx) => (
          <span
            key={\`\${item}-\${idx}\`}
            className="shrink-0 rounded-full border border-slate-200 bg-white px-4 py-1.5 text-xs font-medium text-slate-700"
          >
            {item}
          </span>
        ))}
      </div>
    </div>
  );
}
export default MarqueeStrip;`,
  },
  {
    id: "mu-number-ticker",
    pack: "magicui",
    packName: "Magic UI",
    repoUrl: "https://github.com/magicuidesign/magicui",
    name: "Number Ticker Counter",
    category: "Data & Metrics",
    description: "Smooth animated count-up metric readout with tabular numerals.",
    exportName: "NumberTicker",
    fileName: "src/components/motion/NumberTicker.tsx",
    tags: ["number", "ticker", "stats", "counter"],
    code: `import React, { useEffect, useState } from "react";

export function NumberTicker({
  value,
  suffix = "",
  durationMs = 1100,
  className = "",
}: {
  value: number;
  suffix?: string;
  durationMs?: number;
  className?: string;
}) {
  const [current, setCurrent] = useState(0);
  useEffect(() => {
    const start = performance.now();
    let raf = 0;
    const step = (now: number) => {
      const p = Math.min(1, (now - start) / durationMs);
      const eased = 1 - Math.pow(1 - p, 3);
      setCurrent(Math.round(value * eased));
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value, durationMs]);
  return (
    <span className={\`tabular-nums font-bold \${className}\`}>
      {current.toLocaleString()}
      {suffix}
    </span>
  );
}
export default NumberTicker;`,
  },
  {
    id: "mu-animated-beam",
    pack: "magicui",
    packName: "Magic UI",
    repoUrl: "https://github.com/magicuidesign/magicui",
    name: "Animated Beam Flow",
    category: "Diagrams & Flows",
    description: "Pulsing SVG data-flow beam connecting architecture nodes or integrations.",
    exportName: "AnimatedBeamFlow",
    fileName: "src/components/motion/AnimatedBeamFlow.tsx",
    tags: ["beam", "diagram", "svg", "architecture"],
    code: `import React from "react";
import { Cpu, Database, Globe } from "lucide-react";
import "../../styles/motion-packs.css";

export function AnimatedBeamFlow() {
  return (
    <div className="relative flex items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white px-6 py-5">
      <svg className="pointer-events-none absolute inset-0 w-full h-full" preserveAspectRatio="none">
        <line x1="16%" y1="50%" x2="84%" y2="50%" stroke="#e2e8f0" strokeWidth="2" />
        <line x1="16%" y1="50%" x2="84%" y2="50%" stroke="#0d343e" strokeWidth="2.5" className="mp-beam-path" />
      </svg>
      {[Globe, Cpu, Database].map((Icon, i) => (
        <div
          key={i}
          className="relative z-10 w-10 h-10 rounded-full border border-slate-200 bg-white shadow-sm flex items-center justify-center text-slate-900"
        >
          <Icon className="w-4 h-4" />
        </div>
      ))}
    </div>
  );
}
export default AnimatedBeamFlow;`,
  },
  {
    id: "mu-orbiting-rings",
    pack: "magicui",
    packName: "Magic UI",
    repoUrl: "https://github.com/magicuidesign/magicui",
    name: "Orbiting Circles",
    category: "Diagrams & Flows",
    description: "Concentric orbital badges rotating smoothly around a central product hub.",
    exportName: "OrbitingRings",
    fileName: "src/components/motion/OrbitingRings.tsx",
    tags: ["orbit", "circles", "integrations", "hub"],
    code: `import React from "react";
import { Code2, Database, Sparkles, Zap } from "lucide-react";
import "../../styles/motion-packs.css";

export function OrbitingRings() {
  return (
    <div className="relative w-32 h-32 mx-auto flex items-center justify-center">
      <div className="w-11 h-11 rounded-full bg-slate-900 text-white flex items-center justify-center shadow-md z-10">
        <Sparkles className="w-4 h-4" />
      </div>
      <div className="mp-orbit-ring absolute inset-0 rounded-full border border-dashed border-slate-300">
        {[
          { Icon: Code2, pos: "top-0 left-1/2 -translate-x-1/2 -translate-y-1/2" },
          { Icon: Database, pos: "bottom-0 left-1/2 -translate-x-1/2 translate-y-1/2" },
          { Icon: Zap, pos: "left-0 top-1/2 -translate-x-1/2 -translate-y-1/2" },
        ].map(({ Icon, pos }, i) => (
          <div
            key={i}
            className={\`mp-orbit-item absolute \${pos} w-7 h-7 rounded-full bg-white border border-slate-200 shadow-sm flex items-center justify-center text-slate-800\`}
          >
            <Icon className="w-3.5 h-3.5" />
          </div>
        ))}
      </div>
    </div>
  );
}
export default OrbitingRings;`,
  },
  {
    id: "mu-retro-grid",
    pack: "magicui",
    packName: "Magic UI",
    repoUrl: "https://github.com/magicuidesign/magicui",
    name: "Perspective Retro Grid",
    category: "Backgrounds",
    description: "Animated horizon perspective grid adding depth behind product hero blocks.",
    exportName: "RetroGridPlane",
    fileName: "src/components/motion/RetroGridPlane.tsx",
    tags: ["grid", "retro", "perspective", "background"],
    code: `import React from "react";
import "../../styles/motion-packs.css";

export function RetroGridPlane({
  children,
  className = "",
}: {
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={\`relative overflow-hidden rounded-2xl border border-slate-200 bg-white h-40 \${className}\`}>
      <div className="mp-retro-grid pointer-events-none absolute inset-x-[-20%] bottom-[-40%] h-[160%] opacity-60" />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-transparent via-white/30 to-white" />
      <div className="relative z-10 h-full flex items-center justify-center">{children}</div>
    </div>
  );
}
export default RetroGridPlane;`,
  },
  {
    id: "mu-meteors",
    pack: "magicui",
    packName: "Magic UI",
    repoUrl: "https://github.com/magicuidesign/magicui",
    name: "Meteors Streak Field",
    category: "Backgrounds",
    description: "Subtle diagonal meteor trails gliding across dark SaaS hero cards.",
    exportName: "MeteorsField",
    fileName: "src/components/motion/MeteorsField.tsx",
    tags: ["meteors", "dark", "hero", "background"],
    code: `import React from "react";
import "../../styles/motion-packs.css";

const SEEDS = [
  { left: "18%", delay: "0s", dur: "2.4s" },
  { left: "42%", delay: "0.7s", dur: "2.8s" },
  { left: "66%", delay: "1.3s", dur: "2.2s" },
  { left: "84%", delay: "0.3s", dur: "3.1s" },
  { left: "55%", delay: "1.8s", dur: "2.6s" },
];

export function MeteorsField({
  children,
  className = "",
}: {
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={\`relative overflow-hidden rounded-2xl bg-slate-950 text-white p-6 \${className}\`}>
      {SEEDS.map((s, i) => (
        <span
          key={i}
          className="mp-meteor pointer-events-none absolute top-0 h-0.5 w-14 rounded-full bg-gradient-to-r from-white to-transparent"
          style={{ left: s.left, animationDelay: s.delay, animationDuration: s.dur }}
        />
      ))}
      <div className="relative z-10">{children}</div>
    </div>
  );
}
export default MeteorsField;`,
  },
  {
    id: "mu-interactive-hover-btn",
    pack: "magicui",
    packName: "Magic UI",
    repoUrl: "https://github.com/magicuidesign/magicui",
    name: "Interactive Hover Button",
    category: "Buttons & CTAs",
    description: "Pill button morphing smoothly from a minimal dot to a solid arrow reveal on hover.",
    exportName: "InteractiveHoverBtn",
    fileName: "src/components/motion/InteractiveHoverBtn.tsx",
    tags: ["button", "hover", "arrow", "pill"],
    code: `import React from "react";
import { ArrowRight } from "lucide-react";

export function InteractiveHoverBtn({
  label = "Get Started",
  onClick,
}: {
  label?: string;
  onClick?: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group relative overflow-hidden rounded-full border border-slate-300 bg-white px-6 py-2.5 text-sm font-semibold text-slate-900 cursor-pointer"
    >
      <span className="flex items-center gap-2 transition-all duration-300 group-hover:translate-x-10 group-hover:opacity-0">
        <span className="w-2 h-2 rounded-full bg-slate-900 transition-transform duration-300 group-hover:scale-[16]" />
        <span>{label}</span>
      </span>
      <span className="pointer-events-none absolute inset-0 flex items-center justify-center gap-1.5 bg-slate-900 text-white -translate-x-4 opacity-0 transition-all duration-300 group-hover:translate-x-0 group-hover:opacity-100">
        <span>{label}</span>
        <ArrowRight className="w-4 h-4" />
      </span>
    </button>
  );
}
export default InteractiveHoverBtn;`,
  },
  {
    id: "mu-blur-fade",
    pack: "magicui",
    packName: "Magic UI",
    repoUrl: "https://github.com/magicuidesign/magicui",
    name: "Blur Fade Block",
    category: "Layout & Flow",
    description: "Crisp blur+translate entrance block ideal for sections and feature cards.",
    exportName: "BlurFadeBlock",
    fileName: "src/components/motion/BlurFadeBlock.tsx",
    tags: ["blur", "fade", "entrance", "reveal"],
    code: `import React from "react";
import "../../styles/motion-packs.css";

export function BlurFadeBlock({
  children,
  delayMs = 0,
  className = "",
}: {
  children: React.ReactNode;
  delayMs?: number;
  className?: string;
}) {
  return (
    <div
      className={\`mp-blur-fade \${className}\`}
      style={{ animationDelay: \`\${delayMs}ms\` }}
    >
      {children}
    </div>
  );
}
export default BlurFadeBlock;`,
  },
  {
    id: "mu-dot-pattern",
    pack: "magicui",
    packName: "Magic UI",
    repoUrl: "https://github.com/magicuidesign/magicui",
    name: "Radial Dot Pattern",
    category: "Backgrounds",
    description: "Soft radial-masked dot matrix giving clean editorial depth to content panels.",
    exportName: "DotPatternSurface",
    fileName: "src/components/motion/DotPatternSurface.tsx",
    tags: ["pattern", "dots", "surface", "minimal"],
    code: `import React from "react";
import "../../styles/motion-packs.css";

export function DotPatternSurface({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={\`relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-6 \${className}\`}>
      <div
        className="mp-dot-pattern pointer-events-none absolute inset-0 opacity-70"
        style={{
          maskImage: "radial-gradient(ellipse at center, #000 35%, transparent 80%)",
          WebkitMaskImage: "radial-gradient(ellipse at center, #000 35%, transparent 80%)",
        }}
      />
      <div className="relative z-10">{children}</div>
    </div>
  );
}
export default DotPatternSurface;`,
  },
  {
    id: "mu-terminal",
    pack: "magicui",
    packName: "Magic UI",
    repoUrl: "https://github.com/magicuidesign/magicui",
    name: "Animated Terminal Sequence",
    category: "Diagrams & Flows",
    description: "Step-by-step simulated CLI terminal card with blinking cursor for developer landing pages.",
    exportName: "TerminalMockup",
    fileName: "src/components/motion/TerminalMockup.tsx",
    tags: ["terminal", "cli", "developer", "typing"],
    code: `import React, { useEffect, useState } from "react";
import "../../styles/motion-packs.css";

const LINES = [
  "$ npx buildora init my-app",
  "✓ Design tokens & motion packs ready",
  "✓ Built cleanly with 0 errors",
];

export function TerminalMockup({ lines = LINES }: { lines?: string[] }) {
  const [step, setStep] = useState(1);
  useEffect(() => {
    const id = window.setInterval(() => {
      setStep((s) => (s >= lines.length ? 1 : s + 1));
    }, 1400);
    return () => window.clearInterval(id);
  }, [lines.length]);
  return (
    <div className="rounded-2xl bg-slate-950 text-slate-100 p-4 font-mono text-xs space-y-1.5 border border-slate-800">
      <div className="flex gap-1.5 pb-2 border-b border-slate-800">
        <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
        <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
        <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
      </div>
      {lines.slice(0, step).map((line, i) => (
        <p key={i} className={line.startsWith("✓") ? "text-emerald-400" : "text-slate-200"}>
          {line}
          {i === step - 1 && <span className="mp-caret ml-1 inline-block w-1.5 h-3.5 bg-white align-middle" />}
        </p>
      ))}
    </div>
  );
}
export default TerminalMockup;`,
  },

  // ═══════════════════════════════════════════════════════════════════════
  // 3. ANIMATE UI-STYLE PACK (12 original interactive primitives)
  // ═══════════════════════════════════════════════════════════════════════
  {
    id: "au-sliding-tabs",
    pack: "animateui",
    packName: "Animate UI",
    repoUrl: "https://github.com/imskyleen/animate-ui",
    name: "Sliding Indicator Tabs",
    category: "UI Primitives",
    description: "Accessible segmented tabs featuring a smooth spring-feel sliding active pill.",
    exportName: "SlidingTabs",
    fileName: "src/components/motion/SlidingTabs.tsx",
    tags: ["tabs", "pill", "primitive", "navigation"],
    code: `import React, { useState } from "react";

export function SlidingTabs({
  tabs = ["Overview", "Design", "Code"],
}: {
  tabs?: string[];
}) {
  const [active, setActive] = useState(0);
  return (
    <div className="relative inline-flex rounded-full bg-slate-100 p-1 border border-slate-200">
      <div
        className="absolute inset-y-1 rounded-full bg-slate-900 transition-all duration-300 ease-out"
        style={{
          width: \`calc(\${100 / tabs.length}% - 4px)\`,
          left: \`calc(\${(active * 100) / tabs.length}% + 2px)\`,
        }}
      />
      {tabs.map((label, idx) => (
        <button
          key={label}
          type="button"
          onClick={() => setActive(idx)}
          className={\`relative z-10 w-24 py-1.5 text-xs font-semibold rounded-full transition-colors cursor-pointer \${
            active === idx ? "text-white" : "text-slate-600 hover:text-slate-900"
          }\`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
export default SlidingTabs;`,
  },
  {
    id: "au-ripple-btn",
    pack: "animateui",
    packName: "Animate UI",
    repoUrl: "https://github.com/imskyleen/animate-ui",
    name: "Ripple Action Button",
    category: "Buttons & CTAs",
    description: "Material-refined tactile ripple wave radiating from the press coordinate.",
    exportName: "RippleActionButton",
    fileName: "src/components/motion/RippleActionButton.tsx",
    tags: ["button", "ripple", "press", "primitive"],
    code: `import React, { useState } from "react";
import "../../styles/motion-packs.css";

interface Ripple { id: number; x: number; y: number; }

export function RippleActionButton({
  children = "Click Me",
  onClick,
}: {
  children?: React.ReactNode;
  onClick?: () => void;
}) {
  const [ripples, setRipples] = useState<Ripple[]>([]);
  const handlePress = (e: React.MouseEvent<HTMLButtonElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const id = Date.now() + Math.random();
    setRipples((prev) => [...prev.slice(-2), { id, x: e.clientX - r.left, y: e.clientY - r.top }]);
    window.setTimeout(() => setRipples((prev) => prev.filter((item) => item.id !== id)), 600);
    onClick?.();
  };
  return (
    <button
      type="button"
      onClick={handlePress}
      className="relative overflow-hidden rounded-full bg-slate-900 text-white px-5 py-2 text-xs font-semibold cursor-pointer"
    >
      <span className="relative z-10">{children}</span>
      {ripples.map((rp) => (
        <span
          key={rp.id}
          className="mp-ripple-circle pointer-events-none absolute w-12 h-12 -ml-6 -mt-6 rounded-full bg-white/40"
          style={{ left: rp.x, top: rp.y }}
        />
      ))}
    </button>
  );
}
export default RippleActionButton;`,
  },
  {
    id: "au-accordion",
    pack: "animateui",
    packName: "Animate UI",
    repoUrl: "https://github.com/imskyleen/animate-ui",
    name: "Smooth Grid Accordion",
    category: "UI Primitives",
    description: "Zero-jitter CSS grid-row animated disclosure accordion with rotating chevron.",
    exportName: "AnimatedAccordion",
    fileName: "src/components/motion/AnimatedAccordion.tsx",
    tags: ["accordion", "faq", "disclosure", "primitive"],
    code: `import React, { useState } from "react";
import { ChevronDown } from "lucide-react";

export function AnimatedAccordion({
  title = "How does Buildora animate?",
  content = "Every component uses GPU-composited transforms and respects prefers-reduced-motion.",
}: {
  title?: string;
  content?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="w-full px-4 py-3 flex items-center justify-between text-xs font-semibold text-slate-900 cursor-pointer"
      >
        <span>{title}</span>
        <ChevronDown className={\`w-4 h-4 transition-transform duration-300 \${open ? "rotate-180" : ""}\`} />
      </button>
      <div
        className="grid transition-all duration-300 ease-out"
        style={{ gridTemplateRows: open ? "1fr" : "0fr" }}
      >
        <div className="overflow-hidden">
          <p className="px-4 pb-3 text-xs text-slate-600 leading-relaxed">{content}</p>
        </div>
      </div>
    </div>
  );
}
export default AnimatedAccordion;`,
  },
  {
    id: "au-spring-switch",
    pack: "animateui",
    packName: "Animate UI",
    repoUrl: "https://github.com/imskyleen/animate-ui",
    name: "Spring Toggle Switch",
    category: "UI Primitives",
    description: "Crisp overshooting toggle switch with sun/moon or on/off visual state.",
    exportName: "SpringSwitch",
    fileName: "src/components/motion/SpringSwitch.tsx",
    tags: ["switch", "toggle", "form", "primitive"],
    code: `import React, { useState } from "react";
import { Moon, Sun } from "lucide-react";

export function SpringSwitch() {
  const [on, setOn] = useState(false);
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={() => setOn((v) => !v)}
      className={\`relative w-14 h-8 rounded-full p-1 transition-colors duration-300 cursor-pointer \${
        on ? "bg-slate-900" : "bg-amber-200"
      }\`}
    >
      <span
        className="w-6 h-6 rounded-full bg-white shadow-sm flex items-center justify-center transition-transform duration-300"
        style={{
          transform: on ? "translateX(24px)" : "translateX(0px)",
          transitionTimingFunction: "cubic-bezier(0.34, 1.56, 0.64, 1)",
        }}
      >
        {on ? <Moon className="w-3.5 h-3.5 text-slate-900" /> : <Sun className="w-3.5 h-3.5 text-amber-600" />}
      </span>
    </button>
  );
}
export default SpringSwitch;`,
  },
  {
    id: "au-animated-checkbox",
    pack: "animateui",
    packName: "Animate UI",
    repoUrl: "https://github.com/imskyleen/animate-ui",
    name: "Path-Draw Checkbox",
    category: "UI Primitives",
    description: "Checkbox featuring an animated SVG stroke-draw checkmark transition.",
    exportName: "AnimatedCheckbox",
    fileName: "src/components/motion/AnimatedCheckbox.tsx",
    tags: ["checkbox", "svg", "form", "primitive"],
    code: `import React, { useState } from "react";

export function AnimatedCheckbox({ label = "Enable motion" }: { label?: string }) {
  const [checked, setChecked] = useState(true);
  return (
    <label className="inline-flex items-center gap-2.5 text-xs font-medium text-slate-900 cursor-pointer select-none">
      <button
        type="button"
        role="checkbox"
        aria-checked={checked}
        onClick={() => setChecked((c) => !c)}
        className={\`w-5 h-5 rounded-md border flex items-center justify-center transition-colors \${
          checked ? "bg-slate-900 border-slate-900" : "bg-white border-slate-300"
        }\`}
      >
        <svg viewBox="0 0 16 16" className="w-3.5 h-3.5 fill-none stroke-white stroke-2">
          <path
            d="M3 8.5l3 3 7-7"
            strokeLinecap="round"
            strokeLinejoin="round"
            style={{
              strokeDasharray: 20,
              strokeDashoffset: checked ? 0 : 20,
              transition: "stroke-dashoffset 280ms ease-out",
            }}
          />
        </svg>
      </button>
      <span>{label}</span>
    </label>
  );
}
export default AnimatedCheckbox;`,
  },
  {
    id: "au-floating-dock",
    pack: "animateui",
    packName: "Animate UI",
    repoUrl: "https://github.com/imskyleen/animate-ui",
    name: "Magnifying Floating Dock",
    category: "Navigation",
    description: "Interactive dock bar smoothly magnifying hovered icons for app toolbars.",
    exportName: "FloatingDock",
    fileName: "src/components/motion/FloatingDock.tsx",
    tags: ["dock", "navigation", "icons", "hover"],
    code: `import React, { useState } from "react";
import { Home, Layers, Search, Settings, Sparkles } from "lucide-react";

const DOCK_ICONS = [Home, Search, Sparkles, Layers, Settings];

export function FloatingDock() {
  const [hovered, setHovered] = useState<number | null>(null);
  return (
    <div
      onMouseLeave={() => setHovered(null)}
      className="inline-flex items-end gap-2 rounded-2xl border border-slate-200 bg-white/90 px-3 py-2 shadow-sm"
    >
      {DOCK_ICONS.map((Icon, idx) => {
        const dist = hovered === null ? 99 : Math.abs(hovered - idx);
        const scale = dist === 0 ? 1.38 : dist === 1 ? 1.15 : 1;
        return (
          <button
            key={idx}
            type="button"
            onMouseEnter={() => setHovered(idx)}
            aria-label={\`Dock action \${idx + 1}\`}
            className="w-9 h-9 rounded-xl bg-slate-100 hover:bg-slate-900 hover:text-white text-slate-700 flex items-center justify-center transition-all duration-200 origin-bottom cursor-pointer"
            style={{ transform: \`scale(\${scale})\` }}
          >
            <Icon className="w-4 h-4" />
          </button>
        );
      })}
    </div>
  );
}
export default FloatingDock;`,
  },
  {
    id: "au-rotating-badge",
    pack: "animateui",
    packName: "Animate UI",
    repoUrl: "https://github.com/imskyleen/animate-ui",
    name: "Rotating Keyword Pill",
    category: "Text Animations",
    description: "Animated badge cycling cleanly through product highlights or verbs.",
    exportName: "RotatingBadge",
    fileName: "src/components/motion/RotatingBadge.tsx",
    tags: ["badge", "rotate", "words", "hero"],
    code: `import React, { useEffect, useState } from "react";

export function RotatingBadge({
  words = ["Faster", "Cleaner", "Responsive", "Verified"],
}: {
  words?: string[];
}) {
  const [idx, setIdx] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setIdx((i) => (i + 1) % words.length), 1800);
    return () => window.clearInterval(id);
  }, [words.length]);
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-900 text-white px-3.5 py-1.5 text-xs font-semibold overflow-hidden">
      <span className="text-white/60">Build</span>
      <span key={words[idx]} className="mp-blur-fade text-amber-300">
        {words[idx]}
      </span>
    </span>
  );
}
export default RotatingBadge;`,
  },
  {
    id: "au-sliding-counter",
    pack: "animateui",
    packName: "Animate UI",
    repoUrl: "https://github.com/imskyleen/animate-ui",
    name: "Sliding Stepper Counter",
    category: "Data & Metrics",
    description: "Interactive numeric stepper with crisp sliding digit transition.",
    exportName: "SlidingCounter",
    fileName: "src/components/motion/SlidingCounter.tsx",
    tags: ["counter", "stepper", "number", "interactive"],
    code: `import React, { useState } from "react";
import { Minus, Plus } from "lucide-react";

export function SlidingCounter({ initial = 8 }: { initial?: number }) {
  const [count, setCount] = useState(initial);
  return (
    <div className="inline-flex items-center gap-3 rounded-full border border-slate-200 bg-white px-2 py-1.5 shadow-2xs">
      <button
        type="button"
        onClick={() => setCount((c) => Math.max(0, c - 1))}
        aria-label="Decrement"
        className="w-7 h-7 rounded-full bg-slate-100 hover:bg-slate-900 hover:text-white flex items-center justify-center cursor-pointer transition-colors"
      >
        <Minus className="w-3.5 h-3.5" />
      </button>
      <span key={count} className="mp-blur-fade min-w-[2.2rem] text-center font-mono text-sm font-bold tabular-nums text-slate-900">
        {count}
      </span>
      <button
        type="button"
        onClick={() => setCount((c) => c + 1)}
        aria-label="Increment"
        className="w-7 h-7 rounded-full bg-slate-100 hover:bg-slate-900 hover:text-white flex items-center justify-center cursor-pointer transition-colors"
      >
        <Plus className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
export default SlidingCounter;`,
  },
  {
    id: "au-copy-btn",
    pack: "animateui",
    packName: "Animate UI",
    repoUrl: "https://github.com/imskyleen/animate-ui",
    name: "Morphing Copy Button",
    category: "UI Primitives",
    description: "Copy trigger cleanly morphing between copy icon and emerald checkmark.",
    exportName: "CopyCodeButton",
    fileName: "src/components/motion/CopyCodeButton.tsx",
    tags: ["copy", "button", "feedback", "morph"],
    code: `import React, { useState } from "react";
import { Check, Copy } from "lucide-react";

export function CopyCodeButton({ value = "npx buildora dev" }: { value?: string }) {
  const [copied, setCopied] = useState(false);
  const onCopy = () => {
    void navigator.clipboard?.writeText(value).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };
  return (
    <button
      type="button"
      onClick={onCopy}
      className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-1.5 text-xs font-semibold text-slate-900 hover:bg-slate-50 cursor-pointer"
    >
      {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
      <span>{copied ? "Copied!" : "Copy Snippet"}</span>
    </button>
  );
}
export default CopyCodeButton;`,
  },
  {
    id: "au-progress-bar",
    pack: "animateui",
    packName: "Animate UI",
    repoUrl: "https://github.com/imskyleen/animate-ui",
    name: "Animated Progress Meter",
    category: "Data & Metrics",
    description: "Smooth spring-width bar with interactive percentage feedback.",
    exportName: "AnimatedProgressBar",
    fileName: "src/components/motion/AnimatedProgressBar.tsx",
    tags: ["progress", "bar", "meter", "dashboard"],
    code: `import React, { useState } from "react";

export function AnimatedProgressBar() {
  const [pct, setPct] = useState(72);
  return (
    <div className="w-full space-y-2">
      <div className="flex justify-between text-[11px] font-semibold text-slate-700">
        <span>Build Progress</span>
        <span className="tabular-nums">{pct}%</span>
      </div>
      <div className="h-2.5 w-full rounded-full bg-slate-200 overflow-hidden">
        <div
          className="h-full rounded-full bg-gradient-to-r from-[#0d343e] to-emerald-600 transition-all duration-500 ease-out"
          style={{ width: \`\${pct}%\` }}
        />
      </div>
      <button
        type="button"
        onClick={() => setPct((v) => (v >= 100 ? 28 : Math.min(100, v + 24)))}
        className="text-[10px] font-semibold text-[#0d343e] underline cursor-pointer"
      >
        Step Progress
      </button>
    </div>
  );
}
export default AnimatedProgressBar;`,
  },
  {
    id: "au-pulse-dot",
    pack: "animateui",
    packName: "Animate UI",
    repoUrl: "https://github.com/imskyleen/animate-ui",
    name: "Live Pulse Status Dot",
    category: "Data & Metrics",
    description: "Subtle ping status beacon for live servers, deployments, or online indicators.",
    exportName: "PulseStatusDot",
    fileName: "src/components/motion/PulseStatusDot.tsx",
    tags: ["status", "pulse", "live", "indicator"],
    code: `import React from "react";

export function PulseStatusDot({ label = "All Systems Operational" }: { label?: string }) {
  return (
    <span className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-1.5 text-xs font-semibold text-emerald-800">
      <span className="relative flex h-2.5 w-2.5">
        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
        <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-600" />
      </span>
      <span>{label}</span>
    </span>
  );
}
export default PulseStatusDot;`,
  },
  {
    id: "au-magnetic-tooltip",
    pack: "animateui",
    packName: "Animate UI",
    repoUrl: "https://github.com/imskyleen/animate-ui",
    name: "Spring Reveal Tooltip",
    category: "UI Primitives",
    description: "Clean hover/focus reveal tooltip rising smoothly with crisp spring easing.",
    exportName: "MagneticTooltip",
    fileName: "src/components/motion/MagneticTooltip.tsx",
    tags: ["tooltip", "hover", "focus", "primitive"],
    code: `import React from "react";

export function MagneticTooltip({
  label = "Hover me",
  tip = "Verified animation preset",
}: {
  label?: string;
  tip?: string;
}) {
  return (
    <div className="group relative inline-flex justify-center">
      <span className="rounded-full border border-slate-200 bg-white px-4 py-1.5 text-xs font-semibold text-slate-900 cursor-default">
        {label}
      </span>
      <span className="pointer-events-none absolute -top-9 whitespace-nowrap rounded-lg bg-slate-900 px-2.5 py-1 text-[10px] font-medium text-white opacity-0 translate-y-1.5 scale-95 transition-all duration-200 group-hover:opacity-100 group-hover:translate-y-0 group-hover:scale-100">
        {tip}
      </span>
    </div>
  );
}
export default MagneticTooltip;`,
  },
] as const;

export function getMotionPackItemById(id: string): MotionPackItem | null {
  return MOTION_PACK_ITEMS.find((item) => item.id === id) ?? null;
}

export function getMotionPackMeta(pack: MotionPackId): MotionPackMeta {
  return MOTION_PACK_META.find((m) => m.id === pack) ?? MOTION_PACK_META[0];
}
