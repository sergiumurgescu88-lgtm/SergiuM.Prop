'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Code2,
  ExternalLink,
  HelpCircle,
  LayoutDashboard,
  Play,
  Radio,
  Search,
  Settings as SettingsIcon,
  SlidersHorizontal,
  TrendingUp,
  Users,
  Video,
  X,
  Zap,
} from 'lucide-react';
import {
  DOC_SECTIONS,
  VIDEO_TUTORIALS,
  extractHeadings,
  parseYouTubeVideoId,
  searchDocs,
  type DocSlug,
} from '@/lib/docsRegistry';
import { MarkdownRenderer } from '@/components/docs/MarkdownRenderer';
import { OptimizedImage } from '@/components/ui/OptimizedImage';
import { useTradingStore } from '@/hooks/useTradingStore';
import { cn } from '@/lib/utils';

const SECTION_ICONS: Record<DocSlug, typeof BookOpen> = {
  'getting-started': BookOpen,
  'dashboard-guide': LayoutDashboard,
  'trading-guide': TrendingUp,
  'copy-trading': Users,
  'ai-signals': Zap,
  livestream: Radio,
  settings: SettingsIcon,
  faq: HelpCircle,
  'api-reference': Code2,
};

interface DocumentationViewProps {
  initialSlug?: DocSlug;
}

