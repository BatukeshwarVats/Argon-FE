import { describe, expect, it } from "vitest";
import { copyFor, isKnownRejectionCode } from "@/lib/rejection-copy";

describe("copyFor", () => {
  it("returns the title+hint for every documented server code", () => {
    const codes = [
      "UNSUPPORTED_FORMAT",
      "FILE_TOO_SMALL_BYTES",
      "RESOLUTION_TOO_LOW",
      "IMAGE_TOO_BLURRY",
      "NO_FACE_DETECTED",
      "FACE_TOO_SMALL",
      "MULTIPLE_FACES",
      "DUPLICATE_IMAGE",
      "CORRUPT_FILE",
    ];
    for (const code of codes) {
      const c = copyFor(code);
      expect(c.title).toBeTruthy();
      expect(c.hint).toBeTruthy();
    }
  });

  it("covers FE-only PAYLOAD_TOO_LARGE", () => {
    expect(copyFor("PAYLOAD_TOO_LARGE").title).toBe("File too large");
  });

  it("returns a generic fallback for unknown codes", () => {
    const c = copyFor("NEW_BACKEND_CODE_NOT_YET_MAPPED");
    expect(c.title).toBe("Rejected");
    expect(c.hint).toBeTruthy();
  });
});

describe("isKnownRejectionCode", () => {
  it("recognises mapped codes", () => {
    expect(isKnownRejectionCode("NO_FACE_DETECTED")).toBe(true);
    expect(isKnownRejectionCode("PAYLOAD_TOO_LARGE")).toBe(true);
  });

  it("rejects unknown codes", () => {
    expect(isKnownRejectionCode("MYSTERY")).toBe(false);
  });
});
