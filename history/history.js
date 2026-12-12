'use strict';

const i18n = globalThis.NoPoe2I18n;

const els = {
  list: document.getElementById('list'),
  empty: document.getElementById('empty'),
  summary: document.getElementById('summary'),
  clear: document.getElementById('clear'),
  language: document.getElementById('history-language'),
  version: document.getElementById('version'),
};

let history = [];

function safeYouTubeUrl(value) {
  if (typeof value !== 'string') return '';
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:') return '';
    if (!/(^|\.)youtube\.com$/.test(url.hostname) && url.hostname !== 'youtu.be') return '';
    return url.href;
  } catch (_) {
    return '';
  }
}

function safeImageUrl(value) {
  if (typeof value !== 'string') return '';
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:') return '';
    if (!/(?:^|\.)(?:ytimg\.com|ggpht\.com|youtube\.com)$/.test(url.hostname)) return '';
    return url.href;
  } catch (_) {
    return '';
  }
}

function reasonKind(reason) {
  if (reason === 'ИИ-конспект') return 'ai';
  if (reason === 'теги') return 'tags';
  if (reason === 'описание' || reason === 'описание/теги') return 'description';
  return 'default';
}

function applyLanguage(setting) {
  i18n.setLanguage(setting);
  els.language.value = setting === 'ru' || setting === 'en' ? setting : 'auto';
  i18n.localize(document);
  document.title = i18n.t('history.pageTitle');
}

function render() {
  const items = history
    .slice()
    .sort((a, b) => (Number(b.hiddenAt) || 0) - (Number(a.hiddenAt) || 0));

  els.list.replaceChildren();
  els.empty.hidden = items.length > 0;
  els.clear.disabled = items.length === 0;

  const total = items.length;
  els.summary.textContent = total > 0
    ? i18n.historySummary(total)
    : i18n.t('history.subtitle');

  for (const item of items) {
    const article = document.createElement('article');
    article.className = 'item';

    const url = safeYouTubeUrl(item.url);
    const thumbnail = safeImageUrl(item.thumbnail);

    const thumb = document.createElement(url ? 'a' : 'div');
    thumb.className = 'thumb';
    if (url) {
      thumb.href = url;
      thumb.target = '_blank';
      thumb.rel = 'noopener noreferrer';
    }

    if (thumbnail) {
      const image = document.createElement('img');
      image.src = thumbnail;
      image.alt = '';
      image.loading = 'lazy';
      thumb.appendChild(image);
    } else {
      const placeholder = document.createElement('div');
      placeholder.className = 'thumb-placeholder';
      placeholder.textContent = '◎';
      thumb.appendChild(placeholder);
    }

    const body = document.createElement('div');
    body.className = 'item-body';

    const title = document.createElement(url ? 'a' : 'h2');
    title.className = 'item-title';
    title.textContent = item.title || '—';
    if (url) {
      title.href = url;
      title.target = '_blank';
      title.rel = 'noopener noreferrer';
    }
    body.appendChild(title);

    if (item.channel) {
      const channel = document.createElement('div');
      channel.className = 'item-channel';
      channel.textContent = item.channel;
      body.appendChild(channel);
    }

    const meta = document.createElement('div');
    meta.className = 'item-meta';

    if (item.reason) {
      const reason = document.createElement('span');
      reason.className = 'reason';
      reason.dataset.kind = reasonKind(item.reason);
      reason.textContent = i18n.reasonLabel(item.reason);
      meta.appendChild(reason);
    }

    const date = document.createElement('span');
    date.textContent = i18n.formatDate(item.hiddenAt);
    if (date.textContent) meta.appendChild(date);

    if (Number(item.count) > 1) {
      const count = document.createElement('span');
      count.textContent = `· ${i18n.repeatCount(Number(item.count))}`;
      meta.appendChild(count);
    }

    body.appendChild(meta);
    article.append(thumb, body);
    els.list.appendChild(article);
  }
}

async function loadHistory() {
  try {
    const stored = await chrome.storage.local.get({ hiddenHistory: [] });
    history = Array.isArray(stored.hiddenHistory) ? stored.hiddenHistory : [];
  } catch (_) {
    history = [];
  }
  render();
}

els.clear.addEventListener('click', async () => {
  if (!history.length) return;
  if (!window.confirm(i18n.t('history.confirmClear'))) return;

  try {
    await chrome.storage.local.set({ hiddenHistory: [] });
    history = [];
    render();
  } catch (_) {
    // Keep the current list if storage is unavailable.
  }
});

els.language.addEventListener('change', async () => {
  applyLanguage(els.language.value);
  render();

  try {
    await chrome.storage.sync.set({ uiLanguage: els.language.value });
  } catch (_) {
    // The language still changes for this page session.
  }
});

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName === 'local' && changes.hiddenHistory) {
    history = Array.isArray(changes.hiddenHistory.newValue)
      ? changes.hiddenHistory.newValue
      : [];
    render();
    return;
  }

  if (areaName === 'sync' && changes.uiLanguage) {
    applyLanguage(changes.uiLanguage.newValue);
    render();
  }
});

async function init() {
  els.version.textContent = chrome.runtime.getManifest().version;

  let setting = 'auto';
  try {
    const settings = await chrome.storage.sync.get({ uiLanguage: 'auto' });
    setting = settings.uiLanguage;
  } catch (_) {
    // Fall back to automatic language selection.
  }

  applyLanguage(setting);
  await loadHistory();
}

init();
