import fs from 'node:fs';
import type {
  StreamPrivacy,
  YouTubeConnectionStatus,
  LivestreamChatMessage,
} from './livestreamTypes.ts';

const YOUTUBE_API_BASE = 'https://www.googleapis.com/youtube/v3';
const YOUTUBE_UPLOAD_BASE = 'https://www.googleapis.com/upload/youtube/v3';
const YOUTUBE_TOKENS_DB = '/tmp/aurumdesk-youtube-tokens.json';

interface StoredYouTubeCredentials {
  accessToken: string;
  refreshToken?: string;
  expiresAt: number; // Unix ms
  email?: string;
  channelId?: string;
  channelTitle?: string;
  scope?: string;
  streamKeysById?: Record<string, string>;
}

const globalYt = globalThis as typeof globalThis & {
  __aurumYoutubeCreds?: StoredYouTubeCredentials | null;
};

export class YouTubeAPIError extends Error {
  public readonly statusCode: number;

  constructor(message: string, statusCode = 500) {
    super(message);
    this.name = 'YouTubeAPIError';
    this.statusCode = statusCode;
  }
}

function loadCredentials(): StoredYouTubeCredentials | null {
  if (globalYt.__aurumYoutubeCreds !== undefined) {
    return globalYt.__aurumYoutubeCreds;
  }
  try {
    if (fs.existsSync(YOUTUBE_TOKENS_DB)) {
      const parsed = JSON.parse(
        fs.readFileSync(YOUTUBE_TOKENS_DB, 'utf8')
      ) as StoredYouTubeCredentials;
      globalYt.__aurumYoutubeCreds = parsed;
      return parsed;
    }
  } catch {
    // Ignore corrupt file and reset
  }
  globalYt.__aurumYoutubeCreds = null;
  return null;
}

function persistCredentials(creds: StoredYouTubeCredentials | null): void {
  globalYt.__aurumYoutubeCreds = creds;
  try {
    if (!creds) {
      if (fs.existsSync(YOUTUBE_TOKENS_DB)) {
        fs.unlinkSync(YOUTUBE_TOKENS_DB);
      }
      return;
    }
    fs.writeFileSync(YOUTUBE_TOKENS_DB, JSON.stringify(creds, null, 2), {
      mode: 0o600,
    });
  } catch {
    // Best-effort tmp persistence
  }
}

export function maskSecretValue(secret: string | undefined | null): string {
  if (!secret || secret.length < 4) return 'Not configured';
  return `••••-••••-${secret.slice(-4)}`;
}

export async function saveYouTubeOAuthTokens(input: {
  email?: string;
  accessToken: string;
  refreshToken?: string;
  expiresIn?: number;
  scope?: string;
}): Promise<YouTubeConnectionStatus> {
  const existing = loadCredentials();
  const expiresAt = Date.now() + Math.max(60, input.expiresIn ?? 3500) * 1000;

  const creds: StoredYouTubeCredentials = {
    accessToken: input.accessToken,
    refreshToken: input.refreshToken || existing?.refreshToken,
    expiresAt,
    email: input.email || existing?.email,
    scope: input.scope || existing?.scope,
    channelId: existing?.channelId,
    channelTitle: existing?.channelTitle,
    streamKeysById: existing?.streamKeysById ?? {},
  };

  // Query YouTube channel metadata immediately using newly granted access token
  try {
    const channelRes = await fetch(
      `${YOUTUBE_API_BASE}/channels?part=snippet&mine=true`,
      {
        headers: { Authorization: `Bearer ${creds.accessToken}` },
      }
    );
    if (channelRes.ok) {
      const data = (await channelRes.json()) as {
        items?: Array<{ id?: string; snippet?: { title?: string } }>;
      };
      const ch = data.items?.[0];
      if (ch) {
        creds.channelId = ch.id;
        creds.channelTitle = ch.snippet?.title || 'Sergiu Murgescu: The Prop Firm Nightmare | 96% Funding Rate';
      }
    }
  } catch {
    // Channel fetch optional if scopes are partially pending
  }

  persistCredentials(creds);
  return getYouTubeConnectionStatus();
}

export function disconnectYouTubeChannel(): void {
  persistCredentials(null);
}

export function getYouTubeConnectionStatus(): YouTubeConnectionStatus {
  const creds = loadCredentials();
  const oauthConfigured = Boolean(
    process.env['GOOGLE_CLIENT_ID'] && process.env['GOOGLE_CLIENT_SECRET']
  );
  const apiKeyConfigured = Boolean(process.env['YOUTUBE_API_KEY']);

  if (!creds || !creds.accessToken) {
    return {
      connected: false,
      oauthConfigured,
      apiKeyConfigured,
      hasRefreshToken: false,
    };
  }

  return {
    connected: true,
    oauthConfigured,
    apiKeyConfigured,
    channelId: creds.channelId,
    channelTitle: creds.channelTitle || 'YouTube Studio Channel',
    email: creds.email,
    hasRefreshToken: Boolean(creds.refreshToken),
    expiresAt: new Date(creds.expiresAt).toISOString(),
  };
}

