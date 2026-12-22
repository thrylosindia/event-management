export function uploadPresentation(url: string, form: FormData, onProgress: (value: number) => void): Promise<{ status: number; ok: boolean; result: any }> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', url);
    xhr.timeout = 180_000;
    xhr.upload.onprogress = event => { if (event.lengthComputable) onProgress(Math.min(100, Math.round(event.loaded / event.total * 100))); };
    xhr.onload = () => {
      try { resolve({ status: xhr.status, ok: xhr.status >= 200 && xhr.status < 300, result: JSON.parse(xhr.responseText) }); }
      catch { reject(new Error('The server response was interrupted. Check the submission status before retrying.')); }
    };
    xhr.onerror = () => reject(new Error('Connection interrupted. Your selected file is kept for a safe retry.'));
    xhr.ontimeout = () => reject(new Error('Confirmation is taking longer than expected. Retry safely to check whether it finished.'));
    xhr.onabort = () => reject(new Error('Upload interrupted. Retry safely with the same file.'));
    xhr.send(form);
  });
}