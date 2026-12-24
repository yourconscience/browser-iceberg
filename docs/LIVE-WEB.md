# The real web in the simulated browsers

The website shows a fictional `.ice` web, because a page in a browser cannot show other sites. The desktop app
(`electron/`) is the same site with one addition: type a real address into any of the browsers and the real page opens
inside its interface. This file says how, why this way, and where it stops being true.

```bash
npm install
npm run app            # build the site and open it as an app
npm run dev            # with hot reload: this in one terminal
npm run app:dev        #   and this in another
npm run app:test       # after a build: every browser, on a small web of its own (without a screen: xvfb-run -a npm run app:test)
```

Electron downloads itself (275 MB unpacked on Linux) the first time the app starts, not on `npm install`, so work on the website does not pay for it.

## Installers

```bash
npm run app:dist       # installers for the system it runs on, into release/
npm run app:dist-test  # opens the packed app and visits a page both ways
```

| System | File | What the visitor meets |
|---|---|---|
| Windows x64 | `.exe` (NSIS) | Not signed: SmartScreen warns about an unknown publisher |
| macOS, Apple silicon and Intel | `.dmg` | Signed ad hoc, not notarized: Gatekeeper blocks it until it is allowed in System Settings, Privacy & Security |
| Linux x64 | `.deb`, `.tar.gz` | On Ubuntu 23.10 and later take the `.deb`: it brings the AppArmor profile that Chromium's sandbox needs there. No AppImage: its launcher starts the app without the sandbox where the system forbids one |

