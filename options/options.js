'use strict';

const i18n = globalThis.NoPoe2I18n;

const els = {
  hide: document.getElementById('custom-hide'),
  keep: document.getElementById('custom-keep'),
  save: document.getElementById('save'),
  clear: document.getElementById('clear'),
  status: document.getElementById('status'),
  version: document.getElementById('version'),
};

const MAX_TERMS = 60;
const MAX_TERM_LENGTH = 80;
let statusTimer = 0;
let settings = {
  uiLanguage: 'auto',
  customHideTerms: [],
  customKeepTerms: [],
};

function splitTerms(value) {
  const result = [];
  const seen = new Set();

  for (const raw of String(value || '').split(/\r?\n/)) {
    const term = raw.trim().slice(0, MAX_TERM_LENGTH);
    if (!term) continue;
    const key = term.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(term);
    if (result.length >= MAX_TERMS) break;
  }

  return result;
}

function setStatus(text) {
  els.status.textContent = text || '';

  if (statusTimer) {
    clearTimeout(statusTimer);
    statusTimer = 0;
  }

  if (text) {
    statusTimer = window.setTimeout(() => {
      statusTimer = 0;
      els.status.textContent = '';
    }, 2500);
  }
}

function applyLanguage(setting) {
  i18n.setLanguage(setting);
  i18n.localize(document);
  document.title = i18n.t('options.pageTitle');
}

function fillForm(nextSettings) {
  settings = nextSettings;
  applyLanguage(settings.uiLanguage);
  els.hide.value = Array.isArray(settings.customHideTerms)
    ? settings.customHideTerms.join('\n')
    : '';
  els.keep.value = Array.isArray(settings.customKeepTerms)
    ? settings.customKeepTerms.join('\n')
    : '';
}

async function loadSettings() {
  els.version.textContent = chrome.runtime.getManifest().version;

  try {
    const stored = await chrome.storage.sync.get({
      uiLanguage: 'auto',
      customHideTerms: [],
      customKeepTerms: [],
    });
    fillForm(stored);
  } catch (_) {
    fillForm(settings);
  }
}

async function saveCurrent() {
  const customHideTerms = splitTerms(els.hide.value);
  const customKeepTerms = splitTerms(els.keep.value);

  els.hide.value = customHideTerms.join('\n');
  els.keep.value = customKeepTerms.join('\n');

  try {
    await chrome.storage.sync.set({ customHideTerms, customKeepTerms });
    settings = { ...settings, customHideTerms, customKeepTerms };
    setStatus(i18n.t('options.saved'));
  } catch (_) {
    setStatus('');
  }
}

els.save.addEventListener('click', saveCurrent);

els.clear.addEventListener('click', async () => {
  if (!els.hide.value.trim() && !els.keep.value.trim()) return;
  if (!window.confirm(i18n.t('options.confirmClear'))) return;

  els.hide.value = '';
  els.keep.value = '';
  await saveCurrent();
});

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName !== 'sync' || !changes) return;

  if (changes.uiLanguage) {
    settings = { ...settings, uiLanguage: changes.uiLanguage.newValue };
    applyLanguage(settings.uiLanguage);
  }

  if (changes.customHideTerms || changes.customKeepTerms) {
    const activeTag = document.activeElement?.tagName;
    if (activeTag === 'TEXTAREA') return;

    settings = {
      ...settings,
      customHideTerms: changes.customHideTerms
        ? changes.customHideTerms.newValue || []
        : settings.customHideTerms,
      customKeepTerms: changes.customKeepTerms
        ? changes.customKeepTerms.newValue || []
        : settings.customKeepTerms,
    };
    els.hide.value = settings.customHideTerms.join('\n');
    els.keep.value = settings.customKeepTerms.join('\n');
  }
});

loadSettings();
