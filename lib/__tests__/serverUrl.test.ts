import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { DEFAULT_SERVER_PORT, getServerBase, getServerPort } from '../serverUrl';

const originalLocation = window.location;

function setLocation(protocol: string, hostname: string) {
  Object.defineProperty(window, 'location', {
    configurable: true,
    writable: true,
    value: { protocol, hostname, origin: `${protocol}//${hostname}` },
  });
}

describe('getServerBase', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_SERVER_URL', '');
    vi.stubEnv('VITE_API_URL', '');
    vi.stubEnv('VITE_SERVER_PORT', '');
    vi.stubEnv('VITE_WS_PORT', '');
    setLocation('http:', 'localhost');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    Object.defineProperty(window, 'location', {
      configurable: true,
      writable: true,
      value: originalLocation,
    });
  });

  it('uses the local server port during local development', () => {
    expect(getServerBase()).toBe('http://localhost:3002');
  });

  it('uses the page host for LAN devices on the default port', () => {
    setLocation('http:', '192.168.1.50');
    expect(getServerBase()).toBe('http://192.168.1.50:3002');
  });

  it('keeps https when the app is loaded over https', () => {
    setLocation('https:', 'korfstat.example.com');
    expect(getServerBase()).toBe('https://korfstat.example.com:3002');
  });

  it('uses VITE_SERVER_PORT when configured', () => {
    vi.stubEnv('VITE_SERVER_PORT', '4123');
    expect(getServerPort()).toBe('4123');
    expect(getServerBase()).toBe('http://localhost:4123');
  });

  it('supports a full VITE_SERVER_URL and removes a trailing slash', () => {
    setLocation('https:', 'nesicicoding.github.io');
    vi.stubEnv('VITE_SERVER_URL', 'https://korfstat.example.com/');
    expect(getServerBase()).toBe('https://korfstat.example.com');
    expect(getServerBase('192.168.1.50')).toBe('https://korfstat.example.com');
  });

  it('accepts a full legacy VITE_API_URL as the server base', () => {
    vi.stubEnv('VITE_API_URL', 'http://192.168.1.20:3002');
    expect(getServerBase()).toBe('http://192.168.1.20:3002');
  });

  it('ignores a relative VITE_API_URL and derives the server address', () => {
    setLocation('http:', '192.168.1.50');
    vi.stubEnv('VITE_API_URL', '/api');
    expect(getServerBase()).toBe('http://192.168.1.50:3002');
  });

  it('resolves a LAN host override for share links', () => {
    expect(getServerBase('192.168.1.25')).toBe('http://192.168.1.25:3002');
  });

  it('maps Tauri origins to the local HTTP server', () => {
    setLocation('tauri:', 'localhost');
    expect(getServerBase()).toBe('http://localhost:3002');
    expect(getServerBase('192.168.1.25')).toBe('http://192.168.1.25:3002');

    setLocation('http:', 'tauri.localhost');
    expect(getServerBase()).toBe('http://localhost:3002');
  });

  it('falls back to the default server port', () => {
    expect(getServerPort()).toBe(String(DEFAULT_SERVER_PORT));
  });
});
