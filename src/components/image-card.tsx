"use client";

import { useEffect, useState } from "react";
import { Images, RotateCcw, Trash2 } from "lucide-react";
import { toast } from "sonner";
import type { ImageItem } from "@/store/images";
import { isInFlight } from "@/store/images";
import { reprocessImage } from "@/lib/api";
import { isHeic } from "@/lib/validation";
import { cn } from "@/lib/utils";
import { StatusBadge } from "./status-badge";
import { RejectionReasons } from "./rejection-reasons";
import { VariantDialog } from "./variant-dialog";

interface Props {
  item: ImageItem;
  onDelete: (clientId: string) => void;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

// heic2any is ~700 KB. Lazy-load so it never enters the initial bundle.
async function convertHeicToPreview(file: File): Promise<string | null> {
  try {
    const mod = (await import("heic2any")).default;
    const out = (await mod({
      blob: file,
      toType: "image/jpeg",
      quality: 0.6,
    })) as Blob | Blob[];
    const blob = Array.isArray(out) ? out[0] : out;
    return URL.createObjectURL(blob);
  } catch (err) {
    console.warn("[heic2any] preview conversion failed", err);
    return null;
  }
}

export function ImageCard({ item, onDelete }: Props) {
  const isRejected = item.status === "REJECTED" || item.status === "FAILED";
  const isFailed = item.status === "FAILED";
  const isCompleted = item.status === "COMPLETED";
  const inFlight = isInFlight(item.status);

  const variants = item.serverMeta?.variants ?? [];
  const compression = item.serverMeta?.compression ?? null;
  const processingError = item.serverMeta?.processingError ?? null;

  const [reprocessing, setReprocessing] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);

  const canPreview = isCompleted && variants.length > 0;

  // Prefer the generated web variant for preview once available; otherwise the
  // server JPEG, then the HEIC shim / local blob.
  const webVariant =
    variants.find((v) => v.type === "WEB") ??
    variants.find((v) => v.type === "THUMBNAIL");
  const serverMime = item.serverMeta?.mimeType?.toLowerCase() ?? "";
  const serverIsHeic =
    serverMime === "image/heic" || serverMime === "image/heif";
  const serverImg =
    webVariant?.url ??
    item.serverMeta?.displayUrl ??
    (item.serverMeta && !serverIsHeic ? item.serverMeta.originalUrl : null);

  const needsHeicShim = !serverImg && !!item.file && isHeic(item.file);
  const [heicPreview, setHeicPreview] = useState<string | null>(null);

