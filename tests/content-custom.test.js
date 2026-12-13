(() => {
  'use strict';

  const failures = [];
  const lines = [];
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  function check(name, condition, details = '') {
    lines.push(`${condition ? 'PASS' : 'FAIL'} | ${name}${details ? ` | ${details}` : ''}`);
    if (!condition) failures.push(name);
  }

  function isHidden() {
    return document.getElementById('custom-card')?.getAttribute('data-nopoe2-hidden') === '1';
  }

  async function run() {
    await wait(1000);
    check('neutral card starts visible', !isHidden());

    globalThis.__test.setCustomTerms(['neutral gaming video'], []);
    await wait(700);
    check('custom hide term hides card', isHidden());

    const history = globalThis.__test.sentMessages.find(
      (message) => message.type === 'NOPOE2_RECORD_HIDDEN'
        && message.item?.id === 'custom12345',
    );
    check('custom hidden card recorded', Boolean(history));
    check('custom history reason', history?.item?.reason === 'custom', history?.item?.reason || '');

    globalThis.__test.setCustomTerms(['neutral gaming video'], ['neutral gaming video']);
    await wait(700);
    check('custom keep term overrides hide', !isHidden());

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
