"use client";

import { useEffect, useState } from "react";
import { Download, ExternalLink, X } from "lucide-react";
import { toast } from "sonner";
import type { CompressionInfo, VariantType, VariantView } from "@/lib/types";
import { downloadUrl } from "@/lib/download";
import { cn } from "@/lib/utils";

interface Props {
  open: boolean;
  onClose: () => void;
  originalName: string;
  variants: VariantView[];
  compression?: CompressionInfo | null;
}

const ORDER: VariantType[] = ["THUMBNAIL", "WEB", "FULL"];

const META: Record<VariantType, { label: string; blurb: string }> = {
  THUMBNAIL: { label: "Thumbnail", blurb: "Grid & avatars" },
  WEB: { label: "Web", blurb: "In-app display" },
  FULL: { label: "Full", blurb: "Downloads & zoom" },
};

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function baseName(name: string): string {
  return name.replace(/\.[^.]+$/, "");
}

export function VariantDialog({
  open,
  onClose,
  originalName,
  variants,
  compression,
}: Props) {
  // Close on Escape; lock body scroll while open.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [open, onClose]);

  if (!open) return null;

  const sorted = [...variants].sort(
    (a, b) => ORDER.indexOf(a.type) - ORDER.indexOf(b.type),
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={`Variants for ${originalName}`}
    >
      {/* Backdrop */}
      <button
        type="button"
        aria-label="Close preview"
        onClick={onClose}
        className="absolute inset-0 bg-gray-900/60 backdrop-blur-sm"
      />

      {/* Panel */}
      <div className="relative z-10 flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
        <header className="flex items-center justify-between gap-3 border-b border-gray-100 px-5 py-4">
          <div className="min-w-0">
            <h2
              className="truncate text-base font-semibold text-gray-900"
              title={originalName}
            >
              {originalName}
            </h2>
            <p className="text-xs text-gray-500">
              {sorted.length} generated sizes
              {compression
                ? ` · compressed −${compression.savedPct}% (${formatBytes(compression.compressedBytes)})`
                : ""}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-gray-500 transition hover:bg-gray-100 hover:text-gray-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-400"
            aria-label="Close"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </header>

        <div className="grid gap-4 overflow-y-auto p-5 sm:grid-cols-3">
          {sorted.map((v) => (
            <VariantPanel
              key={v.type}
              variant={v}
              fileName={`${baseName(originalName)}-${v.type.toLowerCase()}.jpg`}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

function VariantPanel({
  variant,
  fileName,
}: {
  variant: VariantView;
  fileName: string;
}) {
  const [downloading, setDownloading] = useState(false);
  const m = META[variant.type];

  const handleDownload = async () => {
    setDownloading(true);
    try {
      await downloadUrl(variant.url, fileName);
    } catch {
      toast.error("Couldn't download", { description: "Opening in a new tab." });
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="flex flex-col overflow-hidden rounded-xl border border-gray-200 bg-gray-50/60">
      <div className="flex aspect-square items-center justify-center overflow-hidden bg-[repeating-conic-gradient(#f3f4f6_0%_25%,#ffffff_0%_50%)] bg-[length:16px_16px]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={variant.url}
          alt={`${m.label} variant`}
          className="max-h-full max-w-full object-contain"
          draggable={false}
        />
      </div>

      <div className="flex flex-1 flex-col gap-2 p-3">
        <div className="flex items-center justify-between">
          <span className="text-sm font-semibold text-gray-900">{m.label}</span>
          <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-medium tabular-nums text-gray-600 ring-1 ring-inset ring-gray-200">
            {formatBytes(variant.sizeBytes)}
          </span>
        </div>
        <p className="text-[11px] text-gray-500">
          {variant.width}×{variant.height} px · {m.blurb}
        </p>

        <div className="mt-auto flex items-center gap-2 pt-1">
          <button
            type="button"
            onClick={handleDownload}
            disabled={downloading}
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-md bg-violet-600 px-2 py-1.5 text-[11px] font-semibold text-white transition hover:bg-violet-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 disabled:opacity-60"
          >
            <Download
              className={cn("h-3.5 w-3.5", downloading && "animate-pulse")}
              aria-hidden="true"
            />
            {downloading ? "Saving…" : "Download"}
          </button>
          <a
            href={variant.url}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center justify-center gap-1 rounded-md border border-gray-200 bg-white px-2 py-1.5 text-[11px] font-medium text-gray-700 transition hover:border-violet-300 hover:text-violet-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-400"
            title="Open in a new tab"
          >
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            Open
          </a>
        </div>
      </div>
    </div>
  );
}
