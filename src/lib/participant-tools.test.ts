import { describe, expect, it } from "vitest";
import { inspectPresentation } from "./participant-tools";

const file = (name: string, bytes: number[], size = bytes.length) => ({ name, size, slice: () => new Blob([new Uint8Array(bytes)]) }) as File;
describe("presentation preflight", () => {
  it("accepts a PDF with matching content", async () => {
    expect((await inspectPresentation(file("slides.pdf", [37, 80, 68, 70, 45]))).valid).toBe(true);
  });
  it("rejects files exceeding the existing 5 MB submission limit", async () => {
    expect((await inspectPresentation(file("slides.pdf", [37, 80, 68, 70, 45], 5 * 1024 * 1024 + 1))).valid).toBe(false);
  });
  it("rejects renamed executable content", async () => {
    expect((await inspectPresentation(file("slides.pdf", [77, 90, 0, 0, 0]))).valid).toBe(false);
  });
  it("rejects empty files", async () => {
    expect((await inspectPresentation(file("slides.pptx", []))).valid).toBe(false);
  });
});