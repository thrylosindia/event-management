import { describe, it, expect, vi, afterEach } from 'vitest';
import { uploadPresentation } from './ppt-upload';

class FakeXHR {
  static last: FakeXHR;
  upload: { onprogress?: (e: any) => void } = {};
  onload?: () => void; onerror?: () => void; ontimeout?: () => void; onabort?: () => void;
  status = 200; responseText = '{"success":true}'; timeout = 0;
  open() {} send() { FakeXHR.last = this; }
}
afterEach(() => vi.unstubAllGlobals());
describe('PPT interrupted upload recovery', () => {
  it('reports actual uploaded byte progress and waits for confirmed response', async () => {
    vi.stubGlobal('XMLHttpRequest', FakeXHR);
    const progress = vi.fn(); const done = uploadPresentation('/upload', new FormData(), progress);
    FakeXHR.last.upload.onprogress?.({ lengthComputable: true, loaded: 50, total: 100 });
    expect(progress).toHaveBeenCalledWith(50);
    FakeXHR.last.onload?.(); expect((await done).result.success).toBe(true);
  });
  it('returns an actionable interruption error instead of success', async () => {
    vi.stubGlobal('XMLHttpRequest', FakeXHR);
    const done = uploadPresentation('/upload', new FormData(), () => {});
    FakeXHR.last.onerror?.(); await expect(done).rejects.toThrow('Connection interrupted');
  });
});