export async function getValidYouTubeAccessToken(): Promise<string> {
  const creds = loadCredentials();
  if (!creds || !creds.accessToken) {
    throw new YouTubeAPIError(
      'YouTube channel is not connected. Click "Connect YouTube Channel" to authorize live broadcasting.',
      401
    );
  }

  // Refresh proactively if within 90 seconds of expiration
  if (Date.now() < creds.expiresAt - 90_000) {
    return creds.accessToken;
  }

  if (!creds.refreshToken) {
    throw new YouTubeAPIError(
      'YouTube access token expired and no offline refresh token is stored. Reconnect YouTube OAuth.',
      401
    );
  }

  const clientId = process.env['GOOGLE_CLIENT_ID'];
  const clientSecret = process.env['GOOGLE_CLIENT_SECRET'];
  if (!clientId || !clientSecret) {
    throw new YouTubeAPIError(
      'GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET must be configured in Settings > Secrets to refresh YouTube OAuth tokens.',
      500
    );
  }

  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: creds.refreshToken,
      grant_type: 'refresh_token',
    }),
  });

  const data = (await res.json()) as {
    access_token?: string;
    expires_in?: number;
    error?: string;
    error_description?: string;
  };

  if (!res.ok || !data.access_token) {
    throw new YouTubeAPIError(
      data.error_description || data.error || 'Failed to refresh YouTube access token.',
      401
    );
  }

  creds.accessToken = data.access_token;
  creds.expiresAt = Date.now() + Math.max(60, data.expires_in ?? 3500) * 1000;
  persistCredentials(creds);
  return creds.accessToken;
}

async function youtubeRequest<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const accessToken = await getValidYouTubeAccessToken();
  const res = await fetch(`${YOUTUBE_API_BASE}${endpoint}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });

  const text = await res.text();
  let json: Record<string, unknown> = {};
  try {
    json = text ? (JSON.parse(text) as Record<string, unknown>) : {};
  } catch {
    json = { message: text };
  }

  if (!res.ok) {
    const errObj = json['error'] as { message?: string } | undefined;
    const msg =
      errObj?.message ||
      (typeof json['message'] === 'string' ? json['message'] : '') ||
      `YouTube API request failed (${res.status})`;
    throw new YouTubeAPIError(msg, res.status);
  }

  return json as T;
}

export interface CreatedYouTubeBroadcast {
  broadcastId: string;
  streamId: string;
  liveChatId?: string;
  watchUrl: string;
  ingestionAddress: string;
  streamKeyMasked: string;
  status: 'offline' | 'testing' | 'live' | 'complete';
}

export async function createAndBindYouTubeBroadcast(input: {
  title: string;
  description: string;
  privacy: StreamPrivacy;
  categoryId: string;
}): Promise<CreatedYouTubeBroadcast> {
  const scheduledStartTime = new Date(Date.now() + 5_000).toISOString();

  // 1. Create YouTube LiveBroadcast
  const broadcast = await youtubeRequest<{
    id: string;
    snippet?: { liveChatId?: string };
  }>('/liveBroadcasts?part=snippet,contentDetails,status', {
    method: 'POST',
    body: JSON.stringify({
      snippet: {
        title: input.title,
        description: input.description,
        scheduledStartTime,
      },
      status: {
        privacyStatus: input.privacy,
        selfDeclaredMadeForKids: false,
      },
      contentDetails: {
        enableAutoStart: false,
        enableAutoStop: false,
        enableDvr: true,
        enableLowLatency: true,
        latencyPreference: 'ultraLow',
      },
    }),
  });

  // 2. Create YouTube LiveStream (1080p RTMP ingest)
  const stream = await youtubeRequest<{
    id: string;
    cdn?: {
      ingestionInfo?: {
        ingestionAddress?: string;
        streamName?: string;
      };
    };
  }>('/liveStreams?part=snippet,cdn,contentDetails,status', {
    method: 'POST',
    body: JSON.stringify({
      snippet: {
        title: `PropPayouts Dashboard RTMP - ${input.title.slice(0, 48)}`,
      },
      cdn: {
        frameRate: '60fps',
        ingestionType: 'rtmp',
        resolution: '1080p',
      },
      contentDetails: {
        isReusable: false,
      },
    }),
  });

  // 3. Bind Stream Key to Broadcast
  await youtubeRequest(
    `/liveBroadcasts/bind?id=${encodeURIComponent(broadcast.id)}&part=id,contentDetails&streamId=${encodeURIComponent(stream.id)}`,
    { method: 'POST' }
  );

  // 4. Persist stream key strictly server-side
  const rawStreamKey = stream.cdn?.ingestionInfo?.streamName || '';
  const ingestionAddress =
    stream.cdn?.ingestionInfo?.ingestionAddress || 'rtmp://a.rtmp.youtube.com/live2';

  const creds = loadCredentials();
  if (creds && rawStreamKey) {
    creds.streamKeysById = {
      ...(creds.streamKeysById ?? {}),
      [stream.id]: rawStreamKey,
    };
    persistCredentials(creds);
  }

  // Optionally set categoryId on the underlying YouTube video resource
  if (input.categoryId) {
    try {
      await youtubeRequest('/videos?part=snippet', {
        method: 'PUT',
        body: JSON.stringify({
          id: broadcast.id,
          snippet: {
            title: input.title,
            description: input.description,
            categoryId: input.categoryId,
          },
        }),
      });
    } catch {
      // Non-fatal if category update rejects before video is active
    }
  }

  return {
    broadcastId: broadcast.id,
    streamId: stream.id,
    liveChatId: broadcast.snippet?.liveChatId,
    watchUrl: `https://www.youtube.com/watch?v=${broadcast.id}`,
    ingestionAddress,
    streamKeyMasked: maskSecretValue(rawStreamKey),
    status: 'offline',
  };
}

