"use client";

import { create } from "zustand";
import { deleteImage, getImage } from "@/lib/api";
import type {
  ImageStatus,
  ImageStatusEvent,
  ImageView,
  RejectionReason,
} from "@/lib/types";
import {
  isTerminal,
  reasonsToCodes,
  useHistoryStore,
  type TerminalStatus,
} from "./history";

export type LocalStatus = "LOCAL" | "UPLOADING";
export type CombinedStatus = LocalStatus | ImageStatus;

export interface ImageItem {
  clientId: string;
  serverId?: string;
  file?: File;
  previewUrl?: string;
  status: CombinedStatus;
  rejectionReasons: RejectionReason[] | null;
  serverMeta?: ImageView;
  originalName: string;
  createdAt: string;
}

interface InternalState {
  items: Record<string, ImageItem>;
  // serverId → clientId for O(1) SSE lookups
  byServerId: Record<string, string>;
  sseStatus: "idle" | "open" | "error";
  hydrating: boolean;
  hydrated: boolean;
  clearing: boolean;
}

interface Actions {
  addLocal: (entries: Array<{ file: File; previewUrl: string }>) => string[];
  addLocalRejected: (
    entries: Array<{
      file: File;
      previewUrl: string;
      reasons: RejectionReason[];
    }>,
  ) => void;
  markUploading: (clientIds: string[]) => void;
  attachServer: (clientId: string, view: ImageView) => void;
  attachServerMeta: (serverId: string, view: ImageView) => void;
  addServer: (view: ImageView) => void;
  applyServerEvent: (ev: ImageStatusEvent) => void;
  setHydrating: (v: boolean) => void;
  setHydrated: (v: boolean) => void;
  setSseStatus: (s: InternalState["sseStatus"]) => void;
  remove: (clientId: string) => Promise<void>;
  clearAll: () => Promise<{ deleted: number; failed: number }>;
}

export type ImagesStore = InternalState & Actions;

let clientCounter = 0;
function nextClientId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  clientCounter += 1;
  return `cid_${Date.now()}_${clientCounter}`;
}

function mergeReasons(
  prev: RejectionReason[] | null,
  next: RejectionReason[] | null | undefined,
): RejectionReason[] | null {
  if (next && next.length > 0) return next;
  return prev ?? null;
}

// Centralised history write. Called from every code path that transitions an
// item into a terminal state — easier to maintain than scattering localStorage
// writes through the UI layer.
function recordToHistory(args: {
  key: string;
  originalName: string;
  status: TerminalStatus;
  reasons: RejectionReason[] | null | undefined;
  sizeBytes?: number;
  mimeType?: string;
  source: "server" | "fe";
}) {
  useHistoryStore.getState().record({
    key: args.key,
    originalName: args.originalName,
    status: args.status,
    rejectionCodes: reasonsToCodes(args.reasons),
    sizeBytes: args.sizeBytes,
    mimeType: args.mimeType,
    recordedAt: new Date().toISOString(),
    source: args.source,
  });
}

function revokeBlob(url?: string) {
  if (url?.startsWith("blob:")) {
    try {
      URL.revokeObjectURL(url);
    } catch {
      // ignore
    }
  }
}

