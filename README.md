# The Browser Iceberg

**https://browsers.gamrevinu.com**

![The Browser Iceberg](public/og.jpg)

100 browsers on an iceberg: the ones everyone uses above the water, the first browser of 1990 on the seabed. Each one opens as a
working simulation of its interface, full screen, inside the operating system or the phone of its time, and browses a small
fictional web. Its card tells its story and links its parents and children.

There is a second iceberg for phone browsers, and a [cursed version](https://browsers.gamrevinu.com/cursed/) of both.

## Desktop app

An experimental app in which every browser also opens the real web: modern ones draw it with Chromium, old ones get it cut down to
what they could show in their year. [Download for Windows, macOS or Linux](https://github.com/yourconscience/browser-iceberg/releases/latest).
This branch is the website plus the app; [docs/LIVE-WEB.md](docs/LIVE-WEB.md) has the design, the limits and the safety notes.

```bash
npm run app        # build and open
npm run app:test   # after a build: drives every browser, no outside network needed
npm run app:dist   # installer for this system, into release/
```

## Development

```bash
npm install
npm run dev
npm run check      # types
npm run build      # static site in dist/, for any web server
```

- `src/berg/`: the iceberg, the browser cards, search, the cursed look
- `src/sim/`: the simulations: `skins/` are the browsers, `desktops/` the systems and phones around them
- `src/lib/`: the catalogue, the engine every skin drives, the fictional web, sound
- `research/`: dates, engines, lineage and popularity, with a source for every fact
- [`docs/SIMULATIONS.md`](docs/SIMULATIONS.md): the rules every simulation follows
- `tools/audit-*.py`: click every control and check the phone layout, through [Aside](https://aside.com)

## Licence

[MIT](LICENSE) for the code and the texts. Fonts keep their own: Unbounded, Onest and JetBrains Mono are SIL OFL,
PxPlus IBM VGA 8x16 is by VileR ([int10h.org](https://int10h.org), CC BY-SA 4.0), the rest are [listed here](public/fonts/ui/LICENSES.md). Icons are Phosphor (MIT).
Browser names belong to their owners. The site is not affiliated with them, and the interfaces are simplified recreations for
educational use.
