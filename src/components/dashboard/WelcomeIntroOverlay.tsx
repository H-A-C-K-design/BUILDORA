"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight } from "lucide-react";

export const WELCOME_INTRO_STORAGE_KEY = "buildora:play-welcome-intro";

export function markWelcomeIntroPending(): void {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.setItem(WELCOME_INTRO_STORAGE_KEY, "1");
  } catch {
    // Ignore storage access errors in restricted browsers.
  }
}

interface WelcomeIntroOverlayProps {
  onIntroStateChange?: (active: boolean) => void;
  onRevealStart?: () => void;
}

export default function WelcomeIntroOverlay({
  onIntroStateChange,
  onRevealStart,
}: WelcomeIntroOverlayProps) {
  const [phase, setPhase] = useState<"hidden" | "playing" | "leaving">("hidden");
  const finishedRef = useRef(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const hideTimerRef = useRef<number | null>(null);
  const safetyTimerRef = useRef<number | null>(null);

  const finishIntro = useCallback(() => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    if (safetyTimerRef.current !== null) {
      window.clearTimeout(safetyTimerRef.current);
      safetyTimerRef.current = null;
    }
    onIntroStateChange?.(false);
    onRevealStart?.();
    setPhase("leaving");
    hideTimerRef.current = window.setTimeout(() => {
      setPhase("hidden");
    }, 650);
  }, [onIntroStateChange, onRevealStart]);

  useEffect(() => {
    let shouldPlay = false;
    try {
      if (sessionStorage.getItem(WELCOME_INTRO_STORAGE_KEY) === "1") {
        sessionStorage.removeItem(WELCOME_INTRO_STORAGE_KEY);
        shouldPlay = true;
      }
    } catch {
      shouldPlay = false;
    }
    if (!shouldPlay) return;

    finishedRef.current = false;
    onIntroStateChange?.(true);
    const raf = window.requestAnimationFrame(() => {
      setPhase("playing");
    });

    safetyTimerRef.current = window.setTimeout(() => {
      finishIntro();
    }, 7800);

    return () => {
      window.cancelAnimationFrame(raf);
      if (safetyTimerRef.current !== null) {
        window.clearTimeout(safetyTimerRef.current);
      }
      if (hideTimerRef.current !== null) {
        window.clearTimeout(hideTimerRef.current);
      }
    };
  }, [finishIntro, onIntroStateChange]);

  useEffect(() => {
    if (phase !== "playing" || !videoRef.current) return;
    const v = videoRef.current;
    v.currentTime = 0;
    const p = v.play();
    if (p && typeof p.catch === "function") {
      p.catch(() => {
        // Fallback if browser blocks immediate autoplay on this device.
        finishIntro();
      });
    }
  }, [phase, finishIntro]);

  useEffect(() => {
    if (phase === "hidden") return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" || e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        finishIntro();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [phase, finishIntro]);

  if (phase === "hidden") return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Welcome in Buildora intro"
      className={`fixed inset-0 z-[120] h-[100dvh] bg-black flex flex-col items-center justify-center overflow-hidden transition-all duration-700 ease-out ${
        phase === "leaving" ? "opacity-0 scale-[1.015] pointer-events-none" : "opacity-100 scale-100"
      }`}
    >
      {/* Subtle matching ambient radial glow behind video */}
      <div
        className="pointer-events-none absolute w-[78vw] max-w-[820px] h-[28vh] rounded-full opacity-20 blur-3xl"
        style={{
          background:
            "radial-gradient(ellipse at center, rgba(0,229,255,0.45) 0%, rgba(236,72,153,0.32) 52%, rgba(0,0,0,0) 100%)",
        }}
      />

      {/* 16:9 Seamless Video + Synchronized "IN BUILDORA" Title */}
      <div className="relative z-10 w-full max-w-[960px] aspect-[16/9] flex items-center justify-center bg-black select-none">
        <video
          ref={videoRef}
          src="/videos/welcome-intro.mp4"
          muted
          autoPlay
          playsInline
          preload="auto"
          onEnded={finishIntro}
          onError={finishIntro}
          className="w-full h-full object-contain mix-blend-screen pointer-events-none"
        />

        {/* Matched neon-chrome subtitle sitting cleanly under the video's horizontal beam */}
        <div className="pointer-events-none absolute top-[66%] left-1/2 -translate-x-1/2 w-full px-4 text-center">
          <div className="welcome-intro-subtitle-wrap">
            <p className="font-display font-bold uppercase welcome-intro-subtitle leading-none">
              IN BUILDORA
            </p>
          </div>
        </div>
      </div>

      {/* Bottom progress hairline */}
      <div className="pointer-events-none absolute bottom-0 inset-x-0 h-[2px] bg-white/10">
        <div className="h-full welcome-intro-progress" />
      </div>

      {/* Skip control */}
      <button
        type="button"
        onClick={finishIntro}
        className="absolute bottom-[max(1.25rem,env(safe-area-inset-bottom))] right-[max(1rem,env(safe-area-inset-right))] z-20 inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/10 hover:bg-white/20 backdrop-blur-md px-4 py-2 text-[11px] font-mono-label tracking-[0.16em] uppercase text-white transition-colors cursor-pointer"
      >
        <span>Skip Intro</span>
        <ArrowRight className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
