(() => {
  'use strict';

  const failures = [];
  const lines = [];
  const state = globalThis.__historyTest;
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  function check(name, condition, details = '') {
    lines.push(`${condition ? 'PASS' : 'FAIL'} | ${name}${details ? ` | ${details}` : ''}`);
    if (!condition) failures.push(name);
  }

  async function run() {
    await wait(250);

    const items = document.querySelectorAll('.item');
    check('renders both history entries', items.length === 2, String(items.length));
    check('renders newest first', items[0]?.querySelector('.item-title')?.textContent === 'Another hidden video');
    check('renders title link', items[0]?.querySelector('.item-title')?.getAttribute('href') === 'https://www.youtube.com/watch?v=video-2');
    check('renders channel', items[0]?.querySelector('.item-channel')?.textContent === 'Channel Two');
    check('renders reason label', items[0]?.querySelector('.reason')?.textContent === 'описание');
    check('renders repeat count', items[0]?.textContent.includes('показывалось 2 раз'));
    check('renders thumbnail', items[1]?.querySelector('img')?.src === 'https://i.ytimg.com/vi/video-1/hqdefault.jpg');
    check('history count summary', document.getElementById('summary')?.textContent.includes('2'));
    check('language setting loaded', document.getElementById('history-language')?.value === 'ru');

    document.getElementById('history-language').value = 'en';
    document.getElementById('history-language').dispatchEvent(new Event('change'));
    await wait(120);
    check('history language switches', globalThis.__historyTest.uiLanguage === 'en');
    check(
      'history reason localizes',
      document.querySelector('.item .reason')?.textContent === 'description',
      document.querySelector('.item .reason')?.textContent,
    );

    window.confirm = () => true;
    document.getElementById('clear').click();
    await wait(150);

    check('clears history', state.history.length === 0);
    check('shows empty state', document.getElementById('empty')?.hidden === false);
    check('removes list items', document.querySelectorAll('.item').length === 0);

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
