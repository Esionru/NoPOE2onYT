(() => {
  'use strict';

  const failures = [];
  const lines = [];
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  function check(name, condition, details = '') {
    lines.push(`${condition ? 'PASS' : 'FAIL'} | ${name}${details ? ` | ${details}` : ''}`);
    if (!condition) failures.push(name);
  }

  function isHidden(id) {
    return document.getElementById(id)?.getAttribute('data-nopoe2-hidden') === '1';
  }

  async function run() {
    await wait(1400);

    check('subscription card 1 stays visible', !isHidden('card-01'));
    check('subscription card 16 stays visible', !isHidden('card-16'));
    check('neutral PoE2 card 18 is hidden', isHidden('card-18'));
    check(
      'metadata requested for card after the old 16-card cap',
      globalThis.__test.metadataRequests.includes('subcard18'),
      JSON.stringify(globalThis.__test.metadataRequests),
    );
    check(
      'metadata requested for all visible subscription cards',
      globalThis.__test.metadataRequests.length === 20,
      String(globalThis.__test.metadataRequests.length),
    );

    const history = globalThis.__test.sentMessages.find(
      (message) => message.type === 'NOPOE2_RECORD_HIDDEN'
        && message.item?.id === 'subcard18',
    );
    check('subscriptions hidden card recorded in history', Boolean(history));
    check('subscriptions history reason', history?.item?.reason === 'теги', history?.item?.reason || '');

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
