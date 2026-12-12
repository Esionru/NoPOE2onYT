(() => {
  'use strict';

  const failures = [];
  const lines = [];
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  function check(name, condition, details = '') {
    lines.push(`${condition ? 'PASS' : 'FAIL'} | ${name}${details ? ` | ${details}` : ''}`);
    if (!condition) failures.push(name);
  }

  async function run() {
    await wait(1400);

    const overlay = document.querySelector('.nopoe2-watch-overlay');
    check('watch test id is active', globalThis.__nopoe2TestWatchId === 'watch123456');
    check('blocks watch page by game card', Boolean(overlay));
    check('shows watch reason', overlay?.textContent.includes('Причина: игра'), overlay?.textContent.slice(0, 200));
    check('hides game card', document.querySelector('yt-card-view-model')?.getAttribute('data-nopoe2-hidden') === '1');

    const historyMessage = globalThis.__test.sentMessages.find(
      (message) => message.type === 'NOPOE2_RECORD_HIDDEN' && message.item?.id === 'watch123456',
    );
    check('records blocked watch video', Boolean(historyMessage));
    check('uses watch title in history', historyMessage?.item?.title === 'Neutral live stream title', historyMessage?.item?.title || '');
    check('uses watch channel in history', historyMessage?.item?.channel === 'Test Channel', historyMessage?.item?.channel || '');

    globalThis.__test.setLanguage('en');
    await wait(100);
    check('overlay switches to English', overlay?.textContent.includes('Video hidden'), overlay?.textContent.slice(0, 160));

    // Simulate YouTube replacing/re-rendering the player container.
    overlay?.remove();
    await wait(900);

    const reattached = document.querySelector('.nopoe2-watch-overlay');
    check('restores overlay after player rerender', Boolean(reattached));

    const reveal = reattached?.querySelector('.nopoe2-watch-button--primary');
    check('has reveal button', Boolean(reveal));
    reveal?.click();
    await wait(100);

    check('reveal removes overlay', !document.querySelector('.nopoe2-watch-overlay'));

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
    }, 100);
  });
})();
