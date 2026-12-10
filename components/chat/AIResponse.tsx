'use client';

import { useState, type ReactNode } from 'react';
import {
  BellPlus,
  CandlestickChart,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import type {
  RichAIContent,
  SparklinePoint,
  TradeProposal,
} from '@/lib/chatTypes';
import { formatPrice } from '@/lib/format';
import { cn } from '@/lib/utils';

export interface AIResponseProps {
  content: string;
  rich?: RichAIContent;
  compact?: boolean;
  onPlaceTrade?: (proposal: TradeProposal) => void;
  onSetAlert?: (symbol: string, targetPrice: number) => void;
  onViewChart?: (symbol: string) => void;
}

type MarkdownBlock =
  | { kind: 'heading'; level: number; text: string }
  | { kind: 'code'; language: string; code: string }
  | { kind: 'table'; headers: string[]; rows: string[][] }
  | { kind: 'list'; ordered: boolean; items: string[] }
  | { kind: 'quote'; text: string }
  | { kind: 'paragraph'; text: string };

function parseMarkdownBlocks(raw: string): MarkdownBlock[] {
  const lines = raw.replace(/\r\n/g, '\n').split('\n');
  const blocks: MarkdownBlock[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Fenced code block
    if (line.trim().startsWith('```')) {
      const language = line.trim().slice(3).trim() || 'code';
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i++;
      }
      i++; // skip closing ```
      blocks.push({ kind: 'code', language, code: codeLines.join('\n') });
      continue;
    }

    // Markdown table
    if (
      line.includes('|') &&
      i + 1 < lines.length &&
      /^\s*\|?[\s:-]+\|[\s|:-]*$/.test(lines[i + 1])
    ) {
      const splitRow = (rowLine: string) =>
        rowLine
          .trim()
          .replace(/^\|/, '')
          .replace(/\|$/, '')
          .split('|')
          .map((cell) => cell.trim());

      const headers = splitRow(line);
      i += 2; // skip header & separator
      const rows: string[][] = [];
      while (i < lines.length && lines[i].includes('|') && lines[i].trim() !== '') {
        rows.push(splitRow(lines[i]));
        i++;
      }
      blocks.push({ kind: 'table', headers, rows });
      continue;
    }

    // Blank line
    if (line.trim() === '') {
      i++;
      continue;
    }

    // Heading
    const headingMatch = /^(#{1,4})\s+(.+)$/.exec(line.trim());
    if (headingMatch) {
      blocks.push({
        kind: 'heading',
        level: headingMatch[1].length,
        text: headingMatch[2],
      });
      i++;
      continue;
    }

    // Blockquote
    if (line.trim().startsWith('>')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i++;
      }
      blocks.push({ kind: 'quote', text: quoteLines.join(' ') });
      continue;
    }

    // Unordered or ordered list
    if (/^\s*[-*•]\s+/.test(line) || /^\s*\d+\.\s+/.test(line)) {
      const ordered = /^\s*\d+\.\s+/.test(line);
      const items: string[] = [];
      while (
        i < lines.length &&
        (ordered
          ? /^\s*\d+\.\s+/.test(lines[i])
          : /^\s*[-*•]\s+/.test(lines[i]))
      ) {
        items.push(
          lines[i].replace(/^\s*(?:[-*•]|\d+\.)\s+/, '').trim()
        );
        i++;
      }
      blocks.push({ kind: 'list', ordered, items });
      continue;
    }

    // Paragraph
    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() !== '' &&
      !lines[i].trim().startsWith('```') &&
      !/^(#{1,4})\s+/.test(lines[i].trim()) &&
      !/^\s*[-*•]\s+/.test(lines[i]) &&
      !/^\s*\d+\.\s+/.test(lines[i]) &&
      !lines[i].trim().startsWith('>')
    ) {
      if (
        lines[i].includes('|') &&
        i + 1 < lines.length &&
        /^\s*\|?[\s:-]+\|[\s|:-]*$/.test(lines[i + 1])
      ) {
        break;
      }
      paraLines.push(lines[i].trim());
      i++;
    }
    blocks.push({ kind: 'paragraph', text: paraLines.join(' ') });
  }

  return blocks;
}

