(() => {
  'use strict';

  const failures = [];
  const lines = [];
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  function check(name, condition, details = '') {
    lines.push(`${condition ? 'PASS' : 'FAIL'} | ${name}${details ? ` | ${details}` : ''}`);
    if (!condition) failures.push(name);
  }

  function byId(id) {
    return document.getElementById(id);
  }

  async function run() {
    await wait(200);

    check('version', byId('version').textContent === '1.6.0', byId('version').textContent);
    check('initial count', byId('hidden-count').textContent === '5', byId('hidden-count').textContent);
    check('initial label', byId('stats-label').textContent === 'скрыто на этой странице', byId('stats-label').textContent);
    check('rescan enabled', byId('rescan').disabled === false);
    check('status active', byId('status-dot').classList.contains('is-active'));
    check('deep scan enabled by default', byId('deep-scan').checked === true);
    check('home grid only enabled by default', byId('home-grid').checked === true);
    check('history count', byId('history-count').textContent === '3', byId('history-count').textContent);
    check('language setting loaded', byId('language').value === 'ru', byId('language').value);

    byId('language').value = 'en';
    byId('language').dispatchEvent(new Event('change'));
    await wait(100);
    check(
      'language writes setting',
      globalThis.__popupTest.storageWrites.some((write) => write.uiLanguage === 'en'),
    );
    check('language switches labels', byId('stats-label').textContent === 'hidden on this page', byId('stats-label').textContent);

    byId('language').value = 'ru';
    byId('language').dispatchEvent(new Event('change'));
    await wait(100);

    byId('deep-scan').checked = false;
    byId('deep-scan').dispatchEvent(new Event('change'));
    await wait(100);
    check(
      'deep scan writes setting',
      globalThis.__popupTest.storageWrites.some((write) => write.deepScan === false),
    );
    check(
      'deep scan message sent',
      globalThis.__popupTest.sentMessages.some(
        (message) => message.type === 'NOPOE2_SET_DEEP_SCAN' && message.enabled === false,
      ),
    );

    byId('deep-scan').checked = true;
    byId('deep-scan').dispatchEvent(new Event('change'));
    await wait(100);

    byId('home-grid').checked = false;
    byId('home-grid').dispatchEvent(new Event('change'));
    await wait(100);
    check(
      'home grid writes setting',
      globalThis.__popupTest.storageWrites.some((write) => write.homeGridOnly === false),
    );
    check(
      'home grid message sent',
      globalThis.__popupTest.sentMessages.some(
        (message) => message.type === 'NOPOE2_SET_HOME_GRID_ONLY' && message.enabled === false,
      ),
    );

    byId('home-grid').checked = true;
    byId('home-grid').dispatchEvent(new Event('change'));
    await wait(100);

    byId('history').click();
    check(
      'history button opens history page',
      (globalThis.__popupTest.createdTabs[0]?.url || '').includes('history/history.html'),
      globalThis.__popupTest.createdTabs[0]?.url || '',
    );

    byId('custom').click();
    check('custom words opens options page', globalThis.__popupTest.optionsOpened === true);

    // Simulate a YouTube tab that was open before the extension was installed:
    // the first status message fails, the popup injects the content script and
    // the retry succeeds.
    const injectionsBefore = globalThis.__popupTest.scriptingCalls.length;
    globalThis.__popupTest.failNextSend = true;
    for (const listener of globalThis.__popupTest.storageListeners) {
      listener({ enabled: { newValue: true } }, 'sync');
    }
    await wait(200);
    const injectedCall = globalThis.__popupTest.scriptingCalls
      .slice(injectionsBefore)
      .find((call) => call.type === 'js');
    check('popup injects missing content script', Boolean(injectedCall));
    check(
      'popup injects detector and content script',
      Boolean(injectedCall) && JSON.stringify(injectedCall.files) === JSON.stringify(['detector.js', 'content.js']),
      injectedCall ? JSON.stringify(injectedCall.files) : '',
    );
    check('count after content script injection', byId('hidden-count').textContent === '5', byId('hidden-count').textContent);

    byId('enabled').checked = false;
    byId('enabled').dispatchEvent(new Event('change'));
    await wait(150);

    check(
      'storage write on disable',
      globalThis.__popupTest.storageWrites.some((write) => write.enabled === false),
    );
    check(
      'page message on disable',
      globalThis.__popupTest.sentMessages.some(
        (message) => message.type === 'NOPOE2_SET_ENABLED' && message.enabled === false,
      ),
    );
    check('disabled count', byId('hidden-count').textContent === '0', byId('hidden-count').textContent);
    check('disabled label', byId('stats-label').textContent === 'фильтр выключен', byId('stats-label').textContent);
    check('disabled rescan', byId('rescan').disabled === true);
    check('disabled status', !byId('status-dot').classList.contains('is-active'));

    byId('enabled').checked = true;
    byId('enabled').dispatchEvent(new Event('change'));
    await wait(150);

    check('enabled count again', byId('hidden-count').textContent === '5', byId('hidden-count').textContent);
    check('enabled rescan again', byId('rescan').disabled === false);
    check('enabled status again', byId('status-dot').classList.contains('is-active'));

    document.getElementById('details').textContent = lines.join('\n');
    document.getElementById('results').textContent = failures.length
      ? `FAIL ${failures.length}`
      : 'PASS';
    document.title = failures.length ? 'FAIL' : 'PASS';
  }

  window.addEventListener('load', () => {
    setTimeout(() => {
      run().catch((error) => {
        document.getElementById('results').textContent = 'FAIL crash';
        document.getElementById('details').textContent = String(error && error.stack ? error.stack : error);
        document.title = 'FAIL';
      });
    }, 50);
  });
})();
