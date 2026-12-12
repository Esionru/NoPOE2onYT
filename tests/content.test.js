(() => {
  'use strict';

  const failures = [];
  const lines = [];

  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  function isHidden(id) {
    const el = document.getElementById(id);
    return Boolean(el && el.getAttribute('data-nopoe2-hidden') === '1');
  }

  function expectHidden(id, expected) {
    const actual = isHidden(id);
    lines.push(`${actual === expected ? 'PASS' : 'FAIL'} | ${id}: hidden=${actual}, expected=${expected}`);
    if (actual !== expected) {
      failures.push(`${id}: expected hidden=${expected}, got ${actual}`);
    }
  }

  function expectStatus(expectedEnabled, expectedCount) {
    const status = globalThis.__test.getStatus();
    const actualEnabled = Boolean(status && status.enabled);
    const actualCount = status ? status.hiddenCount : -1;
    const ok = actualEnabled === expectedEnabled && actualCount === expectedCount;

    lines.push(
      `${ok ? 'PASS' : 'FAIL'} | status: enabled=${actualEnabled}, count=${actualCount}; ` +
      `expected enabled=${expectedEnabled}, count=${expectedCount}`,
    );
    if (!ok) {
      failures.push(
        `status: expected enabled=${expectedEnabled}, count=${expectedCount}; ` +
        `got enabled=${actualEnabled}, count=${actualCount}`,
      );
    }
  }

  function makeCard(title, id) {
    const el = document.createElement('ytd-video-renderer');
    el.id = id;

    const heading = document.createElement('h3');
    const link = document.createElement('a');
    link.id = 'video-title';
    link.textContent = title;
    heading.appendChild(link);

    const channel = document.createElement('ytd-channel-name');
    const channelLink = document.createElement('a');
    channelLink.id = 'channel-name';
    channelLink.textContent = 'Test Channel';
    channel.appendChild(channelLink);

    el.append(heading, channel);
    return el;
  }

  async function run() {
    await wait(650);

    const listenersOk = globalThis.__test.messageListeners.length === 1
      && globalThis.__test.storageListeners.length === 1;
    lines.push(`${listenersOk ? 'PASS' : 'FAIL'} | content script injected twice does not duplicate listeners`);
    if (!listenersOk) failures.push('duplicate content script listeners');

    // Initial full scan.
    expectHidden('poe2-video', true);
    expectHidden('poe1-video', false);
    expectHidden('pillars-video', false);
    expectHidden('poe1-with-chapters', false);
    expectHidden('poe2-live', true);
    expectHidden('poe1-live', false);
    expectHidden('unrelated-video', false);
    expectHidden('poe2-short', true);
    expectHidden('nested-short-outer', true);
    expectHidden('nested-short-inner', false);
    expectHidden('poe2-lockup', true);
    expectHidden('poe1-nested', false);
    expectHidden('nested-card-outer', true);
    expectHidden('nested-card-inner', false);
    expectHidden('poe2-notification', true);
    expectHidden('poe2-post', true);
    expectHidden('shelf-wrapper', false);
    expectHidden('shelf-poe1', false);
    expectHidden('shelf-poe2', true);
    expectHidden('poe2-channel', true);
    expectHidden('poe1-playlist', false);
    expectHidden('mobile-poe2-channel', true);
    expectHidden('mobile-poe1-channel', false);
    expectHidden('poe2-game-card', true);
    expectHidden('poe1-game-card', false);
    expectStatus(true, 12);

    // A card inserted after the initial scan.
    document.getElementById('dynamic-host').appendChild(
      makeCard('PoE 2: The Third Edict', 'dynamic-poe2'),
    );
    await wait(400);
    expectHidden('dynamic-poe2', true);
    expectStatus(true, 13);

    // A recycled card changing from PoE1 to PoE2 and back.
    document.querySelector('#poe1-video #video-title').textContent = 'Path of Exile 2: recycled';
    await wait(400);
    expectHidden('poe1-video', true);
    expectStatus(true, 14);

    document.querySelector('#poe1-video #video-title').textContent = 'Path of Exile 1: Keepers of the Flame';
    await wait(400);
    expectHidden('poe1-video', false);
    expectStatus(true, 13);

    // Disabling removes every marker immediately.
    globalThis.__test.setEnabled(false);
    await wait(80);
    const markersWhileDisabled = document.querySelectorAll('[data-nopoe2-hidden="1"]').length;
    lines.push(`${markersWhileDisabled === 0 ? 'PASS' : 'FAIL'} | disabled: markers=${markersWhileDisabled}`);
    if (markersWhileDisabled !== 0) failures.push(`disabled: expected 0 markers, got ${markersWhileDisabled}`);
    expectStatus(false, 0);

    // Enabling scans the current DOM again.
    globalThis.__test.setEnabled(true);
    await wait(400);
    expectHidden('poe2-video', true);
    expectHidden('dynamic-poe2', true);
    expectHidden('poe1-video', false);
    expectStatus(true, 13);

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
    }, 250);
  });
})();
