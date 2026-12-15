(() => {
  'use strict';

  const failures = [];
  const lines = [];
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  function check(name, condition, details = '') {
    lines.push(`${condition ? 'PASS' : 'FAIL'} | ${name}${details ? ` | ${details}` : ''}`);
    if (!condition) failures.push(name);
  }

  function display(id) {
    return getComputedStyle(document.getElementById(id)).display;
  }

  function hasGridClass() {
    return document.documentElement.classList.contains('nopoe2-home-grid-only');
  }

  async function run() {
    await wait(500);

    check('home grid class applied', hasGridClass());
    check('section shelf hidden', display('section-shelf') === 'none', display('section-shelf'));
    check('rich shelf hidden', display('rich-shelf') === 'none', display('rich-shelf'));
    check('shelf card hidden', display('shelf-card') === 'none', display('shelf-card'));
    check('new shelf element hidden', display('new-shelf') === 'none', display('new-shelf'));
    check('shelf view model hidden', display('shelf-view-model') === 'none', display('shelf-view-model'));
    check('main grid card visible', display('main-card') === 'block', display('main-card'));
    check('loader visible', display('loader') === 'block', display('loader'));
    check('subscriptions section shelf hidden', display('subs-section-shelf') === 'none', display('subs-section-shelf'));
    check('subscriptions rich shelf hidden', display('subs-rich-shelf') === 'none', display('subs-rich-shelf'));
    check('subscriptions shelf card hidden', display('subs-shelf-card') === 'none', display('subs-shelf-card'));
    check('subscriptions new shelf hidden', display('subs-new-shelf') === 'none', display('subs-new-shelf'));
    check('subscriptions main card visible', display('subs-main-card') === 'block', display('subs-main-card'));
    check('subscriptions alt shelf hidden', display('subs-alt-shelf') === 'none', display('subs-alt-shelf'));
    check('subscriptions alt card visible', display('subs-alt-card') === 'block', display('subs-alt-card'));
    check('channel shelf stays visible', display('channel-shelf') === 'block', display('channel-shelf'));
    check('channel card stays visible', display('channel-card') === 'block', display('channel-card'));

    globalThis.__test.setHomeGridOnly(false);
    await wait(150);
    check('class removed when option is off', !hasGridClass());
    check('shelf visible when option is off', display('section-shelf') === 'block', display('section-shelf'));
    check('new shelf visible when option is off', display('new-shelf') === 'block', display('new-shelf'));
    check('main card stays visible when option is off', display('main-card') === 'block', display('main-card'));
    check('subscriptions shelf visible when option is off', display('subs-section-shelf') === 'block', display('subs-section-shelf'));
    check('subscriptions alt shelf visible when option is off', display('subs-alt-shelf') === 'block', display('subs-alt-shelf'));

    globalThis.__test.setHomeGridOnly(true);
    await wait(150);
    check('class restored when option is on', hasGridClass());
    check('shelf hidden again', display('section-shelf') === 'none', display('section-shelf'));

    globalThis.__test.setEnabled(false);
    await wait(150);
    check('class removed when extension is disabled', !hasGridClass());
    check('shelf visible when extension is disabled', display('section-shelf') === 'block', display('section-shelf'));

    globalThis.__test.setEnabled(true);
    await wait(150);
    check('class restored when extension is enabled', hasGridClass());
    check('shelf hidden after re-enable', display('section-shelf') === 'none', display('section-shelf'));

    let status = null;
    for (const listener of globalThis.__test.messageListeners) {
      listener({ type: 'NOPOE2_SET_HOME_GRID_ONLY', enabled: false }, {}, (value) => {
        status = value;
      });
    }
    check('message updates status', status?.homeGridOnly === false, JSON.stringify(status));
    check('message removes grid class', !hasGridClass());
    check('shelf visible after message', display('section-shelf') === 'block', display('section-shelf'));

    for (const listener of globalThis.__test.messageListeners) {
      listener({ type: 'NOPOE2_SET_HOME_GRID_ONLY', enabled: true }, {}, () => {});
    }
    check('message restores grid class', hasGridClass());
    check('shelf hidden after restore message', display('section-shelf') === 'none', display('section-shelf'));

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
