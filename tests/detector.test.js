(() => {
  'use strict';

  const cases = [
    // Should hide (Path of Exile 2).
    ['Path of Exile 2 - 1.0 Full Release Trailer', true],
    ['Path of Exile II: The Third Edict', true],
    ['POE2 1.0 RELEASE SSF KNIGHT', true],
    ['PoE 2: Dawn of the Hunt', true],
    ['PoE2 league starter', true],
    ['PoE II build guide', true],
    ['Conquerors of Wraeclast Beginner Guide', true],
    ['Rise of the Abyssal League Guide', true],
    ['The Third Edict is here', true],
    ['Dawn of the Hunt', true],
    ['Путь Изгнанника 2 — гайд', true],
    ['Путь Изгнанника II — гайд', true],
    ['Поэ 2 лучший класс', true],
    ['#PathOfExile2 #shorts', true],
    ['pathofexile2', true],
    ['PoE1 vs PoE 2 — что выбрать', true],
    ['Path of Exile 1 и PoE 2 сравнение', true],
    ['POE 0.3 patch notes', true],
    ['Path of Exile 0.3.0', true],
    ['Path of Exile 2: The Fall of Innocence', true],
    ['Path of Exile 2 0.3.0', true],
    ['Path of Exile 2.0 vs PoE 2', true],
    ['Path of Exile 2 vs Pillars of Eternity 2', true],
    ['poe2', true],
    ['POE 2', true],
    ['Path of Exile 2: The Third Edict', true],
    ['Third Edict Mystery Box Opening in POE 2 | Big Hits or Big Whiffs?', true],
    ['Path of Exile 2.0: The Awakening', true],
    ['PoE 2.0 The Awakening', true],
    ['PoE2.0', true],
    ['Path of Exile 2.0 vs PoE 1', true],
    ['🔴 LIVE: Path of Exile 2 1.0 — Day 1', true],
    ['PoE 2 LIVE: Conquerors of Wraeclast', true],
    ['Path of Exile 2 стрим — прямой эфир', true],

    // Should stay visible (Path of Exile 1 or other content).
    ['Path of Exile 1: Keepers of the Flame', false],
    ['PoE 1 league starter', false],
    ['PoE1 is amazing', false],
    ['PoE I build guide', false],
    ['Path of Exile I build guide', false],
    ['Path of Exile 3.27', false],
    ['PoE 3.27 build', false],
    ['Путь Изгнанника 1 — гайд', false],
    ['Поэ 1 против Поэ 2', true],
    ['PoE 3.27 + The Third Edict Mystery Box', false],
    ['Path of Exile: The Third Edict Mystery Box in PoE 1', false],
    ['PoE 1 and the Third Edict', false],
    ['The Third Edict is now available in Path of Exile 1', false],
    ['What\'s in the The Third Edict Mystery Box?', false],
    ['Opening 55 The Third Edict Mystery Box! Path of Exile Keepers of the Flame League!', false],
    ['【Path of Exile 3.27 Phrecia】The Third Edict Mystery Box x2', false],
    ['What\'s in the Conquerors of Wraeclast Mystery Box?', false],
    ['Pillars of Eternity II: Deadfire review', false],
    ['PoE 2: Deadfire build guide', false],
    ['Pillars of Eternity 2 is great', false],
    ['Power over Ethernet 2 setup', false],
    ['Path of Exile 1 vs Pillars of Eternity 2', false],
    ['Path of Exile', false],
    ['Path of Exile 1.2', false],
    ['Diablo 4 season 2', false],
    ['2.0 patch notes', false],
    ['The hunt begins', false],
    ['Wraeclast lore', false],
    ['Path of Exile: Wraeclast', false],
    ['Path of Exile 1 — LIVE league start', false],
    ['PoE 3.27 live stream', false],
  ];

  const descriptionCases = [
    ['Path of Exile 2 guide #poe2', '', true],
    ['PoE2 is out now', '', false],
    ['PoE2 is out; PoE2 is great', '', false],
    ['Path of Exile 1 guide, PoE2 is coming', 'Path of Exile 1', false],
    ['Path of Exile 2 is here and #pathofexile2', 'Some Channel', true],
  ];

  const metadataCases = [
    ['AI summary PoE2', {
      title: 'Neutral gameplay',
      channel: 'Some Channel',
      aiSummary: 'Path of Exile 2 is an action RPG set in Wraeclast.',
    }, true, 'ИИ-конспект'],
    ['AI summary PoE1', {
      title: 'Neutral gameplay',
      channel: 'Some Channel',
      aiSummary: 'Path of Exile is an action RPG set in Wraeclast.',
    }, false, null],
    ['game metadata PoE2', {
      title: 'Neutral gameplay',
      channel: 'Some Channel',
      games: ['Path of Exile 2'],
    }, true, 'игра'],
    ['game metadata PoE1', {
      title: 'Neutral gameplay',
      channel: 'Some Channel',
      games: ['Path of Exile'],
    }, false, null],
    ['two PoE2 tags', {
      title: 'Neutral gameplay',
      channel: 'Some Channel',
      keywords: ['path of exile 2', 'poe 2', 'action rpg'],
    }, true, 'теги'],
    ['PoE2 tag plus PoE1 tag', {
      title: 'Neutral gameplay',
      channel: 'Some Channel',
      keywords: ['path of exile 2', 'poe 1'],
    }, false, null],
    ['description with two PoE2 signals', {
      title: 'Neutral gameplay',
      channel: 'Some Channel',
      description: 'Path of Exile 2 build guide #poe2',
    }, true, 'описание'],
    ['description with one PoE2 signal', {
      title: 'Neutral gameplay',
      channel: 'Some Channel',
      description: 'Path of Exile 2 is coming soon.',
    }, false, null],
    ['description without full PoE2 name', {
      title: 'Neutral gameplay',
      channel: 'Some Channel',
      description: 'PoE2 build guide #poe2',
    }, false, null],
    ['hard PoE1 title with PoE2 AI summary', {
      title: 'Path of Exile 1 guide',
      channel: 'Some Channel',
      aiSummary: 'Path of Exile 2 is an action RPG set in Wraeclast.',
    }, false, null],
    ['hard PoE2 title', {
      title: 'Path of Exile 2 guide',
      channel: 'Some Channel',
    }, true, 'название/канал'],
    ['PoE2 1.0 launch title with game metadata', {
      title: 'PATH OF EXILE 1.0 | LAUNCH',
      channel: 'Some Channel',
      games: ['Path of Exile 2'],
    }, true, 'игра'],
    ['AI summary mentions both games', {
      title: 'Neutral gameplay',
      channel: 'Some Channel',
      aiSummary: 'This Path of Exile 1 video compares it to Path of Exile 2.',
    }, false, null],
  ];

  const failures = [];
  const lines = [];
  let total = 0;

  for (const [text, expected] of cases) {
    total += 1;
    const actual = globalThis.NoPoe2Detector.isPoe2(text);
    const ok = actual === expected;
    lines.push(`${ok ? 'PASS' : 'FAIL'} | expected ${expected}, got ${actual} | ${text}`);
    if (!ok) failures.push(text);
  }

  for (const [text, hardText, expected] of descriptionCases) {
    total += 1;
    const actual = globalThis.NoPoe2Detector.analyzeDescription(text, hardText).hide;
    const ok = actual === expected;
    lines.push(`${ok ? 'PASS' : 'FAIL'} | description expected ${expected}, got ${actual} | ${text}`);
    if (!ok) failures.push(`description: ${text}`);
  }

  for (const [name, metadata, expectedHide, expectedReason] of metadataCases) {
    total += 1;
    const analysis = globalThis.NoPoe2Detector.analyzeMetadata(metadata);
    const ok = analysis.hide === expectedHide
      && (!expectedReason || analysis.reason === expectedReason);
    lines.push(
      `${ok ? 'PASS' : 'FAIL'} | metadata ${name}: hide=${analysis.hide}, reason=${analysis.reason}`,
    );
    if (!ok) failures.push(`metadata: ${name}`);
  }

  const poe1Samples = [
    ['Path of Exile 1 guide', true],
    ['PoE 1 league starter', true],
    ['Path of Exile 1.0 launch', false],
    ['PoE 1.0 launch', false],
  ];
  for (const [text, expected] of poe1Samples) {
    total += 1;
    const actual = globalThis.NoPoe2Detector.hasPoe1(text);
    const ok = actual === expected;
    lines.push(`${ok ? 'PASS' : 'FAIL'} | hasPoe1 expected ${expected}, got ${actual} | ${text}`);
    if (!ok) failures.push(`hasPoe1: ${text}`);
  }

  globalThis.NoPoe2Detector.setCustomTerms(
    ['chayula', 'my private league'],
    ['keep this video'],
  );

  const customChecks = [
    ['custom hide word', globalThis.NoPoe2Detector.isPoe2('Totally unrelated chayula stream'), true],
    ['custom keep overrides PoE2', globalThis.NoPoe2Detector.isPoe2('PoE 2 keep this video'), false],
    ['custom keep trims terms', globalThis.NoPoe2Detector.hasCustomKeep('KEEP THIS VIDEO'), true],
    ['custom hide in description', globalThis.NoPoe2Detector.analyzeDescription('chayula', '').hide, true],
    ['custom hide in metadata', globalThis.NoPoe2Detector.analyzeMetadata({
      title: 'Neutral',
      channel: 'Channel',
      description: 'my private league',
    }).hide, true],
    ['custom keep in metadata', globalThis.NoPoe2Detector.analyzeMetadata({
      title: 'Path of Exile 2',
      channel: 'Channel',
      aiSummary: 'keep this video',
    }).hide, false],
  ];

  for (const [name, actual, expected] of customChecks) {
    total += 1;
    const ok = actual === expected;
    lines.push(`${ok ? 'PASS' : 'FAIL'} | ${name}: expected ${expected}, got ${actual}`);
    if (!ok) failures.push(name);
  }

  globalThis.NoPoe2Detector.setCustomTerms([], []);

  document.getElementById('details').textContent = lines.join('\n');
  document.getElementById('results').textContent = failures.length
    ? `FAIL ${failures.length}/${total}`
    : `PASS ${total}/${total}`;
  document.title = failures.length ? 'FAIL' : 'PASS';
})();