export const useImagesStore = create<ImagesStore>((set, get) => ({
  items: {},
  byServerId: {},
  sseStatus: "idle",
  hydrating: false,
  hydrated: false,
  clearing: false,

  addLocal(entries) {
    const ids: string[] = [];
    set((s) => {
      const items = { ...s.items };
      const now = new Date().toISOString();
      for (const { file, previewUrl } of entries) {
        const clientId = nextClientId();
        ids.push(clientId);
        items[clientId] = {
          clientId,
          file,
          previewUrl,
          status: "LOCAL",
          rejectionReasons: null,
          originalName: file.name,
          createdAt: now,
        };
      }
      return { items };
    });
    return ids;
  },

  addLocalRejected(entries) {
    set((s) => {
      const items = { ...s.items };
      const now = new Date().toISOString();
      for (const { file, previewUrl, reasons } of entries) {
        const clientId = nextClientId();
        items[clientId] = {
          clientId,
          file,
          previewUrl,
          status: "REJECTED",
          rejectionReasons: reasons,
          originalName: file.name,
          createdAt: now,
        };
        recordToHistory({
          key: clientId,
          originalName: file.name,
          status: "REJECTED",
          reasons,
          sizeBytes: file.size,
          mimeType: file.type,
          source: "fe",
        });
      }
      return { items };
    });
  },

  markUploading(clientIds) {
    set((s) => {
      const items = { ...s.items };
      for (const id of clientIds) {
        const cur = items[id];
        if (cur) items[id] = { ...cur, status: "UPLOADING" };
      }
      return { items };
    });
  },

  attachServer(clientId, view) {
    set((s) => {
      const cur = s.items[clientId];
      if (!cur) return s;
      const items = { ...s.items };
      items[clientId] = {
        ...cur,
        serverId: view.id,
        status: view.status,
        rejectionReasons: view.rejectionReasons ?? null,
        serverMeta: view,
        originalName: view.originalName ?? cur.originalName,
        createdAt: view.createdAt ?? cur.createdAt,
      };
      return {
        items,
        byServerId: { ...s.byServerId, [view.id]: clientId },
      };
    });
    if (isTerminal(view.status)) {
      recordToHistory({
        key: view.id,
        originalName: view.originalName,
        status: view.status,
        reasons: view.rejectionReasons,
        sizeBytes: view.sizeBytes,
        mimeType: view.mimeType,
        source: "server",
      });
    }
  },

  addServer(view) {
    set((s) => {
      const existingCid = s.byServerId[view.id];
      if (existingCid && s.items[existingCid]) return s;
      const clientId = nextClientId();
      const items = { ...s.items };
      items[clientId] = {
        clientId,
        serverId: view.id,
        previewUrl: view.displayUrl ?? view.originalUrl,
        status: view.status,
        rejectionReasons: view.rejectionReasons ?? null,
        serverMeta: view,
        originalName: view.originalName,
        createdAt: view.createdAt,
      };
      return {
        items,
        byServerId: { ...s.byServerId, [view.id]: clientId },
      };
    });
    if (isTerminal(view.status)) {
      recordToHistory({
        key: view.id,
        originalName: view.originalName,
        status: view.status,
        reasons: view.rejectionReasons,
        sizeBytes: view.sizeBytes,
        mimeType: view.mimeType,
        source: "server",
      });
    }
  },

  applyServerEvent(ev) {
    let snapshot: ImageItem | undefined;
    set((s) => {
      const clientId = s.byServerId[ev.imageId];
      if (!clientId) return s;
      const cur = s.items[clientId];
      if (!cur) return s;
      const items = { ...s.items };
      const updated: ImageItem = {
        ...cur,
        status: ev.status,
        rejectionReasons: mergeReasons(cur.rejectionReasons, ev.rejectionReasons),
      };
      items[clientId] = updated;
      snapshot = updated;
      return { items };
    });

    // On COMPLETED the variants + compression accounting only exist server-side,
    // so refresh the full view to pull them in (the SSE event carries status
    // only, to stay light and cross-process). Best-effort.
    if (ev.status === "COMPLETED") {
      getImage(ev.imageId)
        .then((view) => get().attachServerMeta(ev.imageId, view))
        .catch(() => {
          /* non-fatal — card just won't show variants until next list refresh */
        });
    }

    if (snapshot && isTerminal(ev.status)) {
      recordToHistory({
        key: ev.imageId,
        originalName: snapshot.originalName,
        status: ev.status,
        reasons: snapshot.rejectionReasons,
        sizeBytes: snapshot.serverMeta?.sizeBytes,
        mimeType: snapshot.serverMeta?.mimeType,
        source: "server",
      });
    }
  },

  attachServerMeta(serverId, view) {
    set((s) => {
      const clientId = s.byServerId[serverId];
      if (!clientId) return s;
      const cur = s.items[clientId];
      if (!cur) return s;
      const items = { ...s.items };
      items[clientId] = {
        ...cur,
        status: view.status,
        serverMeta: view,
        rejectionReasons: mergeReasons(cur.rejectionReasons, view.rejectionReasons),
      };
      return { items };
    });
  },

  setHydrating(v) {
    set({ hydrating: v });
  },
  setHydrated(v) {
    set({ hydrated: v });
  },
  setSseStatus(sseStatus) {
    set({ sseStatus });
  },

  async remove(clientId) {
    const item = get().items[clientId];
    if (!item) return;

    set((s) => {
      const items = { ...s.items };
      const byServerId = { ...s.byServerId };
      delete items[clientId];
      if (item.serverId) delete byServerId[item.serverId];
      return { items, byServerId };
    });
    revokeBlob(item.previewUrl);

    if (!item.serverId) return;
    try {
      await deleteImage(item.serverId);
    } catch (err) {
      // Re-add on failure so the UI stays truthful.
      set((s) => ({
        items: { ...s.items, [clientId]: item },
        byServerId: item.serverId
          ? { ...s.byServerId, [item.serverId]: clientId }
          : s.byServerId,
      }));
      throw err;
    }
  },

  async clearAll() {
    if (get().clearing) return { deleted: 0, failed: 0 };
    set({ clearing: true });
    try {
      const snapshot = Object.values(get().items);
      const serverIds = snapshot
        .map((i) => i.serverId)
        .filter((x): x is string => !!x);

      // Optimistically clear local state first — the user already confirmed.
      // Any server failures get surfaced as a count in the result.
      for (const item of snapshot) revokeBlob(item.previewUrl);
      set({ items: {}, byServerId: {} });

      const results = await Promise.allSettled(
        serverIds.map((id) => deleteImage(id)),
      );
      const failed = results.filter((r) => r.status === "rejected").length;
      return { deleted: serverIds.length - failed, failed };
    } finally {
      set({ clearing: false });
    }
  },
}));

// --- Selectors (kept outside the store so they aren't re-created per call) ---

export type Bucket = "accepted" | "rejected" | "inFlight";

export function bucketFor(item: ImageItem): Bucket {
  // COMPLETED = fully processed (validated + variants generated) → the "done"
  // bucket. ACCEPTED and the PROCESSING_* stages are still in-flight.
  if (item.status === "COMPLETED") return "accepted";
  if (item.status === "REJECTED" || item.status === "FAILED") return "rejected";
  return "inFlight";
}

const IN_FLIGHT: ReadonlySet<CombinedStatus> = new Set<CombinedStatus>([
  "LOCAL",
  "UPLOADING",
  "PENDING",
  "PROCESSING",
  "ACCEPTED",
  "PROCESSING_CONVERT",
  "PROCESSING_COMPRESS",
  "PROCESSING_VARIANTS",
]);

export function isInFlight(status: CombinedStatus): boolean {
  return IN_FLIGHT.has(status);
}
