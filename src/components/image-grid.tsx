"use client";

import type { ImageItem } from "@/store/images";
import { ImageCard } from "./image-card";

interface Props {
  items: ImageItem[];
  onDelete: (clientId: string) => void;
}

// One flat grid; the sidebar handles filtering. Cards self-describe their
// state via the StatusBadge — no headers / sections needed.
export function ImageGrid({ items, onDelete }: Props) {
  if (items.length === 0) return null;
  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
      {items.map((item) => (
        <ImageCard key={item.clientId} item={item} onDelete={onDelete} />
      ))}
    </div>
  );
}
