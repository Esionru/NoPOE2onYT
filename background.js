'use strict';

if (typeof importScripts === 'function') {
  importScripts('i18n.js', 'detector.js', 'metadata.js');
}

const i18n = globalThis.NoPoe2I18n;
const detector = globalThis.NoPoe2Detector;
const MAX_BADGE = 99;
const BADGE_COLOR = '#d93025';

const CONTENT_FILES = ['detector.js', 'content.js'];
const CONTENT_CSS = ['styles.css'];
const YOUTUBE_URL_PATTERNS = [
  'https://www.youtube.com/*',
  'https://m.youtube.com/*',
  'https://youtube.com/*',
];

const HISTORY_KEY = 'hiddenHistory';
const HISTORY_LIMIT = 200;

const METADATA_CACHE_KEY = 'videoVerdicts';
const METADATA_CACHE_SCHEMA = (() => {
  try {
    return chrome.runtime.getManifest?.().version || 'dev';
  } catch (_) {
    return 'dev';
  }
})();
const METADATA_CACHE_LIMIT = 400;
const METADATA_TTL_HIT = 30 * 24 * 60 * 60 * 1000;
const METADATA_TTL_MISS = 24 * 60 * 60 * 1000;
const METADATA_TTL_ERROR = 60 * 60 * 1000;
const METADATA_FETCH_TIMEOUT = 12000;

function setBadgeText(tabId, text) {
  chrome.action.setBadgeText({ tabId, text }, () => void chrome.runtime.lastError);
}

function setBadgeTitle(tabId, title) {
  chrome.action.setTitle({ tabId, title }, () => void chrome.runtime.lastError);
}

function clearBadge(tabId) {
  setBadgeText(tabId, '');
  setBadgeTitle(tabId, i18n ? i18n.t('badge.default') : 'No PoE2 on YouTube');
}

let appliedCustomTermsKey = null;

function applyCustomTerms(hideTerms, keepTerms) {
  const hide = Array.isArray(hideTerms) ? hideTerms : [];
  const keep = Array.isArray(keepTerms) ? keepTerms : [];
  const key = JSON.stringify([hide, keep]);

  if (key === appliedCustomTermsKey) return;

  const hadPrevious = appliedCustomTermsKey !== null;
  appliedCustomTermsKey = key;

  if (detector && typeof detector.setCustomTerms === 'function') {
    detector.setCustomTerms(hide, keep);
  }

  // Existing metadata verdicts were computed with the old word lists.
  if (hadPrevious) invalidateMetadataCache();
}

function refreshSettings() {
  try {
    const sync = chrome.storage && chrome.storage.sync;
    if (!sync || typeof sync.get !== 'function') return;
    sync.get({
      uiLanguage: 'auto',
      customHideTerms: [],
      customKeepTerms: [],
    }).then((settings) => {
      if (i18n) i18n.setLanguage(settings.uiLanguage);
      applyCustomTerms(settings.customHideTerms, settings.customKeepTerms);
    }).catch(() => {});
  } catch (_) {
    // Keep the default language and built-in rules.
  }
}

refreshSettings();

if (chrome.storage && chrome.storage.onChanged) {
  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== 'sync' || !changes) return;

    if (changes.uiLanguage && i18n) {
      i18n.setLanguage(changes.uiLanguage.newValue);
    }
    if (changes.customHideTerms || changes.customKeepTerms) {
      refreshSettings();
    }
  });
}

// Declarative content scripts only run on page load. When the extension is
// installed/updated (or Chrome starts), inject into already-open YouTube tabs
// so streams and recommendations are filtered without a manual refresh.
async function injectIntoOpenYouTubeTabs() {
  if (
    !chrome.scripting ||
    typeof chrome.scripting.insertCSS !== 'function' ||
    typeof chrome.scripting.executeScript !== 'function' ||
    !chrome.tabs ||
    typeof chrome.tabs.query !== 'function'
  ) {
    return;
  }

  let tabs;
  try {
    tabs = await chrome.tabs.query({ url: YOUTUBE_URL_PATTERNS });
  } catch (_) {
    return;
  }

  if (!Array.isArray(tabs)) return;

  await Promise.allSettled(
    tabs
      .filter((tab) => typeof tab.id === 'number')
      .map(async (tab) => {
        await Promise.allSettled([
          chrome.scripting.insertCSS({ target: { tabId: tab.id }, files: CONTENT_CSS }),
          chrome.scripting.executeScript({ target: { tabId: tab.id }, files: CONTENT_FILES }),
        ]);
      }),
  );
}

