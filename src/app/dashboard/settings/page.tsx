"use client";

import React, { useEffect, useState } from "react";
import { Settings, CheckCircle2 } from "lucide-react";
import { SELECTABLE_MODEL_OPTIONS } from "@/lib/ai/models";

export default function SettingsPage() {
  const [preferredModel, setPreferredModel] = useState("gemini-4-hydrogen");
  const [health, setHealth] = useState<Record<string, unknown> | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    fetch("/api/account")
      .then((r) => r.json())
      .then((d) => {
        if (d.user?.preferredModel) setPreferredModel(d.user.preferredModel);
      });
    fetch("/api/health")
      .then((r) => r.json())
      .then((d) => setHealth(d));
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaved(false);
    const res = await fetch("/api/account", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ preferredModel }),
    });
    if (res.ok) setSaved(true);
  };

  return (
    <div className="max-w-4xl space-y-6">
      <div className="border-b border-[#141414]/15 pb-5">
        <p className="font-mono-label text-[10px] tracking-[0.18em] uppercase text-[#6F0D10]">
          / WORKSPACE CONFIGURATION
        </p>
        <h1 className="font-display text-4xl font-bold uppercase tracking-tight">SETTINGS</h1>
      </div>

      <form
        onSubmit={handleSave}
        className="bg-[#F6F4EF] border border-[#141414]/15 p-6 space-y-4"
      >
        <h2 className="font-display text-2xl font-bold uppercase flex items-center gap-2">
          <Settings className="w-4 h-4 text-[#6F0D10]" />
          DEFAULT AI &amp; STUDIO PREFERENCES
        </h2>
        <div className="space-y-1.5 max-w-md">
          <label className="block font-mono-label text-[10px] uppercase">
            Default AI Generation Model
          </label>
          <select
            value={preferredModel}
            onChange={(e) => setPreferredModel(e.target.value)}
            className="w-full bg-white border border-[#141414]/20 px-3 py-2.5 text-xs font-mono"
          >
            {SELECTABLE_MODEL_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.detailedLabel}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-4">
          <button
            type="submit"
            className="bg-[#6F0D10] text-white px-5 py-2.5 font-mono-label text-[10px] uppercase tracking-[0.14em] cursor-pointer"
          >
            Save Preferences
          </button>
          {saved && (
            <span className="text-xs text-emerald-700 flex items-center gap-1">
              <CheckCircle2 className="w-4 h-4" /> Preferences saved
            </span>
          )}
        </div>
      </form>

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
