'use strict';

const i18n = globalThis.NoPoe2I18n;

const els = {
  enabled: document.getElementById('enabled'),
  deepScan: document.getElementById('deep-scan'),
  homeGrid: document.getElementById('home-grid'),
  language: document.getElementById('language'),
  hiddenCount: document.getElementById('hidden-count'),
  statsLabel: document.getElementById('stats-label'),
  rescan: document.getElementById('rescan'),
  history: document.getElementById('history'),
  historyCount: document.getElementById('history-count'),
  custom: document.getElementById('custom'),
  statusDot: document.getElementById('status-dot'),
  version: document.getElementById('version'),
};

const YOUTUBE_URL = /^https:\/\/(?:www|m)\.youtube\.com\//;

let tabId = null;
let pageStatus = null;
let onYouTube = false;

function setStatusDot(mode) {
  els.statusDot.classList.toggle('is-active', mode === 'active');
  els.statusDot.classList.toggle('is-idle', mode === 'idle');
}

function render() {
  const enabled = els.enabled.checked;

  if (!enabled) {
    els.hiddenCount.textContent = '0';
    els.statsLabel.textContent = i18n.t('popup.off');
    els.rescan.disabled = true;
    setStatusDot('off');
    return;
  }

  if (pageStatus) {
    els.hiddenCount.textContent = String(pageStatus.hiddenCount);
    els.statsLabel.textContent = pageStatus.hiddenCount > 0
      ? i18n.t('popup.hidden')
      : i18n.t('popup.nothing');
    els.rescan.disabled = false;
    setStatusDot('active');
    return;
  }

  els.hiddenCount.textContent = '—';
  els.rescan.disabled = true;
  els.statsLabel.textContent = onYouTube
    ? i18n.t('popup.reload')
    : i18n.t('popup.available');
  setStatusDot('idle');
}

async function sendToActiveTab(message) {
  if (tabId === null) return null;

  try {
    return await chrome.tabs.sendMessage(tabId, message);
  } catch (_) {
    return null;
  }
}

async function injectContentScript() {
  if (tabId === null || !chrome.scripting) return false;

  try {
    await chrome.scripting.insertCSS({ target: { tabId }, files: ['styles.css'] });
  } catch (_) {
    // CSS may already be present, or this is not a host-permitted tab.
  }

  try {
    await chrome.scripting.executeScript({
      target: { tabId },
      files: ['detector.js', 'content.js'],
    });
    return true;
  } catch (_) {
    return false;
  }
}

async function refreshFromPage() {
  let status = await sendToActiveTab({ type: 'NOPOE2_GET_STATUS' });

  // A YouTube tab opened before install/update has no content script yet.
  // Inject it from the popup, then ask for the status again.
  if (!status) {
    const injected = await injectContentScript();
    if (injected) {
      status = await sendToActiveTab({ type: 'NOPOE2_GET_STATUS' });
    }
  }

  if (status) {
    pageStatus = status;
    onYouTube = true;
    if (typeof status.enabled === 'boolean') {
      els.enabled.checked = status.enabled;
    }
    if (typeof status.deepScan === 'boolean') {
      els.deepScan.checked = status.deepScan;
    }
    if (typeof status.homeGridOnly === 'boolean') {
      els.homeGrid.checked = status.homeGridOnly;
    }
  } else {
    pageStatus = null;
  }

  render();
}

async function refreshHistoryCount() {
  try {
    const stored = await chrome.storage.local.get({ hiddenHistory: [] });
    const history = Array.isArray(stored.hiddenHistory) ? stored.hiddenHistory : [];
    els.historyCount.textContent = String(history.length);
  } catch (_) {
    els.historyCount.textContent = '0';
  }
}

