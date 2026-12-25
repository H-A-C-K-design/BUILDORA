"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Settings } from "lucide-react";

export default function SettingsPage() {
  const [health, setHealth] = useState<Record<string, unknown> | null>(null);

  useEffect(() => {
    fetch("/api/health")
      .then((r) => r.json())
      .then((d) => setHealth(d));
  }, []);

  return (
    <div className="max-w-4xl space-y-6">
      <div className="border-b border-[#141414]/15 pb-5">
        <p className="font-mono-label text-[10px] tracking-[0.18em] uppercase text-[#6F0D10]">
          / WORKSPACE CONFIGURATION
        </p>
        <h1 className="font-display text-4xl font-bold uppercase tracking-tight">SETTINGS</h1>
      </div>

      <div className="bg-[#F6F4EF] border border-[#141414]/15 p-6 space-y-3">
        <h2 className="font-display text-2xl font-bold uppercase flex items-center gap-2">
          <Settings className="w-4 h-4 text-[#6F0D10]" />
          MANAGED CLOUD AI ENGINE
        </h2>
        <p className="text-xs text-[#141414]/75 leading-relaxed">
          Buildora AI automatically manages generation routing directly on your deployed server using your configured Gemini API key (with automatic failover) and optional active local tunnel if connected—no manual model selection needed.
        </p>
        <Link
          href="/dashboard/integrations"
          className="inline-block bg-[#6F0D10] text-white px-5 py-2.5 font-mono-label text-[10px] uppercase tracking-[0.14em]"
        >
          Manage API Keys in Integrations
        </Link>
      </div>

      <div className="bg-[#F6F4EF] border border-[#141414]/15 p-6 space-y-3">
        <h2 className="font-display text-2xl font-bold uppercase">
          LIVE ENVIRONMENT DIAGNOSTICS
        </h2>
        <pre className="bg-[#0D343E] text-[#EFECE6] p-4 font-mono text-[11px] overflow-x-auto">
          {JSON.stringify(health, null, 2)}
        </pre>
      </div>
    </div>
  );
}
