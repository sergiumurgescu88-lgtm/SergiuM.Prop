'use client';

import { useState } from 'react';
import {
  Award,
  Calendar,
  CheckCircle2,
  ExternalLink,
  Star,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import type { SponsorPartner } from '@/lib/sponsors';

interface SponsorsSectionProps {
  partners: SponsorPartner[];
  totalClicks: number;
  totalConversions: number;
  onRefresh: (data: {
    partners: SponsorPartner[];
    totalClicks: number;
    totalConversions: number;
  }) => void;
}

export function SponsorsSection({
  partners,
  totalClicks,
  totalConversions,
  onRefresh,
}: SponsorsSectionProps) {
  const [webinarPartnerId, setWebinarPartnerId] = useState(
    partners.find((p) => p.webinarTitle)?.id ?? ''
  );
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [rsvpMessage, setRsvpMessage] = useState<string | null>(null);

  const handleAffiliateClick = async (partnerId: string) => {
    try {
      const res = await fetch('/api/monetization/sponsors/click', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'PropPayoutsClient',
        },
        body: JSON.stringify({ partnerId }),
      });
      if (res.ok) {
        onRefresh(await res.json());
      }
    } catch {
      // Non-blocking tracking
    }
  };

  const handleWebinarSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!webinarPartnerId || !name.trim() || !email.trim()) return;
    setBusy(true);
    setRsvpMessage(null);
    try {
      const res = await fetch('/api/monetization/sponsors/webinar', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'PropPayoutsClient',
        },
        body: JSON.stringify({
          partnerId: webinarPartnerId,
          name: name.trim(),
          email: email.trim(),
        }),
      });
      const json = await res.json();
      if (res.ok) {
        onRefresh(json);
        setRsvpMessage(
          `Confirmed seat for ${json.partner.webinarTitle} (${json.partner.webinarRegistrants} registered).`
        );
        setName('');
        setEmail('');
      }
    } finally {
      setBusy(false);
    }
  };

  const webinarPartners = partners.filter((p) => Boolean(p.webinarTitle));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 dark:border-[#1E2430] bg-white dark:bg-[#101318] px-5 py-4 text-xs">
        <div>
          <p className="font-semibold uppercase tracking-wider text-[#B45309] dark:text-[#FFD700]">
            Sponsored Content · Broker &amp; Tool Partnerships
          </p>
          <p className="mt-0.5 text-slate-500 dark:text-slate-400">
            Vetted institutional prop firms, ECN brokers, and backtesting tools partnered with Sergiu Murgescu.
          </p>
        </div>
        <div className="flex items-center gap-5 font-mono tabular-nums">
          <div>
            <span className="block text-[10px] uppercase text-slate-400">
              Partner Clicks
            </span>
            <span className="text-sm font-bold text-slate-900 dark:text-white">
              {totalClicks}
            </span>
          </div>
          <div>
            <span className="block text-[10px] uppercase text-slate-400">
              Qualified Conversions
            </span>
            <span className="text-sm font-bold text-emerald-500">
              {totalConversions}
            </span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {partners.map((partner) => (
          <Card
            key={partner.id}
            title={partner.name}
            subtitle={partner.tagline}
            action={
              <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-[#D4AF37]">
                <Star className="h-3.5 w-3.5 fill-current" />
                {partner.rating.toFixed(1)}
              </span>
            }
          >
            <div className="space-y-3 text-xs">
              <div className="font-semibold text-slate-900 dark:text-white">
                {partner.headline}
              </div>
              <p className="leading-relaxed text-slate-600 dark:text-slate-300">
                {partner.reviewSummary}
              </p>

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-[#242934] bg-slate-50 dark:bg-[#131822] px-3 py-2 font-mono text-[11px]">
                <span className="text-slate-500">
                  Promo Code:{' '}
                  <strong className="text-[#D4AF37]">{partner.promoCode}</strong>
                </span>
                <span className="text-slate-400">
                  {partner.clickCount} clicks · {partner.conversionCount} sign-ups
                </span>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-500">
                  <Award className="h-3.5 w-3.5 text-[#D4AF37]" />
                  {partner.commissionModel}
                </span>
                <a
                  href={partner.affiliateUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => void handleAffiliateClick(partner.id)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#FFD700] hover:bg-[#FFC400] px-3 py-1.5 text-xs font-semibold text-[#090B0E]"
                >
                  Open Partner Offer
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </div>
          </Card>
        ))}
      </div>

      {webinarPartners.length > 0 && (
        <Card
          title="Co-Branded Partner Webinars"
          subtitle="Live joint masterclasses hosted by Sergiu Murgescu & institutional broker partners"
        >
          <form
            onSubmit={handleWebinarSubmit}
            className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
          >
            <div className="md:col-span-5">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Select Co-Branded Webinar
              </label>
              <select
                value={webinarPartnerId}
                onChange={(e) => setWebinarPartnerId(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-[#242934] bg-white dark:bg-[#131822] px-3 py-2 text-xs text-slate-900 dark:text-white"
              >
                {webinarPartners.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} — {p.webinarTitle} ({p.webinarRegistrants} seats)
                  </option>
                ))}
              </select>
            </div>
            <div className="md:col-span-2">
              <Input
                label="Your Name"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Alex M."
              />
            </div>
            <div className="md:col-span-3">
              <Input
                label="Email Address"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="trader@domain.com"
              />
            </div>
            <div className="md:col-span-2">
              <Button
                type="submit"
                variant="primary"
                loading={busy}
                className="w-full"
                leftIcon={<Calendar className="h-3.5 w-3.5" />}
              >
                Reserve Seat
              </Button>
            </div>
          </form>

          {rsvpMessage && (
            <div className="mt-3 flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{rsvpMessage}</span>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
