// Single source of truth for runtime env.
//
// NEXT_PUBLIC_API_URL is intentionally empty by default: the browser hits
// same-origin `/api/...` and Next proxies it via rewrites (see next.config).
// Set it to a fully-qualified URL only when you want the browser to call a
// remote backend directly (and that backend must allow your origin via CORS).

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "";
const DEMO_USER_ID = process.env.NEXT_PUBLIC_DEMO_USER_ID ?? "demo-user";

export const env = {
  apiUrl: API_URL.replace(/\/+$/, ""),
  demoUserId: DEMO_USER_ID,
} as const;
