import gettingStartedMd from '@/docs/getting-started.md?raw';
import dashboardGuideMd from '@/docs/dashboard-guide.md?raw';
import tradingGuideMd from '@/docs/trading-guide.md?raw';
import copyTradingMd from '@/docs/copy-trading.md?raw';
import aiSignalsMd from '@/docs/ai-signals.md?raw';
import livestreamMd from '@/docs/livestream.md?raw';
import settingsMd from '@/docs/settings.md?raw';
import faqMd from '@/docs/faq.md?raw';
import apiReferenceMd from '@/docs/api-reference.md?raw';
import type { NavRoute } from '@/types/trading';

export type DocSlug =
  | 'getting-started'
  | 'dashboard-guide'
  | 'trading-guide'
  | 'copy-trading'
  | 'ai-signals'
  | 'livestream'
  | 'settings'
  | 'faq'
  | 'api-reference';

export interface DocHeading {
  id: string;
  text: string;
  level: 2 | 3;
}

export interface VideoTutorialItem {
  id: string;
  title: string;
  duration: string;
  youtubeId: string;
  relatedSlug: DocSlug;
  summary: string;
  steps: string[];
}

export interface DocSection {
  slug: DocSlug;
  title: string;
  category: 'Core' | 'Execution' | 'Automation' | 'Platform';
  description: string;
  readTime: string;
  updatedAt: string;
  markdown: string;
  relatedRoute?: NavRoute;
  relatedRouteLabel?: string;
  screenshot?: {
    src: string;
    alt: string;
    caption: string;
  };
  githubEditUrl: string;
}

const GITHUB_EDIT_BASE =
  'https://github.com/sergiumurgescu88-lgtm/8788/edit/main/docs';