if (chrome.runtime.onInstalled && typeof chrome.runtime.onInstalled.addListener === 'function') {
  chrome.runtime.onInstalled.addListener(() => {
    invalidateMetadataCache();
    void injectIntoOpenYouTubeTabs();
  });
}

if (chrome.runtime.onStartup && typeof chrome.runtime.onStartup.addListener === 'function') {
  chrome.runtime.onStartup.addListener(() => {
    void injectIntoOpenYouTubeTabs();
  });
}

function sanitizeUrl(value, allowedPrefixes) {
  if (typeof value !== 'string' || !value.trim()) return '';
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return '';
    if (allowedPrefixes && !allowedPrefixes.some((prefix) => url.href.startsWith(prefix))) {
      return '';
    }
    return url.href.slice(0, 1200);
  } catch (_) {
    return '';
  }
}

function normalizeHistoryItem(item) {
  if (!item || typeof item !== 'object') return null;

  const title = String(item.title || '').replace(/\s+/g, ' ').trim().slice(0, 300);
  const channel = String(item.channel || '').replace(/\s+/g, ' ').trim().slice(0, 200);
  const url = sanitizeUrl(item.url, [
    'https://www.youtube.com/',
    'https://youtube.com/',
    'https://m.youtube.com/',
    'https://youtu.be/',
  ]);
  const thumbnail = sanitizeUrl(item.thumbnail, ['https://', 'http://']);
  const reason = String(item.reason || '').replace(/\s+/g, ' ').trim().slice(0, 120);
  const fallbackId = `${title}|${channel}`;
  const id = String(item.id || url || fallbackId).trim().slice(0, 400);

  if (!id) return null;

  return {
    id,
    title: title || 'Без названия',
    channel,
    url,
    thumbnail,
    reason,
    hiddenAt: Number.isFinite(Number(item.hiddenAt)) ? Number(item.hiddenAt) : Date.now(),
  };
}

let historyQueue = Promise.resolve();

function recordHiddenItem(item) {
  const normalized = normalizeHistoryItem(item);
  if (!normalized) return Promise.resolve({ total: 0 });

  historyQueue = historyQueue
    .then(async () => {
      const stored = await chrome.storage.local.get({ [HISTORY_KEY]: [] });
      const history = Array.isArray(stored[HISTORY_KEY]) ? stored[HISTORY_KEY] : [];
      const existing = history.find((entry) => entry && entry.id === normalized.id);

      let nextEntry;
      if (existing) {
        nextEntry = {
          ...existing,
          ...normalized,
          firstHiddenAt: existing.firstHiddenAt || existing.hiddenAt || normalized.hiddenAt,
          count: (Number(existing.count) || 1) + 1,
        };
      } else {
        nextEntry = {
          ...normalized,
          firstHiddenAt: normalized.hiddenAt,
          count: 1,
        };
      }

      const updated = [
        nextEntry,
        ...history.filter((entry) => !entry || entry.id !== normalized.id),
      ].slice(0, HISTORY_LIMIT);

      await chrome.storage.local.set({ [HISTORY_KEY]: updated });
      return { total: updated.length };
    })
    .catch(() => ({ total: 0 }));

  return historyQueue;
}

let metadataCache = null;
let metadataCachePromise = null;
const MAX_METADATA_CONCURRENCY = 3;
const metadataTaskQueue = [];
let activeMetadataTasks = 0;
const metadataInFlight = new Map();

