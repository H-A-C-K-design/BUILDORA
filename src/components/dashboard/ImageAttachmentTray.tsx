"use client";

import React from "react";
import { Image as ImageIcon, FileText, X } from "lucide-react";
import { formatResetCountdown } from "@/lib/credits";
import { MAX_WINDOW_IMAGES } from "@/lib/image-quota";
import { isImageAttachment, type AttachmentPayload } from "@/lib/image-attachments";

export default function ImageAttachmentTray({
  attachments,
  onRemove,
  imagesRemaining,
  maxImages = MAX_WINDOW_IMAGES,
  nextImageResetAt,
  compact = false,
}: {
  attachments: AttachmentPayload[];
  onRemove: (index: number) => void;
  imagesRemaining: number;
  maxImages?: number;
  nextImageResetAt?: string | null;
  compact?: boolean;
}) {
  const countdown = formatResetCountdown(nextImageResetAt);
  const exhausted = imagesRemaining <= 0;

  return (
    <div className="space-y-1.5">
      {attachments.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {attachments.map((att, idx) => {
            const isImg = isImageAttachment(att);
            return isImg ? (
              <div
                key={`${att.name}-${idx}`}
                className="relative group rounded-xl border border-[#E5E7EB] bg-white overflow-hidden shadow-2xs"
                title={att.name}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`data:${att.mimeType};base64,${att.base64Data}`}
                  alt={att.name}
                  className={compact ? "w-14 h-14 object-cover block" : "w-16 h-16 object-cover block"}
                />
                <button
                  type="button"
                  onClick={() => onRemove(idx)}
                  aria-label={`Remove ${att.name}`}
                  className="absolute top-1 right-1 w-4.5 h-4.5 rounded-full bg-[#111827]/85 hover:bg-rose-600 text-white flex items-center justify-center cursor-pointer transition-colors"
                >
                  <X className="w-2.5 h-2.5" />
                </button>
                <div className="absolute inset-x-0 bottom-0 bg-[#111827]/65 text-white text-[8px] px-1 py-0.5 truncate font-mono">
                  {att.name}
                </div>
              </div>
            ) : (
              <span
                key={`${att.name}-${idx}`}
                className="inline-flex items-center gap-1.5 rounded-full bg-white border border-[#E5E7EB] px-2.5 py-1 text-[10px] font-mono text-[#374151]"
              >
                <FileText className="w-3 h-3 text-[#6B7280]" />
                <span className="max-w-[140px] truncate">{att.name}</span>
                <button
                  type="button"
                  onClick={() => onRemove(idx)}
                  aria-label={`Remove ${att.name}`}
                  className="text-rose-600 hover:text-rose-700 cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            );
          })}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 text-[10px]">
        <span
          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-medium ${
            exhausted
              ? "bg-rose-50 border-rose-200 text-rose-700"
              : imagesRemaining <= 3
              ? "bg-amber-50 border-amber-200 text-amber-800"
              : "bg-white border-[#E5E7EB] text-[#4B5563]"
          }`}
          title="Up to 10 pasted/uploaded screenshots; resets automatically 16 hours after all 10 are used"
        >
          <ImageIcon className="w-2.5 h-2.5" />
          <span>
            {imagesRemaining}/{maxImages} images
            {exhausted && countdown ? ` · resets in ${countdown}` : exhausted ? " · 16h cooldown" : ""}
          </span>
        </span>
        <span className="text-[#9CA3AF]">
          {exhausted
            ? "Image quota resets 16h after reaching 0"
            : "Tip: Paste screenshots with Ctrl+V"}
        </span>
      </div>
    </div>
  );
}
