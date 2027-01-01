import { ApiClient, ApiResult } from './ApiClient';
import { getServerBase } from './serverUrl';

export { getServerBase } from './serverUrl';

export interface SetupInfo {
  localIp: string;
}

export interface ActiveMatch {
  id: string;
  homeTeamName: string;
  awayTeamName: string;
  status: string;
}

export const localServerClient = {
  /**
   * Fetch the server's local IP (used by jury/spotter views for QR codes).
   * Best-effort — callers should handle null gracefully.
   */
  async getSetupInfo(): Promise<ApiResult<SetupInfo>> {
    return ApiClient.fetch<SetupInfo>(
      `${getServerBase()}/api/companion/setup-info`,
      {},
      { attempts: 2, baseDelayMs: 300 }
    );
  },

  /**
   * Remove a match from the active server session list after finishing.
   */
  async deleteActiveMatch(matchId: string): Promise<ApiResult<void>> {
    return ApiClient.fetch<void>(
      `${getServerBase()}/api/matches/active/${matchId}`,
      { method: 'DELETE' },
      { attempts: 1 }
    );
  },

  /**
   * Upload a file (team logo, player photo).
   * Matches the server's `upload.single('asset')` field name.
   */
  async uploadFile(file: File): Promise<ApiResult<{ url: string }>> {
    const formData = new FormData();
    formData.append('asset', file);
    return ApiClient.fetch<{ url: string }>(
      `${getServerBase()}/api/upload`,
      { method: 'POST', body: formData },
      { attempts: 2 }
    );
  },
};
