export const MAX_IMAGES_PER_PROMPT = 10;
export const DEFAULT_IMAGE_PROMPT =
  "Generate the exact same homepage shown in the attached image. Carefully analyze and replicate the exact layout structure, proportions, colors, fonts, navbar links, hero composition, visible text/copy, buttons, cards, borders, spacing, and visual graphics 1:1 — do not add unrequested extra sections.";

const ALLOWED_IMAGE_MIMES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
]);

export interface AttachmentPayload {
  name: string;
  mimeType: string;
  textContent?: string;
  base64Data?: string;
}

export function normalizeImageMimeType(mime?: string | null): string {
  const clean = (mime ?? "").trim().toLowerCase();
  if (clean === "image/jpg") return "image/jpeg";
  return clean || "image/png";
}

export function isAllowedImageMimeType(mime?: string | null): boolean {
  return ALLOWED_IMAGE_MIMES.has(normalizeImageMimeType(mime));
}

export function stripDataUrlPrefix(raw?: string | null): string {
  const value = (raw ?? "").trim();
  const commaIdx = value.indexOf(",");
  const payload = value.startsWith("data:") && commaIdx !== -1 ? value.slice(commaIdx + 1) : value;
  return payload.replace(/\s+/g, "");
}

export function isImageAttachment(att: { mimeType: string; base64Data?: string }): boolean {
  return Boolean(att.base64Data) && isAllowedImageMimeType(att.mimeType);
}

/**
 * Extracts pasted image files from a ClipboardEvent's clipboardData.
 * Works across Windows/macOS Ctrl+V / Cmd+V screenshots and browser image copy.
 */
export function extractImagesFromClipboard(clipboardData: DataTransfer | null): File[] {
  if (!clipboardData) return [];
  const results: File[] = [];
  const seen = new Set<string>();

  const pushIfImage = (file: File | null) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) return;
    const normalizedMime = normalizeImageMimeType(file.type);
    if (!ALLOWED_IMAGE_MIMES.has(normalizedMime)) return;
    const sig = `${file.name}:${file.size}:${file.lastModified}:${normalizedMime}`;
    if (seen.has(sig)) return;
    seen.add(sig);
    results.push(file);
  };

  for (const item of Array.from(clipboardData.items ?? [])) {
    if (item.kind === "file" && item.type.startsWith("image/")) {
      pushIfImage(item.getAsFile());
    }
  }

  for (const file of Array.from(clipboardData.files ?? [])) {
    pushIfImage(file);
  }

  return results;
}

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(new Error("Failed to read image file."));
    reader.readAsDataURL(file);
  });
}

function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Unable to decode image."));
    img.src = src;
  });
}

/**
 * Reads and lightly compresses large screenshots so pasted Retina/4K captures
 * stay sharp for Gemini vision analysis while fitting well under API limits.
 */
export async function processImageFileForPrompt(
  file: File,
  fallbackIndex = 1
): Promise<AttachmentPayload> {
  const mimeType = normalizeImageMimeType(file.type);
  if (!ALLOWED_IMAGE_MIMES.has(mimeType)) {
    throw new Error(
      `Unsupported image type "${file.type || "unknown"}". Paste or upload PNG, JPEG, WebP, or GIF images.`
    );
  }

  const ext =
    mimeType === "image/jpeg"
      ? "jpg"
      : mimeType === "image/webp"
      ? "webp"
      : mimeType === "image/gif"
      ? "gif"
      : "png";
  const rawName = file.name?.trim();
  const safeName =
    rawName && rawName !== "image.png"
      ? rawName.slice(0, 120)
      : `screenshot-${Date.now().toString(36)}-${fallbackIndex}.${ext}`;

  const dataUrl = await fileToDataUrl(file);
  const rawBase64 = stripDataUrlPrefix(dataUrl);

  // Keep small images and animated GIFs untouched
  if (mimeType === "image/gif" || rawBase64.length <= 750_000) {
    if (rawBase64.length > 3_800_000) {
      throw new Error(`Image "${safeName}" is too large. Please use an image under 2.5 MB.`);
    }
    return {
      name: safeName,
      mimeType,
      base64Data: rawBase64,
    };
  }

  try {
    const img = await loadHtmlImage(dataUrl);
    const maxDim = 1600;
    const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
    const targetW = Math.max(1, Math.round(img.width * scale));
    const targetH = Math.max(1, Math.round(img.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      return { name: safeName, mimeType, base64Data: rawBase64 };
    }
    ctx.drawImage(img, 0, 0, targetW, targetH);

    // Encode crisp JPEG/WebP to keep large Retina screenshots sharp and compact
    let outMime = "image/jpeg";
    let encoded = canvas.toDataURL("image/jpeg", 0.88);
    let b64 = stripDataUrlPrefix(encoded);
    if (b64.length > 2_000_000) {
      encoded = canvas.toDataURL("image/jpeg", 0.72);
      b64 = stripDataUrlPrefix(encoded);
    }
    if (b64.length > 3_800_000) {
      outMime = "image/webp";
      b64 = stripDataUrlPrefix(canvas.toDataURL("image/webp", 0.72));
    }
    return {
      name: safeName.replace(/\.[^.]+$/, "") + (outMime === "image/webp" ? ".webp" : ".jpg"),
      mimeType: outMime,
      base64Data: b64,
    };
  } catch {
    if (rawBase64.length > 3_800_000) {
      throw new Error(`Image "${safeName}" could not be compressed under 2.5 MB.`);
    }
    return { name: safeName, mimeType, base64Data: rawBase64 };
  }
}
