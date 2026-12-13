(() => {
  'use strict';

  const failures = [];
  const lines = [];
  const state = globalThis.__optionsTest;
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  function check(name, condition, details = '') {
    lines.push(`${condition ? 'PASS' : 'FAIL'} | ${name}${details ? ` | ${details}` : ''}`);
    if (!condition) failures.push(name);
  }

  async function run() {
    await wait(300);

    check('loads hide terms', document.getElementById('custom-hide').value === 'chayula');
    check('loads keep terms', document.getElementById('custom-keep').value === 'poe 1');
    check('localizes save button', document.getElementById('save').textContent === 'Сохранить');
    check('shows version', document.getElementById('version').textContent === '1.5.0');

    document.getElementById('custom-hide').value = 'Chayula\nmy league\nchayula\n';
    document.getElementById('custom-keep').value = 'PoE 1\nkeep this';
    document.getElementById('save').click();
    await wait(200);

    const write = state.writes[state.writes.length - 1];
    check(
      'deduplicates custom hide terms',
      JSON.stringify(write?.customHideTerms) === JSON.stringify(['Chayula', 'my league']),
      JSON.stringify(write?.customHideTerms),
    );
    check(
      'saves custom keep terms',
      JSON.stringify(write?.customKeepTerms) === JSON.stringify(['PoE 1', 'keep this']),
      JSON.stringify(write?.customKeepTerms),
    );
    check('shows saved status', document.getElementById('status').textContent === 'Сохранено');

    window.confirm = () => true;
    document.getElementById('clear').click();
    await wait(200);
    check('clears custom terms', state.stored.customHideTerms.length === 0 && state.stored.customKeepTerms.length === 0);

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
