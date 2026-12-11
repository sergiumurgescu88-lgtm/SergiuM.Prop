'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  Calendar,
  Compass,
  Loader2,
  Newspaper,
  Sparkles,
  Target,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { useAccountSummary } from '@/hooks/useAccountSummary';
import { useTradingStore } from '@/hooks/useTradingStore';
import type { InsightsDailyBrief } from '@/lib/aiAnalysisService';
import type { NewsImpactAnalysis } from '@/lib/newsAnalyzer';
import type { TradeSuggestion } from '@/lib/tradeSuggestions';
import {
  PlaceOrderModal,
  type PlaceOrderInitialValues,
} from '@/components/modals/PlaceOrderModal';
import { cn } from '@/lib/utils';

export function InsightsDashboardView() {
  const account = useAccountSummary();
  const positions = useTradingStore((s) => s.positions);
  const tradeHistory = useTradingStore((s) => s.tradeHistory);
  const quote = useTradingStore((s) => s.quote);

  const [archive, setArchive] = useState<InsightsDailyBrief[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loadingArchive, setLoadingArchive] = useState(true);
  const [generatingBrief, setGeneratingBrief] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Custom headline News Impact Analyzer state
  const [headlineInput, setHeadlineInput] = useState(
    'US Core CPI MoM prints 0.2% vs 0.3% consensus while 10Y Treasury yields drop 9 bps'
  );
  const [newsSymbol, setNewsSymbol] = useState('XAUUSD');
  const [analyzingNews, setAnalyzingNews] = useState(false);
  const [customNewsResult, setCustomNewsResult] = useState<NewsImpactAnalysis | null>(null);

  const [orderModalOpen, setOrderModalOpen] = useState(false);
  const [orderPreset, setOrderPreset] = useState<PlaceOrderInitialValues | undefined>(undefined);

  const fetchArchive = useCallback(async () => {
    setLoadingArchive(true);
    try {
      const resp = await fetch('/api/ai/insights', { credentials: 'include' });
      const data = await resp.json();
      if (resp.ok && Array.isArray(data.archive)) {
        setArchive(data.archive as InsightsDailyBrief[]);
        setSelectedId((prev) => prev ?? data.archive[0]?.id ?? null);
      }
    } catch {
      // ignore initial archive error
    } finally {
      setLoadingArchive(false);
    }
  }, []);

  useEffect(() => {
    void fetchArchive();
  }, [fetchArchive]);

  const generateFreshBrief = async () => {
    setGeneratingBrief(true);
    setErrorMsg(null);
    try {
      const resp = await fetch('/api/ai/insights', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'PropPayoutsClient',
        },
        body: JSON.stringify({
          symbol: 'XAUUSD',
          accountBalance: account.balance,
          accountEquity: account.equity,
          openPositions: positions.map((p) => ({
            symbol: p.symbol,
            side: p.side,
            volumeLots: p.volumeLots,
            pnl: (quote.mid - p.entryPrice) * p.volumeLots * 100 * (p.side === 'BUY' ? 1 : -1),
          })),
          recentTrades: tradeHistory.map((t) => ({
            symbol: t.symbol,
            side: t.side,
            realizedPnl: t.realizedPnl ?? 0,
          })),
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || 'Unable to generate daily AI insights.');
      }
      if (Array.isArray(data.archive)) {
        setArchive(data.archive as InsightsDailyBrief[]);
        setSelectedId(data.brief?.id ?? data.archive[0]?.id ?? null);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to generate daily AI insights.');
    } finally {
      setGeneratingBrief(false);
    }
  };

  const analyzeCustomHeadline = async () => {
    if (!headlineInput.trim()) return;
    setAnalyzingNews(true);
    setErrorMsg(null);
    try {
      const resp = await fetch('/api/ai/news-impact', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'PropPayoutsClient',
        },
        body: JSON.stringify({
          mode: 'single',
          headline: headlineInput.trim(),
          symbol: newsSymbol,
          timestamp: new Date().toISOString(),
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || 'News impact analysis failed.');
      }
      setCustomNewsResult(data as NewsImpactAnalysis);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'News impact analysis failed.');
    } finally {
      setAnalyzingNews(false);
    }
  };

  const openOrderFromOpportunity = (op: TradeSuggestion) => {
    setOrderPreset({
      symbol: op.symbol,
      side: op.side,
      orderType: op.orderType,
      quantity: op.positionSizeLots,
      slTpMode: 'price',
      stopLossInput: op.stopLoss,
      takeProfitInput: op.tp2,
    });
    setOrderModalOpen(true);
  };

  const activeBrief = archive.find((b) => b.id === selectedId) ?? archive[0] ?? null;

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <section className="rounded-xl border border-slate-200 dark:border-[#1E2430] bg-white dark:bg-[#101318] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              AI Daily Insights &amp; Personalized Coaching — Sergiu Murgescu: The Prop Firm Nightmare | 96% Funding Rate
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Multi-pair macro outlook, upcoming news volatility forecasts, live opportunities, and history-tailored feedback
            </p>
          </div>

          <button
            type="button"
            disabled={generatingBrief}
            onClick={() => void generateFreshBrief()}
            className="inline-flex items-center gap-2 rounded-lg bg-[#FFD700] hover:bg-[#FFC400] px-4 py-2 text-xs font-semibold text-[#090B0E] transition-colors disabled:opacity-60"
          >
            {generatingBrief ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Sparkles className="h-3.5 w-3.5" />
            )}
            <span>{generatingBrief ? 'Synthesizing Today’s Brief…' : 'Generate Today’s AI Brief'}</span>
          </button>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-600 dark:text-red-400"
          >
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Main Brief Content */}
        <div className="xl:col-span-9 space-y-6">
          {loadingArchive ? (
            <div className="rounded-xl border border-slate-200 dark:border-[#1E2430] bg-white dark:bg-[#101318] p-8 text-center text-xs text-slate-500">
              Loading daily insights archive…
            </div>
          ) : activeBrief ? (
            <>
              {/* Headline & Market Outlook */}
              <section className="rounded-xl border border-slate-200 dark:border-[#1E2430] bg-white dark:bg-[#101318] p-4 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-[#1E2430] pb-3">
                  <div>
                    <div className="text-[11px] font-mono text-[#B45309] dark:text-[#FFD700]">
                      {activeBrief.dateLabel} · {activeBrief.model || 'OpenRouter'}
                    </div>
                    <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                      {activeBrief.headline}
                    </h2>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {activeBrief.marketOutlook.map((item) => (
                    <div
                      key={item.symbol}
                      className="rounded-lg border border-slate-200 dark:border-[#1E2430] bg-slate-50 dark:bg-[#0D1016] p-3 space-y-2 text-xs"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2 font-mono font-semibold text-slate-900 dark:text-slate-100">
                          <span>{item.symbol}</span>
                          <span className="text-slate-400">·</span>
                          <span>{item.spot}</span>
                        </div>
                        <span
                          className={cn(
                            'inline-flex items-center gap-1 font-semibold',
                            item.bias === 'Bullish'
                              ? 'text-emerald-500'
                              : item.bias === 'Bearish'
                              ? 'text-red-500'
                              : 'text-amber-500'
                          )}
                        >
                          {item.bias === 'Bearish' ? (
                            <TrendingDown className="h-3.5 w-3.5" />
                          ) : (
                            <TrendingUp className="h-3.5 w-3.5" />
                          )}
                          {item.bias}
                        </span>
                      </div>
                      <p className="text-slate-600 dark:text-slate-300">{item.summary}</p>
                      <div className="flex items-center justify-between font-mono text-[11px] text-slate-500 tabular-nums pt-1 border-t border-slate-200 dark:border-[#1E2430]">
                        <span>S: {item.keySupport}</span>
                        <span>R: {item.keyResistance}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              {/* Key Levels & Personalized Recommendations */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <section className="rounded-xl border border-slate-200 dark:border-[#1E2430] bg-white dark:bg-[#101318] p-4 space-y-3">
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                    <Target className="h-4 w-4 text-[#FFD700]" />
                    <span>Key Levels to Watch</span>
                  </h2>
                  <div className="divide-y divide-slate-200 dark:divide-[#1E2430] text-xs">
                    {activeBrief.keyLevelsToWatch.map((lvl, idx) => (
                      <div key={idx} className="py-2.5 flex items-center justify-between gap-3">
                        <div>
                          <div className="font-semibold text-slate-900 dark:text-slate-100">
                            {lvl.symbol}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {lvl.note}
                          </div>
                        </div>
                        <span className="font-mono font-semibold text-[#D97706] dark:text-[#FFD700] tabular-nums">
                          {lvl.level}
                        </span>
                      </div>
                    ))}
                  </div>
                </section>

                <section className="rounded-xl border border-slate-200 dark:border-[#1E2430] bg-white dark:bg-[#101318] p-4 space-y-3">
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                    <Compass className="h-4 w-4 text-[#FFD700]" />
                    <span>Personalized Trading Recommendations</span>
                  </h2>
                  <div className="space-y-2.5 text-xs">
                    {activeBrief.personalizedRecommendations.map((rec, idx) => (
                      <div
                        key={idx}
                        className="rounded-lg border border-slate-200 dark:border-[#1E2430] bg-slate-50 dark:bg-[#0D1016] p-3 space-y-1"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-slate-900 dark:text-slate-100">
                            {rec.title}
                          </span>
                          <span className="font-mono text-[10px] text-[#B45309] dark:text-[#FFD700]">
                            {rec.category}
                          </span>
                        </div>
                        <p className="text-slate-600 dark:text-slate-300">{rec.advice}</p>
                      </div>
                    ))}
                  </div>
                </section>
              </div>

              {/* Trading Opportunities */}
              {activeBrief.opportunities.length > 0 && (
                <section className="rounded-xl border border-slate-200 dark:border-[#1E2430] bg-white dark:bg-[#101318] p-4 space-y-3">
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    AI FTMO Trading Opportunities
                  </h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {activeBrief.opportunities.map((op) => (
                      <div
                        key={op.id}
                        className="rounded-lg border border-slate-200 dark:border-[#1E2430] bg-slate-50 dark:bg-[#0D1016] p-3 space-y-2.5 text-xs"
                      >
                        <div className="flex items-center justify-between">
                          <span
                            className={cn(
                              'font-semibold',
                              op.side === 'BUY' ? 'text-emerald-500' : 'text-red-500'
                            )}
                          >
                            {op.side} {op.symbol} · {op.positionSizeLots} lots
                          </span>
                          <span className="font-mono text-[#D97706] dark:text-[#FFD700] font-semibold">
                            R:R 1:{op.riskRewardRatio.toFixed(1)} · {op.confidence}%
                          </span>
                        </div>
                        <div className="grid grid-cols-3 gap-2 font-mono tabular-nums text-[11px]">
                          <div>Entry: {op.entryPrice}</div>
                          <div className="text-red-500">SL: {op.stopLoss}</div>
                          <div className="text-emerald-500">TP2: {op.tp2}</div>
                        </div>
                        <p className="text-slate-600 dark:text-slate-300">{op.rationale}</p>
                        <button
                          type="button"
                          onClick={() => openOrderFromOpportunity(op)}
                          className="w-full rounded-lg bg-[#FFD700] hover:bg-[#FFC400] py-1.5 text-xs font-semibold text-[#090B0E] transition-colors"
                        >
                          Place This Setup
                        </button>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* News Impact Analyzer + Upcoming Macro Catalysts */}
              <section className="rounded-xl border border-slate-200 dark:border-[#1E2430] bg-white dark:bg-[#101318] p-4 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                    <Newspaper className="h-4 w-4 text-[#FFD700]" />
                    <span>News Impact Analyzer &amp; Economic Calendar</span>
                  </h2>
                </div>

                {/* Custom Headline Analyzer */}
                <div className="flex flex-col sm:flex-row gap-2">
                  <select
                    value={newsSymbol}
                    onChange={(e) => setNewsSymbol(e.target.value)}
                    className="rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-slate-50 dark:bg-[#0D1016] px-2.5 py-2 text-xs font-medium text-slate-900 dark:text-slate-100"
                  >
                    <option value="XAUUSD">XAUUSD</option>
                    <option value="EURUSD">EURUSD</option>
                    <option value="GBPUSD">GBPUSD</option>
                    <option value="USDJPY">USDJPY</option>
                  </select>
                  <input
                    type="text"
                    value={headlineInput}
                    onChange={(e) => setHeadlineInput(e.target.value)}
                    placeholder="Enter breaking news headline or macro release to forecast volatility & sentiment..."
                    className="flex-1 rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-slate-50 dark:bg-[#0D1016] px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                  />
                  <button
                    type="button"
                    disabled={analyzingNews}
                    onClick={() => void analyzeCustomHeadline()}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#FFD700] hover:bg-[#FFC400] px-4 py-2 text-xs font-semibold text-[#090B0E] disabled:opacity-60 whitespace-nowrap"
                  >
                    {analyzingNews ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="h-3.5 w-3.5" />
                    )}
                    <span>Analyze News</span>
                  </button>
                </div>

                {customNewsResult && (
                  <div className="rounded-lg border border-[#FFD700]/40 bg-[#FFD700]/5 p-3 space-y-1.5 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-slate-900 dark:text-slate-100">
                        {customNewsResult.symbol} · {customNewsResult.expectedDirection} ({customNewsResult.sentiment.toUpperCase()} {customNewsResult.sentimentScore > 0 ? '+' : ''}{customNewsResult.sentimentScore})
                      </span>
                      <span className="font-mono text-[#B45309] dark:text-[#FFD700] font-semibold">
                        Volatility: {customNewsResult.expectedVolatility.toUpperCase()} · {customNewsResult.recommendation}
                      </span>
                    </div>
                    <p className="text-slate-700 dark:text-slate-300">{customNewsResult.rationale}</p>
                    <p className="text-[11px] text-slate-500">
                      Historical reaction: ~{customNewsResult.historicalImpact.avgMovePips} pips / {customNewsResult.historicalImpact.reactionWindowMinutes}m · {customNewsResult.historicalImpact.similarEventsNote}
                    </p>
                  </div>
                )}

                <div className="divide-y divide-slate-200 dark:divide-[#1E2430] text-xs">
                  {activeBrief.upcomingNews.map((ev) => (
                    <div key={ev.id} className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <div className="font-medium text-slate-900 dark:text-slate-100">
                          {ev.headline}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {ev.timestamp} · {ev.rationale}
                        </div>
                      </div>
                      <div className="shrink-0 text-right font-mono tabular-nums space-y-0.5">
                        <div
                          className={cn(
                            'font-semibold',
                            ev.sentiment === 'bullish'
                              ? 'text-emerald-500'
                              : ev.sentiment === 'bearish'
                              ? 'text-red-500'
                              : 'text-amber-500'
                          )}
                        >
                          {ev.expectedDirection} · {ev.expectedVolatility.toUpperCase()} VOL
                        </div>
                        <div className="text-[11px] text-slate-500">{ev.recommendation}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            </>
          ) : null}
        </div>

        {/* Past Insights Archive Sidebar */}
        <aside className="xl:col-span-3 space-y-3">
          <section className="rounded-xl border border-slate-200 dark:border-[#1E2430] bg-white dark:bg-[#101318] p-4 space-y-3">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Archive className="h-4 w-4 text-[#FFD700]" />
              <span>Past Insights Archive</span>
            </h2>
            <div className="space-y-1.5">
              {archive.map((item) => {
                const selected = item.id === activeBrief?.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedId(item.id)}
                    className={cn(
                      'w-full text-left rounded-lg border p-2.5 text-xs transition-colors',
                      selected
                        ? 'border-[#FFD700] bg-[#FFD700]/10 text-slate-900 dark:text-slate-100'
                        : 'border-slate-200 dark:border-[#1E2430] text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-white/[0.03]'
                    )}
                  >
                    <div className="flex items-center gap-1.5 font-mono text-[11px] text-[#B45309] dark:text-[#FFD700]">
                      <Calendar className="h-3 w-3" />
                      <span>{item.dateLabel}</span>
                    </div>
                    <div className="mt-1 font-medium line-clamp-2">{item.headline}</div>
                  </button>
                );
              })}
            </div>
          </section>
        </aside>
      </div>

      <PlaceOrderModal
        open={orderModalOpen}
        onOpenChange={setOrderModalOpen}
        initialValues={orderPreset}
      />
    </div>
  );
}
