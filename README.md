# The Browser Iceberg

**https://browsers.gamrevinu.com**

![The Browser Iceberg](public/og.jpg)

100 browsers on an iceberg, from the ones everyone uses above the water to the first browser of 1990
on the seabed. Every one opens as a working, full-screen simulation of its default interface inside
the operating system or the phone of its time, browsing a small fictional web (`*.ice`). The card of
a browser tells its story and links its parents and children.

Two icebergs with a switch in the header: desktop browsers and mobile browsers. Phones and tablets
open the mobile one by default; the choice is remembered. Light and dark, Russian and English,
optional period sounds and music (synthesized, off by default), a CRT effect for screens before 2000.

```bash
npm install
npm run dev        # development
npm run check      # types
npm run build      # static site in dist/
```

- `src/lib/catalog.ts`: browsers, engines, lineage, the two versions (`form`).
- `src/data/*.json`: researched catalogues, built by `tools/import-research.py` (desktop) and
  `tools/import-mobile.py` (mobile) from `research/`, where every fact has its source.
- `src/berg/`: the iceberg (`tiers.ts` says who sits how deep, `ice.ts` draws the ice around the
  browsers), the browser card, search, the switch.
- `src/lib/music.ts`: music for every depth, synthesised while it plays. One theme sinks through the seven modes, Lydian at
  the surface to Locrian on the seabed; the cursed look has a stock jingle that rots like a tape.
- `src/berg/light.ts`, `Light.svelte`: the light of every depth in one shader, from polar lights to a submarine's lamp.
- `src/sim/`: the simulator shell, `skins/<family>/<Skin>.svelte` (browsers),
  `desktops/<Desk>.svelte` (operating systems and phones).
- `src/lib/sim.svelte.ts`, `src/lib/web/`: the browser engine all skins drive, and the `.ice` web.
- `docs/SIMULATIONS.md`: the rules and the contracts for skins and devices.
- `electron/`, `src/lib/live.ts`, `src/sim/Guests.svelte`: the desktop app.

**Cursed look** ([browsers.gamrevinu.com/cursed](https://browsers.gamrevinu.com/cursed/), or the skull button next to the theme button, bottom left on a phone): the
same iceberg as a meme chart with scattered labels, a penguin that gets worse with every depth, and lore lines that are all true
and open the browser they are about. `src/berg/cursed.css`, `src/berg/cursed.json`; the photo and the penguin are ray marched by
`tools/cursed/make.sh`, so there is nothing borrowed in them.

**Desktop app** (experimental, Electron): the same iceberg, and every browser also opens the real web. Modern ones draw it with
Chromium, old ones as plain markup with the abilities of their year. Not a browser for daily use, and its Tor Browser hides nobody:
[docs/LIVE-WEB.md](docs/LIVE-WEB.md) has the design, the limits and the safety notes.

```bash
npm run app        # build and open
npm run app:test   # after a build: drives every browser, no outside network needed
npm run app:dist   # installer for this system, into release/
```

Two audits open every simulation in a real browser. They drive it through the Aside CLI, so they need
[Aside](https://aside.com) and a running dev server:

```bash
python3 tools/audit-controls.py http://127.0.0.1:5173/ /tmp/audit.json [ids]   # clicks every control, lists dead ones
python3 tools/audit-layout.py http://127.0.0.1:5173/ ids...                    # overflow and unreachable controls on a phone
```

The site is static: `npm run build` fills `dist/`, and any web server can serve it from the root of a domain.

Fonts: Unbounded, Onest, JetBrains Mono (SIL OFL, via Fontsource); interface fonts of the retro
systems in `public/fonts/ui/` with their licences in `LICENSES.md`, among them PxPlus IBM VGA 8x16 by
VileR (int10h.org, CC BY-SA 4.0). Icons: Phosphor (MIT). Browser marks are monograms, not the real logos.

## How it was made

Five days of December 2026. The simulations were written in parallel git worktrees, a group of browsers each,
and every one was checked in a real browser.

- Research came first. Dates, engines, lineage and popularity are in `research/*.json` with a source for every
  fact; `research/*-notes.md` say how popularity was measured and which candidates were left out and why.
- `docs/SIMULATIONS.md` is the contract every simulation follows: no dead controls, the default interface of its
  year, the fictional `.ice` web, both languages, dark mode, phones.
- The two audits above click every control and look for overflow on a phone; what they flag gets fixed or explained.
- The cursed pictures are rendered by `tools/cursed/` from nothing: a ray-marched iceberg and penguin, no stock images.

## Licence

The code and the texts are under the [MIT licence](LICENSE). Fonts and icons keep their own licences, listed above and in
`public/fonts/ui/LICENSES.md`; PxPlus IBM VGA 8x16 is CC BY-SA 4.0. Browser and company names belong to their owners:
the site is not affiliated with them, and the interfaces are simplified recreations for educational use.
