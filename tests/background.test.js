(() => {
  'use strict';

  const failures = [];
  const lines = [];
  const state = globalThis.__backgroundTest;
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  function check(name, condition, details = '') {
    lines.push(`${condition ? 'PASS' : 'FAIL'} | ${name}${details ? ` | ${details}` : ''}`);
    if (!condition) failures.push(name);
  }

  function lastCall(kind) {
    for (let index = state.calls.length - 1; index >= 0; index -= 1) {
      if (state.calls[index].kind === kind) return state.calls[index];
    }
    return null;
  }

  function sendCount(tabId, count, includeTab = true) {
    const sender = includeTab ? { tab: { id: tabId } } : {};
    state.messageListener({ type: 'NOPOE2_COUNT', count }, sender);
  }

  function sendMessageAwait(message, sender = { tab: { id: 42 } }) {
    return new Promise((resolve) => {
      const result = state.messageListener(message, sender, resolve);
      if (result !== true) resolve(undefined);
    });
  }

  function makeWatchHtml(details, data) {
    return [
      '<script>var ytInitialPlayerResponse = ',
      JSON.stringify({ videoDetails: details }),
      ';</script><script>var ytInitialData = ',
      JSON.stringify(data),
      ';</script>',
    ].join('');
  }

  async function run() {
    check('message listener installed', typeof state.messageListener === 'function');
    check('updated listener installed', typeof state.updatedListener === 'function');
    check('installed listener installed', typeof state.installedListener === 'function');
    check('startup listener installed', typeof state.startupListener === 'function');

    // Let the background read its UI language from chrome.storage.sync.
    await wait(40);

    sendCount(42, 7);
    check('badge count', lastCall('badgeText')?.text === '7', JSON.stringify(lastCall('badgeText')));
    check('badge title', /скрыто: 7/.test(lastCall('title')?.title || ''), lastCall('title')?.title || '');
    check('badge color', lastCall('badgeColor')?.color === '#d93025', lastCall('badgeColor')?.color || '');

    sendCount(42, 120);
    check('badge capped', lastCall('badgeText')?.text === '99+', lastCall('badgeText')?.text || '');

    sendCount(42, 0);
    check('badge cleared', lastCall('badgeText')?.text === '', JSON.stringify(lastCall('badgeText')));
    check('title reset', lastCall('title')?.title === 'No PoE2 on YouTube', lastCall('title')?.title || '');

    const callsBeforeMissingTab = state.calls.length;
    sendCount(42, 3, false);
    check('ignores messages without sender tab', state.calls.length === callsBeforeMissingTab);

    sendCount(42, 4);
    state.updatedListener(42, { status: 'loading' });
    check('clears badge on navigation', lastCall('badgeText')?.text === '', JSON.stringify(lastCall('badgeText')));

    state.installedListener({ reason: 'install' });
    await wait(30);

    check('queries open YouTube tabs', state.tabQueries.length === 1, JSON.stringify(state.tabQueries));
    check(
      'queries all YouTube URL patterns',
      JSON.stringify(state.tabQueries[0]?.url) === JSON.stringify([
        'https://www.youtube.com/*',
        'https://m.youtube.com/*',
        'https://youtube.com/*',
      ]),
      JSON.stringify(state.tabQueries[0]?.url),
    );

    const installInjections = state.injections.slice();
    check('injects CSS into both tabs', installInjections.filter((item) => item.type === 'css').length === 2);
    check('injects content script into both tabs', installInjections.filter((item) => item.type === 'js').length === 2);
    check(
      'injects detector before content',
      installInjections
        .filter((item) => item.type === 'js')
        .every((item) => JSON.stringify(item.files) === JSON.stringify(['detector.js', 'content.js'])),
    );
    check(
      'injects only on YouTube tab IDs',
      installInjections.every((item) => [42, 43].includes(item.target?.tabId)),
    );

    state.startupListener({});
    await wait(30);
    check('injects again on startup', state.injections.length === installInjections.length * 2);

    const historyItem = {
      id: 'video-1',
      title: 'Path of Exile 2 test video',
      channel: 'Test Channel',
      url: 'https://www.youtube.com/watch?v=video-1',
      thumbnail: 'https://i.ytimg.com/vi/video-1/hqdefault.jpg',
      reason: 'ИИ-конспект',
      hiddenAt: 1700000000000,
    };
    const firstHistory = await sendMessageAwait({ type: 'NOPOE2_RECORD_HIDDEN', item: historyItem });
    check('records hidden video', firstHistory?.total === 1, JSON.stringify(firstHistory));
    check(
      'stores hidden video fields',
      state.localStore.hiddenHistory?.[0]?.title === historyItem.title
        && state.localStore.hiddenHistory?.[0]?.thumbnail === historyItem.thumbnail,
    );

    const secondHistory = await sendMessageAwait({ type: 'NOPOE2_RECORD_HIDDEN', item: historyItem });
    check('deduplicates hidden videos', secondHistory?.total === 1, JSON.stringify(secondHistory));
    check('increments repeat count', state.localStore.hiddenHistory?.[0]?.count === 2);

    const otherHistory = await sendMessageAwait({
      type: 'NOPOE2_RECORD_HIDDEN',
      item: { ...historyItem, id: 'video-2', title: 'Another hidden video', url: 'https://www.youtube.com/watch?v=video-2' },
    });
    check('adds new hidden videos', otherHistory?.total === 2, JSON.stringify(otherHistory));

    // An old cache entry must not override the current classifier.
    state.localStore.videoVerdicts = {
      schema: 'stale-version',
      abc123def45: { hide: false, reason: null, at: Date.now() },
    };

    const aiData = {
      nested: {
        videoSummaryContentViewModel: {
          paragraphs: [
            { videoSummaryParagraphViewModel: { text: { content: 'Path of Exile 2 is an action RPG.' } } },
          ],
        },
      },
    };
    state.fetchResponses['abc123def45'] = makeWatchHtml({
      videoId: 'abc123def45',
      title: 'Neutral gameplay',
      author: 'Some Channel',
      shortDescription: 'A neutral description.',
      keywords: [],
    }, aiData);

    const verdict = await sendMessageAwait({
      type: 'NOPOE2_VIDEO_VERDICT',
      videoId: 'abc123def45',
    });
    check('metadata verdict hides PoE2 by AI summary', verdict?.hide === true && verdict.reason === 'ИИ-конспект', JSON.stringify(verdict));
    check('metadata cache ignores stale schema', state.localStore.videoVerdicts?.schema === 'dev', JSON.stringify(state.localStore.videoVerdicts?.schema));
    const fetchCount = state.fetchCalls.length;
    const cachedVerdict = await sendMessageAwait({
      type: 'NOPOE2_VIDEO_VERDICT',
      videoId: 'abc123def45',
    });
    check('metadata verdict is cached', cachedVerdict?.hide === true && state.fetchCalls.length === fetchCount);



    state.fetchResponses['poe1video01'] = makeWatchHtml({
      videoId: 'poe1video01',
      title: 'Neutral gameplay',
      author: 'Some Channel',
      shortDescription: 'Path of Exile guide.',
      keywords: ['path of exile', 'poe 3.27'],
    }, {
      nested: {
        videoSummaryContentViewModel: {
          paragraphs: [
            { videoSummaryParagraphViewModel: { text: { content: 'Path of Exile is an action RPG.' } } },
          ],
        },
      },
    });
    const poe1Verdict = await sendMessageAwait({
      type: 'NOPOE2_VIDEO_VERDICT',
      videoId: 'poe1video01',
    });
    check('metadata keeps PoE1 video', poe1Verdict?.hide === false, JSON.stringify(poe1Verdict));

    document.getElementById('details').textContent = lines.join('\n');
    document.getElementById('results').textContent = failures.length
      ? `FAIL ${failures.length}`
      : 'PASS';
    document.title = failures.length ? 'FAIL' : 'PASS';
  }

  run().catch((error) => {
    document.getElementById('results').textContent = 'FAIL crash';
    document.getElementById('details').textContent = String(error && error.stack ? error.stack : error);
    document.title = 'FAIL';
  });
})();
