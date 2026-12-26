"use client";

import React, { useEffect, useRef, useState } from "react";

export type RevealVariant =
  | "curtain-up"
  | "curtain-left"
  | "curtain-right"
  | "iris-reveal"
  | "fade-rise"
  | "scale-in"
  | "line-expand"
  | "tilt-up"
  | "flip-card"
  | "blur-focus"
  | "diagonal-shear"
  | "drop-bounce";

interface UseInViewOptions {
  threshold?: number;
  rootMargin?: string;
  once?: boolean;
  immediate?: boolean;
}

export function useInView(options: UseInViewOptions = {}) {
  const {
    threshold = 0.08,
    rootMargin = "0px 0px -20px 0px",
    once = true,
    immediate = false,
  } = options;
  const ref = useRef<HTMLDivElement | null>(null);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    if (immediate) {
      const frame = requestAnimationFrame(() => setInView(true));
      return () => cancelAnimationFrame(frame);
    }

    const node = ref.current;
    if (!node) return;

    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      const frame = requestAnimationFrame(() => setInView(true));
      return () => cancelAnimationFrame(frame);
    }

    const rect = node.getBoundingClientRect();
    if (rect.top < window.innerHeight && rect.bottom > 0) {
      const frame = requestAnimationFrame(() => setInView(true));
      if (once) return () => cancelAnimationFrame(frame);
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setInView(true);
          if (once) observer.disconnect();
        } else if (!once) {
          setInView(false);
        }
      },
      { threshold, rootMargin }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [threshold, rootMargin, once, immediate]);

  return { ref, inView };
}

interface RevealProps {
  children: React.ReactNode;
  variant?: RevealVariant;
  delayMs?: number;
  durationMs?: number;
  immediate?: boolean;
  className?: string;
}

/**
 * Multi-variant architectural reveal primitive supporting 12 distinct animation styles.
 * Observes an unclipped outer wrapper so clip-path animations never block IntersectionObserver.
 */
