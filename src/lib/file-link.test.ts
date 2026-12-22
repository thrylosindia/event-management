// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import {
  brandedFileId,
  fileViewUrl,
  imageSrcCandidates,
  isRealFile,
  resolveSourceUrls,
} from "./file-link";

const ASSET = "4d276a86-0de9-4e38-9b92-b71c793949de";

describe("branded file links", () => {
  it("keeps an existing /files/<uuid> link branded", () => {
    const raw = `https://aarambhathon.in/files/${ASSET}`;
    expect(brandedFileId(raw)).toBe(ASSET);
    expect(fileViewUrl(raw)).toBe(`/files/${ASSET}`);
  });

  it("converts a backend telegram-file URL into a stable branded id", () => {
    const raw = `https://example.supabase.co/functions/v1/telegram-file?id=BAADBQAD&n=id.pdf`;
    const id = brandedFileId(raw);
    expect(id).toMatch(/^[0-9a-f-]{36}$/);
    // Same telegram file id always maps to the same branded id.
    expect(brandedFileId(raw)).toBe(id);
    expect(fileViewUrl(raw)).toBe(`/files/${id}`);
  });

  it("never exposes supabase.co or telegram in rendered links", () => {
    const raw = `https://example.supabase.co/functions/v1/telegram-file?id=BAADBQAD&n=id.pdf`;
    const view = fileViewUrl(raw, "id.pdf");
    expect(view).not.toContain("supabase");
    expect(view).not.toContain("telegram");
    for (const candidate of imageSrcCandidates(`https://aarambhathon.in/files/${ASSET}`)) {
      expect(candidate).not.toContain("telegram-file?id=");
    }
  });

  it("resolves viewer params to the asset stream for branded links", () => {
    const urls = resolveSourceUrls(new URLSearchParams(`asset=${ASSET}`));
    expect(urls).toHaveLength(1);
    expect(urls[0]).toContain(`asset=${ASSET}`);
  });

  it("rejects HTML-shaped blobs so the SPA fallback is never saved as a file", () => {
    expect(isRealFile(new Blob(["<html></html>"], { type: "text/html" }))).toBe(false);
    expect(isRealFile(new Blob([], { type: "application/pdf" }))).toBe(false);
    expect(isRealFile(new Blob(["%PDF-1.4"], { type: "application/pdf" }))).toBe(true);
  });
});
