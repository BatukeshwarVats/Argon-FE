import { describe, expect, it } from "vitest";
// Node 18 exposes File via node:buffer; the global isn't installed in the
// default node test environment, so we import explicitly. The validation
// module only uses .name / .type / .size, which both implementations share.
import { Blob as NodeBlob, File as NodeFile } from "node:buffer";
import {
  MAX_BYTES,
  MIN_BYTES,
  getExtension,
  isHeic,
  validateFile,
} from "@/lib/validation";

function makeFile(name: string, size: number, type: string): File {
  const blob = new NodeBlob([new Uint8Array(size)], { type });
  return new NodeFile([blob], name, { type }) as unknown as File;
}

describe("getExtension", () => {
  it("returns lowercase extension", () => {
    expect(getExtension("Photo.JPG")).toBe("jpg");
    expect(getExtension("foo.bar.PNG")).toBe("png");
  });

  it("returns empty string when no extension", () => {
    expect(getExtension("noext")).toBe("");
  });
});

describe("isHeic", () => {
  it("detects HEIC by MIME", () => {
    const f = makeFile("a.bin", MIN_BYTES + 1, "image/heic");
    expect(isHeic(f)).toBe(true);
  });

  it("detects HEIC by extension when MIME is missing (Safari)", () => {
    const f = makeFile("photo.heic", MIN_BYTES + 1, "");
    expect(isHeic(f)).toBe(true);
  });

  it("returns false for non-HEIC", () => {
    const f = makeFile("a.jpg", MIN_BYTES + 1, "image/jpeg");
    expect(isHeic(f)).toBe(false);
  });
});

describe("validateFile", () => {
  it("accepts a normal JPEG", () => {
    const f = makeFile("ok.jpg", MIN_BYTES + 10, "image/jpeg");
    expect(validateFile(f)).toEqual({ ok: true });
  });

  it("accepts PNG and HEIC", () => {
    expect(
      validateFile(makeFile("a.png", MIN_BYTES + 10, "image/png")).ok,
    ).toBe(true);
    expect(
      validateFile(makeFile("a.heic", MIN_BYTES + 10, "image/heic")).ok,
    ).toBe(true);
  });

  it("accepts HEIC by extension when MIME is empty", () => {
    expect(validateFile(makeFile("a.heic", MIN_BYTES + 10, "")).ok).toBe(true);
  });

  it("rejects unsupported MIME types", () => {
    const f = makeFile("a.gif", MIN_BYTES + 10, "image/gif");
    const r = validateFile(f);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.code).toBe("UNSUPPORTED_FORMAT");
  });

  it("rejects oversized files", () => {
    const f = makeFile("big.jpg", MAX_BYTES + 1, "image/jpeg");
    const r = validateFile(f);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.code).toBe("PAYLOAD_TOO_LARGE");
  });

  it("rejects undersized files", () => {
    const f = makeFile("tiny.jpg", MIN_BYTES - 1, "image/jpeg");
    const r = validateFile(f);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.code).toBe("FILE_TOO_SMALL_BYTES");
  });

  it("rejects when both extension and MIME are unknown", () => {
    const f = makeFile("doc.pdf", MIN_BYTES + 10, "application/pdf");
    const r = validateFile(f);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.code).toBe("UNSUPPORTED_FORMAT");
  });
});
