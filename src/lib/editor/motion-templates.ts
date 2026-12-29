export type MotionTemplateCategory =
  | "All"
  | "Devices"
  | "Logos"
  | "Social media"
  | "Video titles"
  | "Ads"
  | "Branding"
  | "Websites"
  | "UI elements"
  | "Charts"
  | "Icons"
  | "Buttons"
  | "Text"
  | "Backgrounds"
  | "Showreels";

export interface MotionTemplateItem {
  id: string;
  number: number;
  name: string;
  category: Exclude<MotionTemplateCategory, "All">;
  description: string;
  durationMs: number;
  bldClasses: string[];
  exportName: string;
  fileName: string;
  referenceUrl: string;
  code: string;
}

export const JITTER_TEMPLATES_URL = "https://jitter.video/templates/";

export const MOTION_TEMPLATE_CATEGORIES: MotionTemplateCategory[] = [
  "All",
  "Devices",
  "Logos",
  "Social media",
  "Video titles",
  "Ads",
  "Branding",
  "Websites",
  "UI elements",
  "Charts",
  "Icons",
  "Buttons",
  "Text",
  "Backgrounds",
  "Showreels",
];

export const MOTION_TEMPLATES: MotionTemplateItem[] = [
  {
    id: "tpl-01-device-showcase",
    number: 1,
    name: "Device Showcase",
    category: "Devices",
    description: "Floating browser + mobile frame pair entering with soft perspective lift and live status indicator.",
    durationMs: 1400,
    bldClasses: ["bld-zoom-perspective", "bld-floating-motion"],
    exportName: "DeviceShowcaseTemplate",
    fileName: "src/components/motion/DeviceShowcaseTemplate.tsx",
    referenceUrl: JITTER_TEMPLATES_URL,
    code: `import React from "react";
import "./buildora-animations.css";

export function DeviceShowcaseTemplate() {
  return (
    <div className="relative flex items-end justify-center gap-4 p-8 rounded-3xl bg-slate-100 overflow-hidden">
      <div className="w-72 rounded-2xl bg-white border border-slate-200 shadow-xl p-3 space-y-2 bld-zoom-perspective">
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-rose-400" />
          <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
        </div>
        <div className="h-28 rounded-xl bg-gradient-to-br from-[#0D343E] to-[#1C5B6A] p-4 text-white flex flex-col justify-end">
          <p className="text-xs font-bold">Desktop Preview</p>
        </div>
      </div>
      <div className="w-24 h-44 rounded-3xl bg-slate-900 p-2 shadow-2xl border border-slate-700 bld-floating-motion">
        <div className="w-full h-full rounded-2xl bg-white p-2 flex flex-col justify-between">
          <span className="h-1.5 w-8 mx-auto rounded-full bg-slate-200" />
          <div className="h-24 rounded-xl bg-gradient-to-b from-[#6F0D10] to-[#0D343E]" />
        </div>
      </div>
    </div>
  );
}
export default DeviceShowcaseTemplate;`,
  },
  {
    id: "tpl-02-logo-sting",
    number: 2,
    name: "Logo Sting Reveal",
    category: "Logos",
    description: "Circular reveal emblem with orbital ring spin and clean brand subtitle fade-up.",
    durationMs: 1200,
    bldClasses: ["bld-circular-mask-reveal", "bld-rotate-360", "bld-fade-in-up"],
    exportName: "LogoStingTemplate",
    fileName: "src/components/motion/LogoStingTemplate.tsx",
    referenceUrl: JITTER_TEMPLATES_URL,
    code: `import React from "react";
import { Sparkles } from "lucide-react";
import "./buildora-animations.css";

export function LogoStingTemplate({ brand = "BUILDORA" }: { brand?: string }) {
  return (
    <div className="rounded-3xl bg-[#0D343E] text-white p-10 flex flex-col items-center justify-center gap-3 bld-circular-mask-reveal">
      <div className="relative w-16 h-16 flex items-center justify-center">
        <span className="absolute inset-0 rounded-full border-2 border-dashed border-white/40 bld-rotate-360" />
        <Sparkles className="w-7 h-7 text-amber-300" />
      </div>
      <h2 className="text-xl font-bold tracking-[0.2em] bld-fade-in-up">{brand}</h2>
    </div>
  );
}
export default LogoStingTemplate;`,
  },
  {
    id: "tpl-03-social-reel",
    number: 3,
    name: "Social Reel Card",
    category: "Social media",
    description: "Kinetic vertical promo card pairing sliding badge, punchy headline, and pulsing engagement chips.",
    durationMs: 1100,
    bldClasses: ["bld-slide-in-up", "bld-heart-beat"],
    exportName: "SocialReelTemplate",
    fileName: "src/components/motion/SocialReelTemplate.tsx",
    referenceUrl: JITTER_TEMPLATES_URL,
    code: `import React from "react";
import { Heart, MessageCircle, Share2 } from "lucide-react";
import "./buildora-animations.css";

export function SocialReelTemplate() {
  return (
    <div className="w-60 rounded-3xl bg-gradient-to-br from-[#6F0D10] via-[#1E293B] to-[#0D343E] text-white p-5 space-y-4 shadow-xl bld-slide-in-up">
      <span className="inline-block rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-semibold">NEW RELEASE</span>
      <h3 className="text-lg font-bold leading-tight">Ship motion-rich websites in minutes.</h3>
      <div className="flex items-center gap-4 text-xs opacity-90 pt-2">
        <span className="inline-flex items-center gap-1 bld-heart-beat"><Heart className="w-3.5 h-3.5 fill-current" /> 1.4k</span>
        <span className="inline-flex items-center gap-1"><MessageCircle className="w-3.5 h-3.5" /> 84</span>
        <Share2 className="w-3.5 h-3.5 ml-auto" />
      </div>
    </div>
  );
}
export default SocialReelTemplate;`,
  },
  {
    id: "tpl-04-video-title",
    number: 4,
    name: "Video Title Opener",
    category: "Video titles",
    description: "Editorial title sequence combining left curtain wipe, eyebrow slide, and accent rule reveal.",
    durationMs: 1100,
    bldClasses: ["bld-text-mask-reveal", "bld-fade-in-down", "bld-progress-bar-fill"],
    exportName: "VideoTitleTemplate",
    fileName: "src/components/motion/VideoTitleTemplate.tsx",
    referenceUrl: JITTER_TEMPLATES_URL,
    code: `import React from "react";
import "./buildora-animations.css";

export function VideoTitleTemplate({ title = "Designing Kinetic Web UI" }: { title?: string }) {
  return (
    <div className="rounded-3xl bg-slate-950 text-white p-8 space-y-2.5">
      <p className="text-[11px] font-mono uppercase tracking-[0.24em] text-teal-400 bld-fade-in-down">
        Chapter 01 / Motion Craft
      </p>
      <h2 className="text-3xl font-bold tracking-tight bld-text-mask-reveal">{title}</h2>
      <div className="h-1 w-24 rounded-full bg-gradient-to-r from-teal-400 to-rose-500 bld-progress-bar-fill" />
    </div>
  );
}
export default VideoTitleTemplate;`,
  },
  {
    id: "tpl-05-launch-ad",
    number: 5,
    name: "Product Launch Ad",
    category: "Ads",
    description: "Compact promotional banner with shimmer accent badge, offer headline, and bouncing arrow CTA.",
    durationMs: 1300,
    bldClasses: ["bld-zoom-bounce", "bld-button-shine"],
    exportName: "LaunchAdTemplate",
    fileName: "src/components/motion/LaunchAdTemplate.tsx",
    referenceUrl: JITTER_TEMPLATES_URL,
    code: `import React from "react";
import { ArrowRight, Zap } from "lucide-react";
import "./buildora-animations.css";

export function LaunchAdTemplate() {
  return (
    <div className="rounded-3xl bg-white border border-slate-200 p-6 shadow-lg flex flex-wrap items-center justify-between gap-4 bld-zoom-bounce">
      <div className="space-y-1">
        <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 text-amber-800 px-2.5 py-0.5 text-[10px] font-bold">
          <Zap className="w-3 h-3" /> LAUNCHING v2.0
        </span>
        <h3 className="text-lg font-bold text-slate-900">500 Motion Presets Included</h3>
      </div>
      <button
        type="button"
        className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#0D343E] via-blue-600 to-[#0D343E] bg-[length:220%_auto] text-white px-5 py-2.5 text-xs font-semibold bld-button-shine"
      >
        Try Now <ArrowRight className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
export default LaunchAdTemplate;`,
  },
  {
    id: "tpl-06-brand-identity",
    number: 6,
    name: "Brand Identity System",
    category: "Branding",
    description: "Animated palette swatch cards fanning in beside clean display typography specimen.",
    durationMs: 1200,
    bldClasses: ["bld-slide-in-left", "bld-slide-in-right", "bld-staggered-fade"],
    exportName: "BrandIdentityTemplate",
    fileName: "src/components/motion/BrandIdentityTemplate.tsx",
    referenceUrl: JITTER_TEMPLATES_URL,
    code: `import React from "react";
import "./buildora-animations.css";

const SWATCHES = ["#0D343E", "#6F0D10", "#EFECE6", "#141414"];

export function BrandIdentityTemplate() {
  return (
    <div className="rounded-3xl bg-[#EFECE6] border border-slate-300 p-6 flex items-center justify-between gap-6">
      <div className="space-y-1 bld-slide-in-left">
        <p className="text-[10px] font-mono uppercase tracking-widest text-[#6F0D10]">Brand Kit</p>
        <h3 className="text-3xl font-bold tracking-tight text-[#141414]">Aa Bb</h3>
      </div>
      <div className="flex gap-2 bld-slide-in-right">
        {SWATCHES.map((hex, i) => (
          <div
            key={hex}
            style={{ backgroundColor: hex, animationDelay: \`\${i * 90}ms\` }}
            className="w-10 h-16 rounded-xl border border-black/10 shadow-sm bld-staggered-fade"
          />
        ))}
      </div>
    </div>
  );
}
export default BrandIdentityTemplate;`,
  },
  {
    id: "tpl-07-website-hero",
    number: 7,
    name: "Hero Website Motion",
    category: "Websites",
    description: "Staggered mini landing page entrance with top nav drop, headline lift, and preview card zoom.",
    durationMs: 1400,
    bldClasses: ["bld-navbar-slide-down", "bld-hero-text-reveal", "bld-zoom-in-up"],
    exportName: "WebsiteHeroTemplate",
    fileName: "src/components/motion/WebsiteHeroTemplate.tsx",
    referenceUrl: JITTER_TEMPLATES_URL,
    code: `import React from "react";
import "./buildora-animations.css";

export function WebsiteHeroTemplate() {
  return (
    <div className="rounded-3xl bg-white border border-slate-200 overflow-hidden shadow-md">
      <nav className="px-5 py-3 border-b border-slate-100 flex justify-between text-xs font-semibold bld-navbar-slide-down">
        <span>Buildora</span>
        <span className="text-slate-400">Features · Docs</span>
      </nav>
      <div className="p-6 text-center space-y-3">
        <h2 className="text-2xl font-bold text-slate-900 bld-hero-text-reveal">Websites that feel alive</h2>
        <div className="h-20 rounded-2xl bg-gradient-to-br from-[#0D343E] to-[#3C8C99] bld-zoom-in-up" />
      </div>
    </div>
  );
}
export default WebsiteHeroTemplate;`,
  },
  {
    id: "tpl-08-ui-choreography",
    number: 8,
    name: "UI Element Choreography",
    category: "UI elements",
    description: "Coordinated micro-stack of toast alert, status pill, and spring button entering in sequence.",
    durationMs: 1000,
    bldClasses: ["bld-toast-slide", "bld-live-status-indicator", "bld-spring-motion"],
    exportName: "UiChoreographyTemplate",
    fileName: "src/components/motion/UiChoreographyTemplate.tsx",
    referenceUrl: JITTER_TEMPLATES_URL,
    code: `import React from "react";
import { CheckCircle2 } from "lucide-react";
import "./buildora-animations.css";

export function UiChoreographyTemplate() {
  return (
    <div className="space-y-2.5 max-w-xs">
      <div className="rounded-2xl bg-white border border-slate-200 px-4 py-2.5 shadow-sm flex items-center gap-2 text-xs bld-toast-slide">
        <CheckCircle2 className="w-4 h-4 text-emerald-600" />
        <span className="font-medium text-slate-900">Build published cleanly</span>
      </div>
      <div className="inline-flex items-center gap-2 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-[11px] font-semibold text-emerald-800 bld-spring-motion">
        <span className="w-2 h-2 rounded-full bg-emerald-500 bld-live-status-indicator" />
        System Online
      </div>
    </div>
  );
}
export default UiChoreographyTemplate;`,
  },
  {
    id: "tpl-09-analytics-chart",
    number: 9,
    name: "Animated Analytics Chart",
    category: "Charts",
    description: "Growing bar chart with staggered heights, live KPI figure, and trend pill.",
    durationMs: 1200,
    bldClasses: ["bld-chart-bar-grow", "bld-fade-in-up"],
    exportName: "AnalyticsChartTemplate",
    fileName: "src/components/motion/AnalyticsChartTemplate.tsx",
    referenceUrl: JITTER_TEMPLATES_URL,
    code: `import React from "react";
import { TrendingUp } from "lucide-react";
import "./buildora-animations.css";

const BARS = [38, 66, 52, 88, 72, 100];

export function AnalyticsChartTemplate() {
  return (
    <div className="rounded-3xl bg-white border border-slate-200 p-5 space-y-4 max-w-sm shadow-sm bld-fade-in-up">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs text-slate-500">Monthly Growth</p>
          <p className="text-2xl font-bold text-slate-900 tabular-nums">$84,290</p>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 text-emerald-700 px-2.5 py-1 text-xs font-semibold">
          <TrendingUp className="w-3.5 h-3.5" /> +24.8%
        </span>
      </div>
      <div className="flex items-end gap-2 h-24">
        {BARS.map((height, idx) => (
          <div
            key={idx}
            style={{ height: \`\${height}%\`, animationDelay: \`\${idx * 100}ms\` }}
            className="flex-1 rounded-t-lg bg-gradient-to-t from-[#0D343E] to-[#3C8C99] bld-chart-bar-grow"
          />
        ))}
      </div>
    </div>
  );
}
export default AnalyticsChartTemplate;`,
  },
  {
    id: "tpl-10-icon-grid",
    number: 10,
    name: "Icon Morph Grid",
    category: "Icons",
    description: "Coordinated 4-icon tile set combining bounce, spin, pulse, and swing motion presets.",
    durationMs: 1200,
    bldClasses: ["bld-icon-bounce", "bld-icon-spin", "bld-icon-pulse", "bld-icon-swing"],
    exportName: "IconGridTemplate",
    fileName: "src/components/motion/IconGridTemplate.tsx",
    referenceUrl: JITTER_TEMPLATES_URL,
    code: `import React from "react";
import { Bell, Heart, RefreshCw, Star } from "lucide-react";
import "./buildora-animations.css";

export function IconGridTemplate() {
  return (
    <div className="grid grid-cols-4 gap-3 max-w-xs">
      <div className="h-12 w-12 rounded-2xl bg-white border border-slate-200 flex items-center justify-center text-[#0D343E] bld-icon-bounce"><Star className="w-5 h-5" /></div>
      <div className="h-12 w-12 rounded-2xl bg-white border border-slate-200 flex items-center justify-center text-blue-600 bld-icon-spin"><RefreshCw className="w-5 h-5" /></div>
      <div className="h-12 w-12 rounded-2xl bg-white border border-slate-200 flex items-center justify-center text-rose-600 bld-icon-pulse"><Heart className="w-5 h-5 fill-current" /></div>
      <div className="h-12 w-12 rounded-2xl bg-white border border-slate-200 flex items-center justify-center text-amber-600 bld-icon-swing"><Bell className="w-5 h-5" /></div>
    </div>
  );
}
export default IconGridTemplate;`,
  },
  {
    id: "tpl-11-cta-buttons",
    number: 11,
    name: "Magnetic CTA Buttons",
    category: "Buttons",
    description: "Showcase trio demonstrating shimmer flow, ripple ring, and elastic press button styles.",
    durationMs: 1100,
    bldClasses: ["bld-button-shine", "bld-button-ripple", "bld-button-press"],
    exportName: "CtaButtonsTemplate",
    fileName: "src/components/motion/CtaButtonsTemplate.tsx",
    referenceUrl: JITTER_TEMPLATES_URL,
    code: `import React from "react";
import { ArrowRight } from "lucide-react";
import "./buildora-animations.css";

export function CtaButtonsTemplate() {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <button type="button" className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#0D343E] via-blue-600 to-[#0D343E] bg-[length:220%_auto] text-white px-5 py-2.5 text-xs font-semibold bld-button-shine">
        Shimmer CTA <ArrowRight className="w-3.5 h-3.5" />
      </button>
      <button type="button" className="rounded-full bg-[#6F0D10] text-white px-5 py-2.5 text-xs font-semibold bld-button-ripple">
        Ripple Pulse
      </button>
    </div>
  );
}
export default CtaButtonsTemplate;`,
  },
  {
    id: "tpl-12-kinetic-type",
    number: 12,
    name: "Kinetic Typography",
    category: "Text",
    description: "Layered headline composition combining clip mask reveal, gradient shimmer, and typewriter line.",
    durationMs: 1800,
    bldClasses: ["bld-text-mask-reveal", "bld-text-shimmer", "bld-typewriter"],
    exportName: "KineticTypeTemplate",
    fileName: "src/components/motion/KineticTypeTemplate.tsx",
    referenceUrl: JITTER_TEMPLATES_URL,
    code: `import React from "react";
import "./buildora-animations.css";

export function KineticTypeTemplate() {
  return (
    <div className="space-y-2 text-center">
      <h2 className="text-3xl font-extrabold tracking-tight bg-gradient-to-r from-[#0D343E] via-blue-600 to-[#6F0D10] bg-[length:220%_auto] bg-clip-text text-transparent bld-text-shimmer">
        Motion Speaks Louder
      </h2>
      <p className="inline-block font-mono text-xs text-slate-600 overflow-hidden whitespace-nowrap border-r-2 border-slate-900 pr-1 bld-typewriter">
        Crafted with CSS keyframes & React
      </p>
    </div>
  );
}
export default KineticTypeTemplate;`,
  },
  {
    id: "tpl-13-aurora-bg",
    number: 13,
    name: "Aurora Mesh Background",
    category: "Backgrounds",
    description: "Seamless gradient flow canvas with drifting morphing blob and subtle grid overlay.",
    durationMs: 4200,
    bldClasses: ["bld-aurora-background", "bld-blob-morph"],
    exportName: "AuroraBackgroundTemplate",
    fileName: "src/components/motion/AuroraBackgroundTemplate.tsx",
    referenceUrl: JITTER_TEMPLATES_URL,
    code: `import React from "react";
import "./buildora-animations.css";

export function AuroraBackgroundTemplate() {
  return (
    <div className="relative h-44 rounded-3xl overflow-hidden bg-gradient-to-r from-[#0D343E] via-[#2563EB] to-[#6F0D10] bg-[length:260%_260%] flex items-center justify-center bld-aurora-background">
      <span className="absolute w-28 h-28 bg-white/20 backdrop-blur-sm bld-blob-morph" />
      <p className="relative z-10 text-white text-sm font-bold tracking-wide">Ambient Aurora Loop</p>
    </div>
  );
}
export default AuroraBackgroundTemplate;`,
  },
  {
    id: "tpl-14-showreel-loop",
    number: 14,
    name: "Studio Showreel Loop",
    category: "Showreels",
    description: "Multi-track marquee reel showcasing components, typography, and motion badges continuously.",
    durationMs: 6000,
    bldClasses: ["bld-infinite-marquee", "bld-zoom-in"],
    exportName: "StudioShowreelTemplate",
    fileName: "src/components/motion/StudioShowreelTemplate.tsx",
    referenceUrl: JITTER_TEMPLATES_URL,
    code: `import React from "react";
import { Sparkles } from "lucide-react";
import "./buildora-animations.css";

const FRAMES = ["HERO REVEAL", "3D CARDS", "DEVICE FRAMES", "CHARTS", "LOGO STINGS"];

export function StudioShowreelTemplate() {
  return (
    <div className="rounded-3xl bg-slate-950 text-white py-8 overflow-hidden space-y-4 bld-zoom-in">
      <div className="flex w-max gap-4 whitespace-nowrap bld-infinite-marquee">
        {[...FRAMES, ...FRAMES].map((frame, i) => (
          <div
            key={\`\${frame}-\${i}\`}
            className="rounded-2xl bg-white/10 border border-white/15 px-5 py-3 text-xs font-bold tracking-wider inline-flex items-center gap-2"
          >
            <Sparkles className="w-3.5 h-3.5 text-teal-400" />
            {frame}
          </div>
        ))}
      </div>
    </div>
  );
}
export default StudioShowreelTemplate;`,
  },
];
