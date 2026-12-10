import { describe, expect, it } from 'vitest';
import {
  DOC_SECTIONS,
  VIDEO_TUTORIALS,
  extractHeadings,
  parseYouTubeVideoId,
  searchDocs,
} from '@/lib/docsRegistry';

describe('Documentation Registry, Search & TOC Extraction', () => {
  it('loads all 9 documentation sections with Markdown content and GitHub edit URLs', () => {
    expect(DOC_SECTIONS.length).toBe(9);
    for (const doc of DOC_SECTIONS) {
      expect(doc.markdown.length).toBeGreaterThan(200);
      expect(doc.githubEditUrl).toContain(`/docs/${doc.slug}.md`);
      expect(extractHeadings(doc.markdown).length).toBeGreaterThanOrEqual(2);
    }
  });

  it('extracts heading anchors matching markdown H2 and H3 titles', () => {
    const trading = DOC_SECTIONS.find((d) => d.slug === 'trading-guide');
    expect(trading).toBeDefined();
    const headings = extractHeadings(trading!.markdown);
    expect(headings.some((h) => h.id === 'how-to-place-trades')).toBe(true);
    expect(headings.some((h) => h.id === 'risk-management')).toBe(true);
  });

  it('ranks relevant sections accurately across full-text search queries', () => {
    const spotResults = searchDocs('2FA cTrader');
    expect(spotResults.length).toBeGreaterThan(0);

    const apiResults = searchDocs('/api/v1/market/quote');
    expect(apiResults[0]?.slug).toBe('api-reference');

    expect(searchDocs('')).toEqual([]);
  });

  it('validates YouTube tutorial video IDs and custom URL parsing', () => {
    expect(VIDEO_TUTORIALS.length).toBeGreaterThanOrEqual(4);
    expect(parseYouTubeVideoId('ysz5S6PUM-U')).toBe('ysz5S6PUM-U');
    expect(parseYouTubeVideoId('https://www.youtube.com/watch?v=aqz-KE-bpKQ')).toBe('aqz-KE-bpKQ');
    expect(parseYouTubeVideoId('https://youtu.be/M7lc1UVf-VE')).toBe('M7lc1UVf-VE');
    expect(parseYouTubeVideoId('not a url')).toBeNull();
  });
});
