# How the simulations are built

The site is an iceberg of browsers: the best known ones above the water, the rarest and oldest at the
bottom. Any browser opens as a full-screen, working simulation of its default interface, inside the
desktop of its operating system and era. Inside, every browser surfs the same fictional web (`*.ice`,
see `src/lib/web/web.js`): start page, encyclopedia, family tree, news, a 1997 homepage with a
guestbook, a rendering test.

This page is for anyone who wants to fix a browser or add one.

## Rules

1. **No dead controls.** Every enabled button, menu item, tab, icon or link either does something the
   visitor can see (navigates, opens a panel, menu or dialog with content, toggles a visible state,
   copies, saves, finds, zooms) or is not there. If a real control needs something a simulation cannot
   have (an account, mail, an extension store), leave it out, show it disabled the way the real browser
   would, or give it a plausible local effect. No "coming soon" and no "not available here".
   `tools/audit-controls.py` clicks every enabled control of every skin and lists those that change nothing.
2. **Full screen and faithful.** The skin is the whole browser window as it looked by default in the
   simulated year: layout, proportions, colours, typography, spacing, tab shapes, throbber, new tab
   page, status bar. The notes are in the `ui` field of `research/*.json`. No real logos: browser marks
   are the monograms from `mark(b)`. Product names in text are fine.
3. **Facts.** Facts about browsers come from the catalogue and have a source there. Do not invent
   version numbers, dates or user counts in the interface. The `.ice` web itself is fiction.
4. **Texts.** Russian and English for everything (`sim.t(ru, en)` inside a simulation, `tr(ru, en)` on
   the site).
5. **Dark mode.** Modern browsers follow `sim.dark` the way the real browser follows the system. Retro
   ones stay as they were.
6. **Phones.** When `compact` is true (a narrow screen, or a retro screen too small to read), lay the
   browser out for a phone: its real mobile layout if it had one, otherwise a maximised window whose
   toolbars wrap or collapse into a menu. Touch targets of at least 40px, no sideways scrolling.

## Architecture

```
src/lib/catalog.ts       browsers, engine lines, lineage (byId, nameOf, parentsOf, childrenOf ...)
src/lib/sim.svelte.ts    class Sim: the browser engine all skins drive
src/lib/web/web.js       the .ice web: load(url) -> {title, html, kind}
src/lib/prefs.svelte.ts  prefs.lang / prefs.dark / prefs.sound / prefs.crt, tr(ru, en)
src/lib/audio.ts         play(name): synthesized period sounds (silent unless enabled)
src/lib/icons.js         P: ~280 Phosphor icons (regular); mark(b) monogram HTML
src/lib/Icon.svelte      <Icon name="gear" size="16px" />
src/sim/SimShell.svelte  full-screen shell: Screen -> Desktop -> Skin, plus the site HUD
src/sim/Screen.svelte    native resolution of retro eras, scaled; CRT effect; compact mode
src/sim/Viewport.svelte  the page area: <Viewport {sim} ua="ns" />
src/sim/parts/MenuBar.svelte + menus.ts   menu bar with working standard menus
src/sim/parts/Dialog.svelte               renders sim.dialog (alert/confirm/prompt)
src/sim/registry.ts      finds skins and desktops by file name
src/sim/skins/<family>/<Skin>.svelte      one file per skin (b.sim.skin)
src/sim/desktops/<Desk>.svelte            one file per desktop (b.sim.desk)
src/berg/*               the iceberg, the browser card, the site header
```

### Skin contract

`src/sim/skins/<family>/<Skin>.svelte`, found by file name = `b.sim.skin`. Props:

```ts
let { sim, b, compact }: { sim: Sim; b: Browser; compact: boolean } = $props();
```

- The root element fills its container (`width:100%; height:100%; position:relative`). The desktop
  decides where the window sits; the skin draws the whole window: title bar (for windowed OS eras),
  tabs, toolbars, address bar, side panels, status bar, and the page area.
- Page area: `<Viewport {sim} ua="..." />` (ua = the default stylesheet family the page gets:
  `modern`, `ns`, `ie`, `x`, `next`, `mono`, `classic`, `mini`, `tv`, `ds`, `dos`; see `src/sim/pages.css`).
  Text-mode skins render text themselves (see `skins/text/textmode.ts`).
- New tab: when `sim.page?.kind === "newtab"`, a modern skin should render its own new tab page as a
  Svelte component (speed dial, stats, feeds, AI prompt, all working) instead of the Viewport.
- Set `sim.start` / `sim.homeUrl` at the top of your script if the browser starts elsewhere
  (`"newtab"` for most modern browsers, `"home.ice/"` for retro ones). The shell calls `sim.boot()`.
- Keys: set `sim.onKey = (e, typing) => boolean` for browser shortcuts (Ctrl+T, Ctrl+L, F6, qute's
  keys). Escape is handled by the shell (closes dialog, find bar, then the simulation).
- Dialogs: call `sim.alert / confirm / prompt`; render `<Dialog {sim} variant="..." />` inside your
  window (or your own component reading `sim.dialog`).
