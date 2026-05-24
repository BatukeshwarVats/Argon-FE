"use client";

import {
  AlertCircle,
  Check,
  Clock,
  Hourglass,
  Loader2,
  UploadCloud,
  XOctagon,
} from "lucide-react";
import type { ComponentType, SVGProps } from "react";
import type { CombinedStatus } from "@/store/images";
import { cn } from "@/lib/utils";

type IconCmp = ComponentType<SVGProps<SVGSVGElement>>;

interface Spec {
  label: string;
  Icon: IconCmp;
  className: string;
  spin?: boolean;
}

const SPECS: Record<CombinedStatus, Spec> = {
  LOCAL: {
    label: "Queued",
    Icon: Clock,
    className: "bg-gray-100 text-gray-700 ring-gray-200",
  },
  UPLOADING: {
    label: "Uploading",
    Icon: UploadCloud,
    className: "bg-blue-50 text-blue-700 ring-blue-200",
    spin: true,
  },
  PENDING: {
    label: "Waiting",
    Icon: Hourglass,
    className: "bg-amber-50 text-amber-700 ring-amber-200 animate-pulse-soft",
  },
  PROCESSING: {
    label: "Processing",
    Icon: Loader2,
    className: "bg-violet-50 text-violet-700 ring-violet-200",
    spin: true,
  },
  ACCEPTED: {
    label: "Accepted",
    Icon: Check,
    className: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  },
  REJECTED: {
    label: "Rejected",
    Icon: XOctagon,
    className: "bg-rose-50 text-rose-700 ring-rose-200",
  },
  FAILED: {
    label: "Error",
    Icon: AlertCircle,
    className: "bg-gray-100 text-gray-700 ring-gray-200",
  },
};

interface Props {
  status: CombinedStatus;
  className?: string;
}

export function StatusBadge({ status, className }: Props) {
  const spec = SPECS[status];
  const { Icon } = spec;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset",
        spec.className,
        className,
      )}
    >
      <Icon
        className={cn("h-3 w-3", spec.spin && "animate-spin")}
        aria-hidden="true"
      />
      <span>{spec.label}</span>
    </span>
  );
}