export const DOC_SECTIONS: DocSection[] = [
  {
    slug: 'getting-started',
    title: 'Getting Started',
    category: 'Core',
    description:
      'Create your account, verify mandatory 2FA, learn the Spot Gold layout, place your first order, and configure real-time price alerts.',
    readTime: '4 min read',
    updatedAt: 'December 2026',
    markdown: gettingStartedMd,
    relatedRoute: 'overview',
    relatedRouteLabel: 'Open Dashboard',
    screenshot: {
      src: '/src/assets/images/docs_terminal_walkthrough_1796943215656.jpg',
      alt: 'AurumDesk XAUUSD Spot Gold terminal layout with candlestick chart and order ticket',
      caption: 'Figure 1 — Spot Gold chart, EMA overlays, and Quick Trade order ticket.',
    },
    githubEditUrl: `${GITHUB_EDIT_BASE}/getting-started.md`,
  },
  {
    slug: 'dashboard-guide',
    title: 'Dashboard Guide',
    category: 'Core',
    description:
      'Navigate sidebar modules, read live ticker updates, track equity and daily FTMO drawdown limits, and manage open tickets.',
    readTime: '4 min read',
    updatedAt: 'December 2026',
    markdown: dashboardGuideMd,
    relatedRoute: 'overview',
    relatedRouteLabel: 'View Dashboard',
    githubEditUrl: `${GITHUB_EDIT_BASE}/dashboard-guide.md`,
  },
  {
    slug: 'trading-guide',
    title: 'Trading Guide',
    category: 'Execution',
    description:
      'Place Market, Limit, and Stop orders, compute XAUUSD P&L per lot size, apply FTMO 1% risk math, and combine technical indicators.',
    readTime: '6 min read',
    updatedAt: 'December 2026',
    markdown: tradingGuideMd,
    relatedRoute: 'terminal',
    relatedRouteLabel: 'Open Trading Terminal',
    screenshot: {
      src: '/src/assets/images/docs_terminal_walkthrough_1796943215656.jpg',
      alt: 'Trading terminal showing XAUUSD candlesticks, Volume Profile, and buy/sell controls',
      caption: 'Figure 2 — Market execution, Stop Loss / Take Profit placement, and open ticket telemetry.',
    },
    githubEditUrl: `${GITHUB_EDIT_BASE}/trading-guide.md`,
  },
  {
    slug: 'copy-trading',
    title: 'Copy Trading',
    category: 'Automation',
    description:
      'Evaluate verified Spot Gold portfolio managers, configure proportional or fixed lot scaling, enforce equity stop-outs, and monitor returns.',
    readTime: '5 min read',
    updatedAt: 'December 2026',
    markdown: copyTradingMd,
    relatedRoute: 'copy-trading',
    relatedRouteLabel: 'Explore Copy Trading',
    screenshot: {
      src: '/src/assets/images/docs_copy_trading_desk_1796943216596.jpg',
      alt: 'Copy trading leaderboard with trader equity sparklines and risk multiplier controls',
      caption: 'Figure 3 — Verified leaderboard, portfolio allocation, and multiplier risk sliders.',
    },
    githubEditUrl: `${GITHUB_EDIT_BASE}/copy-trading.md`,
  },
  {
    slug: 'ai-signals',
    title: 'AI Signals',
    category: 'Automation',
    description:
      'Interpret directional signal anatomy, multi-timeframe confidence scores, strategy backtesting, and automated session alerts.',
    readTime: '5 min read',
    updatedAt: 'December 2026',
    markdown: aiSignalsMd,
    relatedRoute: 'signals',
    relatedRouteLabel: 'Open Signals Hub',
    screenshot: {
      src: '/src/assets/images/docs_ai_signals_engine_1796943216653.jpg',
      alt: 'AI Signals confluence matrix with bullish and caution confidence bars and backtest curve',
      caption: 'Figure 4 — Multi-timeframe confluence scoring paired with strategy backtest equity distribution.',
    },
    githubEditUrl: `${GITHUB_EDIT_BASE}/ai-signals.md`,
  },
  {
    slug: 'livestream',
    title: 'Livestream',
    category: 'Execution',
    description:
      'Join live London and New York trading sessions, use moderated chat commands, and copy featured setups directly to Quick Trade.',
    readTime: '4 min read',
    updatedAt: 'December 2026',
    markdown: livestreamMd,
    relatedRoute: 'livestream',
    relatedRouteLabel: 'Open Live Stream',
    screenshot: {
      src: '/src/assets/images/docs_livestream_desk_1796943217175.jpg',
      alt: 'Live trading broadcast view paired with moderated chat and one-click trade copy panel',
      caption: 'Figure 5 — Broadcast chart feed, moderated chat commands, and one-click setup copier.',
    },
    githubEditUrl: `${GITHUB_EDIT_BASE}/livestream.md`,
  },
  {
    slug: 'settings',
    title: 'Settings',
    category: 'Platform',
    description:
      'Connect cTrader Open API live or demo accounts, set default risk parameters, enable mandatory 2FA/IP whitelists, and manage GDPR exports.',
    readTime: '5 min read',
    updatedAt: 'December 2026',
    markdown: settingsMd,
    relatedRoute: 'settings',
    relatedRouteLabel: 'Open Settings',
    githubEditUrl: `${GITHUB_EDIT_BASE}/settings.md`,
  },
  {
    slug: 'faq',
    title: 'FAQ',
    category: 'Platform',
    description:
      'Quick answers covering XAUUSD spot pricing, demo vs live broker execution, 2FA troubleshooting, and desk support contacts.',
    readTime: '4 min read',
    updatedAt: 'December 2026',
    markdown: faqMd,
    githubEditUrl: `${GITHUB_EDIT_BASE}/faq.md`,
  },
  {
    slug: 'api-reference',
    title: 'API Reference',
    category: 'Platform',
    description:
      'REST v1 endpoints, rate limits, cookie/JWT authentication, trade execution schemas, GDPR routes, and live WebSocket payloads.',
    readTime: '6 min read',
    updatedAt: 'December 2026',
    markdown: apiReferenceMd,
    githubEditUrl: `${GITHUB_EDIT_BASE}/api-reference.md`,
  },
];

export const VIDEO_TUTORIALS: VideoTutorialItem[] = [
  {
    id: 'vid-onboarding',
    title: '01. Workspace Setup, cTrader Sync & Your First XAUUSD Trade',
    duration: '06:42',
    youtubeId: 'ysz5S6PUM-U',
    relatedSlug: 'getting-started',
    summary:
      'Walk through account registration, enabling authenticator 2FA, connecting cTrader demo telemetry, and placing a protected Limit order.',
    steps: [
      'Register and verify your email code inside the Sign In modal.',
      'Open Settings -> Security & Compliance to scan and verify your 6-digit TOTP secret.',
      'Verify Spot Gold live Bid/Ask ticks around $3,705 in the top price ribbon.',
      'Enter lot size, Stop Loss, and Take Profit in Quick Trade and submit your first order.',
    ],
  },
  {
    id: 'vid-risk-indicators',
    title: '02. Spot Gold Risk Math, SMC Order Blocks & Indicator Confluence',
    duration: '08:15',
    youtubeId: 'aqz-KE-bpKQ',
    relatedSlug: 'trading-guide',
    summary:
      'Calculate exact XAUUSD pip values per lot size and layer EMA 50/200, RSI divergence, and Volume Profile levels cleanly.',
    steps: [
      'Switch to Trading from the sidebar and expand the 15m / 1H candlestick viewport.',
      'Size risk to 1% of account balance: Risk USD / (Stop Distance x 100) = Lots.',
      'Compare Volume Profile POC levels against Smart Money Concepts Break of Structure markers.',
    ],
  },
  {
    id: 'vid-copy-signals',
    title: '03. Copy Trading Risk Multipliers & AI Signal Backtesting',
    duration: '07:28',
    youtubeId: 'jNQXAC9IVRw',
    relatedSlug: 'copy-trading',
    summary:
      'Filter verified leaders by max drawdown, attach a 0.5x–1.0x multiplier with an equity floor, and backtest signal confluence.',
    steps: [
      'Open Copy Trading and inspect Profit Factor, Sharpe ratio, and max drawdown under 8%.',
      'Select Proportional Equity or Fixed Lot replication with mandatory daily loss pause.',
      'Validate AI Signal rules in Backtester before subscribing to 80%+ confidence alerts.',
    ],
  },
  {
    id: 'vid-livestream',
    title: '04. Trading Live London/NY Sessions & Chat Bot Commands',
    duration: '05:19',
    youtubeId: 'M7lc1UVf-VE',
    relatedSlug: 'livestream',
    summary:
      'Watch live studio analysis, use !rules / !symbol / !entry chat commands, and pre-fill trade tickets in one click.',
    steps: [
      'Launch Live Stream during London Open (07:00 UTC) or New York Open (13:30 UTC).',
      'Use !symbol and !rules in moderated chat to verify spread and FTMO boundaries.',
      'Click Copy Setup to Order Ticket on the featured stream card and verify your final lot size.',
    ],
  },
];

