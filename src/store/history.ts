"use client";

import { create } from "zustand";
import type { ImageStatus, RejectionReason } from "@/lib/types";

// Past uploads, persisted in localStorage so they survive page refresh AND
// the "Reset library" action (which only nukes server state). Pure
// client-side — no backend changes required.

const STORAGE_KEY = "argon:history:v1";
const MAX_ENTRIES = 200;

// A pipeline run is "done" when it COMPLETED (success), REJECTED (validation),
// or FAILED (error). ACCEPTED is no longer terminal — it's the hand-off point
// into the media pipeline.
export type TerminalStatus = Extract<
  ImageStatus,
  "COMPLETED" | "REJECTED" | "FAILED"
>;

export interface HistoryEntry {
  // Stable key — serverId when available, clientId for FE-rejected items
  // (those never reach the server).
  key: string;
  originalName: string;
  status: TerminalStatus;
  rejectionCodes: string[];
  sizeBytes?: number;
  mimeType?: string;
  recordedAt: string; // ISO timestamp
  source: "server" | "fe";
}

interface HistoryStore {
  entries: HistoryEntry[];
  hydrated: boolean;
  hydrate(): void;
  record(entry: HistoryEntry): void;
  clear(): void;
}

function loadFromStorage(): HistoryEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as HistoryEntry[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveToStorage(entries: HistoryEntry[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
  } catch {
    // localStorage can be full or disabled (Safari private mode).
    // Ignore — history is best-effort.
  }
}

export const useHistoryStore = create<HistoryStore>((set, get) => ({
  entries: [],
  hydrated: false,

  hydrate() {
    if (get().hydrated) return;
    set({ entries: loadFromStorage(), hydrated: true });
  },

  record(entry) {
    set((s) => {
      // Upsert by key — replace existing entry rather than duplicate. New
      // versions float to the front.
      const without = s.entries.filter((e) => e.key !== entry.key);
      const next = [entry, ...without].slice(0, MAX_ENTRIES);
      saveToStorage(next);
      return { entries: next };
    });
  },

  clear() {
    saveToStorage([]);
    set({ entries: [] });
  },
}));

export function isTerminal(status: ImageStatus): status is TerminalStatus {
  return status === "COMPLETED" || status === "REJECTED" || status === "FAILED";
}

export function reasonsToCodes(
  reasons: RejectionReason[] | null | undefined,
): string[] {
  if (!reasons) return [];
  return reasons.map((r) => r.code);
}
