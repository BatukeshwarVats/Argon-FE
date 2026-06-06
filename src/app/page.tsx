"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { ImageOff, RotateCcw } from "lucide-react";
import { Dropzone } from "@/components/dropzone";
import { HistoryPanel } from "@/components/history-panel";
import { ImageGrid } from "@/components/image-grid";
import { Sidebar, type FilterKey, type ViewKey } from "@/components/sidebar";
import { ApiError, listImages, uploadImages } from "@/lib/api";
import { openImageEvents } from "@/lib/sse";
import { copyFor } from "@/lib/rejection-copy";
import { isHeic, validateFile } from "@/lib/validation";
import {
  bucketFor,
  useImagesStore,
  type ImageItem,
} from "@/store/images";
import { useHistoryStore } from "@/store/history";
import type { RejectionCode, RejectionReason } from "@/lib/types";

export default function HomePage() {
  const items = useImagesStore((s) => s.items);
  const hydrating = useImagesStore((s) => s.hydrating);
  const hydrated = useImagesStore((s) => s.hydrated);
  const sseStatus = useImagesStore((s) => s.sseStatus);
  const clearing = useImagesStore((s) => s.clearing);

  const addLocal = useImagesStore((s) => s.addLocal);
  const addLocalRejected = useImagesStore((s) => s.addLocalRejected);
  const markUploading = useImagesStore((s) => s.markUploading);
  const attachServer = useImagesStore((s) => s.attachServer);
  const addServer = useImagesStore((s) => s.addServer);
  const applyServerEvent = useImagesStore((s) => s.applyServerEvent);
  const remove = useImagesStore((s) => s.remove);
  const clearAll = useImagesStore((s) => s.clearAll);
  const setHydrating = useImagesStore((s) => s.setHydrating);
  const setHydrated = useImagesStore((s) => s.setHydrated);
  const setSseStatus = useImagesStore((s) => s.setSseStatus);

  const historyEntries = useHistoryStore((s) => s.entries);
  const hydrateHistory = useHistoryStore((s) => s.hydrate);
  const clearHistory = useHistoryStore((s) => s.clear);

  const [view, setView] = useState<ViewKey>("all");

  // Load past-session history from localStorage as soon as we're on the client.
  useEffect(() => {
    hydrateHistory();
  }, [hydrateHistory]);

  // Hydrate server-side library.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      setHydrating(true);
      try {
        const res = await listImages({ limit: 24 });
        if (cancelled) return;
        for (const v of res.items) addServer(v);
      } catch (err) {
        if (!cancelled) {
          toast.error("Couldn't load existing images.", {
            description: err instanceof Error ? err.message : undefined,
          });
        }
      } finally {
        if (!cancelled) {
          setHydrating(false);
          setHydrated(true);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [addServer, setHydrating, setHydrated]);

  // SSE — one connection per page lifetime.
  useEffect(() => {
    const mgr = openImageEvents({
      onEvent: (ev) => applyServerEvent(ev),
      onStatusChange: (s) => setSseStatus(s),
      onErrorToast: () =>
        toast.error("Live updates disconnected. Reconnecting…"),
    });
    return () => mgr.close();
  }, [applyServerEvent, setSseStatus]);

  // Bucket once; derive counts and filtered list from the same pass.
  const grouped = useMemo(() => {
    const all = Object.values(items);
    const accepted: ImageItem[] = [];
    const rejected: ImageItem[] = [];
    const inFlight: ImageItem[] = [];
    for (const item of all) {
      const b = bucketFor(item);
      if (b === "accepted") accepted.push(item);
      else if (b === "rejected") rejected.push(item);
      else inFlight.push(item);
    }
    const byDateDesc = (a: ImageItem, b: ImageItem) =>
      b.createdAt.localeCompare(a.createdAt);
    accepted.sort(byDateDesc);
    rejected.sort(byDateDesc);
    inFlight.sort(byDateDesc);
    return { all: [...all].sort(byDateDesc), accepted, rejected, inFlight };
  }, [items]);

  const counts = {
    all: grouped.all.length,
    inFlight: grouped.inFlight.length,
    accepted: grouped.accepted.length,
    rejected: grouped.rejected.length,
    history: historyEntries.length,
  };

  const isLibraryView = view !== "history";
  const filterKey: FilterKey = isLibraryView ? (view as FilterKey) : "all";
  const visible = grouped[filterKey];

  const isUploadingNow = grouped.inFlight.some(
    (i) => i.status === "LOCAL" || i.status === "UPLOADING",
  );

  const handleFiles = useCallback(
    async (files: File[]) => {
      if (files.length === 0) return;
      const acceptedEntries: { file: File; previewUrl: string }[] = [];
      const rejectedEntries: {
        file: File;
        previewUrl: string;
        reasons: RejectionReason[];
      }[] = [];

      for (const file of files) {
        const result = validateFile(file);
        const previewUrl = isHeic(file) ? "" : URL.createObjectURL(file);

        if (result.ok) {
          acceptedEntries.push({ file, previewUrl });
        } else {
          rejectedEntries.push({
            file,
            previewUrl,
            reasons: [{ code: result.code, message: result.message }],
          });
          const copy = copyFor(result.code);
          toast.error(`${file.name}: ${copy.title}`, {
            description: copy.hint,
          });
        }
      }

      if (rejectedEntries.length > 0) addLocalRejected(rejectedEntries);
      if (acceptedEntries.length === 0) return;

      const clientIds = addLocal(acceptedEntries);
      const t = toast.loading(
        acceptedEntries.length === 1
          ? "Uploading 1 image…"
          : `Uploading ${acceptedEntries.length} images…`,
      );

      markUploading(clientIds);

      try {
        const res = await uploadImages(acceptedEntries.map((a) => a.file));
        const acceptedViews = res.accepted ?? [];
        for (let i = 0; i < clientIds.length; i++) {
          const v = acceptedViews[i];
          if (v) attachServer(clientIds[i], v);
        }

        if (res.rejected?.length) {
          for (const r of res.rejected) {
            toast.error(`${r.originalName}: ${copyFor(r.error.code).title}`, {
              description: r.error.message,
            });
            const match = Object.values(useImagesStore.getState().items).find(
              (it) =>
                it.originalName === r.originalName &&
                (it.status === "LOCAL" || it.status === "UPLOADING") &&
                !it.serverId,
            );
            if (match?.file) {
              addLocalRejected([
                {
                  file: match.file,
                  previewUrl: match.previewUrl ?? "",
                  reasons: [
                    {
                      code: r.error.code as RejectionCode,
                      message: r.error.message,
                    },
                  ],
                },
              ]);
              await useImagesStore.getState().remove(match.clientId);
            }
          }
        }

        toast.success("Upload sent", { id: t });
      } catch (err) {
        const msg =
          err instanceof ApiError
            ? `${err.code}: ${err.message}`
            : err instanceof Error
              ? err.message
              : "Upload failed";
        toast.error("Upload failed", { id: t, description: msg });
        for (const cid of clientIds) {
          const item = useImagesStore.getState().items[cid];
          if (item?.file) {
            addLocalRejected([
              {
                file: item.file,
                previewUrl: item.previewUrl ?? "",
                reasons: [{ code: "CORRUPT_FILE", message: msg }],
              },
            ]);
            await useImagesStore.getState().remove(item.clientId);
          }
        }
      }
    },
    [addLocal, addLocalRejected, markUploading, attachServer],
  );

  const handleDelete = useCallback(
    async (clientId: string) => {
      try {
        await remove(clientId);
        toast.success("Image deleted");
      } catch (err) {
        toast.error("Couldn't delete image", {
          description: err instanceof Error ? err.message : undefined,
        });
      }
    },
    [remove],
  );

  const handleReset = useCallback(() => {
    const count = counts.all;
    if (count === 0) return;
    toast.warning(
      `Delete all ${count} ${count === 1 ? "image" : "images"} from the server?`,
      {
        description: "History stays on this device.",
        duration: 8000,
        action: {
          label: "Delete all",
          onClick: async () => {
            const t = toast.loading("Resetting library…");
            try {
              const { deleted, failed } = await clearAll();
              if (failed > 0) {
                toast.warning(
                  `Reset finished with ${failed} failures (${deleted} removed).`,
                  { id: t },
                );
              } else {
                toast.success(
                  deleted === 0
                    ? "Library cleared."
                    : `Removed ${deleted} ${deleted === 1 ? "image" : "images"}.`,
                  { id: t },
                );
              }
            } catch (err) {
              toast.error("Reset failed", {
                id: t,
                description:
                  err instanceof Error ? err.message : undefined,
              });
            }
          },
        },
        cancel: { label: "Cancel", onClick: () => undefined },
      },
    );
  }, [counts.all, clearAll]);

  const handleClearHistory = useCallback(() => {
    if (historyEntries.length === 0) return;
    toast.warning(
      `Clear ${historyEntries.length} history ${historyEntries.length === 1 ? "record" : "records"}?`,
      {
        description: "This only affects this device. Server images are kept.",
        duration: 8000,
        action: {
          label: "Clear",
          onClick: () => {
            clearHistory();
            toast.success("History cleared.");
          },
        },
        cancel: { label: "Cancel", onClick: () => undefined },
      },
    );
  }, [historyEntries.length, clearHistory]);

  return (
    <div className="flex min-h-screen flex-col lg:flex-row">
      <Sidebar
        view={view}
        onChange={setView}
        counts={counts}
        sseStatus={sseStatus}
      />

      <main className="flex-1 px-4 py-6 sm:px-8 sm:py-10">
        <div className="mx-auto max-w-6xl space-y-6">
          <PageHeader
            view={view}
            counts={counts}
            onReset={handleReset}
            resetDisabled={counts.all === 0 || clearing}
          />

          {isLibraryView ? (
            <Dropzone onFiles={handleFiles} disabled={isUploadingNow} />
          ) : null}

          <div aria-live="polite" className="sr-only">
            {counts.inFlight > 0
              ? `${counts.inFlight} images in progress.`
              : `${counts.accepted} accepted, ${counts.rejected} rejected.`}
          </div>

          {view === "history" ? (
            <HistoryPanel
              entries={historyEntries}
              onClear={handleClearHistory}
            />
          ) : hydrating && counts.all === 0 ? (
            <SkeletonGrid />
          ) : counts.all === 0 && hydrated ? (
            <EmptyHero />
          ) : visible.length === 0 ? (
            <EmptyForFilter view={filterKey} />
          ) : (
            <ImageGrid items={visible} onDelete={handleDelete} />
          )}
        </div>
      </main>
    </div>
  );
}

interface HeaderProps {
  view: ViewKey;
  counts: { all: number; inFlight: number; accepted: number; rejected: number; history: number };
  onReset: () => void;
  resetDisabled: boolean;
}

function PageHeader({ view, counts, onReset, resetDisabled }: HeaderProps) {
  const titles: Record<ViewKey, { title: string; subtitle: string }> = {
    all: { title: "All images", subtitle: "Everything in your library." },
    inFlight: {
      title: "In progress",
      subtitle: "Uploading, validating, or being processed.",
    },
    accepted: {
      title: "Completed",
      subtitle: "Validated and processed — variants ready.",
    },
    rejected: { title: "Rejected", subtitle: "Photos that need another try." },
    history: {
      title: "History",
      subtitle: "Past uploads recorded on this device.",
    },
  };

  const { title, subtitle } = titles[view];
  const count = counts[view];
  const noun =
    view === "history" ? (count === 1 ? "record" : "records") : count === 1 ? "image" : "images";

  return (
    <header className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-gray-900">
          {title}
        </h1>
        <p className="text-sm text-gray-500">{subtitle}</p>
      </div>
      <div className="flex items-center gap-2">
        <span className="rounded-full bg-gray-100 px-3 py-1 text-xs font-medium tabular-nums text-gray-600">
          {count} {noun}
        </span>
        {view !== "history" ? (
          <button
            type="button"
            onClick={onReset}
            disabled={resetDisabled}
            className="inline-flex items-center gap-1.5 rounded-md border border-gray-200 bg-white px-2.5 py-1.5 text-xs font-medium text-gray-700 transition hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:border-gray-200 disabled:hover:bg-white disabled:hover:text-gray-700"
            title="Delete every image on the server. History on this device is kept."
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Reset library
          </button>
        ) : null}
      </div>
    </header>
  );
}

function EmptyHero() {
  return (
    <div className="rounded-2xl border border-dashed border-gray-200 bg-white/80 px-6 py-16 text-center">
      <div className="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-2xl bg-violet-50 text-violet-500">
        <ImageOff className="h-5 w-5" aria-hidden="true" />
      </div>
      <h2 className="text-base font-semibold text-gray-900">
        Your library is empty
      </h2>
      <p className="mx-auto mt-1 max-w-sm text-sm text-gray-500">
        Drop photos above to get started. We&apos;ll validate them and sort the
        results in real time.
      </p>
    </div>
  );
}

function EmptyForFilter({ view }: { view: FilterKey }) {
  const msg = {
    all: "Nothing here yet.",
    inFlight: "Nothing is processing right now.",
    accepted: "No completed photos yet — try uploading one.",
    rejected: "Nothing rejected. Nice.",
  }[view];
  return (
    <div className="rounded-xl border border-dashed border-gray-200 bg-white/70 px-6 py-12 text-center text-sm text-gray-500">
      {msg}
    </div>
  );
}

function SkeletonGrid() {
  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
      {Array.from({ length: 10 }).map((_, i) => (
        <div
          key={i}
          className="overflow-hidden rounded-xl border border-gray-200 bg-white"
        >
          <div className="aspect-square animate-pulse bg-gray-100" />
          <div className="p-3">
            <div className="h-3 w-3/4 animate-pulse rounded bg-gray-100" />
          </div>
        </div>
      ))}
    </div>
  );
}