async function loadMetadataCache() {
  if (metadataCache) return metadataCache;
  if (!metadataCachePromise) {
    metadataCachePromise = chrome.storage.local
      .get({ [METADATA_CACHE_KEY]: {} })
      .then((stored) => {
        const value = stored[METADATA_CACHE_KEY];
        const previousSchema = String(value?.schema || '');
        // Keep verdicts across normal extension updates so a video opened
        // once stays hidden in feeds. Non-semver/stale test caches are reset.
        if (
          value
          && typeof value === 'object'
          && !Array.isArray(value)
          && /^\d+\.\d+\.\d+$/.test(previousSchema)
        ) {
          metadataCache = value;
          metadataCache.schema = METADATA_CACHE_SCHEMA;
        } else {
          metadataCache = { schema: METADATA_CACHE_SCHEMA };
        }
        return metadataCache;
      })
      .catch(() => {
        metadataCache = { schema: METADATA_CACHE_SCHEMA };
        return metadataCache;
      });
  }
  return metadataCachePromise;
}

function saveMetadataCache() {
  if (!metadataCache) return;

  metadataCache.schema = METADATA_CACHE_SCHEMA;

  const entries = Object.keys(metadataCache).filter((key) => key !== 'schema');
  if (entries.length > METADATA_CACHE_LIMIT) {
    entries.sort((a, b) => (metadataCache[a]?.at || 0) - (metadataCache[b]?.at || 0));
    for (const key of entries.slice(0, entries.length - METADATA_CACHE_LIMIT)) {
      delete metadataCache[key];
    }
  }

  chrome.storage.local
    .set({ [METADATA_CACHE_KEY]: metadataCache })
    .catch(() => {});
}

function invalidateMetadataCache() {
  metadataCache = null;
  metadataCachePromise = null;

  try {
    const local = chrome.storage && chrome.storage.local;
    if (local && typeof local.remove === 'function') {
      const result = local.remove(METADATA_CACHE_KEY);
      if (result && typeof result.catch === 'function') result.catch(() => {});
    }
  } catch (_) {
    // Cache invalidation is best-effort.
  }
}

function metadataCacheTtl(entry) {
  if (!entry) return 0;
  if (entry.error) return METADATA_TTL_ERROR;
  return entry.hide ? METADATA_TTL_HIT : METADATA_TTL_MISS;
}

function isMetadataCacheFresh(entry) {
  if (!entry || !Number.isFinite(Number(entry.at))) return false;
  return Date.now() - Number(entry.at) < metadataCacheTtl(entry);
}

async function fetchWatchHtml(videoId, withCredentials = false) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), METADATA_FETCH_TIMEOUT);

  try {
    const url = `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}&hl=en&gl=US`;
    const response = await fetch(url, {
      credentials: withCredentials ? 'include' : 'omit',
      signal: controller.signal,
    });
    if (!response.ok) return '';
    return await response.text();
  } catch (_) {
    return '';
  } finally {
    clearTimeout(timer);
  }
}

function shouldRetryMetadata(metadata) {
  const detector = globalThis.NoPoe2Detector;
  const parser = globalThis.NoPoe2Metadata;
  if (!detector || !parser || !metadata) return false;

  // Some first responses omit the structured description (game/AI) but still
  // contain a description or keywords mentioning PoE2. Retry such pages once
  // with cookies, which usually yields the full watch-page data.
  const weakPoe2 = detector.countPoe2Signals(metadata.description || '') > 0
    || (metadata.keywords || []).some((keyword) => detector.isPoe2(keyword));
  return weakPoe2
    && !metadata.aiSummary
    && (metadata.games || []).length === 0;
}

