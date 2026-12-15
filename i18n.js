/**
 * No PoE2 on YouTube — tiny UI localization helper.
 *
 * Loaded by the content script, popup, history page, and service worker.
 * Language is selected in the popup and stored in chrome.storage.sync.
 */
(() => {
  'use strict';

  const MESSAGES = {
    ru: {
      'popup.subtitle': 'фильтр для YouTube',
      'popup.hide': 'Скрывать PoE 2',
      'popup.hideHint': 'Path of Exile 2',
      'popup.deep': 'Глубокий поиск',
      'popup.deepHint': 'описание, теги, ИИ-конспект',
      'popup.homeGrid': 'Только основная сетка',
      'popup.homeGridHint': 'убрать полки на главной и в подписках',
      'popup.language': 'Язык',
      'popup.languageAuto': 'Авто',
      'popup.checking': 'проверяем страницу…',
      'popup.hidden': 'скрыто на этой странице',
      'popup.nothing': 'пока ничего не скрыто',
      'popup.off': 'фильтр выключен',
      'popup.available': 'доступно на YouTube',
      'popup.reload': 'обновите страницу YouTube',
      'popup.loadError': 'не удалось загрузить',
      'popup.rescan': 'Пересканировать страницу',
      'popup.historyButton': 'Какие видео скрыты',
      'popup.customButton': 'Свои слова и теги',
      'popup.note': 'Фильтр ищет <strong>Path of Exile 2</strong> в названиях, каналах, описании и метаданных видео. <strong>Path of Exile 1</strong> остаётся видимым.',
      'popup.local': 'всё работает локально',
      'options.pageTitle': 'Свои слова и теги — No PoE2',
      'options.title': 'Свои слова и теги',
      'options.subtitle': 'Дополнительные правила для фильтра',
      'options.note': 'Слова из первого поля <strong>добавляются</strong> к встроенным правилам PoE2. Слова из второго поля <strong>оставляют</strong> видео видимым и имеют приоритет.',
      'options.hideLabel': 'Скрывать, если встречается',
      'options.hideHint': 'До 60 терминов, по одному на строку. Например: название лиги, тег стримера, имя босса.',
      'options.hidePlaceholder': 'chayula\nmy private league\n#my-poe2-tag',
      'options.keepLabel': 'Оставлять видимым, если встречается',
      'options.keepHint': 'До 60 терминов, по одному на строку. Исключения имеют приоритет над скрытием.',
      'options.keepPlaceholder': 'path of exile 1\npoe 1\nmy allowed video',
      'options.save': 'Сохранить',
      'options.clear': 'Очистить',
      'options.confirmClear': 'Очистить свои слова и теги?',
      'options.saved': 'Сохранено',
      'options.footer': 'правила синхронизируются через Chrome Sync',
      'history.pageTitle': 'Скрытые видео — No PoE2',
      'history.heading': 'Скрытые видео',
      'history.subtitle': 'История фильтра No PoE2',
      'history.clear': 'Очистить историю',
      'history.hint': 'Сохраняются последние 200 уникальных видео. Всё хранится только в этом браузере.',
      'history.emptyTitle': 'Пока ничего',
      'history.emptyText': 'Скрытые ролики появятся здесь после просмотра лент, поиска или рекомендаций.',
      'history.local': 'локальная история',
      'history.summaryOne': '{count} видео в истории',
      'history.summaryMany': '{count} видео в истории',
      'history.repeat': 'показывалось {count} раз',
      'history.confirmClear': 'Очистить историю скрытых видео?',
      'watch.kicker': 'No PoE2 on YouTube',
      'watch.title': 'Видео скрыто',
      'watch.text': 'YouTube связал этот ролик с игрой Path of Exile 2.',
      'watch.reason': 'Причина: {reason}',
      'watch.reveal': 'Показать всё равно',
      'watch.home': 'На главную',
      'badge.default': 'No PoE2 on YouTube',
      'badge.hidden': 'No PoE2 on YouTube — скрыто: {count}',
      'reason.title': 'название или канал',
      'reason.description': 'описание',
      'reason.descriptionTags': 'описание + теги',
      'reason.ai': 'ИИ-конспект',
      'reason.tags': 'теги',
      'reason.game': 'игра',
      'reason.metadata': 'метаданные',
      'reason.custom': 'свои слова',
    },
    en: {
      'popup.subtitle': 'YouTube filter',
      'popup.hide': 'Hide PoE 2',
      'popup.hideHint': 'Path of Exile 2',
      'popup.deep': 'Deep search',
      'popup.deepHint': 'description, tags, AI summary',
      'popup.homeGrid': 'Main grid only',
      'popup.homeGridHint': 'hide shelves on Home and Subscriptions',
      'popup.language': 'Language',
      'popup.languageAuto': 'Auto',
      'popup.checking': 'checking page…',
      'popup.hidden': 'hidden on this page',
      'popup.nothing': 'nothing hidden yet',
      'popup.off': 'filter is off',
      'popup.available': 'available on YouTube',
      'popup.reload': 'refresh the YouTube page',
      'popup.loadError': 'failed to load',
      'popup.rescan': 'Rescan page',
      'popup.historyButton': 'Hidden videos',
      'popup.customButton': 'Custom words & tags',
      'popup.note': 'Searches for <strong>Path of Exile 2</strong> in titles, channels, descriptions, and video metadata. <strong>Path of Exile 1</strong> stays visible.',
      'popup.local': 'runs locally',
      'options.pageTitle': 'Custom words & tags — No PoE2',
      'options.title': 'Custom words & tags',
      'options.subtitle': 'Extra rules for the filter',
      'options.note': 'Words in the first field are <strong>added</strong> to the built-in PoE2 rules. Words in the second field <strong>keep</strong> a video visible and take priority.',
      'options.hideLabel': 'Hide when found',
      'options.hideHint': 'Up to 60 terms, one per line. For example: a league name, a streamer tag, or a boss name.',
      'options.hidePlaceholder': 'chayula\nmy private league\n#my-poe2-tag',
      'options.keepLabel': 'Keep visible when found',
      'options.keepHint': 'Up to 60 terms, one per line. Exceptions take priority over hiding.',
      'options.keepPlaceholder': 'path of exile 1\npoe 1\nmy allowed video',
      'options.save': 'Save',
      'options.clear': 'Clear',
      'options.confirmClear': 'Clear custom words and tags?',
      'options.saved': 'Saved',
      'options.footer': 'rules sync through Chrome Sync',
      'history.pageTitle': 'Hidden videos — No PoE2',
      'history.heading': 'Hidden videos',
      'history.subtitle': 'No PoE2 filter history',
      'history.clear': 'Clear history',
      'history.hint': 'The last 200 unique videos are kept. Everything stays in this browser.',
      'history.emptyTitle': 'Nothing yet',
      'history.emptyText': 'Hidden videos will appear here after you browse feeds, search, or recommendations.',
      'history.local': 'local history',
      'history.summaryOne': '{count} video in history',
      'history.summaryMany': '{count} videos in history',
      'history.repeat': 'shown {count} times',
      'history.confirmClear': 'Clear hidden-video history?',
      'watch.kicker': 'No PoE2 on YouTube',
      'watch.title': 'Video hidden',
      'watch.text': 'YouTube linked this video to Path of Exile 2.',
      'watch.reason': 'Reason: {reason}',
      'watch.reveal': 'Show anyway',
      'watch.home': 'Go home',
      'badge.default': 'No PoE2 on YouTube',
      'badge.hidden': 'No PoE2 on YouTube — hidden: {count}',
      'reason.title': 'title or channel',
      'reason.description': 'description',
      'reason.descriptionTags': 'description + tags',
      'reason.ai': 'AI summary',
      'reason.tags': 'tags',
      'reason.game': 'game',
      'reason.metadata': 'metadata',
      'reason.custom': 'custom words',
    },
  };

  const REASON_KEYS = {
    'название/канал': 'reason.title',
    'описание': 'reason.description',
    'описание/теги': 'reason.descriptionTags',
    'ИИ-конспект': 'reason.ai',
    'теги': 'reason.tags',
    'игра': 'reason.game',
    'метаданные': 'reason.metadata',
    'custom': 'reason.custom',
  };

  const listeners = new Set();
  let current = 'en';
  let currentSetting = 'auto';

  function browserLanguage() {
    try {
      return String(
        globalThis.chrome?.i18n?.getUILanguage?.()
        || globalThis.navigator?.language
        || 'en',
      ).toLowerCase();
    } catch (_) {
      return 'en';
    }
  }

  function resolveLanguage(value) {
    if (value === 'ru' || value === 'en') return value;
    return browserLanguage().startsWith('ru') ? 'ru' : 'en';
  }

  function t(key, vars = {}) {
    const pack = MESSAGES[current] || MESSAGES.en;
    const template = pack[key] ?? MESSAGES.en[key] ?? key;

    return String(template).replace(/\{(\w+)\}/g, (match, name) => (
      Object.prototype.hasOwnProperty.call(vars, name) ? String(vars[name]) : match
    ));
  }

  function setLanguage(value) {
    currentSetting = value === 'ru' || value === 'en' ? value : 'auto';
    const next = resolveLanguage(currentSetting);

    if (next !== current) {
      current = next;
      for (const listener of listeners) {
        try {
          listener(current);
        } catch (_) {
          // A UI listener should not break the content script.
        }
      }
    }

    return current;
  }

  function getLanguage() {
    return current;
  }

  function getSetting() {
    return currentSetting;
  }

  function onLanguageChange(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }

  function reasonLabel(reason) {
    return t(REASON_KEYS[reason] || 'reason.metadata');
  }

  function formatDate(value) {
    const date = new Date(Number(value));
    if (Number.isNaN(date.getTime())) return '';
    return new Intl.DateTimeFormat(current === 'ru' ? 'ru-RU' : 'en-US', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);
  }

  function historySummary(count) {
    return t(count === 1 ? 'history.summaryOne' : 'history.summaryMany', { count });
  }

  function repeatCount(count) {
    return t('history.repeat', { count });
  }

  function localize(root = document) {
    if (!root || typeof root.querySelectorAll !== 'function') return;

    for (const el of root.querySelectorAll('[data-i18n]')) {
      el.textContent = t(el.getAttribute('data-i18n'));
    }
    for (const el of root.querySelectorAll('[data-i18n-html]')) {
      el.innerHTML = t(el.getAttribute('data-i18n-html'));
    }
    for (const el of root.querySelectorAll('[data-i18n-aria]')) {
      el.setAttribute('aria-label', t(el.getAttribute('data-i18n-aria')));
    }
    for (const el of root.querySelectorAll('[data-i18n-placeholder]')) {
      el.setAttribute('placeholder', t(el.getAttribute('data-i18n-placeholder')));
    }
  }

  globalThis.NoPoe2I18n = Object.freeze({
    formatDate,
    getLanguage,
    getSetting,
    historySummary,
    localize,
    onLanguageChange,
    reasonLabel,
    repeatCount,
    setLanguage,
    t,
  });
})();
