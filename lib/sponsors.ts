export type SponsorCategory = 'broker' | 'tool';

export interface SponsorPartner {
  id: string;
  name: string;
  category: SponsorCategory;
  tagline: string;
  headline: string;
  reviewSummary: string;
  rating: number;
  commissionModel: string;
  promoCode: string;
  affiliateUrl: string;
  clickCount: number;
  conversionCount: number;
  webinarTitle?: string;
  webinarDateIso?: string;
  webinarRegistrants: number;
}

export interface WebinarRegistration {
  id: string;
  partnerId: string;
  email: string;
  name: string;
  registeredAt: string;
}

const g = globalThis as typeof globalThis & {
  __aurumSponsors?: {
    partners: SponsorPartner[];
    webinarRegistrations: WebinarRegistration[];
  };
};

function getSponsorStore() {
  if (!g.__aurumSponsors) {
    g.__aurumSponsors = {
      partners: [
        {
          id: 'sp-ftmo',
          name: 'FTMO Institutional Prop Firm',
          category: 'broker',
          tagline: '96% Funding Rate Battleground · Up to $400k Scaling',
          headline: 'Official Prop Firm Challenge Partner of Sergiu Murgescu',
          reviewSummary:
            'Strict 5% daily drawdown enforcement matches our automated risk desk. Deep XAUUSD liquidity during London/NY overlaps with tight spreads and fast bi-weekly profit splits.',
          rating: 4.9,
          commissionModel: '$140 CPA + 8% recurring challenge referrals',
          promoCode: 'NIGHTMARE96',
          affiliateUrl: 'https://ftmo.com/?ref=sergiumurgescu',
          clickCount: 318,
          conversionCount: 64,
          webinarTitle:
            'Passing $200k Prop Challenges Without Blowing Daily Drawdown',
          webinarDateIso: new Date(Date.now() + 3 * 86_400_000).toISOString(),
          webinarRegistrants: 142,
        },
        {
          id: 'sp-icmarkets',
          name: 'IC Markets Raw ECN',
          category: 'broker',
          tagline: '0.0–0.8 pip XAUUSD Raw Spreads · 1:500 Leverage',
          headline: 'Primary Live Liquidity Execution Venue',
          reviewSummary:
            'Sub-millisecond NY4 & LD4 Equinix execution minimizes slippage during CPI and FOMC news releases when scalping Gold.',
          rating: 4.8,
          commissionModel: '$4/lot IB rebate + $250 qualified deposit CPA',
          promoCode: 'SERGIURAW',
          affiliateUrl: 'https://www.icmarkets.com/?camp=sergiu96',
          clickCount: 204,
          conversionCount: 41,
          webinarTitle:
            'Zero-Spread Gold Scalping During NY Open Order Flow',
          webinarDateIso: new Date(Date.now() + 6 * 86_400_000).toISOString(),
          webinarRegistrants: 89,
        },
        {
          id: 'sp-tradingview',
          name: 'TradingView Essential & Plus',
          category: 'tool',
          tagline: 'Pine Script v5 Charting · Multi-Layout Institutional Desk',
          headline: 'Official Charting & Indicator Runtime Partner',
          reviewSummary:
            'Native hosting environment for our SMC Liquidity-Imbalance Scalper and Wyckoff VSA scripts with real-time webhook alerts.',
          rating: 4.9,
          commissionModel: '30% partner share + $15 user credit',
          promoCode: 'MURGESCUTV',
          affiliateUrl: 'https://www.tradingview.com/?aff_id=sergiu96',
          clickCount: 412,
          conversionCount: 93,
          webinarRegistrants: 0,
        },
        {
          id: 'sp-tradingreplay',
          name: 'TradingReplay Pro Backtester',
          category: 'tool',
          tagline: 'Tick-by-Tick XAUUSD Replay & Session Drills',
          headline: '100-Trade Weekend Drill Partner',
          reviewSummary:
            'Accelerate tape reading skill by replaying 12 months of London and New York open liquidity sweeps in a single afternoon.',
          rating: 4.7,
          commissionModel: '25% recurring SaaS revenue share',
          promoCode: 'REPLAY96',
          affiliateUrl: 'https://tradingreplay.com/?via=sergiu96',
          clickCount: 156,
          conversionCount: 28,
          webinarTitle:
            'Backtesting 1,000 XAUUSD SMC Setups Before Live Risk',
          webinarDateIso: new Date(Date.now() + 9 * 86_400_000).toISOString(),
          webinarRegistrants: 67,
        },
      ],
      webinarRegistrations: [],
    };
  }
  return g.__aurumSponsors;
}

export function listSponsorPartners(): {
  partners: SponsorPartner[];
  totalClicks: number;
  totalConversions: number;
} {
  const store = getSponsorStore();
  return {
    partners: store.partners,
    totalClicks: store.partners.reduce((s, p) => s + p.clickCount, 0),
    totalConversions: store.partners.reduce((s, p) => s + p.conversionCount, 0),
  };
}

export function recordSponsorClick(partnerId: string): SponsorPartner | null {
  const store = getSponsorStore();
  const partner = store.partners.find((p) => p.id === partnerId);
  if (!partner) return null;
  partner.clickCount += 1;
  return partner;
}

export function registerSponsorWebinar(input: {
  partnerId: string;
  email: string;
  name: string;
}): {
  registration: WebinarRegistration;
  partner: SponsorPartner;
} {
  const store = getSponsorStore();
  const partner = store.partners.find((p) => p.id === input.partnerId);
  if (!partner) {
    throw new Error('Partner webinar not found.');
  }

  const registration: WebinarRegistration = {
    id: `web-${Date.now()}`,
    partnerId: partner.id,
    email: input.email.trim().toLowerCase(),
    name: input.name.trim(),
    registeredAt: new Date().toISOString(),
  };

  store.webinarRegistrations.unshift(registration);
  partner.webinarRegistrants += 1;
  return { registration, partner };
}