export async function updateYouTubeBroadcastDetails(input: {
  broadcastId: string;
  title: string;
  description: string;
  privacy: StreamPrivacy;
  categoryId: string;
}): Promise<void> {
  await youtubeRequest('/liveBroadcasts?part=snippet,status', {
    method: 'PUT',
    body: JSON.stringify({
      id: input.broadcastId,
      snippet: {
        title: input.title,
        description: input.description,
      },
      status: {
        privacyStatus: input.privacy,
      },
    }),
  });

  if (input.categoryId) {
    await youtubeRequest('/videos?part=snippet', {
      method: 'PUT',
      body: JSON.stringify({
        id: input.broadcastId,
        snippet: {
          title: input.title,
          description: input.description,
          categoryId: input.categoryId,
        },
      }),
    }).catch(() => undefined);
  }
}

export async function transitionYouTubeBroadcast(
  broadcastId: string,
  targetStatus: 'testing' | 'live' | 'complete'
): Promise<{ status: string; liveChatId?: string }> {
  const res = await youtubeRequest<{
    id: string;
    snippet?: { liveChatId?: string };
    status?: { lifeCycleStatus?: string };
  }>(
    `/liveBroadcasts/transition?broadcastStatus=${encodeURIComponent(
      targetStatus
    )}&id=${encodeURIComponent(broadcastId)}&part=id,snippet,status`,
    { method: 'POST' }
  );

  return {
    status: res.status?.lifeCycleStatus || targetStatus,
    liveChatId: res.snippet?.liveChatId,
  };
}

export async function getYouTubeLiveStreamHealth(
  streamId: string,
  broadcastId?: string
): Promise<{
  healthStatus: 'good' | 'ok' | 'bad' | 'offline';
  issues: string[];
  concurrentViewers?: number;
}> {
  const streamRes = await youtubeRequest<{
    items?: Array<{
      status?: {
        streamStatus?: string;
        healthStatus?: {
          status?: string;
          configurationIssues?: Array<{ description?: string }>;
        };
      };
    }>;
  }>(`/liveStreams?part=status,cdn&id=${encodeURIComponent(streamId)}`);

  const item = streamRes.items?.[0];
  const ytHealth = item?.status?.healthStatus?.status;
  const issues =
    item?.status?.healthStatus?.configurationIssues
      ?.map((i) => i.description)
      .filter((d): d is string => Boolean(d)) ?? [];

  let healthStatus: 'good' | 'ok' | 'bad' | 'offline' = 'offline';
  if (ytHealth === 'good') healthStatus = 'good';
  else if (ytHealth === 'ok') healthStatus = 'ok';
  else if (ytHealth === 'bad' || ytHealth === 'revoked') healthStatus = 'bad';
  else if (item?.status?.streamStatus === 'active') healthStatus = 'good';

  let concurrentViewers: number | undefined;
  if (broadcastId) {
    try {
      const videoRes = await youtubeRequest<{
        items?: Array<{
          liveStreamingDetails?: { concurrentViewers?: string };
        }>;
      }>(
        `/videos?part=liveStreamingDetails&id=${encodeURIComponent(broadcastId)}`
      );
      const rawCount =
        videoRes.items?.[0]?.liveStreamingDetails?.concurrentViewers;
      if (rawCount !== undefined) {
        concurrentViewers = Number(rawCount) || 0;
      }
    } catch {
      // Optional statistics fetch
    }
  }

  return { healthStatus, issues, concurrentViewers };
}