export function slugifyHeading(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[`*_~[\]()]/g, '')
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-');
}

export function extractHeadings(markdown: string): DocHeading[] {
  const headings: DocHeading[] = [];
  const lines = markdown.split(/\r?\n/);
  let inCodeFence = false;

  for (const line of lines) {
    if (line.trim().startsWith('```')) {
      inCodeFence = !inCodeFence;
      continue;
    }
    if (inCodeFence) continue;

    const h2 = /^##\s+(.+)$/.exec(line);
    if (h2) {
      const text = h2[1].trim();
      headings.push({ id: slugifyHeading(text), text, level: 2 });
      continue;
    }
    const h3 = /^###\s+(.+)$/.exec(line);
    if (h3) {
      const text = h3[1].trim();
      headings.push({ id: slugifyHeading(text), text, level: 3 });
    }
  }
  return headings;
}

export interface DocSearchResult {
  slug: DocSlug;
  title: string;
  category: DocSection['category'];
  headingMatch?: string;
  headingId?: string;
  snippet: string;
  score: number;
}

export function searchDocs(query: string): DocSearchResult[] {
  const trimmed = query.trim().toLowerCase();
  if (!trimmed) return [];

  const terms = trimmed.split(/\s+/).filter(Boolean);
  const results: DocSearchResult[] = [];

  for (const doc of DOC_SECTIONS) {
    const titleLower = doc.title.toLowerCase();
    const descLower = doc.description.toLowerCase();
    const bodyLower = doc.markdown.toLowerCase();
    const headings = extractHeadings(doc.markdown);

    let score = 0;
    for (const term of terms) {
      if (titleLower.includes(term)) score += 10;
      if (descLower.includes(term)) score += 4;
      if (bodyLower.includes(term)) score += 2;
    }

    if (score === 0) continue;

    const matchedHeading = headings.find((h) =>
      terms.some((t) => h.text.toLowerCase().includes(t))
    );

    const plainLines = doc.markdown
      .replace(/```[\s\S]*?```/g, ' ')
      .split(/\r?\n/)
      .map((l) => l.replace(/^#+\s*/, '').replace(/[*`|]/g, '').trim())
      .filter((l) => l.length > 20);

    const bestLine =
      plainLines.find((line) =>
        terms.some((t) => line.toLowerCase().includes(t))
      ) ?? doc.description;

    results.push({
      slug: doc.slug,
      title: doc.title,
      category: doc.category,
      headingMatch: matchedHeading?.text,
      headingId: matchedHeading?.id,
      snippet: bestLine.length > 150 ? `${bestLine.slice(0, 147)}...` : bestLine,
      score,
    });
  }

  return results.sort((a, b) => b.score - a.score);
}

export function parseYouTubeVideoId(input: string): string | null {
  const raw = input.trim();
  if (!raw) return null;
  if (/^[a-zA-Z0-9_-]{11}$/.test(raw)) return raw;
  try {
    const url = new URL(raw);
    if (url.hostname.includes('youtu.be')) {
      const id = url.pathname.replace(/^\//, '').slice(0, 11);
      return /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
    }
    const v = url.searchParams.get('v');
    if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) return v;
    const embedMatch = /\/embed\/([a-zA-Z0-9_-]{11})/.exec(url.pathname);
    if (embedMatch) return embedMatch[1];
  } catch {
    return null;
  }
  return null;
}
