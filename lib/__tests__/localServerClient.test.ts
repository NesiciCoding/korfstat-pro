import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { localServerClient } from '../localServerClient';
import { getServerBase } from '../serverUrl';

describe('localServerClient', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_SERVER_URL', '');
    vi.stubEnv('VITE_API_URL', '');
    vi.stubEnv('VITE_SERVER_PORT', '');
    vi.stubEnv('VITE_WS_PORT', '');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('uploads using the server asset field and the shared server base', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ url: '/uploads/logo.png' }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const file = new File(['image-bytes'], 'logo.png', { type: 'image/png' });
    const result = await localServerClient.uploadFile(file);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(`${getServerBase()}/api/upload`);
    expect(init.method).toBe('POST');

    const body = init.body as FormData;
    expect(body.get('asset')).toBe(file);
    expect(body.get('file')).toBeNull();
    expect(result.data).toEqual({ url: '/uploads/logo.png' });
    expect(result.error).toBeNull();
  });

  it('uses a configured server URL for setup info requests', async () => {
    vi.stubEnv('VITE_SERVER_URL', 'https://korfstat.example.com/');
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ localIp: '192.168.1.25' }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const result = await localServerClient.getSetupInfo();

    expect(fetchMock).toHaveBeenCalledWith(
      'https://korfstat.example.com/api/companion/setup-info',
      expect.anything()
    );
    expect(result.data).toEqual({ localIp: '192.168.1.25' });
  });
});
