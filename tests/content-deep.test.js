(() => {
  'use strict';

  globalThis.__test.metadataVerdicts.deep1234567 = { hide: true, reason: 'ИИ-конспект' };
  globalThis.__test.metadataVerdicts.reject12345 = { hide: false, reason: null };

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
    await wait(1200);

    check('metadata verdict hides neutral card', isHidden('neutral-metadata'));
    check('PoE1 card is not deep-scanned', !isHidden('neutral-poe1'));
    check('negative metadata verdict keeps card', !isHidden('neutral-rejected'));

    check(
      'requested metadata for neutral cards',
      globalThis.__test.metadataRequests.includes('deep1234567')
        && globalThis.__test.metadataRequests.includes('reject12345'),
      JSON.stringify(globalThis.__test.metadataRequests),
    );
    check(
      'did not request metadata for PoE1 card',
      !globalThis.__test.metadataRequests.includes('poe1neutral'),
      JSON.stringify(globalThis.__test.metadataRequests),
    );

    const record = globalThis.__test.sentMessages.find(
      (message) => message.type === 'NOPOE2_RECORD_HIDDEN'
        && message.item?.id === 'deep1234567',
    );
    check('records metadata-hidden video', Boolean(record), JSON.stringify(record));
    check('records metadata reason', record?.item?.reason === 'ИИ-конспект', record?.item?.reason || '');

    const status = globalThis.__test.getStatus();
    check('count includes metadata-hidden card', status?.hiddenCount === 1, JSON.stringify(status));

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
