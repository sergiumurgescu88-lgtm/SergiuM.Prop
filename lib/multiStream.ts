import type {
  LivestreamChatMessage,
  MultiStreamTarget,
  StreamPlatform,
} from './livestreamTypes.ts';
import { maskSecretValue } from './youtube.ts';

const DEFAULT_TARGETS: MultiStreamTarget[] = [
  {
    platform: 'youtube',
    label: 'YouTube Live',
    enabled: true,
    rtmpUrl: 'rtmp://a.rtmp.youtube.com/live2',
    streamKeyMasked: 'Auto-bound via OAuth',
    hasStreamKey: false,
    status: 'standby',
  },
  {
    platform: 'twitch',
    label: 'Twitch',
    enabled: false,
    rtmpUrl: 'rtmp://live.twitch.tv/app',
    streamKeyMasked: 'Not configured',
    hasStreamKey: false,
    status: 'standby',
  },
  {
    platform: 'facebook',
    label: 'Facebook Live',
    enabled: false,
    rtmpUrl: 'rtmps://live-api-s.facebook.com:443/rtmp',
    streamKeyMasked: 'Not configured',
    hasStreamKey: false,
    status: 'standby',
  },
  {
    platform: 'tiktok',
    label: 'TikTok Live',
    enabled: false,
    rtmpUrl: 'rtmps://push-rtmp-f5-va01.tiktokcdn.com/stage',
    streamKeyMasked: 'Not configured',
    hasStreamKey: false,
    status: 'standby',
  },
];

// Keep raw RTMP stream keys strictly server-side in memory (never exposed to browser GETs)
const globalRtmp = globalThis as typeof globalThis & {
  __aurumMultiStreamKeys?: Record<string, string>;
};
const rtmpSecrets = (globalRtmp.__aurumMultiStreamKeys ??= {});

export function getInitialMultiStreamTargets(): MultiStreamTarget[] {
  return DEFAULT_TARGETS.map((t) => ({ ...t }));
}

export function updateMultiStreamTarget(
  targets: MultiStreamTarget[],
  patch: {
    platform: 'youtube' | 'twitch' | 'facebook' | 'tiktok';
    enabled?: boolean;
    rtmpUrl?: string;
    streamKey?: string;
  },
  isStreamLive: boolean
): MultiStreamTarget[] {
  return targets.map((target) => {
    if (target.platform !== patch.platform) return target;

    if (patch.streamKey !== undefined && patch.streamKey.trim()) {
      const cleanKey = patch.streamKey.trim();
      rtmpSecrets[target.platform] = cleanKey;
    }

    const hasKey =
      Boolean(rtmpSecrets[target.platform]) || target.hasStreamKey;
    const masked = patch.streamKey?.trim()
      ? maskSecretValue(patch.streamKey.trim())
      : target.streamKeyMasked;

    const enabled = patch.enabled ?? target.enabled;

    return {
      ...target,
      enabled,
      rtmpUrl: patch.rtmpUrl?.trim() || target.rtmpUrl,
      streamKeyMasked: masked,
      hasStreamKey: hasKey,
      status:
        enabled && isStreamLive && (hasKey || target.platform === 'youtube')
          ? 'streaming'
          : 'standby',
      lastSyncAt: new Date().toISOString(),
    };
  });
}

function sanitizeRtmpPathForConfig(url: string): string {
  // Strip any newlines/semicolons/braces to prevent nginx config injection
  return url.replace(/[\r\n;{}\s]/g, '');
}

export function generateNginxRtmpConfig(
  targets: MultiStreamTarget[],
  includePlaceholderTokens = true
): string {
  const pushDirectives = targets
    .filter((t) => t.enabled)
    .map((t) => {
      const cleanUrl = sanitizeRtmpPathForConfig(t.rtmpUrl).replace(/\/+$/, '');
      const keyPlaceholder = t.hasStreamKey
        ? `<${t.platform.toUpperCase()}_STREAM_KEY_STORED_ON_SERVER>`
        : `<YOUR_${t.platform.toUpperCase()}_STREAM_KEY>`;
      return `            # ${t.label}\n            push ${cleanUrl}/${
        includePlaceholderTokens ? keyPlaceholder : 'STREAM_KEY'
      };`;
    })
    .join('\n\n');

  return `# PropPayouts Dashboard 24/7 Multi-Platform Nginx RTMP Relay Configuration
# Point OBS Studio Stream Server -> rtmp://localhost:1935/live
worker_processes auto;
rtmp_auto_push on;

events {
    worker_connections 1024;
}

rtmp {
    server {
        listen 1935;
        chunk_size 4096;

        application live {
            live on;
            record off;
            wait_key on;
            wait_video on;

            # Simultaneous multi-platform RTMP targets
${
  pushDirectives ||
  '            # Enable at least one platform in PropPayouts Dashboard Livestream Dashboard'
}
        }
    }
}
`;
}

export function normalizeUnifiedChatMessage(input: {
  platform: StreamPlatform;
  author: string;
  message: string;
  role?: 'host' | 'ai' | 'bot' | 'mod' | 'viewer';
}): LivestreamChatMessage {
  const platformBadgeMap: Record<StreamPlatform, string> = {
    youtube: 'YT',
    twitch: 'TW',
    facebook: 'FB',
    tiktok: 'TT',
    desk: 'DESK',
  };

  return {
    id: `chat-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    platform: input.platform,
    author: input.author.trim().slice(0, 48),
    role: input.role ?? 'viewer',
    message: input.message.trim().slice(0, 400),
    timestamp: `${new Date().toISOString().slice(11, 16)} UTC`,
    badges: [platformBadgeMap[input.platform]],
  };
}