export function Reveal({
  children,
  variant = "fade-rise",
  delayMs = 0,
  durationMs = 850,
  immediate = false,
  className = "",
}: RevealProps) {
  const { ref, inView } = useInView({ immediate });

  const hiddenStyles: Record<RevealVariant, React.CSSProperties> = {
    "curtain-up": {
      clipPath: "inset(100% 0% 0% 0%)",
      transform: "translate3d(0, 22px, 0)",
      opacity: 0.15,
    },
    "curtain-left": {
      clipPath: "inset(0% 100% 0% 0%)",
      transform: "translate3d(-18px, 0, 0)",
      opacity: 0.2,
    },
    "curtain-right": {
      clipPath: "inset(0% 0% 0% 100%)",
      transform: "translate3d(18px, 0, 0)",
      opacity: 0.2,
    },
    "iris-reveal": {
      clipPath: "inset(8% 8% 8% 8% round 6px)",
      transform: "scale(1.04)",
      opacity: 0.35,
    },
    "fade-rise": {
      transform: "translate3d(0, 26px, 0)",
      opacity: 0,
    },
    "scale-in": {
      transform: "scale(0.9)",
      opacity: 0,
    },
    "line-expand": {
      transform: "scaleX(0)",
      transformOrigin: "left center",
      opacity: 0,
    },
    "tilt-up": {
      transform: "perspective(950px) rotateX(10deg) translate3d(0, 30px, 0)",
      opacity: 0,
    },
    "flip-card": {
      transform: "perspective(1100px) rotateY(-14deg) translate3d(-16px, 12px, 0)",
      opacity: 0,
    },
    "blur-focus": {
      filter: "blur(10px)",
      transform: "scale(0.97) translate3d(0, 14px, 0)",
      opacity: 0,
    },
    "diagonal-shear": {
      clipPath: "polygon(0 0, 0 0, 0 100%, 0 100%)",
      transform: "skewY(2.5deg) translate3d(-14px, 16px, 0)",
      opacity: 0.15,
    },
    "drop-bounce": {
      transform: "translate3d(0, -28px, 0) scale(0.96)",
      opacity: 0,
    },
  };

  const visibleStyles: Record<RevealVariant, React.CSSProperties> = {
    "curtain-up": {
      clipPath: "inset(0% 0% 0% 0%)",
      transform: "translate3d(0, 0, 0)",
      opacity: 1,
    },
    "curtain-left": {
      clipPath: "inset(0% 0% 0% 0%)",
      transform: "translate3d(0, 0, 0)",
      opacity: 1,
    },
    "curtain-right": {
      clipPath: "inset(0% 0% 0% 0%)",
      transform: "translate3d(0, 0, 0)",
      opacity: 1,
    },
    "iris-reveal": {
      clipPath: "inset(0% 0% 0% 0% round 0px)",
      transform: "scale(1)",
      opacity: 1,
    },
    "fade-rise": {
      transform: "translate3d(0, 0, 0)",
      opacity: 1,
    },
    "scale-in": {
      transform: "scale(1)",
      opacity: 1,
    },
    "line-expand": {
      transform: "scaleX(1)",
      transformOrigin: "left center",
      opacity: 1,
    },
    "tilt-up": {
      transform: "perspective(950px) rotateX(0deg) translate3d(0, 0, 0)",
      opacity: 1,
    },
    "flip-card": {
      transform: "perspective(1100px) rotateY(0deg) translate3d(0, 0, 0)",
      opacity: 1,
    },
    "blur-focus": {
      filter: "blur(0px)",
      transform: "scale(1) translate3d(0, 0, 0)",
      opacity: 1,
    },
    "diagonal-shear": {
      clipPath: "polygon(0 0, 100% 0, 100% 100%, 0 100%)",
      transform: "skewY(0deg) translate3d(0, 0, 0)",
      opacity: 1,
    },
    "drop-bounce": {
      transform: "translate3d(0, 0, 0) scale(1)",
      opacity: 1,
    },
  };

  const activeStyle = inView ? visibleStyles[variant] : hiddenStyles[variant];
  const easing =
    variant === "drop-bounce"
      ? "cubic-bezier(0.34, 1.45, 0.64, 1)"
      : "cubic-bezier(0.22, 1, 0.36, 1)";

  return (
    <div ref={ref} className={className}>
      <div
        className="h-full"
        style={{
          ...activeStyle,
          transitionProperty: "transform, opacity, clip-path, filter",
          transitionDuration: `${durationMs}ms`,
          transitionTimingFunction: easing,
          transitionDelay: `${delayMs}ms`,
          willChange: "transform, opacity, clip-path, filter",
        }}
      >
        {children}
      </div>
    </div>
  );
}

interface CodeRevealBlockProps {
  title: string;
  language: string;
  lines: string[];
  theme?: "dark" | "teal" | "light";
  staggerMs?: number;
}

/**
 * Line-by-line staggered syntax-reveal terminal/editor block for coding sections.
 */
