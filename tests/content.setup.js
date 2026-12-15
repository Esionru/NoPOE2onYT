(() => {
  'use strict';

  const storageListeners = [];
  const messageListeners = [];
  const sentMessages = [];
  const metadataVerdicts = {};
  const metadataRequests = [];

  globalThis.__test = {
    storageListeners,
    messageListeners,
    sentMessages,
    metadataVerdicts,
    metadataRequests,
    deepScan: true,
    homeGridOnly: true,
    uiLanguage: 'ru',
    setEnabled(enabled) {
      for (const listener of storageListeners) {
        listener({ enabled: { newValue: enabled } }, 'sync');
      }
    },
    setDeepScan(enabled) {
      globalThis.__test.deepScan = enabled;
      for (const listener of storageListeners) {
        listener({ deepScan: { newValue: enabled } }, 'sync');
      }
    },
    setHomeGridOnly(enabled) {
      globalThis.__test.homeGridOnly = enabled;
      for (const listener of storageListeners) {
        listener({ homeGridOnly: { newValue: enabled } }, 'sync');
      }
    },
    setLanguage(uiLanguage) {
      globalThis.__test.uiLanguage = uiLanguage;
      for (const listener of storageListeners) {
        listener({ uiLanguage: { newValue: uiLanguage } }, 'sync');
      }
    },
    setCustomTerms(hideTerms, keepTerms) {
      for (const listener of storageListeners) {
        listener({
          customHideTerms: { newValue: hideTerms },
          customKeepTerms: { newValue: keepTerms },
        }, 'sync');
      }
    },
    getStatus() {
      let response = null;
      for (const listener of messageListeners) {
        listener({ type: 'NOPOE2_GET_STATUS' }, {}, (value) => {
          response = value;
        });
      }
      return response;
    },
  };

  globalThis.chrome = {
    runtime: {
      lastError: undefined,
      sendMessage(message, callback) {
        sentMessages.push(message);
        if (!callback) return;

        if (message.type === 'NOPOE2_VIDEO_VERDICT') {
          metadataRequests.push(message.videoId);
          callback(metadataVerdicts[message.videoId] || { hide: false, reason: null });
          return;
        }

        callback();
      },
      onMessage: {
        addListener(listener) {
          messageListeners.push(listener);
        },
      },
    },
    storage: {
      sync: {
        get(defaults, callback) {
          callback({
            ...defaults,
            enabled: true,
            deepScan: globalThis.__test.deepScan,
            homeGridOnly: globalThis.__test.homeGridOnly,
            uiLanguage: globalThis.__test.uiLanguage,
          });
        },
      },
      onChanged: {
        addListener(listener) {
          storageListeners.push(listener);
        },
      },
    },
  };
})();
