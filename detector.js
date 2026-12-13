/**
 * No PoE2 on YouTube — detection rules.
 *
 * Kept in a separate file so the content script stays small and the rules can
 * be tested directly in a browser page.
 */
(() => {
  'use strict';

  // Other things that are also commonly abbreviated as "PoE2".
  const NEGATIVE_PATTERNS = [
    /\bpillars?\s+of\s+eternity\b/,
    /\bdeadfire\b/,
    /\bpower\s+over\s+ethernet\b/,
  ];

  // Used to decide whether a negative phrase belongs to a real Path of Exile
  // title, e.g. "Path of Exile 2 vs Pillars of Eternity 2".
  const POE_CONTEXT = /(?:path\s+of\s+exile|exile|wraeclast|путь\s+изгнанника|поэ|пое|изгнанник)/;

  // Explicit "Path of Exile 1" / "PoE 1" content stays visible unless the
  // sequel is mentioned too (e.g. "PoE 1 vs PoE 2"). PoE1 also uses 3.x
  // version numbers, while PoE2 used 0.x during early access.
  const POE1_PATTERNS = [
    // "Path of Exile 1.0" is now the sequel's launch version, not PoE1.
    /\bpath\s+of\s+exile\s*[:\-–—|]?\s*(?:1|i|one)\b(?!\.\d)/,
    /\bpoe\s*[:\-–—|]?\s*(?:1|i|one)\b(?!\.\d)/,
    /\bpath\s+of\s+exile\s*3\.\d+\b/,
    /\bpoe\s*3\.\d+\b/,
    /путь\s+изгнанника\s*[:\-–—|]?\s*(?:1|i|один)\b/,
    /по[эе]\s*[:\-–—|]?\s*(?:1|i|один)\b/,
  ];

  const FULL_POE2_PATTERN = /\bpath\s+of\s+exile\s*[:\-–—|]?\s*(?:2|ii|two)\b|\bpathofexile\s*(?:2|ii)\b/;

  const EXPLICIT_POE2_PATTERNS = [
    // Path of Exile 2 / II / Two
    /\bpath\s+of\s+exile\s*[:\-–—|]?\s*(?:2|ii|two)\b/,

    // PoE 2 / PoE2 / PoE II
    /\bpoe\s*[:\-–—|]?\s*(?:2|ii|two)\b/,

    // Hashtag/handle spelling without spaces
    /\bpathofexile\s*(?:2|ii)\b/,

    // Путь Изгнанника 2 / Поэ 2 / ПоЕ 2
    /путь\s+изгнанника\s*[:\-–—|]?\s*(?:2|ii|два)\b/,
    /по[эе]\s*[:\-–—|]?\s*(?:2|ii|два)\b/,
  ];

  const POE2_VERSION_PATTERNS = [
    /\bpoe\s*0\.\d+\b/,
    /\bpath\s+of\s+exile\s*0\.\d+\b/,
  ];

  // These update/league names are PoE2, but GGG also sells cross-promo
  // "mystery boxes" in PoE1. A title that only mentions the box should stay
  // visible; see isPoe2 below.
  const POE2_LEAGUE_PATTERNS = [
    /\bconquerors?\s+of\s+wraeclast\b/,
    /\bthe\s+third\s+edict\b/,
    /\brise\s+of\s+the\s+abyssals?\b/,
    /\bdawn\s+of\s+the\s+hunt\b/,
  ];

  const POE2_ONLY_PATTERNS = [
    ...POE2_VERSION_PATTERNS,
    ...POE2_LEAGUE_PATTERNS,
  ];

  const MAX_CUSTOM_TERMS = 60;
  const MAX_CUSTOM_TERM_LENGTH = 80;
  let customHideTerms = [];
  let customKeepTerms = [];

  function normalize(text) {
    return String(text || '')
      .normalize('NFKC')
      .toLowerCase()
      .replace(/[\u200b-\u200d\ufeff]/g, '')
      .replace(/[’‘`´]/g, "'")
      .replace(/\s+/g, ' ')
      .trim();
  }

  function matchesAny(patterns, text) {
    return patterns.some((pattern) => pattern.test(text));
  }

  function normalizeTermList(terms) {
    const result = [];
    const seen = new Set();

    for (const raw of Array.isArray(terms) ? terms : []) {
      const term = normalize(raw).slice(0, MAX_CUSTOM_TERM_LENGTH);
      if (!term || seen.has(term)) continue;
      seen.add(term);
      result.push(term);
      if (result.length >= MAX_CUSTOM_TERMS) break;
    }

    return result;
  }

  function setCustomTerms(hideTerms = [], keepTerms = []) {
    customHideTerms = normalizeTermList(hideTerms);
    customKeepTerms = normalizeTermList(keepTerms);
  }

  function hasTermMatch(terms, normalizedText) {
    if (!normalizedText) return false;
    return terms.some((term) => normalizedText.includes(term));
  }

  function hasCustomKeep(text) {
    return hasTermMatch(customKeepTerms, normalize(text));
  }

  function hasCustomHide(text) {
    return hasTermMatch(customHideTerms, normalize(text));
  }

  function countMatches(patterns, text) {
    let count = 0;

    for (const pattern of patterns) {
      const flags = pattern.flags.includes('g') ? pattern.flags : `${pattern.flags}g`;
      const matches = text.match(new RegExp(pattern.source, flags));
      if (matches) count += matches.length;
    }

    return count;
  }

  function hasPoe1(text) {
    return matchesAny(POE1_PATTERNS, normalize(text));
  }

  function hasExplicitPoe2(text) {
    return matchesAny(EXPLICIT_POE2_PATTERNS, normalize(text));
  }

  function countPoe2Signals(text) {
    return countMatches(
      [...EXPLICIT_POE2_PATTERNS, ...POE2_LEAGUE_PATTERNS],
      normalize(text),
    );
  }

  function isPoe2(text) {
    const normalized = normalize(text);
    if (!normalized) return false;

    if (hasTermMatch(customKeepTerms, normalized)) return false;
    if (hasTermMatch(customHideTerms, normalized)) return true;

    const hasExplicitPoe2 = matchesAny(EXPLICIT_POE2_PATTERNS, normalized);
    const hasPoe1 = matchesAny(POE1_PATTERNS, normalized);

    if (hasPoe1 && !hasExplicitPoe2) return false;
    if (!hasExplicitPoe2 && !matchesAny(POE2_ONLY_PATTERNS, normalized)) return false;

    // A PoE1 "Third Edict" / "Dawn of the Hunt" / ... mystery box is not PoE2
    // gameplay content. Keep it unless the title also names the sequel or a
    // PoE2 0.x version.
    if (
      !hasExplicitPoe2 &&
      matchesAny(POE2_LEAGUE_PATTERNS, normalized) &&
      !matchesAny(POE2_VERSION_PATTERNS, normalized) &&
      /\bmystery\s+box(?:es)?\b/.test(normalized)
    ) {
      return false;
    }

    // Avoid hiding Pillars of Eternity 2 / Deadfire / Power over Ethernet,
    // unless the text clearly talks about Path of Exile.
    if (matchesAny(NEGATIVE_PATTERNS, normalized) && !POE_CONTEXT.test(normalized)) {
      return false;
    }

    return true;
  }

  // A card's description snippet can help when the title/channel is neutral.
  // Require two PoE2 signals and no PoE1 mention to stay conservative.
  function analyzeDescription(text, hardText = '') {
    const description = normalize(text);
    if (!description) return { hide: false, reason: null };

    const hard = normalize(hardText);
    const combined = `${hard} ${description}`;

    if (hasTermMatch(customKeepTerms, combined)) {
      return { hide: false, reason: 'custom' };
    }
    if (hasTermMatch(customHideTerms, combined)) {
      return { hide: true, reason: 'custom' };
    }

    if (hasPoe1(combined)) return { hide: false, reason: 'poe1' };

    // Only a full "Path of Exile 2" spelling is strong enough for a
    // description-only decision; bare "PoE2" mentions are too easy to confuse
    // with a PoE1 video that merely discusses the sequel.
    if (!FULL_POE2_PATTERN.test(description)) {
      return { hide: false, reason: null };
    }

    if (countPoe2Signals(description) < 2) {
      return { hide: false, reason: null };
    }

    return { hide: true, reason: 'описание' };
  }

  // Decide whether full metadata from a watch page is confidently about PoE2.
  // AI summary is the strongest signal; game/tags/description are used only
  // when they do not point at PoE1.
  function analyzeMetadata(metadata = {}) {
    const title = normalize(metadata.title || '');
    const channel = normalize(metadata.channel || '');
    const description = normalize(metadata.description || '');
    const aiSummary = normalize(metadata.aiSummary || '');
    const keywords = Array.isArray(metadata.keywords)
      ? metadata.keywords.map(normalize).filter(Boolean)
      : [];
    const games = Array.isArray(metadata.games)
      ? metadata.games.map(normalize).filter(Boolean)
      : [];

    const hard = normalize(`${title} ${channel}`);
    const allText = normalize([
      title,
      channel,
      description,
      aiSummary,
      keywords.join(' '),
      games.join(' '),
    ].join(' '));

    if (hasTermMatch(customKeepTerms, allText)) {
      return { hide: false, reason: 'custom' };
    }
    if (hasTermMatch(customHideTerms, allText)) {
      return { hide: true, reason: 'custom' };
    }

    if (isPoe2(hard)) return { hide: true, reason: 'название/канал' };
    if (hasPoe1(hard) && !hasExplicitPoe2(hard)) {
      return { hide: false, reason: 'poe1' };
    }

    const aiPoe2 = countPoe2Signals(aiSummary) > 0;
    const aiPoe1 = hasPoe1(aiSummary);
    if (aiPoe2 && !aiPoe1) return { hide: true, reason: 'ИИ-конспект' };
    if (aiPoe1 && !aiPoe2) return { hide: false, reason: 'poe1' };
    if (aiPoe1 && aiPoe2) return { hide: false, reason: 'poe1-and-poe2' };

    const gameText = games.join(' | ');
    const gamePoe2 = countPoe2Signals(gameText) > 0;
    const gamePoe1 = hasPoe1(gameText);
    if (gamePoe2 && !gamePoe1) return { hide: true, reason: 'игра' };

    const tagPoe2 = keywords.filter((tag) => isPoe2(tag)).length;
    const tagPoe1 = keywords.filter((tag) => hasPoe1(tag)).length;
    if (tagPoe2 >= 2 && tagPoe1 === 0) {
      return { hide: true, reason: 'теги' };
    }

    const descriptionPoe2 = countPoe2Signals(description);
    const descriptionPoe1 = hasPoe1(description);
    const descriptionFullPoe2 = FULL_POE2_PATTERN.test(description);
    if (!descriptionPoe1 && descriptionFullPoe2 && descriptionPoe2 >= 2) {
      return { hide: true, reason: 'описание' };
    }
    if (!descriptionPoe1 && descriptionFullPoe2 && descriptionPoe2 >= 1 && tagPoe2 >= 1) {
      return { hide: true, reason: 'описание/теги' };
    }

    return { hide: false, reason: null };
  }

  globalThis.NoPoe2Detector = Object.freeze({
    analyzeDescription,
    analyzeMetadata,
    countPoe2Signals,
    hasCustomHide,
    hasCustomKeep,
    hasExplicitPoe2,
    hasPoe1,
    isPoe2,
    normalize,
    setCustomTerms,
  });
})();