async function init() {
  els.version.textContent = chrome.runtime.getManifest().version;

  const settings = await chrome.storage.sync.get({
    enabled: true,
    deepScan: true,
    homeGridOnly: true,
    uiLanguage: 'auto',
  });
  els.enabled.checked = settings.enabled !== false;
  els.deepScan.checked = settings.deepScan !== false;
  els.homeGrid.checked = settings.homeGridOnly !== false;
  els.language.value = settings.uiLanguage === 'ru' || settings.uiLanguage === 'en'
    ? settings.uiLanguage
    : 'auto';
  i18n.setLanguage(settings.uiLanguage || 'auto');
  i18n.localize(document);

  const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
  const tab = tabs[0] || null;
  tabId = tab && typeof tab.id === 'number' ? tab.id : null;
  onYouTube = YOUTUBE_URL.test((tab && tab.url) || '');

  await Promise.all([refreshFromPage(), refreshHistoryCount()]);
  if (pageStatus) onYouTube = true;
  render();
}

els.enabled.addEventListener('change', async () => {
  const enabled = els.enabled.checked;
  render();

  try {
    await chrome.storage.sync.set({ enabled });
  } catch (_) {
    // The toggle still applies to this popup; content scripts will pick it up
    // on the next storage event if writing succeeds later.
  }

  const status = await sendToActiveTab({ type: 'NOPOE2_SET_ENABLED', enabled });
  if (status) {
    pageStatus = status;
    onYouTube = true;
  }
  render();
});

els.rescan.addEventListener('click', async () => {
  els.rescan.disabled = true;
  const status = await sendToActiveTab({ type: 'NOPOE2_RESCAN' });
  if (status) {
    pageStatus = status;
    onYouTube = true;
  }
  render();
});

els.deepScan.addEventListener('change', async () => {
  const enabled = els.deepScan.checked;

  try {
    await chrome.storage.sync.set({ deepScan: enabled });
  } catch (_) {
    // The content script will pick this up on the next storage event.
  }

  await sendToActiveTab({ type: 'NOPOE2_SET_DEEP_SCAN', enabled });
});

els.homeGrid.addEventListener('change', async () => {
  const enabled = els.homeGrid.checked;

  try {
    await chrome.storage.sync.set({ homeGridOnly: enabled });
  } catch (_) {
    // The content script will pick this up on the next storage event.
  }

  await sendToActiveTab({ type: 'NOPOE2_SET_HOME_GRID_ONLY', enabled });
});

els.language.addEventListener('change', async () => {
  const uiLanguage = els.language.value;

  i18n.setLanguage(uiLanguage);
  i18n.localize(document);
  render();

  try {
    await chrome.storage.sync.set({ uiLanguage });
  } catch (_) {
    // The language still changes for this popup session.
  }
});

els.history.addEventListener('click', () => {
  chrome.tabs.create({ url: chrome.runtime.getURL('history/history.html') });
});

els.custom.addEventListener('click', () => {
  chrome.runtime.openOptionsPage();
});

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName === 'local' && changes.hiddenHistory) {
    refreshHistoryCount();
    return;
  }

  if (areaName !== 'sync' || !changes) return;

  if (changes.enabled) {
    els.enabled.checked = changes.enabled.newValue !== false;
    render();
  }

  if (changes.deepScan) {
    els.deepScan.checked = changes.deepScan.newValue !== false;
  }

  if (changes.homeGridOnly) {
    els.homeGrid.checked = changes.homeGridOnly.newValue !== false;
  }

  if (changes.uiLanguage) {
    els.language.value = changes.uiLanguage.newValue === 'ru' || changes.uiLanguage.newValue === 'en'
      ? changes.uiLanguage.newValue
      : 'auto';
    i18n.setLanguage(changes.uiLanguage.newValue);
    i18n.localize(document);
    render();
  }

  if ((changes.enabled || changes.deepScan || changes.homeGridOnly || changes.uiLanguage) && tabId !== null) {
    refreshFromPage();
  }
});

init().catch(() => {
  els.hiddenCount.textContent = '—';
  els.statsLabel.textContent = i18n.t('popup.loadError');
  setStatusDot('idle');
});
