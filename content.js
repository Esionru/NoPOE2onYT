(() => {
  'use strict';

  const detector = globalThis.NoPoe2Detector;
  if (!detector) return;

  const i18n = globalThis.NoPoe2I18n || {
    onLanguageChange: () => () => {},
    reasonLabel: (reason) => reason || '',
    setLanguage: () => {},
    t: (key) => key,
  };

  // The manifest injects this script on page load, and background.js may also
  // inject it into already-open YouTube tabs after install/update. Do not set
  // up duplicate observers/listeners in the same isolated world.
  const loadedVersion = (() => {
    try {
      return globalThis.chrome?.runtime?.getManifest?.().version || 'dev';
    } catch (_) {
      return 'dev';
    }
  })();

  if (globalThis.__nopoe2LoadedVersion === loadedVersion) return;
  globalThis.__nopoe2LoadedVersion = loadedVersion;

  const HIDDEN_ATTR = 'data-nopoe2-hidden';
  const HIDDEN_VALUE = '1';
  const HIDDEN_SELECTOR = `[${HIDDEN_ATTR}="${HIDDEN_VALUE}"]`;

  // Cards that represent exactly one item. Live streams and premieres use the
  // same renderers, so title/channel matching covers them too. Shelves are
  // deliberately not in this list: hiding a whole shelf because one card
  // matches would remove unrelated videos.
  const CARD_SELECTOR = [
    'ytd-rich-item-renderer',
    'ytd-video-renderer',
    'ytd-grid-video-renderer',
    'ytd-compact-video-renderer',
    'ytd-playlist-video-renderer',
    'ytd-playlist-panel-video-renderer',
    'ytd-compact-playlist-renderer',
    'ytd-compact-radio-renderer',
    'ytd-channel-renderer',
    'ytd-playlist-renderer',
    'ytd-movie-renderer',
    'ytd-radio-renderer',
    'ytd-reel-item-renderer',
    'ytd-notification-renderer',
    'ytd-post-renderer',
    'ytm-rich-item-renderer',
    'ytm-video-with-context-renderer',
    'ytm-video-renderer',
    'ytm-grid-video-renderer',
    'ytm-compact-video-renderer',
    'ytm-playlist-video-renderer',
    'ytm-compact-playlist-renderer',
    'ytm-channel-renderer',
    'ytm-playlist-renderer',
    'ytm-reel-item-renderer',
    'ytm-notification-renderer',
    'ytm-post-renderer',
  ].join(',');

  // Newer YouTube layouts use lockups instead of (or inside) the renderers
  // above. Standalone lockups are handled separately from cards.
  const LOCKUP_SELECTOR = [
    'yt-lockup-view-model',
    'ytm-shorts-lockup-view-model',
    'ytm-shorts-lockup-view-model-v2',
  ].join(',');

  const DESCRIPTION_SELECTOR = [
    '#description-text',
    '.metadata-snippet-text',
    '.metadata-snippet-text-navigation',
    '.yt-lockup-metadata-view-model__description',
    '.yt-content-metadata-view-model__description',
  ].join(',');

  // Game entity cards (including the one in search results) are not videos,
  // but they are still PoE2 content and should disappear from the page.
  const GAME_CARD_SELECTOR = [
    'ytd-game-card-renderer',
    'ytm-game-card-renderer',
    'yt-game-card-view-model',
    'ytm-game-card-view-model',
    'yt-card-view-model',
    'ytd-knowledge-panel-renderer',
    'yt-knowledge-panel-view-model',
    'ytd-rich-metadata-renderer',
    'ytm-rich-metadata-renderer',
  ].join(',');

  const SHELF_WRAPPER_SELECTOR = 'ytd-rich-item-renderer, ytm-rich-item-renderer';
  const SHELF_HINT_SELECTOR = [
    'ytd-rich-section-renderer',
    'ytd-shelf-renderer',
    'ytd-reel-shelf-renderer',
    'ytd-horizontal-card-list-renderer',
    'ytm-shelf-renderer',
  ].join(',');

  // Only title / channel / metadata text, not search-result descriptions.
  // This prevents hiding a PoE1 video whose description merely mentions PoE2.
  // Search results can contain chapter markers and an expandable description
  // inside the same renderer. Their text must not hide an unrelated video
  // (e.g. a PoE1 video with a "PoE2" chapter title).
  const IGNORED_TEXT_ROOT_SELECTOR = [
    'ytd-macro-markers-list-item-renderer',
    'ytd-expandable-metadata-renderer',
  ].join(',');

  const TEXT_SELECTOR = [
    '#video-title',
    '#video-title-link',
    '#channel-name',
    '#channel-title',
    '#movie-title',
    '#playlist-title',
    '#title',
    '#reel-title',
    '#shorts-title',
    '#message',
    '#content-text',
    'ytd-channel-name',
    'ytm-badge-and-byline-renderer',
    '.media-item-headline',
    '.ytLockupMetadataViewModelTitle',
    '.shortsLockupViewModelHostMetadataTitle',
    '.shortsLockupViewModelHostOutsideMetadataTitle',
    '.yt-lockup-metadata-view-model__title',
    '.yt-lockup-metadata-view-model__metadata',
    '.yt-content-metadata-view-model',
    '.ytmBadgeAndBylineRendererItemByline',
  ].join(',');

  const MAX_DEEP_SCANS_PER_PAGE = 20;
  const MAX_FEED_DEEP_SCANS_PER_PAGE = 16;

  let enabled = true;
  let deepScanEnabled = true;
  let homeGridOnly = true;
  let started = false;
  let observer = null;
  let textCache = new WeakMap();
  let pendingTargets = new Set();
  let flushTimer = 0;
  let fullScanRequested = false;
  let lastReportedCount = -1;
  let deepScanTimer = 0;
  let deepScanCount = 0;
  const deepScanRequested = new Set();
  const metadataVerdicts = new Map();
  const cardsByVideoId = new Map();
  const recordedHidden = new Set();
  const revealedWatchVideos = new Set();
  const watchVerdictRequested = new Set();
  let watchCheckTimer = 0;
  let watchBlock = null;
  let watchBlockVideoId = null;
  let watchBlockContainer = null;
  let watchBlockOriginalPosition = null;
  let watchBlockWasPlaying = false;
  let watchPauseTimer = 0;
  let watchBlockReason = null;
  let watchBlockLabels = null;
  let customHideTerms = [];
  let customKeepTerms = [];

  function elementFor(node) {
    if (!node) return null;
    if (node.nodeType === 1) return node;
    return node.parentElement || null;
  }

  function cleanText(value) {
    return String(value || '').replace(/\s+/g, ' ').trim();
  }

  function isShelfWrapper(el) {
    return el.matches(SHELF_WRAPPER_SELECTOR) && Boolean(el.querySelector(SHELF_HINT_SELECTOR));
  }

  // YouTube sometimes nests one renderer/lockup into another (for example
  // ytm-shorts-lockup-view-model inside ...-v2). Always work with the outermost
  // wrapper of a single item so a recycled card cannot leave a nested stale
  // element hidden.
  function resolveCard(card) {
    if (isShelfWrapper(card)) return null;

    let target = card;
    while (target.parentElement) {
      const parentCard = target.parentElement.closest(CARD_SELECTOR);
      if (!parentCard || isShelfWrapper(parentCard)) break;
      target = parentCard;
    }
    return target;
  }

  function outermostLockup(el) {
    let lockup = el.closest(LOCKUP_SELECTOR);
    if (!lockup) return null;

    while (lockup.parentElement) {
      const parentLockup = lockup.parentElement.closest(LOCKUP_SELECTOR);
      if (!parentLockup) break;
      lockup = parentLockup;
    }
    return lockup;
  }

  function isLockupCovered(lockup) {
    if (lockup.parentElement && lockup.parentElement.closest(LOCKUP_SELECTOR)) {
      return true;
    }

    const card = lockup.closest(CARD_SELECTOR);
    return Boolean(card && resolveCard(card));
  }

  function targetFor(node) {
    const el = elementFor(node);
    if (!el || typeof el.closest !== 'function') return null;

    const gameCard = el.closest(GAME_CARD_SELECTOR);
    if (gameCard) return gameCard;

    const card = el.closest(CARD_SELECTOR);
    if (card) {
      const resolved = resolveCard(card);
      if (resolved) return resolved;
    }

    // If the closest card is a shelf wrapper, a lockup inside it is still an
    // individual item and can be filtered on its own.
    return outermostLockup(el);
  }

  function piecesFor(el) {
    const pieces = new Set();

    for (const node of el.querySelectorAll(TEXT_SELECTOR)) {
      if (node.closest(IGNORED_TEXT_ROOT_SELECTOR)) continue;
      const text = cleanText(node.textContent);
      if (text) pieces.add(text);
    }

    // Thumbnail links and shorts lockups often keep the full title in
    // aria-label instead of visible DOM text.
    for (const node of el.querySelectorAll('[aria-label]')) {
      if (node.closest(IGNORED_TEXT_ROOT_SELECTOR)) continue;
      const label = cleanText(node.getAttribute('aria-label'));
      if (label) pieces.add(label);
    }

    const ownLabel = cleanText(el.getAttribute('aria-label'));
    if (ownLabel) pieces.add(ownLabel);

    if (pieces.size === 0) {
      const fallback = cleanText(el.textContent);
      if (fallback) pieces.add(fallback);
    }

    return [...pieces];
  }

  function dedupeRepeatedPhrase(text) {
    const words = text.split(' ').filter(Boolean);
    if (words.length > 1 && words.length % 2 === 0) {
      const half = words.length / 2;
      if (words.slice(0, half).join(' ') === words.slice(half).join(' ')) {
        return words.slice(0, half).join(' ');
      }
    }
    return text;
  }

  function firstNodeText(el, selector) {
    const node = el.querySelector(selector);
    return node ? cleanText(node.textContent) : '';
  }

  function titleFor(el) {
    const title = firstNodeText(el, [
      '#video-title',
      '#movie-title',
      '#playlist-title',
      '.ytLockupMetadataViewModelTitle',
      '.shortsLockupViewModelHostMetadataTitle',
      '.shortsLockupViewModelHostOutsideMetadataTitle',
      '.media-item-headline',
      '#title',
      '#reel-title',
      '#shorts-title',
    ].join(','));

    if (title) return title.slice(0, 300);

    const fallback = cleanText(el.textContent);
    return fallback.slice(0, 300);
  }

  function channelFor(el) {
    const selector = [
      '#channel-name a',
      '#channel-name',
      '#channel-title',
      'ytd-channel-name a',
      'ytd-channel-name',
      'ytm-badge-and-byline-renderer',
      '.ytmBadgeAndBylineRendererItemByline',
    ].join(',');

    const node = el.querySelector(selector);
    if (node) {
      const text = dedupeRepeatedPhrase(cleanText(node.textContent));
      if (text) return text.slice(0, 200);
    }

    return '';
  }

  function videoIdFor(el) {
    const link = el.querySelector(
      'a[href*="/watch?v="], a[href*="/shorts/"], a[href*="/live/"], a[href*="youtu.be/"]',
    );
    if (!link) return null;

    const href = link.getAttribute('href') || link.href || '';
    if (!href) return null;

    const watch = href.match(/[?&]v=([\w-]{6,})/);
    if (watch) return watch[1];

    const path = href.match(/\/(?:shorts|live)\/([\w-]{6,})/);
    if (path) return path[1];

    const shortLink = href.match(/youtu\.be\/([\w-]{6,})/);
    return shortLink ? shortLink[1] : null;
  }

  function urlForVideo(el, videoId) {
    if (!videoId) return '';
    if (el.querySelector('a[href*="/shorts/"]')) {
      return `https://www.youtube.com/shorts/${videoId}`;
    }
    return `https://www.youtube.com/watch?v=${videoId}`;
  }

  function thumbnailFor(el) {
    const image = el.querySelector('img');
    if (!image) return '';
    const src = image.currentSrc || image.src || '';
    return /^https?:\/\//i.test(src) ? src : '';
  }

  function descriptionFor(el) {
    const parts = new Set();

    for (const node of el.querySelectorAll(DESCRIPTION_SELECTOR)) {
      if (node.closest(IGNORED_TEXT_ROOT_SELECTOR)) continue;
      const text = cleanText(node.textContent);
      if (text) parts.add(text);
    }

    return [...parts].join(' ');
  }

  function cardInfoFor(el) {
    const id = videoIdFor(el);
    return {
      id,
      title: titleFor(el) || 'Без названия',
      channel: channelFor(el),
      url: urlForVideo(el, id),
      thumbnail: thumbnailFor(el),
    };
  }

  function registerCardVideo(el, videoId) {
    if (!videoId) return;
    let cards = cardsByVideoId.get(videoId);
    if (!cards) {
      cards = new Set();
      cardsByVideoId.set(videoId, cards);
    }
    cards.add(el);
  }

  function recordHidden(el, reason, videoId) {
    const info = cardInfoFor(el);
    const key = info.id || info.url;
    if (!key || recordedHidden.has(key)) return;

    recordedHidden.add(key);

    const runtime = globalThis.chrome && globalThis.chrome.runtime;
    if (!runtime || typeof runtime.sendMessage !== 'function') return;

    try {
      runtime.sendMessage({
        type: 'NOPOE2_RECORD_HIDDEN',
        item: {
          id: key,
          title: info.title,
          channel: info.channel,
          url: info.url,
          thumbnail: info.thumbnail,
          reason: reason || (videoId ? '' : 'игра'),
          hiddenAt: Date.now(),
        },
      }, () => {
        void (globalThis.chrome && globalThis.chrome.runtime && globalThis.chrome.runtime.lastError);
      });
    } catch (_) {
      // Orphaned content script after an extension reload.
    }
  }

  function currentWatchVideoId() {
    if (location.protocol === 'file:' && globalThis.__nopoe2TestWatchId) {
      return globalThis.__nopoe2TestWatchId;
    }

    try {
      const url = new URL(location.href);
      return url.pathname === '/watch' ? (url.searchParams.get('v') || null) : null;
    } catch (_) {
      return null;
    }
  }

  function watchPageInfo(videoId) {
    const titleNode = document.querySelector(
      'ytd-watch-metadata #title h1, ytd-watch-metadata h1, h1.ytd-watch-metadata, #title h1',
    );
    const title = cleanText(titleNode?.textContent || '')
      || cleanText(document.title.replace(/\s*-\s*YouTube$/i, ''));

    const channelNode = document.querySelector([
      'ytd-watch-metadata #owner #channel-name a',
      'ytd-watch-metadata #owner ytd-channel-name a',
      '#owner #channel-name a',
      'ytd-video-owner-renderer #channel-name a',
      '#channel-name a',
    ].join(','));

    const thumbnail = document.querySelector('link[rel="image_src"]')?.getAttribute('href')
      || document.querySelector('meta[property="og:image"]')?.getAttribute('content')
      || '';

    return {
      id: videoId,
      title: title || 'Без названия',
      channel: cleanText(channelNode?.textContent || ''),
      url: `https://www.youtube.com/watch?v=${videoId}`,
      thumbnail,
    };
  }

  function watchPageHasPoe2GameCard() {
    for (const el of document.querySelectorAll(GAME_CARD_SELECTOR)) {
      const text = cleanText(el.textContent);
      if (!detector.isPoe2(text)) continue;

      // On a watch page, only trust cards in the video's own metadata/
      // description area. Sidebar recommendations are handled separately.
      if (!el.closest([
        'ytd-watch-metadata',
        'ytd-structured-description-content-renderer',
        'ytd-engagement-panel-section-list-renderer',
        'ytd-video-description-infocards-section-renderer',
      ].join(','))) {
        continue;
      }

      return true;
    }
    return false;
  }

  function recordWatchHidden(videoId, reason) {
    if (!videoId || recordedHidden.has(videoId)) return;
    recordedHidden.add(videoId);

    const info = watchPageInfo(videoId);
    const runtime = globalThis.chrome && globalThis.chrome.runtime;
    if (!runtime || typeof runtime.sendMessage !== 'function') return;

    try {
      runtime.sendMessage({
        type: 'NOPOE2_RECORD_HIDDEN',
        item: {
          id: info.id,
          title: info.title,
          channel: info.channel,
          url: info.url,
          thumbnail: info.thumbnail,
          reason: reason || 'метаданные',
          hiddenAt: Date.now(),
        },
      }, () => {
        void (globalThis.chrome && globalThis.chrome.runtime && globalThis.chrome.runtime.lastError);
      });
    } catch (_) {
      // Orphaned content script after an extension reload.
    }
  }

  function pauseWatchVideo() {
    if (!watchBlock) return;
    const video = document.querySelector('#movie_player video, video.html5-main-video, video');
    if (video && !video.paused) video.pause();
  }

  function startWatchPauseGuard() {
    stopWatchPauseGuard();
    pauseWatchVideo();
    watchPauseTimer = window.setInterval(pauseWatchVideo, 1000);
  }

  function stopWatchPauseGuard() {
    if (watchPauseTimer) {
      clearInterval(watchPauseTimer);
      watchPauseTimer = 0;
    }
  }

  function clearWatchBlock({ resume = false } = {}) {
    if (!watchBlock) return;

    const wasPlaying = watchBlockWasPlaying;
    stopWatchPauseGuard();
    watchBlock.remove();

    if (watchBlockContainer && watchBlockOriginalPosition !== null) {
      watchBlockContainer.style.position = watchBlockOriginalPosition;
    }

    watchBlock = null;
    watchBlockVideoId = null;
    watchBlockContainer = null;
    watchBlockOriginalPosition = null;
    watchBlockWasPlaying = false;
    watchBlockReason = null;
    watchBlockLabels = null;

    if (resume && wasPlaying) {
      const video = document.querySelector('#movie_player video, video.html5-main-video, video');
      if (video) video.play().catch(() => {});
    }

    updateCount();
  }

  i18n.onLanguageChange(() => {
    updateWatchBlockLabels();
  });

  function updateWatchBlockLabels() {
    if (!watchBlockLabels) return;

    watchBlockLabels.kicker.textContent = i18n.t('watch.kicker');
    watchBlockLabels.title.textContent = i18n.t('watch.title');
    watchBlockLabels.text.textContent = i18n.t('watch.text');
    watchBlockLabels.reason.textContent = i18n.t('watch.reason', {
      reason: i18n.reasonLabel(watchBlockReason || 'метаданные'),
    });
    watchBlockLabels.reveal.textContent = i18n.t('watch.reveal');
    watchBlockLabels.home.textContent = i18n.t('watch.home');

    if (watchBlock) {
      watchBlock.setAttribute('aria-label', i18n.t('watch.title'));
    }
  }

  function showWatchBlock(videoId, reason) {
    if (!videoId || watchBlockVideoId === videoId) return;
    if (revealedWatchVideos.has(videoId)) return;

    if (watchBlock) clearWatchBlock({ resume: false });

    const container = document.querySelector('#player-container, #player, ytd-player, #movie_player');
    const video = document.querySelector('#movie_player video, video.html5-main-video, video');
    watchBlockWasPlaying = Boolean(video && !video.paused);
    if (video) video.pause();

    const overlay = document.createElement('div');
    overlay.className = `nopoe2-watch-overlay${container ? '' : ' nopoe2-watch-overlay--fixed'}`;
    overlay.setAttribute('role', 'dialog');

    const panel = document.createElement('div');
    panel.className = 'nopoe2-watch-panel';

    const kicker = document.createElement('div');
    kicker.className = 'nopoe2-watch-kicker';

    const title = document.createElement('h2');
    title.className = 'nopoe2-watch-title';

    const text = document.createElement('p');
    text.className = 'nopoe2-watch-text';

    const reasonNode = document.createElement('span');
    reasonNode.className = 'nopoe2-watch-reason';

    const actions = document.createElement('div');
    actions.className = 'nopoe2-watch-actions';

    const reveal = document.createElement('button');
    reveal.type = 'button';
    reveal.className = 'nopoe2-watch-button nopoe2-watch-button--primary';
    reveal.addEventListener('click', () => {
      revealedWatchVideos.add(videoId);
      clearWatchBlock({ resume: true });
    });

    const home = document.createElement('a');
    home.className = 'nopoe2-watch-button nopoe2-watch-button--secondary';
    home.href = '/';

    actions.append(reveal, home);
    panel.append(kicker, title, text, reasonNode, actions);
    overlay.appendChild(panel);

    watchBlockReason = reason || 'метаданные';
    watchBlockLabels = { home, kicker, reason: reasonNode, reveal, text, title };
    updateWatchBlockLabels();
    overlay.setAttribute('aria-label', i18n.t('watch.title'));

    if (container) {
      watchBlockOriginalPosition = container.style.position;
      if (getComputedStyle(container).position === 'static') {
        container.style.position = 'relative';
      }
      container.appendChild(overlay);
      watchBlockContainer = container;
    } else {
      document.body.appendChild(overlay);
      watchBlockContainer = null;
      watchBlockOriginalPosition = null;
    }

    watchBlock = overlay;
    watchBlockVideoId = videoId;

    recordWatchHidden(videoId, reason);
    updateCount();
    startWatchPauseGuard();
  }

  function resetDetachedWatchBlock() {
    if (!watchBlock || watchBlock.isConnected) return;

    // YouTube can replace the player container during a live-stream render.
    // The old overlay is gone with it; forget the stale state so the block can
    // be attached again.
    stopWatchPauseGuard();
    watchBlock = null;
    watchBlockVideoId = null;
    watchBlockContainer = null;
    watchBlockOriginalPosition = null;
    watchBlockWasPlaying = false;
    updateCount();
  }

  function maybeBlockWatchPage() {
    if (!enabled) return;
    resetDetachedWatchBlock();

    const videoId = currentWatchVideoId();
    if (!videoId) {
      if (watchBlock) clearWatchBlock({ resume: false });
      return;
    }

    if (revealedWatchVideos.has(videoId) || watchBlockVideoId === videoId) return;
    if (watchBlockVideoId && watchBlockVideoId !== videoId) {
      clearWatchBlock({ resume: false });
    }

    const cachedVerdict = metadataVerdicts.get(videoId);
    if (cachedVerdict) {
      if (cachedVerdict.hide) {
        showWatchBlock(videoId, cachedVerdict.reason || 'метаданные');
      }
      return;
    }

    const info = watchPageInfo(videoId);
    const hardText = `${info.title} ${info.channel}`;
    const pageText = cleanText([
      document.querySelector('ytd-watch-metadata')?.innerText || '',
      document.querySelector('ytd-structured-description-content-renderer')?.innerText || '',
    ].join(' '));
    const fullPageText = `${hardText} ${pageText}`;

    if (detector.isPoe2(hardText)) {
      showWatchBlock(videoId, 'название/канал');
      return;
    }

    if (detector.hasPoe1(hardText) && !detector.hasExplicitPoe2(hardText)) {
      return;
    }

    if (detector.hasCustomKeep(fullPageText)) return;
    if (detector.hasCustomHide(fullPageText)) {
      showWatchBlock(videoId, 'custom');
      return;
    }

    if (watchPageHasPoe2GameCard()) {
      showWatchBlock(videoId, 'игра');
      return;
    }

    if (!deepScanEnabled || watchVerdictRequested.has(videoId)) return;

    // Check every opened watch page once when deep search is enabled. A
    // neutral title/channel is exactly the case where YouTube's game metadata
    // or tags may be the only reliable PoE2 signal.
    watchVerdictRequested.add(videoId);
    const runtime = globalThis.chrome && globalThis.chrome.runtime;
    if (!runtime || typeof runtime.sendMessage !== 'function') return;

    try {
      runtime.sendMessage({ type: 'NOPOE2_VIDEO_VERDICT', videoId }, (verdict) => {
        void (globalThis.chrome && globalThis.chrome.runtime && globalThis.chrome.runtime.lastError);
        if (!verdict) return;

        metadataVerdicts.set(videoId, verdict);
        if (currentWatchVideoId() !== videoId || revealedWatchVideos.has(videoId)) return;
        if (verdict.hide) {
          showWatchBlock(videoId, verdict.reason || 'метаданные');
        }
      });
    } catch (_) {
      // Orphaned content script after an extension reload.
    }
  }

  function scheduleWatchCheck(delay = 650) {
    if (!enabled || watchCheckTimer || !currentWatchVideoId()) return;

    watchCheckTimer = window.setTimeout(() => {
      watchCheckTimer = 0;
      maybeBlockWatchPage();
    }, delay);
  }

  function resetWatchCheck() {
    if (watchCheckTimer) {
      clearTimeout(watchCheckTimer);
      watchCheckTimer = 0;
    }
  }

  function evaluate(el) {
    if (el.matches(GAME_CARD_SELECTOR)) {
      if (detector.isPoe2(cleanText(el.textContent))) {
        el.setAttribute(HIDDEN_ATTR, HIDDEN_VALUE);
      } else {
        el.removeAttribute(HIDDEN_ATTR);
      }
      return;
    }

    const pieces = piecesFor(el);
    const description = descriptionFor(el);
    const videoId = videoIdFor(el);
    if (videoId) registerCardVideo(el, videoId);

    const verdict = videoId ? metadataVerdicts.get(videoId) : null;
    const signature = [
      pieces.join('\u0000'),
      description,
      videoId || '',
      verdict ? (verdict.hide ? '1' : '0') : '?',
      verdict && verdict.reason ? verdict.reason : '',
    ].join('\u0001');

    if (textCache.get(el) === signature) return;
    textCache.set(el, signature);

    const hardText = pieces.join(' ');
    const customKeep = detector.hasCustomKeep(hardText);
    const customHide = detector.hasCustomHide(hardText);
    const hardHide = !customKeep && pieces.some((piece) => detector.isPoe2(piece));
    const hardPoe1 = detector.hasPoe1(hardText);

    let hide = hardHide;
    let reason = hardHide ? (customHide ? 'custom' : 'название/канал') : null;

    if (!hide) {
      const descriptionAnalysis = detector.analyzeDescription(description, hardText);
      if (descriptionAnalysis.hide) {
        hide = true;
        reason = descriptionAnalysis.reason || 'описание';
      }
    }

    if (!hide && verdict && verdict.hide && !hardPoe1) {
      hide = true;
      reason = verdict.reason || 'метаданные';
    }

    if (hide) {
      el.setAttribute(HIDDEN_ATTR, HIDDEN_VALUE);
      recordHidden(el, reason, videoId);
    } else {
      el.removeAttribute(HIDDEN_ATTR);
    }
  }

  function collectTargets() {
    const targets = new Set();

    for (const card of document.querySelectorAll(CARD_SELECTOR)) {
      const target = resolveCard(card);
      if (target) targets.add(target);
    }

    for (const lockup of document.querySelectorAll(LOCKUP_SELECTOR)) {
      if (!isLockupCovered(lockup)) targets.add(lockup);
    }

    for (const gameCard of document.querySelectorAll(GAME_CARD_SELECTOR)) {
      targets.add(gameCard);
    }

    return targets;
  }

  function collectFromNode(node, out) {
    const direct = targetFor(node);
    if (direct) out.add(direct);

    if (!(node instanceof Element)) return;

    for (const card of node.querySelectorAll(CARD_SELECTOR)) {
      const target = resolveCard(card);
      if (target) out.add(target);
    }

    for (const lockup of node.querySelectorAll(LOCKUP_SELECTOR)) {
      if (!isLockupCovered(lockup)) out.add(lockup);
    }

    for (const gameCard of node.querySelectorAll(GAME_CARD_SELECTOR)) {
      out.add(gameCard);
    }

    if (node.matches(GAME_CARD_SELECTOR)) out.add(node);
  }

  function countHidden() {
    let count = 0;

    for (const el of document.querySelectorAll(HIDDEN_SELECTOR)) {
      const parent = el.parentElement;
      if (!parent || !parent.closest(HIDDEN_SELECTOR)) count += 1;
    }

    if (watchBlock) count += 1;
    return count;
  }

  function reportCount(count, force = false) {
    if (!force && count === lastReportedCount) return;
    lastReportedCount = count;

    const runtime = globalThis.chrome && globalThis.chrome.runtime;
    if (!runtime || typeof runtime.sendMessage !== 'function') return;

    try {
      runtime.sendMessage({ type: 'NOPOE2_COUNT', count }, () => {
        // Reading lastError suppresses "Unchecked runtime.lastError" noise
        // after the extension is reloaded while YouTube is open.
        void (globalThis.chrome && globalThis.chrome.runtime && globalThis.chrome.runtime.lastError);
      });
    } catch (_) {
      // The content script may be orphaned after an extension update/reload.
    }
  }

  function updateCount(force = false) {
    reportCount(enabled ? countHidden() : 0, force);
  }

  function pageHasPoeCards() {
    const pattern = /(?:path\s*of\s*exile|\bpoe\b|\bexile\b|изгнанник|поэ|пое)/i;

    for (const el of document.querySelectorAll(CARD_SELECTOR)) {
      if (el.matches(GAME_CARD_SELECTOR)) continue;
      if (pattern.test(cleanText(el.textContent))) return true;
    }

    return false;
  }

  function isPoeContextPage() {
    try {
      const url = new URL(location.href);
      const query = (url.searchParams.get('search_query') || '').toLowerCase();
      const poePattern = /(?:path\s*of\s*exile|\bpoe\b|\bexile\b|изгнанник|поэ|пое)/;

      if (url.pathname === '/results') {
        if (poePattern.test(query)) return true;
        // A search for a creator name may contain no "poe" while most of the
        // results are still PoE videos. In that case the cards give context.
        if (pageHasPoeCards()) return true;
      }

      // Watch pages are excluded: their related videos usually have explicit
      // titles, and deep-scanning them would fetch too much unrelated data.
      if (url.pathname !== '/watch') {
        const title = document.title.toLowerCase();
        if (poePattern.test(title)) return true;
      }
    } catch (_) {
      // Ignore malformed page URLs.
    }

    return false;
  }

  function isNearViewport(el) {
    const rect = el.getBoundingClientRect();
    const height = window.innerHeight || document.documentElement.clientHeight || 0;
    return rect.bottom >= -300 && rect.top <= height + 300;
  }

  function applyMetadataVerdict(videoId, verdict) {
    if (!videoId || !verdict || typeof verdict !== 'object') return;

    metadataVerdicts.set(videoId, verdict);
    const cards = cardsByVideoId.get(videoId);
    if (!cards) return;

    for (const card of cards) {
      if (!card.isConnected) {
        cards.delete(card);
        continue;
      }
      textCache.delete(card);
      evaluate(card);
    }

    updateCount();
  }

  function requestVideoVerdict(videoId) {
    const runtime = globalThis.chrome && globalThis.chrome.runtime;
    if (!runtime || typeof runtime.sendMessage !== 'function') return;

    try {
      runtime.sendMessage(
        { type: 'NOPOE2_VIDEO_VERDICT', videoId },
        (verdict) => {
          void (globalThis.chrome && globalThis.chrome.runtime && globalThis.chrome.runtime.lastError);
          if (verdict) applyMetadataVerdict(videoId, verdict);
        },
      );
    } catch (_) {
      // Orphaned content script after an extension reload.
    }
  }

  function runDeepScan() {
    if (!enabled || !deepScanEnabled) return;

    const maxScans = isPoeContextPage()
      ? MAX_DEEP_SCANS_PER_PAGE
      : MAX_FEED_DEEP_SCANS_PER_PAGE;
    if (deepScanCount >= maxScans) return;

    for (const el of collectTargets()) {
      if (deepScanCount >= maxScans) break;
      if (el.matches(GAME_CARD_SELECTOR)) continue;
      if (el.getAttribute(HIDDEN_ATTR) === HIDDEN_VALUE) continue;
      if (!isNearViewport(el)) continue;

      const videoId = videoIdFor(el);
      if (!videoId || metadataVerdicts.has(videoId) || deepScanRequested.has(videoId)) {
        continue;
      }

      const pieces = piecesFor(el);
      const hardText = pieces.join(' ');
      if (pieces.some((piece) => detector.isPoe2(piece))) continue;
      if (detector.hasPoe1(hardText)) continue;

      const description = descriptionFor(el);
      if (detector.analyzeDescription(description, hardText).hide) continue;
      if (description && detector.hasPoe1(description)) continue;

      deepScanRequested.add(videoId);
      deepScanCount += 1;
      requestVideoVerdict(videoId);
    }
  }

  function scheduleDeepScan() {
    if (!enabled || !deepScanEnabled || deepScanTimer) return;

    deepScanTimer = window.setTimeout(() => {
      deepScanTimer = 0;
      runDeepScan();
    }, 250);
  }

  function resetDeepScanBudget() {
    deepScanCount = 0;
    deepScanRequested.clear();
  }

  function scanAll() {
    if (!enabled) return;

    if (flushTimer) {
      clearTimeout(flushTimer);
      flushTimer = 0;
    }
    fullScanRequested = false;
    pendingTargets.clear();

    for (const el of collectTargets()) {
      evaluate(el);
    }
    updateCount(true);
    scheduleDeepScan();
    scheduleWatchCheck(300);
  }

  function flush() {
    flushTimer = 0;
    if (!enabled) return;

    const wasFullScan = fullScanRequested;

    if (wasFullScan) {
      fullScanRequested = false;
      pendingTargets.clear();
      for (const el of collectTargets()) {
        evaluate(el);
      }
    } else {
      const targets = pendingTargets;
      pendingTargets = new Set();
      for (const el of targets) {
        evaluate(el);
      }
    }

    updateCount(wasFullScan);
    scheduleDeepScan();
    scheduleWatchCheck(300);
  }

  function scheduleFlush() {
    if (!enabled || flushTimer) return;
    flushTimer = window.setTimeout(flush, 120);
  }

  function requestFullScan() {
    if (!enabled) return;
    fullScanRequested = true;
    scheduleFlush();
  }

  function onMutations(records) {
    if (!enabled) return;

    let needsFlush = false;

    for (const record of records) {
      if (record.type === 'childList') {
        if (record.addedNodes.length) {
          for (const node of record.addedNodes) {
            collectFromNode(node, pendingTargets);
          }
          needsFlush = needsFlush || pendingTargets.size > 0;
        }
        if (record.removedNodes.length) {
          // The hidden count may have changed even when nothing was added.
          needsFlush = true;
        }
      } else if (record.type === 'characterData' || record.type === 'attributes') {
        const target = targetFor(record.target);
        if (target) {
          pendingTargets.add(target);
          needsFlush = true;
        }
      }
    }

    if (needsFlush) scheduleFlush();
  }

  function startObserver() {
    if (observer || !document.documentElement) return;

    observer = new MutationObserver(onMutations);
    observer.observe(document.documentElement, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: ['aria-label', 'title'],
    });
  }

  function stopObserver() {
    if (!observer) return;
    observer.disconnect();
    observer = null;
  }

  function clearHidden() {
    for (const el of document.querySelectorAll(HIDDEN_SELECTOR)) {
      el.removeAttribute(HIDDEN_ATTR);
    }
    textCache = new WeakMap();
  }

  function applyHomeGridOnly() {
    document.documentElement.classList.toggle(
      'nopoe2-home-grid-only',
      Boolean(enabled && homeGridOnly),
    );
  }

  function setEnabled(value) {
    const next = value !== false;

    if (enabled === next) {
      applyHomeGridOnly();
      if (next) scanAll();
      return;
    }

    enabled = next;
    applyHomeGridOnly();

    if (!enabled) {
      stopObserver();
      if (flushTimer) {
        clearTimeout(flushTimer);
        flushTimer = 0;
      }
      if (deepScanTimer) {
        clearTimeout(deepScanTimer);
        deepScanTimer = 0;
      }
      resetWatchCheck();
      clearWatchBlock({ resume: true });
      pendingTargets.clear();
      fullScanRequested = false;
      clearHidden();
      reportCount(0);
      return;
    }

    textCache = new WeakMap();
    resetDeepScanBudget();
    startObserver();
    scanAll();
    scheduleWatchCheck(300);
  }

  function currentStatus() {
    return {
      enabled,
      deepScan: deepScanEnabled,
      homeGridOnly,
      hiddenCount: enabled ? countHidden() : 0,
    };
  }

  function installMessageListener() {
    const runtime = globalThis.chrome && globalThis.chrome.runtime;
    if (!runtime || !runtime.onMessage || typeof runtime.onMessage.addListener !== 'function') {
      return;
    }

    runtime.onMessage.addListener((message, _sender, sendResponse) => {
      if (!message || typeof message.type !== 'string') return;

      if (message.type === 'NOPOE2_GET_STATUS') {
        sendResponse(currentStatus());
      } else if (message.type === 'NOPOE2_RESCAN') {
        textCache = new WeakMap();
        scanAll();
        sendResponse(currentStatus());
      } else if (message.type === 'NOPOE2_SET_ENABLED') {
        setEnabled(message.enabled !== false);
        sendResponse(currentStatus());
      } else if (message.type === 'NOPOE2_SET_DEEP_SCAN') {
        deepScanEnabled = message.enabled !== false;
        if (!deepScanEnabled && deepScanTimer) {
          clearTimeout(deepScanTimer);
          deepScanTimer = 0;
        }
        if (deepScanEnabled) {
          scheduleDeepScan();
          scheduleWatchCheck(200);
        }
        sendResponse(currentStatus());
      } else if (message.type === 'NOPOE2_SET_HOME_GRID_ONLY') {
        homeGridOnly = message.enabled !== false;
        applyHomeGridOnly();
        sendResponse(currentStatus());
      }
    });
  }

  function applyCustomTerms(hideTerms, keepTerms) {
    customHideTerms = Array.isArray(hideTerms) ? hideTerms : [];
    customKeepTerms = Array.isArray(keepTerms) ? keepTerms : [];
    detector.setCustomTerms(customHideTerms, customKeepTerms);

    metadataVerdicts.clear();
    deepScanRequested.clear();
    watchVerdictRequested.clear();
    revealedWatchVideos.clear();
    deepScanCount = 0;
    textCache = new WeakMap();

    if (watchBlock) clearWatchBlock({ resume: true });
    if (!enabled) return;

    scanAll();
    scheduleWatchCheck(300);
    scheduleDeepScan();
  }

  function installStorageListener() {
    const storage = globalThis.chrome && globalThis.chrome.storage;
    if (!storage || !storage.onChanged || typeof storage.onChanged.addListener !== 'function') {
      return;
    }

    storage.onChanged.addListener((changes, areaName) => {
      if (!changes) return;

      if (areaName === 'local') {
        if (changes.videoVerdicts) scheduleDeepScan();
        return;
      }

      if (areaName !== 'sync') return;

      if (changes.uiLanguage) {
        i18n.setLanguage(changes.uiLanguage.newValue);
        updateWatchBlockLabels();
      }

      const customChanged = Boolean(changes.customHideTerms || changes.customKeepTerms);
      if (customChanged) {
        if (changes.customHideTerms) {
          customHideTerms = Array.isArray(changes.customHideTerms.newValue)
            ? changes.customHideTerms.newValue
            : [];
        }
        if (changes.customKeepTerms) {
          customKeepTerms = Array.isArray(changes.customKeepTerms.newValue)
            ? changes.customKeepTerms.newValue
            : [];
        }
        applyCustomTerms(customHideTerms, customKeepTerms);
      }

      if (changes.homeGridOnly) {
        homeGridOnly = changes.homeGridOnly.newValue !== false;
        applyHomeGridOnly();
      }

      if (changes.enabled) {
        setEnabled(changes.enabled.newValue !== false);
      }

      if (changes.deepScan) {
        deepScanEnabled = changes.deepScan.newValue !== false;
        if (!deepScanEnabled && deepScanTimer) {
          clearTimeout(deepScanTimer);
          deepScanTimer = 0;
        }
        if (deepScanEnabled) {
          scheduleDeepScan();
          scheduleWatchCheck(200);
        }
      }
    });
  }

  function installNavigationListeners() {
    window.addEventListener('yt-navigate-finish', () => {
      resetWatchCheck();
      clearWatchBlock({ resume: false });
      resetDeepScanBudget();
      requestFullScan();
      scheduleWatchCheck(700);
    }, true);

    for (const eventName of ['yt-page-data-updated', 'yt-rendererstamper-finished']) {
      window.addEventListener(eventName, () => {
        requestFullScan();
        scheduleWatchCheck(500);
      }, true);
    }

    window.addEventListener('popstate', () => {
      resetWatchCheck();
      clearWatchBlock({ resume: false });
      resetDeepScanBudget();
      requestFullScan();
      scheduleWatchCheck(700);
    });

    window.addEventListener('scroll', scheduleDeepScan, { passive: true });

    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) {
        requestFullScan();
        scheduleDeepScan();
        scheduleWatchCheck(300);
      }
    });
  }

  function init() {
    if (started) return;
    started = true;

    applyHomeGridOnly();
    installMessageListener();
    installStorageListener();
    installNavigationListeners();

    document.addEventListener('play', pauseWatchVideo, true);

    if (enabled) {
      startObserver();
      scanAll();
      scheduleWatchCheck(600);
    } else {
      reportCount(0);
    }
  }

  function boot() {
    const storage = globalThis.chrome && globalThis.chrome.storage;
    const sync = storage && storage.sync;

    if (!sync || typeof sync.get !== 'function') {
      init();
      return;
    }

    try {
      sync.get({
        enabled: true,
        deepScan: true,
        homeGridOnly: true,
        uiLanguage: 'auto',
        customHideTerms: [],
        customKeepTerms: [],
      }, (items) => {
        if (globalThis.chrome && globalThis.chrome.runtime && globalThis.chrome.runtime.lastError) {
          init();
          return;
        }
        enabled = !items || items.enabled !== false;
        deepScanEnabled = !items || items.deepScan !== false;
        homeGridOnly = !items || items.homeGridOnly !== false;
        i18n.setLanguage(items?.uiLanguage || 'auto');
        customHideTerms = Array.isArray(items?.customHideTerms) ? items.customHideTerms : [];
        customKeepTerms = Array.isArray(items?.customKeepTerms) ? items.customKeepTerms : [];
        detector.setCustomTerms(customHideTerms, customKeepTerms);
        init();
      });
    } catch (_) {
      init();
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }
})();