export async function getYouTubeLiveChatMessages(
  liveChatId: string,
  pageToken?: string
): Promise<{
  messages: LivestreamChatMessage[];
  nextPageToken?: string;
  pollingIntervalMillis: number;
}> {
  const query = new URLSearchParams({
    liveChatId,
    part: 'id,snippet,authorDetails',
    maxResults: '50',
  });
  if (pageToken) query.set('pageToken', pageToken);

  const data = await youtubeRequest<{
    nextPageToken?: string;
    pollingIntervalMillis?: number;
    items?: Array<{
      id: string;
      snippet?: {
        displayMessage?: string;
        publishedAt?: string;
      };
      authorDetails?: {
        displayName?: string;
        isChatOwner?: boolean;
        isChatModerator?: boolean;
        isChatSponsor?: boolean;
      };
    }>;
  }>(`/liveChat/messages?${query.toString()}`);

  const messages: LivestreamChatMessage[] = (data.items ?? []).map((item) => {
    const isOwner = Boolean(item.authorDetails?.isChatOwner);
    const isMod = Boolean(item.authorDetails?.isChatModerator);
    const badges: string[] = [];
    if (isOwner) badges.push('Host');
    if (isMod) badges.push('Mod');
    if (item.authorDetails?.isChatSponsor) badges.push('Member');

    return {
      id: `yt-${item.id}`,
      platform: 'youtube',
      author: item.authorDetails?.displayName || 'YouTube Viewer',
      role: isOwner ? 'host' : isMod ? 'mod' : 'viewer',
      message: item.snippet?.displayMessage || '',
      timestamp:
        item.snippet?.publishedAt?.slice(11, 16) + ' UTC' ||
        new Date().toISOString().slice(11, 16) + ' UTC',
      badges,
    };
  });

  return {
    messages,
    nextPageToken: data.nextPageToken,
    pollingIntervalMillis: data.pollingIntervalMillis ?? 5000,
  };
}

export async function postYouTubeLiveChatMessage(
  liveChatId: string,
  messageText: string
): Promise<void> {
  await youtubeRequest('/liveChat/messages?part=snippet', {
    method: 'POST',
    body: JSON.stringify({
      snippet: {
        liveChatId,
        type: 'textMessageEvent',
        textMessageDetails: {
          messageText: messageText.slice(0, 200),
        },
      },
    }),
  });
}

export async function uploadVideoMetadataToYouTube(input: {
  title: string;
  description: string;
  privacy: StreamPrivacy;
  tags: string[];
  categoryId: string;
  videoBuffer: Buffer;
}): Promise<{ videoId: string; watchUrl: string }> {
  const accessToken = await getValidYouTubeAccessToken();

  // Initiate resumable upload session
  const initRes = await fetch(
    `${YOUTUBE_UPLOAD_BASE}/videos?uploadType=resumable&part=snippet,status`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json; charset=UTF-8',
        'X-Upload-Content-Length': String(input.videoBuffer.byteLength),
        'X-Upload-Content-Type': 'video/webm',
      },
      body: JSON.stringify({
        snippet: {
          title: input.title.slice(0, 100),
          description: input.description,
          tags: input.tags.slice(0, 15),
          categoryId: input.categoryId || '27',
        },
        status: {
          privacyStatus: input.privacy,
          selfDeclaredMadeForKids: false,
        },
      }),
    }
  );

  if (!initRes.ok) {
    const errText = await initRes.text();
    throw new YouTubeAPIError(
      `Failed to start YouTube VOD upload (${initRes.status}): ${errText.slice(0, 180)}`,
      initRes.status
    );
  }

  const uploadUrl = initRes.headers.get('location');
  if (!uploadUrl) {
    throw new YouTubeAPIError('YouTube upload session did not return a Location URL.', 502);
  }

  const uploadRes = await fetch(uploadUrl, {
    method: 'PUT',
    headers: {
      'Content-Length': String(input.videoBuffer.byteLength),
      'Content-Type': 'video/webm',
    },
    body: new Uint8Array(input.videoBuffer),
  });

  if (!uploadRes.ok) {
    throw new YouTubeAPIError(
      `YouTube video binary upload failed (${uploadRes.status}).`,
      uploadRes.status
    );
  }

  const videoJson = (await uploadRes.json()) as { id?: string };
  if (!videoJson.id) {
    throw new YouTubeAPIError('YouTube upload completed without a video ID.', 502);
  }

  return {
    videoId: videoJson.id,
    watchUrl: `https://www.youtube.com/watch?v=${videoJson.id}`,
  };
}

export function getRawStreamKeyForCopy(streamId: string): string | null {
  const creds = loadCredentials();
  if (!creds?.streamKeysById) return null;
  return creds.streamKeysById[streamId] ?? null;
}
