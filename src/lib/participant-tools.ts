export const PARTICIPANT_FEATURES = [
  { key: "presentation_preflight", label: "Presentation file check" },
  { key: "pitch_script", label: "Pitch script builder" },
  { key: "resource_library", label: "Participant resource library" },
] as const;

export async function inspectPresentation(file: File): Promise<{ valid: boolean; message: string }> {
  const extension = file.name.split(".").pop()?.toLowerCase();
  if (!["pdf", "ppt", "pptx"].includes(extension || "")) return { valid: false, message: "Choose a PDF, PPT or PPTX file." };
  if (file.size === 0) return { valid: false, message: "This file is empty." };
  if (file.size > 5 * 1024 * 1024) return { valid: false, message: "This file exceeds the 5 MB submission limit." };
  const header = new Uint8Array(await file.slice(0, 8).arrayBuffer());
  const signatures: Record<string, number[]> = { pdf: [0x25, 0x50, 0x44, 0x46, 0x2d], ppt: [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1], pptx: [0x50, 0x4b, 0x03, 0x04] };
  const signature = signatures[extension || ""];
  if (!signature?.every((byte, i) => header[i] === byte)) return { valid: false, message: "The file content does not match its extension. Export it again from your presentation editor." };
  return { valid: true, message: "File format and size checks passed. Final acceptance happens during submission." };
}

export function downloadText(text: string, name: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}