- Menus: build them in `$derived` so they update: `const menus = $derived([fileMenu(sim), editMenu(sim), ...])`
  and render `<MenuBar {menus} />`; add browser-specific menus and items with real actions.
- Window close box / File > Close: `sim.exit()`. "Card on the iceberg": `sim.info()`.
- Per-browser persistent state (workspaces, panels, counters): `sim.getState(key, default)` / `sim.setState(key, value)`.
- Sounds: `sim.sound("click-retro")` on retro toolbar clicks; `play()` names are in `src/lib/audio.ts`.
- Several browsers may share one skin file (e.g. `Chromium.svelte` for Chrome and plain Chromium
  forks); switch on `b.id` and keep per-fork differences in a config object in your family folder.

### Sim API (src/lib/sim.svelte.ts)

State: `tabs`, `ti`, `tab` (title, busy, progress 0..1, page, pinned, muted), `url`, `page`, `caps`,
`canBack`, `canFwd`, `zoom`, `find {q,count,index}`, `dialog`, `visits`, `bookmarks`, `closed`,
`status` (hovered link), `year`, `modern`, `lang`, `dark`.
Methods: `go(input)` (accepts `view-source:` too), `back()`, `fwd()`, `reload()`, `stop()`, `home()`,
`newTab(url?)`, `closeTab(i)`, `reopenClosed()`, `switchTab(i)`, `moveTab(a,b)`, `duplicateTab(i)`,
`displayUrl(modern?)`, `toggleBookmark()`, `isBookmarked()`, `setZoom/zoomIn/zoomOut`, `findIn(q)`,
`findStep(±1)`, `setCap(k,on)` (e.g. Auto Load Images), `translate("ru"|"en"|null)` (page translation:
the .ice pages exist in both languages, so a translator really translates), `alert/confirm/prompt/openLocation/closeDialog`,
`selectAll()`, `exit()`, `info()`, `sound(name)`, `getState/setState`, `t(ru,en)`.
Helpers in `src/sim/parts/menus.ts`: `fileMenu editMenu viewMenu goMenu bookmarksMenu historyMenu helpMenu imagesItem copySelection savePage printPage findDialog`.

### Desktop contract

`src/sim/desktops/<Desk>.svelte`, props `{ sim, b, compact, w, h, children }` where `children` is the
skin. Draw the OS around the window: wallpaper, taskbar/dock/menu bar/panel, clock showing a time in
`b.sim.year`, the window frame position (maximized for most). Taskbar buttons must work too (the
browser's own button focuses it; Start/Apple menu opens with real items such as "Shut Down" which
calls `sim.exit()`, a launcher listing the other browsers of the same OS is fine via
`location.hash = "#/run/<id>"`). In `compact` mode keep the OS chrome minimal.

## Before you send a change

- `npm run check` shows no errors.
- Open `#/run/<id>` at 1440x900 and 390x844, light and dark, in both languages, and click through it.

## Phones: the mobile iceberg

The site has two versions with a switch: desktop browsers and mobile browsers (`b.form`). Mobile
entries are in `src/data/mobile.json` (built by `tools/import-mobile.py` from `research/mobile.json`)
plus samsung, operamini, ucbrowser, kiwi, cromite, focus. `b.sim.device` is the device screen in logical pixels, `b.sim.desk` the device.

- **The desktop of a phone is the phone.** `src/sim/desktops/<device>.svelte` draws the device with
  `src/sim/parts/Device.svelte` (screen size, body, scale to fit) in a quiet studio backdrop, plus the
  OS parts on the screen: status bar with a clock, gesture or navigation bar, soft keys.
- **On a real phone** (`compact` is true): modern phones (`ios`, `android`) use `<Device bare>`: the
  simulated screen fills the visitor's phone, without a second phone frame, notch or fake status bar
  if space is tight; mind `env(safe-area-inset-*)` and `100dvh`. Old devices (keypads, PDA, BlackBerry,
  the 2007 iPhone, T-Mobile G1) stay whole devices, fitted to the visitor's screen, because the keys
  are the point.
- **Mobile skins always lay out as a phone**, whatever `compact` says. Size by your container (it is
  the device screen), never by the window: no `100vw`, no viewport media queries.
- **Keys of old devices really work**: keypad buttons, D-pad, soft keys, trackball, stylus taps, and the
  computer keyboard (arrows, Enter, digits, Escape stays with the shell). The device passes keys to
  the skin through `sim.onKey` by dispatching a synthetic `KeyboardEvent`-like object
  (`sim.onKey?.(new KeyboardEvent("keydown", { key }), false)`): use `SoftLeft`, `SoftRight`,
  `ArrowUp/Down/Left/Right`, `Enter`, `0`-`9`, `*`, `#`, `Call`, `EndCall`, `GoBack`, `ContextMenu`; document any extra key in the device file's header comment. Soft key labels belong to
  the skin, drawn at the bottom of its screen.
- Bodies are generic devices of the era: no logos, no brand names on the case, no copied artwork.
- The same quality rules apply: no dead controls, gestures have a visible button alternative, touch
  targets at least 40px on modern phones; on old devices the real keys of the fitted device.
