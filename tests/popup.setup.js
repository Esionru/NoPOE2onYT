(() => {
  'use strict';

  const state = {
    stored: { enabled: true, deepScan: true, homeGridOnly: true, uiLanguage: 'ru' },
    storageWrites: [],
    sentMessages: [],
    storageListeners: [],
    scriptingCalls: [],
    createdTabs: [],
    optionsOpened: false,
    failNextSend: false,
    history: [{ id: 'v1' }, { id: 'v2' }, { id: 'v3' }],
    page: { enabled: true, deepScan: true, homeGridOnly: true, hiddenCount: 5 },
  };

  globalThis.__popupTest = state;

  globalThis.chrome = {
    runtime: {
      getManifest() {
        return { version: '1.6.1' };
      },
      getURL(path) {
        return `chrome-extension://test-id/${path}`;
      },
      openOptionsPage() {
        state.optionsOpened = true;
      },
    },
    storage: {
      sync: {
        async get(defaults) {
          return { ...defaults, ...state.stored };
        },
        async set(values) {
          state.stored = { ...state.stored, ...values };
          state.storageWrites.push({ ...values });
        },
      },
      onChanged: {
        addListener(listener) {
          state.storageListeners.push(listener);
        },
      },
      local: {
        async get(defaults) {
          return { ...defaults, hiddenHistory: state.history };
        },
      },
    },
    tabs: {
      async query() {
        return [{ id: 7, url: 'https://www.youtube.com/' }];
      },
      async sendMessage(_tabId, message) {
        state.sentMessages.push(message);

        if (state.failNextSend) {
          state.failNextSend = false;
          throw new Error('content script is not available');
        }

        if (message.type === 'NOPOE2_SET_ENABLED') {
          state.page = {
            ...state.page,
            enabled: message.enabled !== false,
            hiddenCount: message.enabled === false ? 0 : 5,
          };
        }

        if (message.type === 'NOPOE2_SET_DEEP_SCAN') {
          state.page = {
            ...state.page,
            deepScan: message.enabled !== false,
          };
        }

        if (message.type === 'NOPOE2_SET_HOME_GRID_ONLY') {
          state.page = {
            ...state.page,
            homeGridOnly: message.enabled !== false,
          };
        }

        return { ...state.page };
      },
      async create(details) {
        state.createdTabs.push(details);
      },
    },
    scripting: {
      async insertCSS(details) {
        state.scriptingCalls.push({ type: 'css', ...details });
      },
      async executeScript(details) {
        state.scriptingCalls.push({ type: 'js', ...details });
      },
    },
  };
})();
