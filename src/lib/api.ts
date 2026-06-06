import { env } from "@/env";
import type {
  ApiErrorBody,
  ImageStatus,
  ImageView,
  ListImagesResponse,
  UploadBatchResponse,
} from "./types";

export class ApiError extends Error {
  readonly code: string;
  readonly status: number;
  readonly details?: Record<string, unknown>;

  constructor(opts: {
    code: string;
    message: string;
    status: number;
    details?: Record<string, unknown>;
  }) {
    super(opts.message);
    this.name = "ApiError";
    this.code = opts.code;
    this.status = opts.status;
    this.details = opts.details;
  }
}

function authHeaders(extra?: HeadersInit): Headers {
  const h = new Headers(extra);
  h.set("x-user-id", env.demoUserId);
  return h;
}

async function parseErrorBody(res: Response): Promise<ApiError> {
  let code = `HTTP_${res.status}`;
  let message = res.statusText || "Request failed";
  let details: Record<string, unknown> | undefined;
  try {
    const body = (await res.json()) as Partial<ApiErrorBody>;
    if (body?.error) {
      code = body.error.code ?? code;
      message = body.error.message ?? message;
      details = body.error.details;
    }
  } catch {
    // non-JSON body — fine, keep defaults.
  }
  return new ApiError({ code, message, status: res.status, details });
}

export async function uploadImages(
  files: File[],
): Promise<UploadBatchResponse> {
  const form = new FormData();
  for (const f of files) form.append("images", f, f.name);

  const res = await fetch(`${env.apiUrl}/api/images`, {
    method: "POST",
    headers: authHeaders(), // don't set content-type; browser fills boundary
    body: form,
  });

  if (!res.ok) throw await parseErrorBody(res);
  return (await res.json()) as UploadBatchResponse;
}

export interface ListOpts {
  status?: ImageStatus;
  cursor?: string;
  limit?: number;
}

export async function listImages(
  opts: ListOpts = {},
): Promise<ListImagesResponse> {
  const qs = new URLSearchParams();
  if (opts.status) qs.set("status", opts.status);
  if (opts.cursor) qs.set("cursor", opts.cursor);
  if (opts.limit) qs.set("limit", String(opts.limit));

  const url = `${env.apiUrl}/api/images${qs.size ? `?${qs}` : ""}`;
  const res = await fetch(url, { headers: authHeaders(), cache: "no-store" });
  if (!res.ok) throw await parseErrorBody(res);
  return (await res.json()) as ListImagesResponse;
}

export async function getImage(id: string): Promise<ImageView> {
  const res = await fetch(`${env.apiUrl}/api/images/${id}`, {
    headers: authHeaders(),
    cache: "no-store",
  });
  if (!res.ok) throw await parseErrorBody(res);
  return (await res.json()) as ImageView;
}

export async function reprocessImage(id: string): Promise<ImageView> {
  const res = await fetch(`${env.apiUrl}/api/images/${id}/reprocess`, {
    method: "POST",
    headers: authHeaders(),
  });
  if (!res.ok) throw await parseErrorBody(res);
  return (await res.json()) as ImageView;
}

export async function deleteImage(id: string): Promise<void> {
  const res = await fetch(`${env.apiUrl}/api/images/${id}`, {
    method: "DELETE",
    headers: authHeaders(),
  });
  if (!res.ok && res.status !== 404) throw await parseErrorBody(res);
}

export function eventsUrl(): string {
  return `${env.apiUrl}/api/images/events`;
}
