(() => {
  'use strict';

  const state = {
    calls: [],
    messageListener: null,
    updatedListener: null,
    installedListener: null,
    startupListener: null,
    tabQueries: [],
    injections: [],
    localStore: {},
    fetchCalls: [],
    fetchResponses: {},
    tabs: [
      { id: 42, url: 'https://www.youtube.com/' },
      { id: 43, url: 'https://m.youtube.com/' },
    ],
  };

  globalThis.__backgroundTest = state;

  function record(kind, details) {
    state.calls.push({ kind, ...details });
  }

  globalThis.chrome = {
    runtime: {
      lastError: undefined,
      onMessage: {
        addListener(listener) {
          state.messageListener = listener;
        },
      },
      onInstalled: {
        addListener(listener) {
          state.installedListener = listener;
        },
      },
      onStartup: {
        addListener(listener) {
          state.startupListener = listener;
        },
      },
    },
    action: {
      setBadgeText(details, callback) {
        record('badgeText', details);
        if (callback) callback();
      },
      setBadgeBackgroundColor(details, callback) {
        record('badgeColor', details);
        if (callback) callback();
      },
      setTitle(details, callback) {
        record('title', details);
        if (callback) callback();
      },
    },
    tabs: {
      onUpdated: {
        addListener(listener) {
          state.updatedListener = listener;
        },
      },
      async query(queryInfo) {
        state.tabQueries.push(queryInfo);
        return state.tabs;
      },
    },
    scripting: {
      async insertCSS(details) {
        state.injections.push({ type: 'css', ...details });
      },
      async executeScript(details) {
        state.injections.push({ type: 'js', ...details });
      },
    },
    storage: {
      local: {
        async get(defaults) {
          const result = {};
          for (const [key, fallback] of Object.entries(defaults)) {
            result[key] = Object.prototype.hasOwnProperty.call(state.localStore, key)
              ? state.localStore[key]
              : fallback;
          }
          return result;
        },
        async set(values) {
          Object.assign(state.localStore, values);
        },
      },
      sync: {
        async get(defaults) {
          return { ...defaults, uiLanguage: 'ru' };
        },
        async set(values) {
          state.syncStore = { ...(state.syncStore || {}), ...values };
        },
      },
      onChanged: {
        addListener(listener) {
          state.storageChangedListener = listener;
        },
      },
    },
  };

  globalThis.fetch = async (url) => {
    state.fetchCalls.push(String(url));
    const match = String(url).match(/[?&]v=([^&]+)/);
    const videoId = match ? decodeURIComponent(match[1]) : '';
    const html = state.fetchResponses[videoId] || '';

    return {
      ok: Boolean(html),
      async text() {
        return html;
      },
    };
  };
})();