function renderInlineMarkdown(text: string): ReactNode[] {
  const tokens = text.split(/(`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*)/g);
  return tokens.map((tok, idx) => {
    if (tok.startsWith('`') && tok.endsWith('`') && tok.length >= 2) {
      return (
        <code
          key={idx}
          className="rounded bg-slate-200/80 dark:bg-[#0D1016] px-1.5 py-0.5 font-mono text-[0.85em] text-[#B45309] dark:text-[#FFD700]"
        >
          {tok.slice(1, -1)}
        </code>
      );
    }
    if (tok.startsWith('**') && tok.endsWith('**') && tok.length >= 4) {
      return (
        <strong key={idx} className="font-semibold text-slate-900 dark:text-slate-50">
          {tok.slice(2, -2)}
        </strong>
      );
    }
    if (tok.startsWith('*') && tok.endsWith('*') && tok.length >= 2) {
      return (
        <em key={idx} className="italic">
          {tok.slice(1, -1)}
        </em>
      );
    }
    return <span key={idx}>{tok}</span>;
  });
}

function InlineSparkline({
  title,
  symbol,
  timeframe,
  points,
  changePct,
}: {
  title: string;
  symbol: string;
  timeframe: string;
  points: SparklinePoint[];
  changePct: number;
}) {
  if (points.length < 2) return null;
  const width = 320;
  const height = 64;
  const values = points.map((p) => p.value);
  const minVal = Math.min(...values);
  const maxVal = Math.max(...values);
  const span = Math.max(0.01, maxVal - minVal);

  const coords = points.map((p, idx) => {
    const x = (idx / (points.length - 1)) * width;
    const y = height - 6 - ((p.value - minVal) / span) * (height - 12);
    return { x, y };
  });

  const linePath = coords
    .map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(' ');
  const areaPath = `${linePath} L ${width} ${height} L 0 ${height} Z`;
  const positive = changePct >= 0;
  const strokeColor = positive ? '#10b981' : '#ef4444';
  const latest = values[values.length - 1];

  return (
    <div className="rounded-lg border border-slate-200 dark:border-[#242B38] bg-white dark:bg-[#0D1016] p-3 space-y-2">
      <div className="flex items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-1.5 font-medium text-slate-700 dark:text-slate-200">
          <span>{title}</span>
          <span className="text-slate-400">·</span>
          <span className="font-mono text-slate-500 dark:text-slate-400">
            {symbol} {timeframe}
          </span>
        </div>
        <div className="flex items-center gap-2 font-mono tabular-nums">
          <span className="font-semibold text-slate-900 dark:text-slate-100">
            ${formatPrice(latest)}
          </span>
          <span
            className={cn(
              'inline-flex items-center gap-0.5 font-medium',
              positive ? 'text-emerald-500' : 'text-red-500'
            )}
          >
            {positive ? (
              <TrendingUp className="h-3 w-3" aria-hidden="true" />
            ) : (
              <TrendingDown className="h-3 w-3" aria-hidden="true" />
            )}
            {positive ? '+' : ''}
            {changePct.toFixed(2)}%
          </span>
        </div>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-16 overflow-visible"
        role="img"
        aria-label={`${symbol} ${timeframe} sparkline chart`}
      >
        <defs>
          <linearGradient id={`spark-${symbol}-${timeframe}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={strokeColor} stopOpacity="0.28" />
            <stop offset="100%" stopColor={strokeColor} stopOpacity="0.0" />
          </linearGradient>
        </defs>
        <path d={areaPath} fill={`url(#spark-${symbol}-${timeframe})`} />
        <path
          d={linePath}
          fill="none"
          stroke={strokeColor}
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>

      <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
        <span>Low ${formatPrice(minVal)}</span>
        <span>High ${formatPrice(maxVal)}</span>
      </div>
    </div>
  );
}

function CodeBlock({ language, code }: { language: string; code: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked
    }
  };

  return (
    <div className="rounded-lg border border-slate-200 dark:border-[#242B38] bg-[#0B0D11] text-slate-100 overflow-hidden">
      <div className="flex items-center justify-between px-3 py-1.5 border-b border-white/10 text-[11px] text-slate-400">
        <span className="font-mono">{language}</span>
        <button
          type="button"
          onClick={() => void handleCopy()}
          className="inline-flex items-center gap-1 text-slate-300 hover:text-[#FFD700] transition-colors"
        >
          {copied ? (
            <>
              <Check className="h-3 w-3 text-emerald-400" />
              <span>Copied</span>
            </>
          ) : (
            <>
              <Copy className="h-3 w-3" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
      <pre className="p-3 overflow-x-auto font-mono text-xs leading-relaxed text-slate-200">
        <code>{code}</code>
      </pre>
    </div>
  );
}

export function AIResponse({
  content,
  rich,
  compact = false,
  onPlaceTrade,
  onSetAlert,
  onViewChart,
}: AIResponseProps) {
  const [showCitations, setShowCitations] = useState(false);
  const blocks = parseMarkdownBlocks(rich?.markdown || content);
  const trade = rich?.tradeProposal;

  return (
    <div className="space-y-3 text-sm leading-relaxed text-slate-800 dark:text-slate-200">
      {/* Markdown Body */}
      <div className="space-y-2.5">
        {blocks.map((block, idx) => {
          if (block.kind === 'heading') {
            return (
              <div
                key={idx}
                className={cn(
                  'font-semibold text-slate-900 dark:text-slate-100',
                  block.level === 1 ? 'text-base' : 'text-sm'
                )}
              >
                {renderInlineMarkdown(block.text)}
              </div>
            );
          }

          if (block.kind === 'code') {
            return (
              <CodeBlock key={idx} language={block.language} code={block.code} />
            );
          }

          if (block.kind === 'table') {
            return (
              <div
                key={idx}
                className="overflow-x-auto rounded-lg border border-slate-200 dark:border-[#242B38]"
              >
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-100 dark:bg-[#0D1016] text-slate-600 dark:text-slate-300">
                    <tr>
                      {block.headers.map((h, hIdx) => (
                        <th key={hIdx} className="px-3 py-2 font-semibold whitespace-nowrap">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-[#242B38] bg-white dark:bg-[#101318]">
                    {block.rows.map((row, rIdx) => (
                      <tr key={rIdx}>
                        {row.map((cell, cIdx) => (
                          <td
                            key={cIdx}
                            className="px-3 py-2 font-mono tabular-nums text-slate-700 dark:text-slate-200"
                          >
                            {renderInlineMarkdown(cell)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          }

          if (block.kind === 'list') {
            const ListTag = block.ordered ? 'ol' : 'ul';
            return (
              <ListTag
                key={idx}
                className={cn(
                  'pl-5 space-y-1 text-slate-700 dark:text-slate-200',
                  block.ordered ? 'list-decimal' : 'list-disc'
                )}
              >
                {block.items.map((item, iIdx) => (
                  <li key={iIdx}>{renderInlineMarkdown(item)}</li>
                ))}
              </ListTag>
            );
          }

          if (block.kind === 'quote') {
            return (
              <blockquote
                key={idx}
                className="rounded-lg border border-slate-200 dark:border-[#242B38] bg-slate-50 dark:bg-[#0D1016] px-3 py-2 text-xs text-slate-600 dark:text-slate-300"
              >
                {renderInlineMarkdown(block.text)}
              </blockquote>
            );
          }

          return (
            <p key={idx} className="text-slate-700 dark:text-slate-200">
              {renderInlineMarkdown(block.text)}
            </p>
          );
        })}
      </div>

      {/* Inline Sparkline */}
      {rich?.sparkline && <InlineSparkline {...rich.sparkline} />}

      {/* Structured Comparison Table (when supplied by technical analysis tool) */}
      {rich?.comparisonTable && !compact && (
        <div className="rounded-lg border border-slate-200 dark:border-[#242B38] overflow-hidden">
          {rich.comparisonTable.title && (
            <div className="px-3 py-2 bg-slate-100 dark:bg-[#0D1016] border-b border-slate-200 dark:border-[#242B38] text-xs font-semibold text-slate-900 dark:text-slate-100">
              {rich.comparisonTable.title}
            </div>
          )}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-[#101318] text-slate-500 dark:text-slate-400">
                <tr>
                  {rich.comparisonTable.headers.map((header, idx) => (
                    <th key={idx} className="px-3 py-2 font-medium whitespace-nowrap">
                      {header}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-[#242B38] bg-white dark:bg-[#101318]">
                {rich.comparisonTable.rows.map((row, rIdx) => (
                  <tr key={rIdx}>
                    {row.map((cell, cIdx) => (
                      <td
                        key={cIdx}
                        className={cn(
                          'px-3 py-2 whitespace-nowrap',
                          cIdx === 1 && 'font-mono tabular-nums font-medium'
                        )}
                      >
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Actionable Trade Setup Summary & Execution Buttons */}
      {trade && (
        <div className="rounded-lg border border-slate-200 dark:border-[#242B38] bg-white dark:bg-[#0D1016] p-3 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2">
              <span
                className={cn(
                  'font-semibold',
                  trade.side === 'BUY' ? 'text-emerald-500' : 'text-red-500'
                )}
              >
                {trade.side} {trade.symbol}
              </span>
              <span className="text-slate-400">·</span>
              <span className="font-mono tabular-nums text-slate-600 dark:text-slate-300">
                {trade.volumeLots.toFixed(2)} lots
              </span>
            </div>
            <span className="font-mono tabular-nums text-[#D97706] dark:text-[#FFD700] font-semibold">
              R:R {trade.riskReward}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2 text-xs font-mono tabular-nums">
            <div>
              <div className="font-sans text-[11px] text-slate-500">Entry</div>
              <div className="font-semibold text-slate-900 dark:text-slate-100">
                ${formatPrice(trade.entryPrice)}
              </div>
            </div>
            <div>
              <div className="font-sans text-[11px] text-slate-500">Stop Loss</div>
              <div className="font-semibold text-red-500">
                ${formatPrice(trade.stopLoss)}
              </div>
            </div>
            <div>
              <div className="font-sans text-[11px] text-slate-500">Take Profit</div>
              <div className="font-semibold text-emerald-500">
                ${formatPrice(trade.takeProfit)}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            {onPlaceTrade && (
              <button
                type="button"
                onClick={() => onPlaceTrade(trade)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#FFD700] hover:bg-[#FFC400] px-3 py-1.5 text-xs font-semibold text-[#090B0E] transition-colors whitespace-nowrap"
              >
                <span>Place this trade</span>
              </button>
            )}
            {onSetAlert && (
              <button
                type="button"
                onClick={() => onSetAlert(trade.symbol, trade.entryPrice)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-[#2a2a2a] px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-[#FFD700]/60 transition-colors whitespace-nowrap"
              >
                <BellPlus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Set alert</span>
              </button>
            )}
            {onViewChart && (
              <button
                type="button"
                onClick={() => onViewChart(trade.symbol)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-[#2a2a2a] px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-[#FFD700]/60 transition-colors whitespace-nowrap"
              >
                <CandlestickChart className="h-3.5 w-3.5" aria-hidden="true" />
                <span>View chart</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Quick Action Bar when no specific trade proposal was emitted */}
      {!trade && rich && (onSetAlert || onViewChart) && (
        <div className="flex flex-wrap items-center gap-2">
          {onSetAlert && (
            <button
              type="button"
              onClick={() =>
                onSetAlert(
                  rich.sparkline?.symbol ?? 'XAUUSD',
                  rich.sparkline?.points[rich.sparkline.points.length - 1]
                    ?.value ?? 3705.0
                )
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-[#2a2a2a] px-2.5 py-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:border-[#FFD700]/60 transition-colors whitespace-nowrap"
            >
              <BellPlus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Set alert</span>
            </button>
          )}
          {onViewChart && (
            <button
              type="button"
              onClick={() => onViewChart(rich.sparkline?.symbol ?? 'XAUUSD')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-[#2a2a2a] px-2.5 py-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:border-[#FFD700]/60 transition-colors whitespace-nowrap"
            >
              <CandlestickChart className="h-3.5 w-3.5" aria-hidden="true" />
              <span>View chart</span>
            </button>
          )}
        </div>
      )}

      {/* Confidence & Sources Metadata (clean unboxed typography) */}
      {rich && (
        <div className="pt-2 border-t border-slate-200 dark:border-[#242B38] space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
            <div className="flex flex-wrap items-center gap-2 font-mono tabular-nums">
              <span className="font-sans font-medium text-slate-700 dark:text-slate-300">
                Confidence {rich.confidence}%
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-sans">{rich.source}</span>
              <span aria-hidden="true">·</span>
              <span>{rich.model}</span>
            </div>

            {rich.citations.length > 0 && (
              <button
                type="button"
                onClick={() => setShowCitations((v) => !v)}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#B45309] dark:text-[#FFD700] hover:underline"
              >
                <span>
                  {rich.citations.length}{' '}
                  {rich.citations.length === 1 ? 'Source' : 'Sources'}
                </span>
                {showCitations ? (
                  <ChevronUp className="h-3 w-3" aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-3 w-3" aria-hidden="true" />
                )}
              </button>
            )}
          </div>

          {showCitations && rich.citations.length > 0 && (
            <ul className="space-y-1 pt-1 text-[11px] text-slate-600 dark:text-slate-300">
              {rich.citations.map((src, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="font-medium text-slate-800 dark:text-slate-200 shrink-0">
                    {src.title}:
                  </span>
                  <span className="text-slate-500 dark:text-slate-400">
                    {src.detail}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