async function buildVideoVerdict(videoId) {
  const cache = await loadMetadataCache();
  const cached = cache[videoId];
  if (isMetadataCacheFresh(cached)) return cached;

  const parser = globalThis.NoPoe2Metadata;
  const detector = globalThis.NoPoe2Detector;
  if (!parser || !detector) {
    return { hide: false, reason: null, at: Date.now(), error: true };
  }

  let html = await fetchWatchHtml(videoId, false);
  if (!html) {
    const errorVerdict = { hide: false, reason: null, at: Date.now(), error: true };
    cache[videoId] = errorVerdict;
    saveMetadataCache();
    return errorVerdict;
  }

  let metadata = parser.parseWatchPage(html);
  let analysis = metadata ? detector.analyzeMetadata(metadata) : null;

  if (metadata && analysis && !analysis.hide && shouldRetryMetadata(metadata)) {
    const retryHtml = await fetchWatchHtml(videoId, true);
    const retryMetadata = retryHtml ? parser.parseWatchPage(retryHtml) : null;
    if (retryMetadata) {
      metadata = retryMetadata;
      analysis = detector.analyzeMetadata(metadata);
    }
  }

  if (!metadata || !analysis) {
    const errorVerdict = { hide: false, reason: null, at: Date.now(), error: true };
    cache[videoId] = errorVerdict;
    saveMetadataCache();
    return errorVerdict;
  }

  const verdict = {
    hide: Boolean(analysis.hide),
    reason: analysis.reason || null,
    at: Date.now(),
  };

  cache[videoId] = verdict;
  saveMetadataCache();
  return verdict;
}

function pumpMetadataQueue() {
  while (activeMetadataTasks < MAX_METADATA_CONCURRENCY && metadataTaskQueue.length) {
    const job = metadataTaskQueue.shift();
    activeMetadataTasks += 1;

    Promise.resolve()
      .then(job.task)
      .then(job.resolve, job.reject)
      .finally(() => {
        activeMetadataTasks -= 1;
        pumpMetadataQueue();
      });
  }
}

function queueMetadataTask(task) {
  return new Promise((resolve, reject) => {
    metadataTaskQueue.push({ task, resolve, reject });
    pumpMetadataQueue();
  });
}

async function getVideoVerdict(videoId) {
  if (typeof videoId !== 'string' || !videoId) {
    return { hide: false, reason: null };
  }

  if (metadataInFlight.has(videoId)) {
    return metadataInFlight.get(videoId);
  }

  // Cached verdicts should never wait in the network queue.
  const cache = await loadMetadataCache();
  const cached = cache[videoId];
  if (isMetadataCacheFresh(cached)) return cached;

  if (metadataInFlight.has(videoId)) {
    return metadataInFlight.get(videoId);
  }

  const promise = queueMetadataTask(async () => {
    const verdict = await buildVideoVerdict(videoId);
    // Be polite to YouTube when several visible cards are being checked.
    await new Promise((resolve) => setTimeout(resolve, 300));
    return verdict;
  }).finally(() => {
    metadataInFlight.delete(videoId);
  });

  metadataInFlight.set(videoId, promise);
  return promise;
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!message || typeof message.type !== 'string') return;

  if (message.type === 'NOPOE2_COUNT') {
    const tabId = sender.tab && sender.tab.id;
    if (typeof tabId !== 'number') return;

    const count = Math.max(0, Math.floor(Number(message.count) || 0));

    if (count === 0) {
      clearBadge(tabId);
      return;
    }

    setBadgeText(tabId, count > MAX_BADGE ? `${MAX_BADGE}+` : String(count));
    setBadgeTitle(
      tabId,
      i18n ? i18n.t('badge.hidden', { count }) : `No PoE2 on YouTube — hidden: ${count}`,
    );
    chrome.action.setBadgeBackgroundColor(
      { tabId, color: BADGE_COLOR },
      () => void chrome.runtime.lastError,
    );
    return;
  }

  if (message.type === 'NOPOE2_RECORD_HIDDEN') {
    recordHiddenItem(message.item).then(sendResponse);
    return true;
  }

  if (message.type === 'NOPOE2_VIDEO_VERDICT') {
    getVideoVerdict(message.videoId)
      .then(sendResponse)
      .catch(() => sendResponse({ hide: false, reason: null }));
    return true;
  }
});

// A fresh page load starts without a reliable count. The content script will
// report the real number as soon as it has scanned the page.
chrome.tabs.onUpdated.addListener((tabId, changeInfo) => {
  if (changeInfo.status === 'loading') clearBadge(tabId);
});
