import type { ClientRejectionCode } from "./types";

// Mirror backend caps. If the backend changes them, update here too — the
// upload would just bounce a fraction of a second later otherwise.
export const MAX_BYTES = 15 * 1024 * 1024;
export const MIN_BYTES = 8 * 1024;

const ALLOWED_MIMES = new Set([
  "image/jpeg",
  "image/png",
  "image/heic",
  "image/heif",
]);

// Safari (and a few Android browsers) ship HEIC with an empty / wrong MIME,
// so we also accept the extension as fallback.
const ALLOWED_EXTS = new Set(["jpg", "jpeg", "png", "heic", "heif"]);

export type ClientValidation =
  | { ok: true }
  | { ok: false; code: ClientRejectionCode; message: string };

export function getExtension(name: string): string {
  const i = name.lastIndexOf(".");
  return i >= 0 ? name.slice(i + 1).toLowerCase() : "";
}

export function isHeic(file: File): boolean {
  const mime = file.type.toLowerCase();
  if (mime === "image/heic" || mime === "image/heif") return true;
  const ext = getExtension(file.name);
  return ext === "heic" || ext === "heif";
}

export function validateFile(file: File): ClientValidation {
  const mime = file.type.toLowerCase();
  const ext = getExtension(file.name);
  const mimeOk = mime !== "" && ALLOWED_MIMES.has(mime);
  const extOk = ALLOWED_EXTS.has(ext);
  if (!mimeOk && !extOk) {
    return {
      ok: false,
      code: "UNSUPPORTED_FORMAT",
      message: `Unsupported file type${mime ? ` (${mime})` : ""}.`,
    };
  }

  if (file.size > MAX_BYTES) {
    return {
      ok: false,
      code: "PAYLOAD_TOO_LARGE",
      message: `File is ${formatBytes(file.size)} (max ${formatBytes(MAX_BYTES)}).`,
    };
  }

  if (file.size < MIN_BYTES) {
    return {
      ok: false,
      code: "FILE_TOO_SMALL_BYTES",
      message: `File is ${formatBytes(file.size)} (min ${formatBytes(MIN_BYTES)}).`,
    };
  }

  return { ok: true };
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
