import type { RejectionCode } from "./types";

interface CopyEntry {
  title: string;
  hint: string;
}

// One source of truth for user-facing rejection strings. Branch UI off the
// stable code, not the (potentially-changing) backend message.
const COPY: Record<RejectionCode, CopyEntry> = {
  UNSUPPORTED_FORMAT: {
    title: "Unsupported format",
    hint: "Use JPEG, PNG, or HEIC.",
  },
  FILE_TOO_SMALL_BYTES: {
    title: "File too small",
    hint: "Upload a higher-quality image.",
  },
  RESOLUTION_TOO_LOW: {
    title: "Resolution too low",
    hint: "Use an image at least 200×200 px.",
  },
  IMAGE_TOO_BLURRY: {
    title: "Image is blurry",
    hint: "Try a sharper photo.",
  },
  NO_FACE_DETECTED: {
    title: "No face detected",
    hint: "Make sure your face is clearly visible.",
  },
  FACE_TOO_SMALL: {
    title: "Face is too small",
    hint: "Move closer to the camera.",
  },
  MULTIPLE_FACES: {
    title: "Multiple faces",
    hint: "Only one person should be in the image.",
  },
  DUPLICATE_IMAGE: {
    title: "Duplicate",
    hint: "You already uploaded this image.",
  },
  CORRUPT_FILE: {
    title: "Corrupt file",
    hint: "File could not be read. Try another.",
  },
  PAYLOAD_TOO_LARGE: {
    title: "File too large",
    hint: "Max 15 MB.",
  },
};

const FALLBACK: CopyEntry = {
  title: "Rejected",
  hint: "Please try a different image.",
};

export function copyFor(code: string): CopyEntry {
  return (COPY as Record<string, CopyEntry>)[code] ?? FALLBACK;
}

export function isKnownRejectionCode(code: string): code is RejectionCode {
  return code in COPY;
}
