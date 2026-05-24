"use client";

import { useMemo } from "react";
import { History, Trash2 } from "lucide-react";
import type { HistoryEntry } from "@/store/history";
import { copyFor } from "@/lib/rejection-copy";
import { StatusBadge } from "./status-badge";
import { cn } from "@/lib/utils";

interface Props {
  entries: HistoryEntry[];
  onClear: () => void;
}

// Groups recent entries by day for scannability. Older days collapse into
// "Earlier" so the list doesn't grow unboundedly tall.
export function HistoryPanel({ entries, onClear }: Props) {
  const groups = useMemo(() => groupByDay(entries), [entries]);

  if (entries.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-gray-200 bg-white/80 px-6 py-16 text-center">
        <div className="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-2xl bg-gray-100 text-gray-400">
          <History className="h-5 w-5" aria-hidden="true" />
        </div>
        <h2 className="text-base font-semibold text-gray-900">
          No history yet
        </h2>
        <p className="mx-auto mt-1 max-w-sm text-sm text-gray-500">
          Every finished upload gets a row here. Reset the library or come back
          tomorrow — this list stays around.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <p className="text-sm text-gray-500">
          {entries.length} {entries.length === 1 ? "record" : "records"} ·
          stored on this device.
        </p>
        <button
          type="button"
          onClick={onClear}
          className="inline-flex items-center gap-1.5 rounded-md border border-gray-200 bg-white px-2.5 py-1.5 text-xs font-medium text-gray-700 transition hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
        >
          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          Clear history
        </button>
      </div>

      <div className="space-y-6">
        {groups.map(({ label, entries: group }) => (
          <section key={label}>
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-gray-400">
              {label}
            </h3>
            <ul className="overflow-hidden rounded-xl border border-gray-200 bg-white">
              {group.map((e, idx) => (
                <li
                  key={e.key}
                  className={cn(
                    "flex flex-wrap items-center gap-3 px-4 py-3 text-sm",
                    idx > 0 && "border-t border-gray-100",
                  )}
                >
                  <StatusBadge status={e.status} />
                  <span
                    className="min-w-0 flex-1 truncate font-medium text-gray-900"
                    title={e.originalName}
                  >
                    {e.originalName}
                  </span>
                  {e.rejectionCodes.length > 0 ? (
                    <span className="hidden text-xs text-rose-700 sm:inline-flex sm:flex-wrap sm:gap-1.5">
                      {e.rejectionCodes.map((c) => (
                        <span
                          key={c}
                          className="rounded-full bg-rose-50 px-2 py-0.5 ring-1 ring-inset ring-rose-200"
                        >
                          {copyFor(c).title}
                        </span>
                      ))}
                    </span>
                  ) : null}
                  <span className="shrink-0 text-xs tabular-nums text-gray-400">
                    {formatRelative(e.recordedAt)}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}

interface DayGroup {
  label: string;
  entries: HistoryEntry[];
}

function groupByDay(entries: HistoryEntry[]): DayGroup[] {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);

  const todayMs = today.getTime();
  const yesterdayMs = yesterday.getTime();

  const groups = new Map<string, HistoryEntry[]>();

  for (const e of entries) {
    const d = new Date(e.recordedAt);
    d.setHours(0, 0, 0, 0);
    const ms = d.getTime();
    let label: string;
    if (ms === todayMs) label = "Today";
    else if (ms === yesterdayMs) label = "Yesterday";
    else if (todayMs - ms < 7 * 24 * 60 * 60 * 1000) {
      label = d.toLocaleDateString(undefined, { weekday: "long" });
    } else {
      label = d.toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
        year:
          d.getFullYear() === new Date().getFullYear() ? undefined : "numeric",
      });
    }
    if (!groups.has(label)) groups.set(label, []);
    groups.get(label)!.push(e);
  }

  return Array.from(groups.entries()).map(([label, entries]) => ({
    label,
    entries,
  }));
}

function formatRelative(iso: string): string {
  const then = new Date(iso).getTime();
  const diff = Date.now() - then;
  if (diff < 60_000) return "just now";
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)}m ago`;
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)}h ago`;
  return new Date(iso).toLocaleTimeString(undefined, {
    hour: "numeric",
    minute: "2-digit",
  });
}
