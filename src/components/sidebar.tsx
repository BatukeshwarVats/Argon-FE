"use client";

import {
  CheckCircle2,
  History,
  Images,
  Loader2,
  Sparkles,
  XCircle,
  Zap,
} from "lucide-react";
import type { ComponentType, SVGProps } from "react";
import { cn } from "@/lib/utils";

export type FilterKey = "all" | "inFlight" | "accepted" | "rejected";
export type ViewKey = FilterKey | "history";

type IconCmp = ComponentType<SVGProps<SVGSVGElement>>;

interface NavDef {
  key: ViewKey;
  label: string;
  Icon: IconCmp;
  activeClass: string;
  countClass: string;
}

const FILTERS: NavDef[] = [
  {
    key: "all",
    label: "All",
    Icon: Images,
    activeClass: "bg-violet-50 text-violet-700 ring-violet-200",
    countClass: "bg-violet-100 text-violet-700",
  },
  {
    key: "inFlight",
    label: "In progress",
    Icon: Loader2,
    activeClass: "bg-amber-50 text-amber-800 ring-amber-200",
    countClass: "bg-amber-100 text-amber-800",
  },
  {
    key: "accepted",
    label: "Completed",
    Icon: CheckCircle2,
    activeClass: "bg-emerald-50 text-emerald-800 ring-emerald-200",
    countClass: "bg-emerald-100 text-emerald-800",
  },
  {
    key: "rejected",
    label: "Rejected",
    Icon: XCircle,
    activeClass: "bg-rose-50 text-rose-800 ring-rose-200",
    countClass: "bg-rose-100 text-rose-800",
  },
];

const HISTORY: NavDef = {
  key: "history",
  label: "History",
  Icon: History,
  activeClass: "bg-slate-100 text-slate-800 ring-slate-300",
  countClass: "bg-slate-200 text-slate-700",
};

export interface Counts {
  all: number;
  inFlight: number;
  accepted: number;
  rejected: number;
  history: number;
}

interface Props {
  view: ViewKey;
  onChange: (v: ViewKey) => void;
  counts: Counts;
  sseStatus: "idle" | "open" | "error";
}

export function Sidebar({ view, onChange, counts, sseStatus }: Props) {
  return (
    <aside className="lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-72 lg:flex-col lg:border-r lg:border-gray-200 lg:bg-white">
      {/* Desktop sidebar */}
      <div className="hidden lg:flex lg:flex-1 lg:flex-col lg:px-5 lg:py-6">
        <Brand />

        <SectionLabel>Library</SectionLabel>
        <nav className="space-y-1" aria-label="Filter library">
          {FILTERS.map((f) => (
            <NavButton
              key={f.key}
              def={f}
              active={view === f.key}
              count={counts[f.key]}
              onClick={() => onChange(f.key)}
            />
          ))}
        </nav>

        <SectionLabel>Activity</SectionLabel>
        <nav className="space-y-1" aria-label="Activity">
          <NavButton
            def={HISTORY}
            active={view === "history"}
            count={counts.history}
            onClick={() => onChange("history")}
          />
        </nav>

        <div className="mt-auto space-y-4 pt-6">
          <ConnectionPill status={sseStatus} />
          <Tips />
        </div>
      </div>

      {/* Mobile top bar */}
      <div className="border-b border-gray-200 bg-white px-4 py-3 lg:hidden">
        <div className="mb-3 flex items-center justify-between">
          <Brand compact />
          <ConnectionPill status={sseStatus} compact />
        </div>
        <div
          className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1"
          role="tablist"
          aria-label="Switch view"
        >
          {[...FILTERS, HISTORY].map((f) => (
            <NavChip
              key={f.key}
              def={f}
              active={view === f.key}
              count={counts[f.key]}
              onClick={() => onChange(f.key)}
            />
          ))}
        </div>
      </div>
    </aside>
  );
}

