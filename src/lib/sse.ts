import { eventsUrl } from "./api";
import type { ImageStatusEvent } from "./types";

type Handler = (ev: ImageStatusEvent) => void;
type StatusHandler = (s: "open" | "error") => void;

export interface SseManager {
  close(): void;
}

interface OpenOpts {
  onEvent: Handler;
  // Debounced error notifier — fired at most once per ERROR_TOAST_THROTTLE_MS.
  onErrorToast?: () => void;
  // Raw connection state hook, called on every open/error transition (not
  // debounced) so the UI can render a live indicator.
  onStatusChange?: StatusHandler;
}

const ERROR_TOAST_THROTTLE_MS = 30_000;

// Wraps native EventSource. EventSource already reconnects on disconnect, so
// the only value-add here is debounced error reporting + status pipe-through.
export function openImageEvents(opts: OpenOpts): SseManager {
  const { onEvent, onErrorToast, onStatusChange } = opts;
  // EventSource cannot send custom headers. The backend defaults x-user-id
  // to 'demo-user' when missing — fine for this challenge.
  const es = new EventSource(eventsUrl(), { withCredentials: false });

  let lastErrorAt = 0;

  const handle = (raw: MessageEvent) => {
    try {
      const data = JSON.parse(raw.data) as ImageStatusEvent;
      onEvent(data);
    } catch (err) {
      console.warn("[sse] failed to parse event", err, raw.data);
    }
  };

  es.addEventListener("image.status", handle as EventListener);
  es.onmessage = handle;

  es.onopen = () => {
    onStatusChange?.("open");
  };

  es.onerror = () => {
    onStatusChange?.("error");
    const now = Date.now();
    if (now - lastErrorAt > ERROR_TOAST_THROTTLE_MS) {
      lastErrorAt = now;
      onErrorToast?.();
    }
  };

  return {
    close() {
      es.close();
    },
  };
}