export function DocumentationView({
  initialSlug = 'getting-started',
}: DocumentationViewProps) {
  const setActiveRoute = useTradingStore((s) => s.setActiveRoute);
  const [activeSlug, setActiveSlug] = useState<DocSlug>(initialSlug);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeVideoId, setActiveVideoId] = useState(VIDEO_TUTORIALS[0].id);
  const [customVideoInput, setCustomVideoInput] = useState('');
  const [customVideoError, setCustomVideoError] = useState('');
  const [customYouTubeId, setCustomYouTubeId] = useState<string | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA'
      ) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const currentIndex = DOC_SECTIONS.findIndex((d) => d.slug === activeSlug);
  const activeDoc = DOC_SECTIONS[currentIndex >= 0 ? currentIndex : 0];
  const prevDoc = currentIndex > 0 ? DOC_SECTIONS[currentIndex - 1] : null;
  const nextDoc =
    currentIndex < DOC_SECTIONS.length - 1
      ? DOC_SECTIONS[currentIndex + 1]
      : null;

  const headings = useMemo(
    () => extractHeadings(activeDoc.markdown),
    [activeDoc.markdown]
  );

  const searchResults = useMemo(
    () => searchDocs(searchQuery),
    [searchQuery]
  );

  const activeTutorial =
    VIDEO_TUTORIALS.find((v) => v.id === activeVideoId) ?? VIDEO_TUTORIALS[0];
  const embedVideoId = customYouTubeId ?? activeTutorial.youtubeId;

  const handleSelectSection = (slug: DocSlug, headingId?: string) => {
    setActiveSlug(slug);
    setSearchQuery('');
    const linkedVideo = VIDEO_TUTORIALS.find((v) => v.relatedSlug === slug);
    if (linkedVideo) {
      setActiveVideoId(linkedVideo.id);
      setCustomYouTubeId(null);
    }
    if (headingId) {
      window.setTimeout(() => {
        document.getElementById(headingId)?.scrollIntoView({
          behavior: 'smooth',
          block: 'start',
        });
      }, 60);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleScrollToHeading = (id: string) => {
    document.getElementById(id)?.scrollIntoView({
      behavior: 'smooth',
      block: 'start',
    });
  };

  const handleLoadCustomVideo = () => {
    const parsed = parseYouTubeVideoId(customVideoInput);
    if (!parsed) {
      setCustomVideoError('Enter a valid YouTube URL or 11-character video ID.');
      return;
    }
    setCustomVideoError('');
    setCustomYouTubeId(parsed);
  };

  return (
    <div className="space-y-6">
      {/* Top Documentation Bar: Title + Search */}
      <div className="rounded-xl border border-slate-200 dark:border-[#242B38] bg-white dark:bg-[#101318] p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-1 max-w-2xl">
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Documentation Portal · Spot Gold XAUUSD Desk
            </div>
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-100 [text-wrap:balance]">
              AurumDesk User &amp; API Documentation
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Step-by-step execution guides, risk formulas, copy trading setup, AI signal calibration, video tutorials, and REST v1 endpoints.
            </p>
          </div>

          <div className="relative w-full lg:w-96 shrink-0">
            <label htmlFor="docs-search-input" className="sr-only">
              Search documentation
            </label>
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400"
              aria-hidden="true"
            />
            <input
              ref={searchInputRef}
              id="docs-search-input"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search guides, risk math, API, FAQ... (press /)"
              className="w-full rounded-lg border border-slate-200 dark:border-[#242B38] bg-slate-50 dark:bg-[#141820] pl-10 pr-9 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FFD700]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search query"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            )}

            {/* Live Search Results Popover */}
            {searchQuery.trim().length > 0 && (
              <div
                role="region"
                aria-label="Search results"
                className="absolute right-0 left-0 top-full z-40 mt-2 max-h-96 overflow-y-auto rounded-xl border border-slate-200 dark:border-[#242B38] bg-white dark:bg-[#101318] p-2 shadow-2xl"
              >
                {searchResults.length === 0 ? (
                  <div className="px-3 py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                    No documentation sections matched &ldquo;{searchQuery}&rdquo;.
                  </div>
                ) : (
                  <div className="space-y-1">
                    <div className="px-2.5 py-1 text-[11px] font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                      {searchResults.length} guide match
                      {searchResults.length === 1 ? '' : 'es'}
                    </div>
                    {searchResults.map((res) => (
                      <button
                        key={res.slug}
                        type="button"
                        onClick={() =>
                          handleSelectSection(res.slug, res.headingId)
                        }
                        className="w-full rounded-lg px-3 py-2.5 text-left hover:bg-slate-100 dark:hover:bg-white/[0.04] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FFD700]"
                      >
                        <div className="flex items-center justify-between gap-2 text-xs font-semibold text-slate-900 dark:text-slate-100">
                          <span>{res.title}</span>
                          <span className="text-[11px] font-normal text-[#B45309] dark:text-[#FFD700]">
                            {res.headingMatch ?? res.category}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                          {res.snippet}
                        </p>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Mobile/Tablet Section Picker */}
        <div className="mt-4 flex lg:hidden items-center gap-2 overflow-x-auto pb-1">
          {DOC_SECTIONS.map((section) => {
            const active = section.slug === activeDoc.slug;
            return (
              <button
                key={section.slug}
                type="button"
                onClick={() => handleSelectSection(section.slug)}
                className={cn(
                  'px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors border',
                  active
                    ? 'bg-[#FFD700] text-[#090B0E] border-[#FFD700] font-semibold'
                    : 'bg-slate-50 dark:bg-[#141820] text-slate-600 dark:text-slate-300 border-slate-200 dark:border-[#242B38]'
                )}
              >
                {section.title}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main 3-Column Documentation Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Navigation Index */}
        <aside className="hidden lg:block lg:col-span-3 sticky top-24">
          <nav
            aria-label="Documentation Sections"
            className="rounded-xl border border-slate-200 dark:border-[#242B38] bg-white dark:bg-[#101318] p-3 space-y-1"
          >
            <div className="px-3 py-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
              Guides &amp; Reference
            </div>
            {DOC_SECTIONS.map((section, idx) => {
              const Icon = SECTION_ICONS[section.slug];
              const isActive = section.slug === activeDoc.slug;
              return (
                <button
                  key={section.slug}
                  type="button"
                  onClick={() => handleSelectSection(section.slug)}
                  aria-current={isActive ? 'page' : undefined}
                  className={cn(
                    'w-full flex items-center justify-between gap-2 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FFD700]',
                    isActive
                      ? 'bg-[#FFD700]/12 text-[#B45309] dark:text-[#FFD700]'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/[0.04] hover:text-slate-900 dark:hover:text-slate-100'
                  )}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span className="truncate">{section.title}</span>
                  </span>
                  <span className="font-mono text-[11px] text-slate-400 tabular-nums shrink-0">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Center Article Body + Screenshots + Video Tutorials */}
        <article className="lg:col-span-6 space-y-6 min-w-0">
          <div className="rounded-xl border border-slate-200 dark:border-[#242B38] bg-white dark:bg-[#101318] p-6 sm:p-8">
            {/* Article Metadata Header (Zero-Pill Rule) */}
            <div className="flex flex-wrap items-center justify-between gap-3 pb-5 border-b border-slate-200 dark:border-[#242B38]">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span>{activeDoc.category}</span>
                  <span aria-hidden="true">·</span>
                  <span>{activeDoc.readTime}</span>
                  <span aria-hidden="true">·</span>
                  <span>Updated {activeDoc.updatedAt}</span>
                </div>
                <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
                  {activeDoc.title}
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {activeDoc.relatedRoute && (
                  <button
                    type="button"
                    onClick={() => setActiveRoute(activeDoc.relatedRoute!)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#FFD700] hover:bg-[#F5B800] px-3 py-2 text-xs font-semibold text-[#090B0E] transition-colors whitespace-nowrap shrink-0"
                  >
                    <span>{activeDoc.relatedRouteLabel}</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                )}
                <a
                  href={activeDoc.githubEditUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-[#242B38] bg-slate-50 dark:bg-[#141820] px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:border-[#FFD700]/60 hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
                >
                  <span>Edit on GitHub</span>
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              </div>
            </div>

            {/* Optional Guide Visual Walkthrough Screenshot */}
            {activeDoc.screenshot && (
              <figure className="my-6 overflow-hidden rounded-xl border border-slate-200 dark:border-[#242B38] bg-slate-950">
                <div className="aspect-video w-full overflow-hidden">
                  <OptimizedImage
                    src={activeDoc.screenshot.src}
                    alt={activeDoc.screenshot.alt}
                    width={1280}
                    height={720}
                    className="h-full w-full object-cover"
                    fallback={
                      <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-[#0D1016] p-6 text-center text-slate-400">
                        <SlidersHorizontal className="h-8 w-8 text-[#FFD700]" />
                        <span className="text-xs font-medium text-slate-200">
                          {activeDoc.title} Visual Walkthrough
                        </span>
                      </div>
                    }
                  />
                </div>
                <figcaption className="border-t border-slate-200 dark:border-[#242B38] bg-slate-50 dark:bg-[#141820] px-4 py-2.5 text-xs text-slate-600 dark:text-slate-400">
                  {activeDoc.screenshot.caption}
                </figcaption>
              </figure>
            )}

            {/* Rendered Markdown Content */}
            <div className="mt-6">
              <MarkdownRenderer markdown={activeDoc.markdown} />
            </div>

            {/* Prev / Next Chapter Pagination */}
            <div className="mt-10 pt-6 border-t border-slate-200 dark:border-[#242B38] grid grid-cols-1 sm:grid-cols-2 gap-3">
              {prevDoc ? (
                <button
                  type="button"
                  onClick={() => handleSelectSection(prevDoc.slug)}
                  className="flex flex-col items-start gap-1 rounded-xl border border-slate-200 dark:border-[#242B38] p-4 text-left hover:border-[#FFD700]/60 transition-colors"
                >
                  <span className="inline-flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                    <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Previous Guide</span>
                  </span>
                  <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {prevDoc.title}
                  </span>
                </button>
              ) : (
                <div />
              )}

              {nextDoc && (
                <button
                  type="button"
                  onClick={() => handleSelectSection(nextDoc.slug)}
                  className="flex flex-col items-end gap-1 rounded-xl border border-slate-200 dark:border-[#242B38] p-4 text-right hover:border-[#FFD700]/60 transition-colors"
                >
                  <span className="inline-flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                    <span>Next Guide</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                  <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {nextDoc.title}
                  </span>
                </button>
              )}
            </div>
          </div>

          {/* Embedded YouTube Video Tutorials & Step-by-Step Walkthroughs */}
          <section
            id="video-tutorials"
            aria-label="Video Tutorials"
            className="rounded-xl border border-slate-200 dark:border-[#242B38] bg-white dark:bg-[#101318] p-6 sm:p-8 space-y-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Video Walkthroughs · Step-by-Step Training
                </div>
                <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                  <Video className="h-5 w-5 text-[#D97706] dark:text-[#FFD700]" aria-hidden="true" />
                  <span>Video Tutorials</span>
                </h2>
              </div>

              <div className="flex items-center gap-2 w-full sm:w-auto">
                <label htmlFor="custom-youtube-url" className="sr-only">
                  Load custom YouTube URL or Video ID
                </label>
                <input
                  id="custom-youtube-url"
                  type="text"
                  value={customVideoInput}
                  onChange={(e) => setCustomVideoInput(e.target.value)}
                  placeholder="Paste YouTube URL or Video ID"
                  className="w-full sm:w-52 rounded-lg border border-slate-200 dark:border-[#242B38] bg-slate-50 dark:bg-[#141820] px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FFD700]"
                />
                <button
                  type="button"
                  onClick={handleLoadCustomVideo}
                  className="rounded-lg border border-slate-200 dark:border-[#242B38] bg-slate-100 dark:bg-[#191E28] px-3 py-1.5 text-xs font-medium text-slate-800 dark:text-slate-100 hover:border-[#FFD700]/60 whitespace-nowrap shrink-0"
                >
                  Load Video
                </button>
              </div>
            </div>

            {customVideoError && (
              <p className="text-xs text-red-500">{customVideoError}</p>
            )}

            {/* Playlist Selector Tabs */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {VIDEO_TUTORIALS.map((tutorial) => {
                const selected = tutorial.id === activeTutorial.id && !customYouTubeId;
                return (
                  <button
                    key={tutorial.id}
                    type="button"
                    onClick={() => {
                      setActiveVideoId(tutorial.id);
                      setCustomYouTubeId(null);
                      setCustomVideoError('');
                    }}
                    className={cn(
                      'flex items-start justify-between gap-3 rounded-xl border p-3.5 text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FFD700]',
                      selected
                        ? 'border-[#FFD700] bg-[#FFD700]/10'
                        : 'border-slate-200 dark:border-[#242B38] bg-slate-50/70 dark:bg-[#141820] hover:border-slate-300 dark:hover:border-slate-700'
                    )}
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <Play
                        className={cn(
                          'h-4 w-4 shrink-0 mt-0.5',
                          selected
                            ? 'text-[#D97706] dark:text-[#FFD700]'
                            : 'text-slate-400'
                        )}
                        aria-hidden="true"
                      />
                      <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 line-clamp-2">
                        {tutorial.title}
                      </span>
                    </div>
                    <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                      {tutorial.duration}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Embedded Responsive YouTube Player */}
            <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-[#242B38] bg-black">
              <div className="aspect-video w-full">
                <iframe
                  title={activeTutorial.title}
                  src={`https://www.youtube-nocookie.com/embed/${embedVideoId}?rel=0`}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  loading="lazy"
                  className="h-full w-full border-0"
                />
              </div>
            </div>

            {/* Step-by-Step Companion Checklist */}
            <div className="space-y-3 pt-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {activeTutorial.title}
                </h3>
                <button
                  type="button"
                  onClick={() => handleSelectSection(activeTutorial.relatedSlug)}
                  className="text-xs font-medium text-[#B45309] dark:text-[#FFD700] hover:underline whitespace-nowrap shrink-0"
                >
                  Open Companion Guide
                </button>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                {activeTutorial.summary}
              </p>
              <ol className="space-y-2 pl-5 list-decimal text-sm text-slate-700 dark:text-slate-300 tabular-nums">
                {activeTutorial.steps.map((step, sIdx) => (
                  <li key={sIdx}>{step}</li>
                ))}
              </ol>
            </div>
          </section>
        </article>

        {/* Right Sticky Table of Contents & Quick Links */}
        <aside className="hidden lg:block lg:col-span-3 sticky top-24 space-y-4">
          <div className="rounded-xl border border-slate-200 dark:border-[#242B38] bg-white dark:bg-[#101318] p-4 space-y-3">
            <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
              On This Page
            </div>
            {headings.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No subsections available.
              </p>
            ) : (
              <ul className="space-y-1.5 text-xs">
                {headings.map((heading) => (
                  <li key={heading.id}>
                    <button
                      type="button"
                      onClick={() => handleScrollToHeading(heading.id)}
                      className={cn(
                        'w-full text-left py-1 text-slate-600 dark:text-slate-400 hover:text-[#B45309] dark:hover:text-[#FFD700] transition-colors',
                        heading.level === 3 && 'pl-3 text-[11px]'
                      )}
                    >
                      {heading.text}
                    </button>
                  </li>
                ))}
                <li className="pt-2 border-t border-slate-200 dark:border-[#242B38]">
                  <button
                    type="button"
                    onClick={() => handleScrollToHeading('video-tutorials')}
                    className="w-full text-left py-1 font-medium text-[#B45309] dark:text-[#FFD700] hover:underline"
                  >
                    Video Tutorials
                  </button>
                </li>
              </ul>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-[#242B38] bg-white dark:bg-[#101318] p-4 space-y-2.5 text-xs">
            <div className="font-semibold text-slate-900 dark:text-slate-100">
              Need Desk Support?
            </div>
            <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
              Questions on cTrader Open API keys, FTMO risk limits, or 2FA verification?
            </p>
            <button
              type="button"
              onClick={() => handleSelectSection('faq', 'contact-support')}
              className="w-full rounded-lg border border-slate-200 dark:border-[#242B38] bg-slate-50 dark:bg-[#141820] px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-200 hover:border-[#FFD700]/60 transition-colors"
            >
              View Support &amp; FAQ
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}
