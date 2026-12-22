// Upload website media and documents to Telegram-backed storage via the
// telegram-upload edge function. Every upload returns a branded
// aarambhathon.in/files/<uuid> link — provider URLs are never exposed.
import { supabase } from "@/integrations/supabase/client";

export interface UploadResult {
  url: string;
  file_id: string;
  message_id?: number;
  folder: string;
  name: string;
}

/**
 * Upload a file to Telegram-backed storage via edge function.
 * @param file - The file to upload
 * @param folder - Logical folder (used as caption prefix for indexing)
 * @param meta - Optional extra meta string appended to the caption for search
 * @returns The stable proxy URL of the uploaded file
 */
export async function uploadToTelegram(
  file: File,
  folder: string,
  meta?: string,
): Promise<UploadResult> {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('folder', folder);
  if (meta) formData.append('meta', meta);

  const projectId = import.meta.env.VITE_SUPABASE_PROJECT_ID;
  const url = `https://${projectId}.supabase.co/functions/v1/telegram-upload`;

  const response = await fetch(url, { method: 'POST', body: formData });
  if (!response.ok) {
    const err = await response.json().catch(() => ({ error: 'Upload failed' }));
    throw new Error(err.error || 'Upload failed');
  }
  return await response.json();
}

/** Uploads straight to Telegram-backed storage (fast path); returns the URL. */
export async function uploadToStorage(file: File, folder: string): Promise<string> {
  const archived = await uploadToTelegram(file, folder);
  return archived.url;
}
