/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { auth } from '../lib/firebase';
import { getApiUrl } from '../lib/api';

export interface LiveTokenResponse {
  success: boolean;
  token?: string;
  url?: string;
  roomName: string;
  isHost: boolean;
  livekitConfigured: boolean;
  warning?: string;
  error?: string;
}

export interface LiveCleanupResponse {
  success?: boolean;
  ended?: boolean;
  message?: string;
  broadcastId?: string;
  cleanedCount?: number;
  status?: 'ended';
  livekitConfigured?: boolean;
  livekitRoomDeleted?: boolean;
  timestamp?: string;
}

/**
 * Request secure LiveKit room access token for host or viewer
 */
export async function requestLiveToken(params: {
  roomName: string;
  identity: string;
  isHost: boolean;
  participantName?: string;
}): Promise<LiveTokenResponse> {
  const token = await auth.currentUser?.getIdToken().catch(() => undefined);
  const response = await fetch(getApiUrl('/api/live/token'), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(params),
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error || 'Failed to request live token');
  }
  return data;
}

/**
 * End and clean up an authenticated host broadcast via /api/live/end
 */
export async function cleanupLiveBroadcast(params: {
  broadcastId: string;
  hostId?: string;
}): Promise<LiveCleanupResponse> {
  const token = await auth.currentUser?.getIdToken().catch(() => undefined);
  const response = await fetch(getApiUrl('/api/live/end'), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ roomName: params.broadcastId }),
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error || 'Failed to end live broadcast');
  }
  return { ...data, success: Boolean(data.ended), status: 'ended' };
}

/**
 * Query live streaming service status
 */
export async function getLiveStatus(): Promise<{
  status: string;
  livekitConfigured: boolean;
  livekitUrl: string | null;
  activeBroadcastsCount: number;
}> {
  const response = await fetch(getApiUrl('/api/live/status'));
  return response.json();
}
