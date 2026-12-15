# No PoE2 on YouTube

**English** · [Русский](README.ru.md)

A Chrome extension that removes **Path of Exile 2** content from YouTube while keeping **Path of Exile 1** and everything else in place.

## What gets hidden

- videos in recommendations, search, the home feed, and channel pages;
- Shorts in feeds and search;
- live streams and premieres;
- playlists, mixes, and channel cards;
- game cards, such as the “Games” block for Path of Exile 2;
- notifications and community posts;
- an already open PoE2 video or stream: the player is paused and covered by a notice with a **Show anyway** button.

The filter looks at titles, channel names, card descriptions, and labels. In **deep search** mode it also checks the video page: full description, tags, game metadata, and YouTube’s AI-generated summary. It recognizes:

- `Path of Exile 2`, `Path of Exile II`, `#PathOfExile2`, `pathofexile2`;
- `PoE 2`, `PoE2`, `PoE II`;
- `Путь Изгнанника 2`, `Поэ 2`, `ПоЕ 2`;
- PoE2 update and league names: `The Third Edict`, `Rise of the Abyssal`, `Dawn of the Hunt`, `Conquerors of Wraeclast`, versions `0.x`;
- older `Path of Exile 2.0` / `PoE 2.0` videos;
- custom words and tags added in the extension settings.

## What stays visible

- **Path of Exile 1**, `3.x` versions, and `PoE 1` / `PoE1` mentions;
- PoE1 cross-promo boxes named after a PoE2 update (for example, `The Third Edict Mystery Box`) when the video does not explicitly mention PoE2;
- other games and regular videos;
- content that is only abbreviated as `PoE 2` in another context, such as **Pillars of Eternity 2** / **Deadfire** and **Power over Ethernet**.

Deep search is intentionally cautious: if the title/channel or AI summary explicitly mentions PoE1 and not PoE2, the video stays. Description- and tag-based decisions require the absence of PoE1 mentions.

## Live streams

PoE2 streams are hidden in feeds, search, recommendations, playlists, and notifications using the same title/channel/card rules. Opening a PoE2 stream pauses the player and shows a notice with a **Show anyway** button. Chat is not disabled.

## Installation

1. Download or copy the extension folder.
2. Open `chrome://extensions` in Chrome.
3. Enable **Developer mode**.
4. Click **Load unpacked** and select the folder containing `manifest.json`.
5. Open or reload YouTube.

A ready-to-install build is available at `dist/nopoe2onyt-1.6.1.zip`. Unpack it and load the resulting folder.

After installation or an update, the extension tries to apply itself to already open YouTube tabs. If an old tab still shows PoE2 content, open the extension popup — it will inject the filter into that tab. Reloading YouTube once also works.

The toolbar icon shows how many items are hidden on the current page. The popup shows the current-page counter and the history: a list of hidden videos with title, channel, reason, and link.

## Settings

The popup lets you:

- enable or disable the filter (synced through Chrome Sync);
- enable or disable **deep search** (description, tags, game metadata, AI summary);
- enable or disable **Main grid only** — hides shelves on the YouTube Home page and Subscriptions feed (“New”, “Trending”, “Most relevant”, and other shelf blocks with a **Show more** button) and leaves only the regular 5-per-row video grid;
- choose the interface language: **Auto / Russian / English**;
- open the **custom words and tags** editor;
- see the number of items hidden on the current page;
- open and clear the hidden-video history;
- rescan the current page.

All three toggles are enabled by default. Deep search works in search, on PoE-related pages, in the Home feed, in Subscriptions, and on an open video page. In feeds, visible cards are checked as you scroll, so some cards may disappear with a short delay. **Main grid only** applies to Home and Subscriptions and is turned off together with the filter.

## Custom words and tags

The **Custom words & tags** button in the popup opens a separate settings page with two lists, one term per line:

- **Hide when found** — extra words and tags added to the built-in PoE2 rules;
- **Keep visible when found** — exceptions. They take priority over both the built-in rules and the hide list.

Terms are checked against titles, channels, card descriptions, full video descriptions, tags, game metadata, and AI summaries. The lists sync through Chrome Sync.

## Interface language

Choose **Auto**, **Russian**, or **English** in the popup. Auto follows the Chrome/browser language. The setting is synced and applies to the popup, the video-page notice, the history page, and the toolbar tooltip.

## Limitations

- The extension works only on `youtube.com` and `m.youtube.com`, not in the YouTube mobile app or embedded players.
- If you deliberately open a PoE2 video or stream, the player is blocked by a notice; **Show anyway** removes the block until the next navigation. The standalone Shorts player is not blocked.
- Autoplay, live chat, and comments are not disabled.
- Text baked into thumbnails is not recognized. If the title, channel, description, and metadata give no signal, a video may remain visible.
- Ambiguous titles such as “new 1.0 patch” without a game name cannot be reliably classified as PoE2.
- The algorithm is deliberately conservative with the `PoE2` abbreviation to avoid hiding Pillars of Eternity 2 and other games.
- YouTube’s AI summary can be wrong. It is used only as an additional signal and does not hide a video with an explicit PoE1 mention.
- Deep search is not instant: metadata is fetched for visible cards as you scroll and for the open video, then cached.

## Privacy

The extension has no analytics and does not send data to third-party servers. Settings are stored in `chrome.storage.sync`; history and the metadata cache are stored in `chrome.storage.local`. For deep search, the extension locally fetches public YouTube pages to read descriptions, tags, and AI summaries. That data never leaves the browser.

## Development

No build step is required: this is a plain Manifest V3 extension with no dependencies.

Structure:

```text
manifest.json        extension manifest
i18n.js              UI localization: ru / en / auto
detector.js          PoE2 detection rules and metadata analysis
metadata.js          parser for watch-page description/tags/AI summary
content.js           card discovery, hiding, deep search, and history
styles.css           display: none for matched elements and Home shelf hiding
background.js        badge counter, history, metadata cache, auto-injection
popup/               popup with toggles, language selector, and counters
options/             custom words and tags editor
history/             hidden-video history page
icons/               icons
tests/               browser tests, no build step
```

Open the tests directly in Chrome:

- `tests/detector.test.html` — detection rules and metadata analysis;
- `tests/metadata.test.html` — description, tags, game metadata, and AI-summary parsing;
- `tests/content.test.html` — cards, Shorts, streams, game cards, nested components, dynamic changes, and toggles;
- `tests/content-deep.test.html` — metadata deep search and PoE1 safeguards;
- `tests/content-feed.test.html` — hiding neutral PoE2 feed cards by metadata;
- `tests/content-custom.test.html` — custom words, exception priority, and history;
- `tests/content-shelves.test.html` — **Main grid only**: Home and Subscriptions shelves are hidden while the main grid and other pages stay visible;
- `tests/content-subscriptions.test.html` — deep search in Subscriptions finds a PoE2 card even after the first 16 cards;
- `tests/content-watch.test.html` — blocking an open PoE2 video and the **Show anyway** button;
- `tests/popup.test.html` — popup logic and toggles;
- `tests/options.test.html` — saving and clearing custom words and tags;
- `tests/background.test.html` — counter, badge, history, metadata cache, and auto-injection;
- `tests/history.test.html` — hidden-video history page.

Each test page prints `PASS` or a list of `FAIL` errors at the top.

## License

MIT. This project is not affiliated with Grinding Gear Games or YouTube.
