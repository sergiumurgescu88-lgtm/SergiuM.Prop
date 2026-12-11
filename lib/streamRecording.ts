import type {
  HighlightClip,
  LivestreamDeskSnapshot,
  RecordingSessionState,
  StreamPrivacy,
  VideoChapter,
} from './livestreamTypes.ts';
import { uploadVideoMetadataToYouTube } from './youtube.ts';

export function formatTimecode(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(clamped / 3600);
  const mins = Math.floor((clamped % 3600) / 60);
  const secs = clamped % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(
      2,
      '0'
    )}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function createInitialRecordingState(): RecordingSessionState {
  return {
    id: `rec-${Date.now()}`,
    status: 'idle',
    durationSec: 0,
    chapters: [
      {
        id: 'chap-0',
        timestampSec: 0,
        timecode: '00:00',
        label: 'Session Open & XAUUSD Liquidity Map (Sergiu Murgescu)',
        category: 'session',
      },
    ],
    highlights: [],
  };
}

export function addTradeChapter(
  recording: RecordingSessionState,
  input: {
    label: string;
    category?: 'session' | 'trade' | 'target';
    timestampSec?: number;
  }
): RecordingSessionState {
  const sec =
    input.timestampSec !== undefined
      ? Math.max(0, Math.floor(input.timestampSec))
      : recording.startedAt
      ? Math.max(
          1,
          Math.floor((Date.now() - Date.parse(recording.startedAt)) / 1000)
        )
      : recording.chapters.length * 420;

  const chapter: VideoChapter = {
    id: `chap-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestampSec: sec,
    timecode: formatTimecode(sec),
    label: input.label.trim().slice(0, 96),
    category: input.category ?? 'trade',
  };

  return {
    ...recording,
    chapters: [...recording.chapters, chapter].sort(
      (a, b) => a.timestampSec - b.timestampSec
    ),
  };
}

export function detectHighlightMoments(
  recording: RecordingSessionState,
  desk: LivestreamDeskSnapshot
): HighlightClip[] {
  const existingIds = new Set(recording.highlights.map((h) => h.title));
  const candidates: HighlightClip[] = [...recording.highlights];

  const baseSec = Math.max(45, recording.durationSec || 600);

  desk.recentTrades.slice(0, 4).forEach((trade, idx) => {
    const absPnl = Math.abs(trade.pnl);
    if (absPnl < 250) return;

    const pnlText = `${trade.pnl >= 0 ? '+' : ''}$${trade.pnl.toFixed(0)}`;
    const title = `XAUUSD ${trade.side} ${pnlText} Institutional Execution #Shorts`;
    if (existingIds.has(title)) return;

    const endSec = Math.max(60, baseSec - idx * 140);
    const startSec = Math.max(0, endSec - 58);

    candidates.push({
      id: `hl-${Date.now()}-${idx}`,
      title,
      startSec,
      endSec,
      durationSec: endSec - startSec,
      reason:
        trade.pnl >= 0
          ? `High-R:R XAUUSD ${trade.side} capture (${pnlText})`
          : `Risk-managed stop review (${pnlText})`,
      pnlImpact: trade.pnl,
      aspectRatio: '9:16',
      hashtags: ['#XAUUSD', '#GoldTrading', '#SMC', '#FTMO', '#Shorts'],
      status: 'ready',
      createdAt: new Date().toISOString(),
    });
  });

  if (desk.dailyPnl >= desk.dailyTarget * 0.75) {
    const targetTitle = `Daily Gold Target Reached (+$${desk.dailyPnl.toFixed(
      0
    )}) · Sergiu Murgescu #Shorts`;
    if (!existingIds.has(targetTitle)) {
      const startSec = Math.max(0, baseSec - 60);
      candidates.push({
        id: `hl-target-${Date.now()}`,
        title: targetTitle,
        startSec,
        endSec: startSec + 59,
        durationSec: 59,
        reason: 'Daily profit milestone celebration & FTMO discipline recap',
        pnlImpact: desk.dailyPnl,
        aspectRatio: '9:16',
        hashtags: ['#GoldTrading', '#PropFirm', '#XAUUSD', '#Shorts'],
        status: 'ready',
        createdAt: new Date().toISOString(),
      });
    }
  }

  return candidates.slice(0, 8);
}

export function buildYouTubeChaptersDescription(
  baseDescription: string,
  chapters: VideoChapter[]
): string {
  const lines = chapters
    .slice()
    .sort((a, b) => a.timestampSec - b.timestampSec)
    .map((c) => `${c.timecode} ${c.label}`);

  return `${baseDescription.trim()}\n\n--- Trade Timestamps & Chapters ---\n${lines.join(
    '\n'
  )}`;
}

export async function publishRecordingVodToYouTube(input: {
  recording: RecordingSessionState;
  title: string;
  description: string;
  privacy: StreamPrivacy;
  categoryId: string;
  videoBase64?: string;
}): Promise<{ videoId: string; watchUrl: string }> {
  const fullDescription = buildYouTubeChaptersDescription(
    input.description,
    input.recording.chapters
  );

  // Use uploaded WebM recording buffer when captured in browser, otherwise require real media payload
  if (!input.videoBase64) {
    throw new Error(
      'Record a browser studio capture clip first (or attach a WebM recording) before uploading the VOD to YouTube.'
    );
  }

  const cleanBase64 = input.videoBase64.replace(/^data:[^;]+;base64,/, '');
  const videoBuffer = Buffer.from(cleanBase64, 'base64');

  return uploadVideoMetadataToYouTube({
    title: input.title,
    description: fullDescription,
    privacy: input.privacy,
    tags: ['XAUUSD', 'Gold Trading', 'Sergiu Murgescu', 'PropPayouts Dashboard', 'SMC'],
    categoryId: input.categoryId,
    videoBuffer,
  });
}
