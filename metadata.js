/**
 * No PoE2 on YouTube — watch-page metadata parser.
 *
 * Runs in the extension service worker (via importScripts) and in tests.
 * Only parses data YouTube already embeds in the public watch page.
 */
(() => {
  'use strict';

  function extractJsonAfterAssignment(source, variableName) {
    if (typeof source !== 'string' || !source) return null;

    const assignment = new RegExp(`${variableName}\\s*=\\s*\\{`);
    const match = assignment.exec(source);
    if (!match) return null;

    const start = match.index + match[0].lastIndexOf('{');
    let depth = 0;
    let inString = false;
    let escaped = false;

    for (let index = start; index < source.length; index += 1) {
      const char = source[index];

      if (inString) {
        if (escaped) {
          escaped = false;
        } else if (char === '\\') {
          escaped = true;
        } else if (char === '"') {
          inString = false;
        }
        continue;
      }

      if (char === '"') {
        inString = true;
      } else if (char === '{') {
        depth += 1;
      } else if (char === '}') {
        depth -= 1;
        if (depth === 0) {
          try {
            return JSON.parse(source.slice(start, index + 1));
          } catch (_) {
            return null;
          }
        }
      }
    }

    return null;
  }

  function walkObjects(value, visitor, depth = 0) {
    if (!value || typeof value !== 'object' || depth > 60) return;

    if (Array.isArray(value)) {
      for (const item of value) walkObjects(item, visitor, depth + 1);
      return;
    }

    visitor(value);
    for (const child of Object.values(value)) {
      walkObjects(child, visitor, depth + 1);
    }
  }

  function textFrom(value) {
    if (!value) return '';
    if (typeof value === 'string') return value;
    if (typeof value.content === 'string') return value.content;
    if (typeof value.simpleText === 'string') return value.simpleText;
    if (Array.isArray(value.runs)) {
      return value.runs.map((run) => run?.text || '').join('');
    }
    return '';
  }

  function collectAiSummary(data) {
    const parts = new Set();

    walkObjects(data, (object) => {
      const paragraph = object.videoSummaryParagraphViewModel;
      const text = paragraph?.text?.content;
      if (text) parts.add(text);

      const summary = object.videoSummaryContentViewModel;
      if (summary && Array.isArray(summary.paragraphs)) {
        for (const item of summary.paragraphs) {
          const content = item?.videoSummaryParagraphViewModel?.text?.content;
          if (content) parts.add(content);
        }
      }
    });

    return [...parts].join(' ').trim();
  }

  function collectGames(data) {
    const games = new Set();

    walkObjects(data, (object) => {
      const title = textFrom(object.title).trim();
      if (!/^(?:игра|игры|game|games)$/i.test(title)) return;

      const label = textFrom(object.trailingLabel).trim();
      if (label) games.add(label);
    });

    return [...games];
  }

  function decodeHtml(value) {
    return String(value || '')
      .replace(/&quot;/gi, '"')
      .replace(/&#39;|&apos;/gi, "'")
      .replace(/&amp;/gi, '&')
      .replace(/&lt;/gi, '<')
      .replace(/&gt;/gi, '>');
  }

  function extractMetaKeywords(html) {
    const tag = (html.match(/<meta\b[^>]*>/gi) || [])
      .find((candidate) => /name=["']keywords["']/i.test(candidate));
    if (!tag) return [];

    const content = tag.match(/content=["']([^"']*)["']/i)?.[1] || '';
    return decodeHtml(content)
      .split(',')
      .map((value) => value.trim())
      .filter(Boolean);
  }

  function parseWatchPage(html) {
    const player = extractJsonAfterAssignment(html, 'ytInitialPlayerResponse');
    const data = extractJsonAfterAssignment(html, 'ytInitialData');
    if (!player && !data) return null;

    const details = player?.videoDetails || {};
    const description = typeof details.shortDescription === 'string'
      ? details.shortDescription
      : '';
    const playerKeywords = Array.isArray(details.keywords) ? details.keywords : [];
    const keywords = [...new Set([...playerKeywords, ...extractMetaKeywords(html)])];
    const aiSummary = data ? collectAiSummary(data) : '';
    const games = data ? collectGames(data) : [];

    const metadata = {
      videoId: details.videoId || '',
      title: details.title || '',
      channel: details.author || '',
      description: description.slice(0, 8000),
      keywords: keywords.slice(0, 80),
      aiSummary: aiSummary.slice(0, 5000),
      games: games.slice(0, 20),
      fetchedAt: Date.now(),
    };

    if (
      !metadata.title
      && !metadata.description
      && !metadata.aiSummary
      && metadata.games.length === 0
    ) {
      return null;
    }

    return metadata;
  }

  globalThis.NoPoe2Metadata = Object.freeze({
    extractJsonAfterAssignment,
    parseWatchPage,
  });
})();
