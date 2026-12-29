import type { AnimationEffectItem, AnimationEffectSpec } from "./types.ts";

function toSlug(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function toPascalCase(name: string): string {
  const cleaned = name
    .replace(/°/g, "Deg")
    .replace(/[^a-zA-Z0-9]+/g, " ")
    .trim()
    .split(/\s+/)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join("");
  return /^[0-9]/.test(cleaned) ? `Anim${cleaned}` : cleaned;
}

function keyframeSnippet(animKey: string, durationMs: number, easing: string): {
  keyframeName: string;
  keyframeCss: string;
  animationValue: string;
} {
  const dur = `${durationMs}ms`;
  switch (animKey) {
    case "fade-up":
      return {
        keyframeName: "animFadeUp",
        keyframeCss: `@keyframes animFadeUp { from { opacity: 0; transform: translateY(20px); } to { opacity: 1; transform: translateY(0); } }`,
        animationValue: `animFadeUp ${dur} ${easing} both`,
      };
    case "fade-down":
      return {
        keyframeName: "animFadeDown",
        keyframeCss: `@keyframes animFadeDown { from { opacity: 0; transform: translateY(-20px); } to { opacity: 1; transform: translateY(0); } }`,
        animationValue: `animFadeDown ${dur} ${easing} both`,
      };
    case "fade-blur":
      return {
        keyframeName: "animFadeBlur",
        keyframeCss: `@keyframes animFadeBlur { from { opacity: 0; filter: blur(10px); } to { opacity: 1; filter: blur(0); } }`,
        animationValue: `animFadeBlur ${dur} ${easing} both`,
      };
    case "slide-left":
      return {
        keyframeName: "animSlideLeft",
        keyframeCss: `@keyframes animSlideLeft { from { opacity: 0; transform: translateX(-28px); } to { opacity: 1; transform: translateX(0); } }`,
        animationValue: `animSlideLeft ${dur} ${easing} both`,
      };
    case "slide-right":
      return {
        keyframeName: "animSlideRight",
        keyframeCss: `@keyframes animSlideRight { from { opacity: 0; transform: translateX(28px); } to { opacity: 1; transform: translateX(0); } }`,
        animationValue: `animSlideRight ${dur} ${easing} both`,
      };
    case "zoom-in":
      return {
        keyframeName: "animZoomIn",
        keyframeCss: `@keyframes animZoomIn { from { opacity: 0; transform: scale(0.82); } to { opacity: 1; transform: scale(1); } }`,
        animationValue: `animZoomIn ${dur} ${easing} both`,
      };
    case "bounce":
      return {
        keyframeName: "animBounce",
        keyframeCss: `@keyframes animBounce { 0%, 100% { transform: translateY(0); } 40% { transform: translateY(-16px); } 65% { transform: translateY(-6px); } }`,
        animationValue: `animBounce ${dur} ${easing} infinite`,
      };
    case "rotate-360":
      return {
        keyframeName: "animRotate360",
        keyframeCss: `@keyframes animRotate360 { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }`,
        animationValue: `animRotate360 ${Math.max(dur ? durationMs : 900, 900)}ms linear infinite`,
      };
    case "flip-x":
      return {
        keyframeName: "animFlipX",
        keyframeCss: `@keyframes animFlipX { from { opacity: 0; transform: perspective(700px) rotateX(65deg); } to { opacity: 1; transform: perspective(700px) rotateX(0); } }`,
        animationValue: `animFlipX ${dur} ${easing} both`,
      };
    case "flip-y":
      return {
        keyframeName: "animFlipY",
        keyframeCss: `@keyframes animFlipY { from { opacity: 0; transform: perspective(700px) rotateY(70deg); } to { opacity: 1; transform: perspective(700px) rotateY(0); } }`,
        animationValue: `animFlipY ${dur} ${easing} both`,
      };
    case "fx-3d-tilt":
      return {
        keyframeName: "animTilt3d",
        keyframeCss: `@keyframes animTilt3d { 0%, 100% { transform: perspective(700px) rotateX(0) rotateY(0); } 50% { transform: perspective(700px) rotateX(8deg) rotateY(-10deg); } }`,
        animationValue: `animTilt3d ${Math.max(durationMs, 1600)}ms ease-in-out infinite`,
      };
    case "page-wipe":
      return {
        keyframeName: "animWipe",
        keyframeCss: `@keyframes animWipe { from { clip-path: inset(0 100% 0 0); opacity: 0.4; } to { clip-path: inset(0 0 0 0); opacity: 1; } }`,
        animationValue: `animWipe ${dur} ${easing} both`,
      };
    case "text-shimmer":
      return {
        keyframeName: "animShimmer",
        keyframeCss: `@keyframes animShimmer { from { background-position: -200% center; } to { background-position: 200% center; } }`,
        animationValue: `animShimmer ${Math.max(durationMs, 1800)}ms linear infinite`,
      };
    case "fx-glitch":
      return {
        keyframeName: "animGlitch",
        keyframeCss: `@keyframes animGlitch { 0%, 100% { transform: translate(0); } 20% { transform: translate(-2px, 1px); } 40% { transform: translate(2px, -1px); } 60% { transform: translate(-1px, -2px); } }`,
        animationValue: `animGlitch 900ms steps(2, end) infinite`,
      };
    case "icon-shake":
      return {
        keyframeName: "animShake",
        keyframeCss: `@keyframes animShake { 0%, 100% { transform: translateX(0); } 25% { transform: translateX(-5px); } 75% { transform: translateX(5px); } }`,
        animationValue: `animShake 550ms ease-in-out infinite`,
      };
    case "icon-swing":
      return {
        keyframeName: "animSwing",
        keyframeCss: `@keyframes animSwing { 0%, 100% { transform: rotate(0deg); } 25% { transform: rotate(12deg); } 75% { transform: rotate(-12deg); } }`,
        animationValue: `animSwing 1100ms ease-in-out infinite`,
      };
    case "icon-pulse":
      return {
        keyframeName: "animPulse",
        keyframeCss: `@keyframes animPulse { 0%, 100% { transform: scale(1); opacity: 1; } 50% { transform: scale(1.1); opacity: 0.8; } }`,
        animationValue: `animPulse 1200ms ease-in-out infinite`,
      };
    default:
      return {
        keyframeName: "animFadeIn",
        keyframeCss: `@keyframes animFadeIn { from { opacity: 0; } to { opacity: 1; } }`,
        animationValue: `animFadeIn ${dur} ${easing} both`,
      };
  }
}

export function buildAnimationItem(
  spec: AnimationEffectSpec,
  disambiguator = ""
): AnimationEffectItem {
  const baseName = `${toPascalCase(spec.name)}${disambiguator}`;
  const exportName = `${baseName}Effect`;
  const slug = toSlug(spec.name);
  const kf = keyframeSnippet(spec.animKey, spec.durationMs, spec.easing);

  const code = `import React from "react";

interface ${exportName}Props {
  children: React.ReactNode;
  className?: string;
  durationMs?: number;
  delayMs?: number;
}

export function ${exportName}({
  children,
  className = "",
  durationMs = ${spec.durationMs},
  delayMs = 0,
}: ${exportName}Props) {
  return (
    <>
      <style>{\`
        ${kf.keyframeCss}
        @media (prefers-reduced-motion: reduce) {
          .buildora-${slug} { animation: none !important; opacity: 1 !important; transform: none !important; filter: none !important; clip-path: none !important; }
        }
      \`}</style>
      <div
        className={\`buildora-${slug} \${className}\`}
        style={{
          animationName: "${kf.keyframeName}",
          animationDuration: \`\${durationMs}ms\`,
          animationDelay: \`\${delayMs}ms\`,
          animationTimingFunction: "${spec.easing}",
          animationFillMode: "both",
          animationIterationCount: "${kf.animationValue.includes("infinite") ? "infinite" : "1"}",
        }}
      >
        {children}
      </div>
    </>
  );
}
export default ${exportName};`;

  const exampleCode = `import React, { useState } from "react";
import { RefreshCw, Sparkles } from "lucide-react";
import { ${exportName} } from "./${exportName}";

export function ${baseName}Example() {
  const [replayKey, setReplayKey] = useState(0);

  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-6 space-y-4">
      <${exportName} key={replayKey} delayMs={60}>
        <div className="rounded-2xl bg-slate-900 text-white p-5 flex items-center gap-3 shadow-lg">
          <Sparkles className="w-5 h-5 text-teal-400 shrink-0" />
          <div>
            <h3 className="text-sm font-bold">${spec.name}</h3>
            <p className="text-xs text-slate-300">Live usage example inside a React + Tailwind card.</p>
          </div>
        </div>
      </${exportName}>
      <button
        type="button"
        onClick={() => setReplayKey((k) => k + 1)}
        className="inline-flex items-center gap-1.5 rounded-full bg-white border border-slate-200 px-3.5 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-100 cursor-pointer"
      >
        <RefreshCw className="w-3.5 h-3.5" />
        Replay ${spec.name}
      </button>
    </div>
  );
}
export default ${baseName}Example;`;

  return {
    ...spec,
    id: `anim-${String(spec.number).padStart(3, "0")}-${slug}`,
    exportName,
    fileName: `src/components/animations/${exportName}.tsx`,
    tags: [spec.category.replace(" Animations", ""), `${spec.durationMs}ms`, "Reduced Motion"],
    code,
    exampleCode,
  };
}