  useEffect(() => {
    if (!needsHeicShim || !item.file) return;
    let url: string | null = null;
    let cancelled = false;
    (async () => {
      const out = await convertHeicToPreview(item.file as File);
      if (cancelled || !out) return;
      url = out;
      setHeicPreview(out);
    })();
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [needsHeicShim, item.file]);

  const previewSrc = serverImg ?? heicPreview ?? item.previewUrl ?? undefined;

  const handleReprocess = async () => {
    if (!item.serverId || reprocessing) return;
    setReprocessing(true);
    try {
      await reprocessImage(item.serverId);
      toast.success("Reprocessing started", {
        description: "Variants will be regenerated (no duplicates).",
      });
    } catch (err) {
      toast.error("Couldn't reprocess", {
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setReprocessing(false);
    }
  };

  return (
    <div
      className={cn(
        "group relative flex flex-col overflow-hidden rounded-xl border bg-white shadow-sm transition hover:shadow-md",
        isRejected && "border-rose-200 ring-1 ring-rose-100",
        isCompleted && "border-emerald-100",
        !isRejected && !isCompleted && "border-gray-200",
      )}
    >
      <div
        className={cn(
          "relative aspect-square w-full overflow-hidden",
          inFlight ? "bg-gradient-to-br from-gray-50 to-gray-100" : "bg-gray-50",
          canPreview && "cursor-pointer",
        )}
        {...(canPreview
          ? {
              role: "button" as const,
              tabIndex: 0,
              "aria-label": `Preview sizes for ${item.originalName}`,
              onClick: () => setPreviewOpen(true),
              onKeyDown: (e: React.KeyboardEvent) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  setPreviewOpen(true);
                }
              },
            }
          : {})}
      >
        {previewSrc ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={previewSrc}
            alt={item.originalName}
            className={cn(
              "h-full w-full object-cover transition",
              inFlight && "opacity-80",
              canPreview && "group-hover:scale-[1.03]",
            )}
            draggable={false}
          />
        ) : needsHeicShim ? (
          <Placeholder text="Decoding HEIC…" />
        ) : (
          <Placeholder text="No preview" />
        )}

        {/* Hover hint for completed cards */}
        {canPreview ? (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-gray-900/0 opacity-0 transition group-hover:bg-gray-900/40 group-hover:opacity-100">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/95 px-3 py-1 text-xs font-semibold text-gray-800 shadow">
              <Images className="h-3.5 w-3.5" aria-hidden="true" />
              Preview sizes
            </span>
          </div>
        ) : null}

        {/* Status badge — always visible, top-left */}
        <div className="absolute left-2 top-2">
          <StatusBadge status={item.status} />
        </div>

        {/* Delete: always visible at low opacity, full on hover/focus. Hidden
            entirely for in-flight items since deletion isn't valid then. */}
        {!inFlight ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onDelete(item.clientId);
            }}
            className="absolute right-2 top-2 z-10 inline-flex h-7 w-7 items-center justify-center rounded-full bg-white/95 text-gray-700 shadow ring-1 ring-gray-200 opacity-60 transition hover:bg-white hover:text-rose-600 hover:opacity-100 focus:opacity-100 focus:outline-none focus:ring-2 focus:ring-rose-400 group-hover:opacity-100"
            aria-label={`Delete ${item.originalName}`}
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        ) : null}

        {/* Subtle progress shimmer while in-flight */}
        {inFlight ? (
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-0.5 overflow-hidden">
            <div className="h-full w-1/3 animate-[shimmer_1.6s_linear_infinite] bg-gradient-to-r from-transparent via-violet-400 to-transparent" />
          </div>
        ) : null}
      </div>

      <div className="flex flex-1 flex-col gap-2 p-3">
        <div className="flex items-start justify-between gap-2">
          <div
            className="truncate text-sm font-medium text-gray-900"
            title={item.originalName}
          >
            {item.originalName}
          </div>
          {compression ? (
            <span
              className="shrink-0 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold tabular-nums text-emerald-700 ring-1 ring-inset ring-emerald-200"
              title={`Compressed to ${formatBytes(compression.compressedBytes)} (ratio ${compression.ratio})`}
            >
              −{compression.savedPct}%
            </span>
          ) : null}
        </div>

        {isRejected && item.rejectionReasons?.length ? (
          <RejectionReasons reasons={item.rejectionReasons} />
        ) : null}

        {isFailed && processingError ? (
          <p className="text-xs text-rose-800/90">{processingError}</p>
        ) : null}

        {canPreview ? (
          <button
            type="button"
            onClick={() => setPreviewOpen(true)}
            className="inline-flex items-center justify-center gap-1.5 rounded-md border border-violet-200 bg-violet-50 px-2 py-1.5 text-[11px] font-semibold text-violet-700 transition hover:border-violet-300 hover:bg-violet-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-400"
          >
            <Images className="h-3.5 w-3.5" aria-hidden="true" />
            Preview &amp; download ({variants.length} sizes)
          </button>
        ) : null}

        {(isCompleted || isFailed) && item.serverId ? (
          <button
            type="button"
            onClick={handleReprocess}
            disabled={reprocessing}
            className="mt-auto inline-flex items-center justify-center gap-1.5 rounded-md border border-gray-200 bg-white px-2 py-1 text-[11px] font-medium text-gray-700 transition hover:border-violet-300 hover:bg-violet-50 hover:text-violet-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 disabled:cursor-not-allowed disabled:opacity-50"
            title="Re-run the media pipeline. Idempotent — regenerates the same 3 variants."
          >
            <RotateCcw
              className={cn("h-3 w-3", reprocessing && "animate-spin")}
              aria-hidden="true"
            />
            {reprocessing ? "Reprocessing…" : "Reprocess"}
          </button>
        ) : null}
      </div>

      {canPreview ? (
        <VariantDialog
          open={previewOpen}
          onClose={() => setPreviewOpen(false)}
          originalName={item.originalName}
          variants={variants}
          compression={compression}
        />
      ) : null}
    </div>
  );
}

function Placeholder({ text }: { text: string }) {
  return (
    <div className="flex h-full w-full items-center justify-center text-xs text-gray-400">
      {text}
    </div>
  );
}
