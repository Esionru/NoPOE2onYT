(() => {
  'use strict';

  const failures = [];
  const lines = [];
  const parser = globalThis.NoPoe2Metadata;

  function check(name, condition, details = '') {
    lines.push(`${condition ? 'PASS' : 'FAIL'} | ${name}${details ? ` | ${details}` : ''}`);
    if (!condition) failures.push(name);
  }

  const player = {
    videoDetails: {
      videoId: 'abc123def45',
      title: 'Neutral gameplay',
      author: 'Some Channel',
      shortDescription: 'Description with } and { braces and "quotes".',
      keywords: ['path of exile 2', 'poe 2'],
    },
  };
  const data = {
    content: {
      videoSummaryContentViewModel: {
        paragraphs: [
          { videoSummaryParagraphViewModel: { text: { content: 'Path of Exile 2 summary.' } } },
          { videoSummaryParagraphViewModel: { text: { content: 'Second summary sentence.' } } },
        ],
      },
      listItems: [
        { title: { content: 'Игра' }, trailingLabel: { content: 'Path of Exile 2' } },
        { title: { content: 'Просмотры' }, trailingLabel: { content: '1 млн' } },
      ],
    },
  };

  const html = [
    '<meta name="keywords" content="Path of Exile 2, Build">',
    '<script>var ytInitialPlayerResponse = ',
    JSON.stringify(player),
    ';</script>',
    '<script>var ytInitialData = ',
    JSON.stringify(data),
    ';</script>',
  ].join('');

  const extractedPlayer = parser.extractJsonAfterAssignment(html, 'ytInitialPlayerResponse');
  check('extracts player JSON', extractedPlayer?.videoDetails?.videoId === 'abc123def45');
  check('extracts nested braces and quotes', extractedPlayer?.videoDetails?.shortDescription.includes('} and {'));

  const metadata = parser.parseWatchPage(html);
  check('parses title', metadata?.title === 'Neutral gameplay');
  check('parses channel', metadata?.channel === 'Some Channel');
  check(
    'parses player keywords',
    metadata?.keywords.includes('path of exile 2') && metadata?.keywords.includes('poe 2'),
    JSON.stringify(metadata?.keywords),
  );
  check(
    'merges meta keywords',
    metadata?.keywords.includes('Path of Exile 2') && metadata?.keywords.includes('Build'),
    JSON.stringify(metadata?.keywords),
  );
  check('parses AI summary', metadata?.aiSummary.includes('Path of Exile 2 summary.'));
  check('parses game metadata', JSON.stringify(metadata?.games) === JSON.stringify(['Path of Exile 2']));
  check('keeps only actual game rows', !metadata?.games.includes('1 млн'));
  check('returns null for empty html', parser.parseWatchPage('') === null);

  document.getElementById('details').textContent = lines.join('\n');
  document.getElementById('results').textContent = failures.length
    ? `FAIL ${failures.length}`
    : 'PASS';
  document.title = failures.length ? 'FAIL' : 'PASS';
})();
