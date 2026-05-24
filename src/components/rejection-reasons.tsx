"use client";

import {
  AlertTriangle,
  CopyX,
  EyeOff,
  FileWarning,
  ImageOff,
  Maximize2,
  ScanFace,
  Users,
  UserX,
} from "lucide-react";
import type { ComponentType, SVGProps } from "react";
import type { RejectionReason } from "@/lib/types";
import { copyFor } from "@/lib/rejection-copy";

type IconCmp = ComponentType<SVGProps<SVGSVGElement>>;

const ICONS: Record<string, IconCmp> = {
  UNSUPPORTED_FORMAT: FileWarning,
  FILE_TOO_SMALL_BYTES: ImageOff,
  PAYLOAD_TOO_LARGE: FileWarning,
  RESOLUTION_TOO_LOW: Maximize2,
  IMAGE_TOO_BLURRY: EyeOff,
  NO_FACE_DETECTED: ScanFace,
  FACE_TOO_SMALL: UserX,
  MULTIPLE_FACES: Users,
  DUPLICATE_IMAGE: CopyX,
  CORRUPT_FILE: AlertTriangle,
};

interface Props {
  reasons: RejectionReason[];
}

export function RejectionReasons({ reasons }: Props) {
  if (reasons.length === 0) return null;
  return (
    <ul className="space-y-1">
      {reasons.map((r, idx) => {
        const copy = copyFor(r.code);
        const Icon = ICONS[r.code] ?? AlertTriangle;
        return (
          <li
            key={`${r.code}-${idx}`}
            className="flex items-start gap-1.5 text-xs text-rose-900"
          >
            <Icon
              className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-600"
              aria-hidden="true"
            />
            <span>
              <span className="font-medium">{copy.title}</span>
              <span className="text-rose-800/80"> — {copy.hint}</span>
            </span>
          </li>
        );
      })}
    </ul>
  );
}
