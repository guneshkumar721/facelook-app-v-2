/**
 * Resolves API paths for both web browser and native Android Capacitor environments.
 * When running in a native Android wrapper (Capacitor), relative paths like '/api/payments/status'
 * must resolve to the deployed backend URL so the phone can reach the server.
 */
export function getApiUrl(path: string): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;

  // Check if running in a native Capacitor wrapper environment
  const isNativeEnvironment =
    typeof window !== 'undefined' &&
    (window.location.protocol === 'capacitor:' ||
     (window.location.hostname === 'localhost' && !window.location.port) ||
     Boolean((window as any).Capacitor?.isNativePlatform?.()));

  const configuredBackend = import.meta.env.VITE_API_URL || 'https://ais-pre-d3s4iacanw77fdouo7ihiw-738114519269.asia-southeast1.run.app';

  if (isNativeEnvironment && configuredBackend) {
    const cleanHost = configuredBackend.replace(/\/+$/, '');
    return `${cleanHost}${normalizedPath}`;
  }

  return normalizedPath;
}

/**
 * Enhanced fetch wrapper that automatically routes to the correct backend host
 */
export async function apiFetch(input: string, init?: RequestInit): Promise<Response> {
  const resolvedUrl = getApiUrl(input);
  return fetch(resolvedUrl, init);
}
