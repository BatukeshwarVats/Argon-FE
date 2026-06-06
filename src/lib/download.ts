// Best-effort file download for presigned S3/MinIO URLs.
//
// The `download` attribute on <a> is ignored for cross-origin URLs (our variants
// live on MinIO at a different origin), so we first try to fetch the bytes and
// save them via a blob URL. If that's blocked by CORS, we fall back to opening
// the URL in a new tab — the user can still save from there.
export async function downloadUrl(url: string, filename: string): Promise<void> {
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const blob = await res.blob();
    const objUrl = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = objUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(objUrl);
  } catch {
    window.open(url, "_blank", "noopener,noreferrer");
  }
}
