(() => {
  'use strict';

  const state = {
    history: [
      {
        id: 'video-1',
        title: 'Path of Exile 2 video',
        channel: 'Channel One',
        url: 'https://www.youtube.com/watch?v=video-1',
        thumbnail: 'https://i.ytimg.com/vi/video-1/hqdefault.jpg',
        reason: 'ИИ-конспект',
        hiddenAt: 1700000000000,
        count: 1,
      },
      {
        id: 'video-2',
        title: 'Another hidden video',
        channel: 'Channel Two',
        url: 'https://www.youtube.com/watch?v=video-2',
        thumbnail: '',
        reason: 'описание',
        hiddenAt: 1700000100000,
        count: 2,
      },
    ],
    storageListeners: [],
    uiLanguage: 'ru',
  };

  globalThis.__historyTest = state;

  globalThis.chrome = {
    runtime: {
      getManifest() {
        return { version: '1.6.1' };
      },
    },
    storage: {
      local: {
        async get() {
          return { hiddenHistory: state.history };
        },
        async set(values) {
          state.history = values.hiddenHistory || [];
        },
      },
      sync: {
        async get(defaults) {
          return { ...defaults, uiLanguage: state.uiLanguage };
        },
        async set(values) {
          if (values.uiLanguage) state.uiLanguage = values.uiLanguage;
        },
      },
      onChanged: {
        addListener(listener) {
          state.storageListeners.push(listener);
        },
      },
    },
  };
})();
