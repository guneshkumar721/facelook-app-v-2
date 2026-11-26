/** Download the source archive with robust fallback for iframe sandbox and cross-origin environments */
export async function downloadSourceZip(onStatusChange?: (status: string) => void): Promise<boolean> {
  const setStatus = (s: string) => onStatusChange?.(s);
  setStatus('Checking source archive...');

  const zipEndpoints = [
    '/facelook-final-production-source.zip',
    '/facelook-round97-source.zip',
    '/facelook-round96-source.zip',
    '/facelook-round95-source.zip',
    '/facelook-round94-source.zip',
    '/facelook-round93-source.zip',
    '/facelook-round92-source.zip',
    '/facelook-round91-source.zip',
    '/facelook-source-code.zip',
    '/api/download-source-zip'
  ];

  for (const endpoint of zipEndpoints) {
    try {
      setStatus(`Connecting to ${endpoint}...`);
      const res = await fetch(endpoint, {
        credentials: 'include',
        cache: 'no-store',
        headers: { Accept: 'application/zip, application/octet-stream;q=0.9' }
      });

      if (!res.ok) continue;

      const contentType = (res.headers.get('content-type') || '').toLowerCase();
      if (contentType.includes('text/html') || contentType.includes('application/json')) {
        continue;
      }

      const blob = await res.blob();
      if (blob.size < 1000) continue;

      const signature = new Uint8Array(await blob.slice(0, 4).arrayBuffer());
      const isZip = signature[0] === 0x50 && signature[1] === 0x4b &&
        ((signature[2] === 0x03 && signature[3] === 0x04) ||
         (signature[2] === 0x05 && signature[3] === 0x06) ||
         (signature[2] === 0x07 && signature[3] === 0x08));

      if (!isZip) continue;

      setStatus(`Verified archive (${(blob.size / (1024 * 1024)).toFixed(2)} MB). Starting download...`);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'facelook-final-production-source.zip';
      a.style.display = 'none';
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
      setStatus('ZIP download triggered successfully.');
      return true;
    } catch (fetchErr) {
      console.warn(`Attempt on ${endpoint} failed:`, fetchErr);
    }
  }

  // Fallback: direct window location navigation
  try {
    setStatus('Triggering browser download redirect...');
    window.location.href = '/facelook-round94-source.zip';
    return true;
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Download failed.';
    console.warn('Source ZIP download failed:', err);
    setStatus(message);
    return false;
  }
}
