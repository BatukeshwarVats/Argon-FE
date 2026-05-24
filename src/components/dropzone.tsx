"use client";

import { useCallback } from "react";
import { useDropzone } from "react-dropzone";
import { ImagePlus, UploadCloud } from "lucide-react";
import { cn } from "@/lib/utils";

const MAX_FILES_PER_BATCH = 10;

interface Props {
  onFiles: (files: File[]) => void;
  disabled?: boolean;
}

export function Dropzone({ onFiles, disabled }: Props) {
  const onDrop = useCallback(
    (accepted: File[], rejected: { file: File }[]) => {
      // Accept rejected files too — pre-upload validation lives in
      // lib/validation.ts so we have a single code path for every failure.
      const all = [...accepted, ...rejected.map((r) => r.file)].slice(
        0,
        MAX_FILES_PER_BATCH,
      );
      if (all.length > 0) onFiles(all);
    },
    [onFiles],
  );

  const { getRootProps, getInputProps, isDragActive, open } = useDropzone({
    onDrop,
    multiple: true,
    maxFiles: MAX_FILES_PER_BATCH,
    noClick: true,
    noKeyboard: true,
    disabled,
    accept: {
      "image/jpeg": [".jpg", ".jpeg"],
      "image/png": [".png"],
      "image/heic": [".heic"],
      "image/heif": [".heif"],
    },
  });

  return (
    <div
      {...getRootProps({
        role: "button",
        tabIndex: 0,
        "aria-disabled": disabled,
        onKeyDown: (e) => {
          if (disabled) return;
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            open();
          }
        },
        onClick: () => {
          if (!disabled) open();
        },
        className: cn(
          "group relative flex flex-col items-center justify-center gap-3 overflow-hidden rounded-2xl border-2 border-dashed p-8 text-center transition focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 sm:p-10",
          disabled
            ? "cursor-not-allowed border-gray-200 bg-gray-50 text-gray-400"
            : isDragActive
              ? "cursor-pointer border-violet-400 bg-violet-50/70 text-violet-700"
              : "cursor-pointer border-gray-300 bg-white text-gray-700 hover:border-violet-300 hover:bg-violet-50/30",
        ),
      })}
    >
      <input {...getInputProps()} />

      <div
        className={cn(
          "grid h-12 w-12 place-items-center rounded-2xl transition",
          isDragActive
            ? "bg-violet-100 text-violet-600"
            : "bg-gray-100 text-gray-500 group-hover:bg-violet-100 group-hover:text-violet-600",
        )}
      >
        {isDragActive ? (
          <ImagePlus className="h-6 w-6" aria-hidden="true" />
        ) : (
          <UploadCloud className="h-6 w-6" aria-hidden="true" />
        )}
      </div>

      <div className="space-y-1">
        <div className="text-sm font-medium">
          {isDragActive ? (
            <span>Drop to upload</span>
          ) : (
            <>
              <span>Drag photos here</span>{" "}
              <span className="text-gray-500">or click to browse</span>
            </>
          )}
        </div>
        <p className="text-xs text-gray-500">
          JPEG, PNG, or HEIC · up to {MAX_FILES_PER_BATCH} files · max 15 MB
          each
        </p>
      </div>
    </div>
  );
}
