/**
 * Resolve the local KorfStat server base URL for every client entry point.
 *
 * Resolution order:
 * 1. `VITE_SERVER_URL` (or a full-URL legacy `VITE_API_URL`) — used for
 *    HTTPS/Pages deployments, reverse proxies and remote servers.
 * 2. Dev browser (`http://localhost:3000`): `http://localhost:3002`.
 * 3. LAN / another device: same protocol and host as the page, port 3002
 *    (or `VITE_SERVER_PORT`).
 * 4. Tauri (`tauri://localhost` / `tauri.localhost`): `http://localhost:3002`
 *    (the desktop shell connects to the locally running Express server).
 *
 * `hostOverride` is used when showing share links for another device on the
 * LAN (for example the voting QR link on `192.168.x.x`). A configured
 * `VITE_SERVER_URL` always wins.
 */
export const DEFAULT_SERVER_PORT = 3002;

function trimTrailingSlash(value: string): string {
  return value.replace(/\/+$/, '');
}

function getConfiguredServerUrl(): string {
  const env = import.meta.env;
  const configured = (env.VITE_SERVER_URL || env.VITE_API_URL || '').trim();
  if (!configured) return '';
  try {
    const parsed = new URL(configured);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return trimTrailingSlash(configured);
    }
  } catch {
    // Not a full URL (for example a relative VITE_API_URL) — derive it instead.
  }
  return '';
}

export function getServerPort(): string {
  const env = import.meta.env;
  const fromEnv = String(env.VITE_SERVER_PORT || env.VITE_WS_PORT || '').trim();
  if (fromEnv) return fromEnv;
  const configured = getConfiguredServerUrl();
  if (configured) {
    try {
      const parsed = new URL(configured);
      if (parsed.port) return parsed.port;
    } catch {
      // Ignore invalid configured URL and fall through to the default port.
    }
  }
  return String(DEFAULT_SERVER_PORT);
}

export function getServerBase(hostOverride?: string): string {
  const configured = getConfiguredServerUrl();
  if (configured) return configured;

  const port = getServerPort();
  if (typeof window === 'undefined') {
    return `http://${hostOverride || 'localhost'}:${port}`;
  }

  const { protocol, hostname } = window.location;
  const isTauri = protocol === 'tauri:' || hostname === 'tauri.localhost';
  const serverProtocol = isTauri ? 'http:' : (protocol === 'https:' ? 'https:' : 'http:');
  const resolvedHost = hostOverride || (isTauri ? 'localhost' : (hostname || 'localhost'));
  return `${serverProtocol}//${resolvedHost}:${port}`;
}
