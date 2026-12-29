"use client";

import React, { useState } from "react";
import {
  Blocks,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Edit3,
  Play,
  Sparkles,
} from "lucide-react";
import type { ProjectSpecificationPlan } from "@/lib/architect/types";

export default function ProjectPlanCard({
  plan,
  disabled = false,
  onApproveAndGenerate,
  onModify,
  onImprove,
}: {
  plan: ProjectSpecificationPlan;
  disabled?: boolean;
  onApproveAndGenerate: () => void;
  onModify: () => void;
  onImprove: () => void;
}) {
  const [expanded, setExpanded] = useState(false);

  const totalAssets =
    (plan.recommendedComponents?.length ?? 0) +
    (plan.recommendedAnimations?.length ?? 0) +
    (plan.recommendedMotionTemplates?.length ?? 0);

  return (
    <div className="rounded-2xl border border-[#0D343E]/25 bg-white p-3.5 space-y-2.5 text-xs shadow-2xs">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 space-y-0.5">
          <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-[#0D343E]">
            <CheckCircle2 className="w-3.5 h-3.5" />
            {plan.approved ? "Approved Specification" : "Project Specification Plan"}
          </span>
          <p className="text-[11px] text-[#374151] leading-snug">{plan.overview}</p>
        </div>
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="inline-flex items-center gap-0.5 text-[10px] font-medium text-[#4B5563] hover:text-[#111827] shrink-0 cursor-pointer"
        >
          {expanded ? "Hide Details" : "Full Plan"}
          {expanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
        </button>
      </div>

      <div className="flex flex-wrap gap-1">
        {(plan.pageStructure ?? []).slice(0, 5).map((pg) => (
          <span
            key={pg}
            className="rounded-full bg-[#F3F4F6] text-[#374151] px-2 py-0.5 text-[10px]"
          >
            {pg}
          </span>
        ))}
        {totalAssets > 0 && (
          <span className="inline-flex items-center gap-1 rounded-full bg-[#0D343E]/10 text-[#0D343E] px-2 py-0.5 text-[10px] font-medium">
            <Blocks className="w-2.5 h-2.5" />
            {totalAssets} Library Import(s)
          </span>
        )}
      </div>

      {expanded && (
        <div className="rounded-xl bg-[#F9FAFB] border border-[#E5E7EB] p-3 space-y-2 text-[11px] text-[#374151] max-h-64 overflow-y-auto">
          <div>
            <strong className="text-[#111827]">Problem & Goals:</strong> {plan.problemStatement}{" "}
            ({(plan.objectives ?? []).join(" · ")})
          </div>
          <div>
            <strong className="text-[#111827]">Audience & Roles:</strong> {plan.targetAudience} —{" "}
            {(plan.userRoles ?? []).join(", ")}
          </div>
          <div>
            <strong className="text-[#111827]">Features:</strong> {(plan.featureList ?? []).join(", ")}
          </div>
          <div>
            <strong className="text-[#111827]">Frontend:</strong> {plan.frontendArchitecture}
          </div>
          <div>
            <strong className="text-[#111827]">Backend & APIs:</strong> {plan.backendArchitecture} —{" "}
            {(plan.apiEndpoints ?? []).join(", ")}
          </div>
          <div>
            <strong className="text-[#111827]">Database:</strong> {plan.databaseSchema}
          </div>
          <div>
            <strong className="text-[#111827]">Auth:</strong> {plan.authWorkflow}
          </div>
          <div>
            <strong className="text-[#111827]">Integrations:</strong>{" "}
            {(plan.externalIntegrations ?? []).join(", ")}
          </div>
          <div>
            <strong className="text-[#111827]">Security:</strong>{" "}
            {(plan.securityConsiderations ?? []).join(" · ")}
          </div>
          <div>
            <strong className="text-[#111827]">Testing & Deployment:</strong> {plan.testingStrategy} ·{" "}
            {plan.deploymentRequirements}
          </div>
          {totalAssets > 0 && (
            <div className="space-y-1">
              <strong className="text-[#111827]">Buildora Components to Import:</strong>
              <div className="flex flex-wrap gap-1 pt-0.5">
                {[
                  ...(plan.recommendedComponents ?? []),
                  ...(plan.recommendedMotionTemplates ?? []),
                  ...(plan.recommendedAnimations ?? []),
                ].map((asset) => (
                  <span
                    key={asset.id}
                    className="rounded-full bg-white border border-[#E5E7EB] px-2 py-0.5 text-[10px] font-mono text-[#0D343E]"
                  >
                    {asset.name}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-[#F3F4F6]">
        <button
          type="button"
          disabled={disabled}
          onClick={onApproveAndGenerate}
          className="inline-flex items-center gap-1 rounded-full bg-[#111827] hover:bg-[#1F2937] disabled:opacity-40 text-white px-3.5 py-1.5 text-[11px] font-semibold cursor-pointer"
        >
          <Play className="w-3 h-3 fill-current" />
          {plan.approved ? "Start Generation" : "Approve & Generate"}
        </button>
        <button
          type="button"
          disabled={disabled}
          onClick={onImprove}
          className="inline-flex items-center gap-1 rounded-full border border-[#E5E7EB] bg-white hover:bg-[#F9FAFB] disabled:opacity-40 text-[#111827] px-2.5 py-1.5 text-[11px] font-medium cursor-pointer"
        >
          <Sparkles className="w-3 h-3" />
          Improve Plan
        </button>
        <button
          type="button"
          disabled={disabled}
          onClick={onModify}
          className="inline-flex items-center gap-1 rounded-full border border-[#E5E7EB] bg-white hover:bg-[#F9FAFB] disabled:opacity-40 text-[#4B5563] px-2.5 py-1.5 text-[11px] font-medium cursor-pointer"
        >
          <Edit3 className="w-3 h-3" />
          Modify
        </button>
      </div>
    </div>
  );
}
