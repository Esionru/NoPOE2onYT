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

    const card = document.getElementById('feed-card');
    check('deep scan hides neutral feed card', card?.getAttribute('data-nopoe2-hidden') === '1');
    check(
      'requested metadata for feed card',
      globalThis.__test.metadataRequests.includes('feedfull1'),
      JSON.stringify(globalThis.__test.metadataRequests),
    );

    const history = globalThis.__test.sentMessages.find(
      (message) => message.type === 'NOPOE2_RECORD_HIDDEN' && message.item?.id === 'feedfull1',
    );
    check('feed hidden card recorded in history', Boolean(history));
    check('feed history reason', history?.item?.reason === 'игра', history?.item?.reason || '');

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
