// Mirrors components.schemas in the backend OpenAPI contract
// (GET /openapi.json on the running API). Keep names 1:1 with the schema so
// codegen can replace this file later without UI churn.

export type ImageStatus =
  | "PENDING"
  | "PROCESSING"
  | "ACCEPTED"
  | "REJECTED"
  | "FAILED"
  // Media pipeline (Part 2) — run after ACCEPTED.
  | "PROCESSING_CONVERT"
  | "PROCESSING_COMPRESS"
  | "PROCESSING_VARIANTS"
  | "COMPLETED";

export type VariantType = "THUMBNAIL" | "WEB" | "FULL";

export interface VariantView {
  type: VariantType;
  url: string;
  width: number;
  height: number;
  sizeBytes: number;
}

export interface CompressionInfo {
  compressedBytes: number;
  ratio: number;
  savedPct: number;
}

// Server-emitted rejection codes. The FE adds two synthetic codes
// (PAYLOAD_TOO_LARGE, UNSUPPORTED_FORMAT for pre-upload checks) that share
// this union — see `ClientRejectionCode` below.
export type ServerRejectionCode =
  | "UNSUPPORTED_FORMAT"
  | "FILE_TOO_SMALL_BYTES"
  | "RESOLUTION_TOO_LOW"
  | "IMAGE_TOO_BLURRY"
  | "NO_FACE_DETECTED"
  | "FACE_TOO_SMALL"
  | "MULTIPLE_FACES"
  | "DUPLICATE_IMAGE"
  | "CORRUPT_FILE";

export type ClientRejectionCode =
  | "UNSUPPORTED_FORMAT"
  | "PAYLOAD_TOO_LARGE"
  | "FILE_TOO_SMALL_BYTES";

export type RejectionCode = ServerRejectionCode | ClientRejectionCode;

export interface RejectionReason {
  code: RejectionCode;
  message: string;
  meta?: Record<string, unknown>;
}

export interface ImageView {
  id: string;
  userId: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  width?: number | null;
  height?: number | null;
  status: ImageStatus;
  rejectionReasons?: RejectionReason[] | null;
  originalUrl: string;
  displayUrl?: string | null;
  // Media pipeline (Part 2)
  processingError?: string | null;
  compression?: CompressionInfo | null;
  variants?: VariantView[];
  createdAt: string;
  updatedAt: string;
}

export interface UploadBatchRejectedItem {
  originalName: string;
  error: { code: string; message: string };
}

export interface UploadBatchResponse {
  accepted: ImageView[];
  rejected: UploadBatchRejectedItem[];
}

export interface ListImagesResponse {
  items: ImageView[];
  nextCursor: string | null;
}

export interface ImageStatusEvent {
  imageId: string;
  userId: string;
  status: ImageStatus;
  rejectionReasons?: RejectionReason[] | null;
  at: string;
}

export interface ApiErrorBody {
  error: { code: string; message: string; details?: Record<string, unknown> };
}