`.github/workflows/app.yml` builds and checks all of them on GitHub, for pull requests that touch the app, for `v*` tags and by hand; the
files are artifacts of the run, kept for 14 days. A tag `v` + the version in `package.json` also puts them into a draft release with the text
of `docs/release-notes.md`; it is published by hand. Proper signing needs an Apple Developer ID and a Windows certificate, as secrets of the repository
([electron-builder](https://www.electron.build/docs/mac)). There are no automatic updates: a new Chromium means a new download.

## On a phone

Electron does not run on iOS. `server/` is a small Go server with the same site and a bridge of its own: it fetches the
documents, and every browser draws them the **period** way (below), because there is no Chromium to lend. Pictures from
http sites go through the server too, since a page that came over https cannot show them.

```bash
npm run build
cd server && go run . -dist ../dist                    # http://127.0.0.1:4180
tailscale serve --bg --https=8443 http://127.0.0.1:4180   # for your own devices only
```

Open the address in Safari and add it to the home screen: it then runs full screen. `server/iceberg-web.service` is a unit for a Linux server.

**Never put it on the open internet.** It fetches any public address for whoever reaches it. It listens on loopback only
and refuses private networks and the machine's own addresses, checked on the address it really connects to. Cookies live
for one request, so there is no signing in, and forms that post do not work.

## Options

| Way | Any site? | Verdict |
|---|---|---|
| `<iframe>` on the website | No: `X-Frame-Options` and `frame-ancestors` keep most large sites out | Not possible for this |
| [web-fragments](https://github.com/web-fragments/web-fragments) and its `reframed` | No: made for parts of your own site behind your own gateway. Its README: "This isolation prevents accidents, not attacks" | Wrong tool. `reframe.js` is something else again: it makes iframes responsive |
| Rewriting proxy, such as [Scramjet](https://github.com/MercuryWorkshop/scramjet) | Many | The only way without an app. Needs a server that carries all visitors' traffic, breaks on some sites, AGPL-3.0 |
| Electron, `<iframe>` with the headers removed | Loads, but broken: see below | No |
| Electron, `WebContentsView` | Yes | Not part of the page: it lies over everything, so menus, phone bodies, the CRT effect and zoomed desktops would need rework in every skin |
| Electron, `<webview>` | Yes | **Chosen** |

Measured with Electron 45.8.2 (Chromium 156):

| | iframe, headers removed | `<webview>` |
|---|---|---|
| The page is top (`window.top === window`) | no | yes |
| `SameSite=Lax` cookies, so most sign-ins | not sent | sent |
| Menus of the skin paint over the page | yes | yes |
| CSS scale and rounded corners apply | yes | yes |
| Its history can be put into a new one later | no, it has none of its own | yes, without text typed into forms |

**The price.** Electron [recommends against `<webview>`](https://www.electronjs.org/docs/latest/tutorial/web-embeds) and does not
promise to keep it. Everything about it is in `Guests.svelte` and `main.mjs`, so a move to `WebContentsView` would not touch
the skins' code, but it would cost the overlap above. An Electron update has to pass `npm run app:test`.

## Two engines

- **full**: Chromium draws the page in a guest over the page area. Default for browsers whose simulation knows style sheets.
- **period**: the main process fetches the document alone, `period.ts` cleans it down to markup, and the existing renderer
  draws it with the abilities of the browser's year, exactly like an `.ice` page. Default for older browsers, the only one
  for terminals and keypad phones: they have no page area for a guest, or no pointer to use it with.

The year in the top bar switches between them, and the bar always says what really happens: scheme, host, and
"Chromium 156" or "markup only".

## How it fits together

```
skin ── sim.go("example.com/x") ── sim.svelte.ts ── live.ts ──┬─ full ──── Guests.svelte ── <webview>
                                                              │                 │ go / moved
                                                              │            preload.cjs ── main.mjs (profiles, history)
                                                              └─ period ── fetch in main.mjs ── period.ts ── Viewport
```

- **Skins did not have to change.** (Tor Browser and two shared Gecko files did, so that they claim nothing untrue about a real page.) They know addresses as `host/path`; real ones keep that shape and `real.ts` remembers the scheme
  they came with, for each history entry of each tab. They read `sim.page.html`; for a full page that is a cleaned copy, so reader modes, "Save as" and page
  previews work on real pages.
- **A tab, not a guest, owns the history.** Guests come and go with the pages shown; the main process keeps each tab's
  Chromium history and restores it into the next guest.
- **Loads are numbered.** A report from a guest carries the number of the load it answers. Without that, two quick steps
  back mixed up the history.
- **Profiles.** Each browser has its own cookies and storage. Tor Browser's is in memory only.
- **Schemes.** https is tried first; http once after that, and only when https was a guess: never when it worked before, was typed
  or was in the link. Links of old-style pages are remembered in one store of 500,000 for all tabs: a page built to fill it can push out
  a link of another open page, which may then fall back to http.
- **`load()` of `web.js` answers at once**, and a real page cannot. Skins that ask it for a preview or a tab in the background get the
  last copy this browser has seen, or a line saying to open the page; shown in a tab, the page is then loaded.
- **Search** from any address bar goes to DuckDuckGo, to its version without scripts in period mode.
- **The website is unaffected.** Without `window.iceberg` the constant `LIVE` is false; `period.ts` and DOMPurify are a
  separate file that is never loaded there.

## Safety

Real pages are untrusted, and the skins are not hardened browser interfaces.

- Guests: sandboxed, isolated, no Node, no preload script. New windows become tabs. Only http and https.
- Camera, microphone, location, notifications and the rest are refused without a question; full screen and copying are allowed.
- The main process answers only the site's own top frame, and only four calls: `go`, `forget`, `fetch`, `theme`.
- Period pages go through DOMPurify with a list of allowed tags and attributes; behind it the app's Content-Security-Policy
  allows scripts from the app alone. (Not under `app:dev`: the development server needs inline scripts.)
- Pictures of period pages load through one shared session, so it sends and keeps no cookies, and its cache is emptied at start.

**This is not a browser for daily use.** Do not sign in to anything that matters. It is as safe as the Chromium in the Electron
version of `package.json`: Electron supports its [latest three major versions](https://www.electronjs.org/docs/latest/tutorial/electron-timelines).

What the interfaces say and what is so:

- **Tor Browser hides nobody.** Pages load from the visitor's own address. It says so before the first real page.
- Many skins draw a padlock on every page. A badge says "Not encrypted" on http pages, whatever the skin shows.
- Ad blocker counters, tracking protection, VPN switches, data savers, certificate details and AI assistants are still drawings.
- "Clear cookies" and "Clear history" in the skins clear the simulation. The real cookies stay until the app's data folder is deleted.

## Known limits

- No prompts for permissions, no context menu inside a full page, no real site icons, Electron's own dialog for downloads.
- The page sees Chromium, whatever the skin: Safari and Firefox here are not WebKit and Gecko. Mobile browsers send a mobile
  user agent, but client hints still tell the truth.
- Period pages lose the site's own styles; pages that are built by scripts are empty there, as they would have been.
- Period pages stop at 5 MB, and say so.
- A form sent with POST needs the full engine; the app offers to switch.
- The installers are not signed with a certificate, and the app does not update itself.

## Next, in this order

1. Sign the installers and notarize the one for macOS; then update automatically.
2. A permission prompt drawn by the shell, one for all skins, and a context menu for guests.
3. Real site icons and real certificate state in the skins' contract (`sim.page.icon`, `sim.page.secure`), skin by skin.
4. "As of its year" from the Internet Archive: the period engine with an archived copy instead of today's page. It would suit
   the project better than today's web, which is mostly empty without scripts.
