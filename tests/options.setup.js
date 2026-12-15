(() => {
  'use strict';

  const state = {
    stored: {
      uiLanguage: 'ru',
      customHideTerms: ['chayula'],
      customKeepTerms: ['poe 1'],
    },
    writes: [],
    changedListeners: [],
  };

  globalThis.__optionsTest = state;

  globalThis.chrome = {
    runtime: {
      getManifest() {
        return { version: '1.6.1' };
      },
    },
    storage: {
      sync: {
        async get(defaults) {
          return { ...defaults, ...state.stored };
        },
        async set(values) {
          state.stored = { ...state.stored, ...values };
          state.writes.push({ ...values });
        },
      },
      onChanged: {
        addListener(listener) {
          state.changedListeners.push(listener);
        },
      },
    },
  };
})();