export function CodeRevealBlock({
  title,
  language,
  lines,
  theme = "dark",
  staggerMs = 45,
}: CodeRevealBlockProps) {
  const { ref, inView } = useInView({ threshold: 0.12 });

  const containerCls =
    theme === "teal"
      ? "bg-[#09242B] text-[#EFECE6] border-white/15"
      : theme === "light"
      ? "bg-[#F6F4EF] text-[#141414] border-[#141414]/20"
      : "bg-[#111318] text-[#EFECE6] border-white/15";

  const headerCls =
    theme === "light"
      ? "bg-[#E4E0D8] border-[#141414]/15 text-[#141414]"
      : "bg-black/35 border-white/12 text-white/80";

  return (
    <div ref={ref} className={`border ${containerCls} overflow-hidden shadow-lg`}>
      <div
        className={`px-4 py-2.5 border-b ${headerCls} flex items-center justify-between text-[10px] font-mono-label uppercase tracking-[0.16em]`}
      >
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-[#6F0D10]" />
          <span>{title}</span>
        </div>
        <span className="opacity-70">{language}</span>
      </div>

      <div className="p-4 font-mono text-[11px] md:text-xs leading-relaxed overflow-x-auto">
        {lines.map((line, idx) => (
          <div
            key={idx}
            className="flex gap-4 whitespace-pre"
            style={{
              opacity: inView ? 1 : 0,
              transform: inView ? "translateX(0px)" : "translateX(-12px)",
              transition: `opacity 420ms ease ${idx * staggerMs}ms, transform 480ms cubic-bezier(0.22, 1, 0.36, 1) ${idx * staggerMs}ms`,
            }}
          >
            <span className="select-none opacity-35 w-6 text-right shrink-0">
              {String(idx + 1).padStart(2, "0")}
            </span>
            <span
              className={
                line.trim().startsWith("//") || line.trim().startsWith("--") || line.trim().startsWith("#")
                  ? "text-emerald-400/80"
                  : ""
              }
            >
              {line || " "}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

interface SplitWordmarkProps {
  text: string;
  className?: string;
}

/**
 * Character-by-character architectural reveal for the giant BUILDORA hero wordmark.
 */
export function SplitWordmark({ text, className = "" }: SplitWordmarkProps) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const id = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(id);
  }, []);

  return (
    <span className={`inline-flex overflow-hidden ${className}`} aria-label={text}>
      {text.split("").map((char, idx) => (
        <span
          key={`${char}-${idx}`}
          aria-hidden="true"
          style={{
            display: "inline-block",
            transform: mounted ? "translateY(0%)" : "translateY(108%)",
            opacity: mounted ? 1 : 0,
            filter: mounted ? "blur(0px)" : "blur(6px)",
            transition: `transform 780ms cubic-bezier(0.16, 1, 0.3, 1) ${idx * 50}ms, opacity 620ms ease ${idx * 50}ms, filter 620ms ease ${idx * 50}ms`,
          }}
        >
          {char}
        </span>
      ))}
    </span>
  );
}

interface CountUpMetricProps {
  value: number;
  suffix?: string;
  placeholder?: string;
  showPlaceholder?: boolean;
  locale?: boolean;
}

/**
 * Eased scroll-triggered count-up animation for telemetry bands.
 */
export function CountUpMetric({
  value,
  suffix = "+",
  placeholder = "—",
  showPlaceholder = false,
  locale = false,
}: CountUpMetricProps) {
  const { ref, inView } = useInView({ threshold: 0.2 });
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    if (!inView || showPlaceholder || value === 0) return;

    const duration = 1100;
    const start = performance.now();
    let frameId = 0;

    const tick = (now: number) => {
      const elapsed = now - start;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(eased * value));
      if (progress < 1) {
        frameId = requestAnimationFrame(tick);
      }
    };

    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [inView, value, showPlaceholder]);

  const shownValue = value === 0 ? 0 : display;
  const formatted = locale ? shownValue.toLocaleString() : String(shownValue);

  return (
    <span ref={ref}>
      {showPlaceholder ? placeholder : `${formatted}${value > 0 ? suffix : ""}`}
    </span>
  );
}

export function FourPointStar({
  className = "w-6 h-6",
  color = "#6F0D10",
  animated = false,
}: {
  className?: string;
  color?: string;
  animated?: boolean;
}) {
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      className={`${className} ${animated ? "animate-star-bloom" : ""}`}
      aria-hidden="true"
    >
      <path
        d="M20 0C21.6 11.4 28.6 18.4 40 20C28.6 21.6 21.6 28.6 20 40C18.4 28.6 11.4 21.6 0 20C11.4 18.4 18.4 11.4 20 0Z"
        fill={color}
      />
    </svg>
  );
}