function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-2">
      <div className="grid h-8 w-8 place-items-center rounded-lg bg-gradient-to-br from-violet-500 to-indigo-500 text-white shadow-sm">
        <Sparkles className="h-4 w-4" aria-hidden="true" />
      </div>
      <div className="leading-tight">
        <div className="text-sm font-semibold tracking-tight text-gray-900">
          Aragon
        </div>
        {compact ? null : (
          <div className="text-[11px] uppercase tracking-wider text-gray-400">
            Image uploader
          </div>
        )}
      </div>
    </div>
  );
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <div className="mb-2 mt-6 px-3 text-[11px] font-semibold uppercase tracking-wider text-gray-400">
      {children}
    </div>
  );
}

interface NavButtonProps {
  def: NavDef;
  active: boolean;
  count: number;
  onClick: () => void;
}

function NavButton({ def, active, count, onClick }: NavButtonProps) {
  const Icon = def.Icon;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "group flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-400",
        active
          ? `ring-1 ring-inset ${def.activeClass}`
          : "text-gray-600 hover:bg-gray-50 hover:text-gray-900",
      )}
    >
      <Icon
        className={cn(
          "h-4 w-4",
          active ? "" : "text-gray-400 group-hover:text-gray-600",
        )}
        aria-hidden="true"
      />
      <span className="flex-1 text-left">{def.label}</span>
      <span
        className={cn(
          "min-w-[1.5rem] rounded-full px-1.5 py-0.5 text-center text-[11px] font-semibold tabular-nums",
          active ? def.countClass : "bg-gray-100 text-gray-600",
        )}
      >
        {count}
      </span>
    </button>
  );
}

function NavChip({ def, active, count, onClick }: NavButtonProps) {
  const Icon = def.Icon;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium ring-1 ring-inset transition",
        active
          ? def.activeClass
          : "bg-white text-gray-600 ring-gray-200 hover:bg-gray-50",
      )}
    >
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      <span>{def.label}</span>
      <span
        className={cn(
          "rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums",
          active ? def.countClass : "bg-gray-100 text-gray-600",
        )}
      >
        {count}
      </span>
    </button>
  );
}

function ConnectionPill({
  status,
  compact = false,
}: {
  status: "idle" | "open" | "error";
  compact?: boolean;
}) {
  const map = {
    idle: {
      label: "Connecting",
      dot: "bg-gray-400 animate-pulse",
      text: "text-gray-600",
      bg: "bg-gray-50 ring-gray-200",
    },
    open: {
      label: "Live updates",
      dot: "bg-emerald-500",
      text: "text-emerald-700",
      bg: "bg-emerald-50 ring-emerald-200",
    },
    error: {
      label: "Reconnecting",
      dot: "bg-rose-500 animate-pulse",
      text: "text-rose-700",
      bg: "bg-rose-50 ring-rose-200",
    },
  }[status];

  return (
    <div
      className={cn(
        "inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-medium ring-1 ring-inset",
        map.bg,
        map.text,
      )}
      role="status"
      aria-live="polite"
    >
      <span className={cn("h-1.5 w-1.5 rounded-full", map.dot)} aria-hidden="true" />
      {compact ? null : <span>{map.label}</span>}
    </div>
  );
}

function Tips() {
  return (
    <div className="rounded-lg border border-gray-100 bg-gray-50/60 p-3 text-[11px] leading-relaxed text-gray-600">
      <div className="mb-1 flex items-center gap-1.5 text-gray-700">
        <Zap className="h-3 w-3 text-amber-500" aria-hidden="true" />
        <span className="font-semibold">Quick tips</span>
      </div>
      <ul className="space-y-1 pl-3">
        <li className="list-disc">JPEG, PNG, HEIC up to 15 MB.</li>
        <li className="list-disc">One clear face per photo.</li>
        <li className="list-disc">Min 200×200 px, sharp focus.</li>
      </ul>
    </div>
  );
}
