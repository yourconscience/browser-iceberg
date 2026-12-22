# Catalogue notes (as of 2026-12-17)

Data: `research/catalog.json`. Brackets: 5 >500M, 4 50-500M, 3 5-50M, 2 0.5-5M, 1 <0.5M or unmeasured.

Measurement rules used:
- StatCounter numbers come from the CSV export for November 2026 (all platforms unless noted), cited by chart URL. Share is page views, not users. A rough user proxy is share x 6.0 billion people online ([ITU 2025](https://www.itu.int/en/mediacentre/Pages/PR-2025-11-17-Facts-and-Figures.aspx)).
- Vendor MAU is preferred where it exists. Google Play brackets, GitHub stars, GitHub release downloads and Flathub installs are reported as what they are, not as users. No vendor count means bracket 1, "unmeasured".
- UI palettes and some layout details are approximations for the simulator, based on the official pages listed in `ui.refs`. They are not pixel-measured. Where a layout detail could not be checked, the entry says so.

## Added (25)

| id | Name | Line | Born | Status | Bracket | Evidence |
|---|---|---|---|---|---|---|
| operagx | Opera GX | Blink | 2019-06-11 | alive | 3 | 37M MAU Q3 2026 ([Opera](https://investor.opera.com/news-releases/news-release-details/opera-reports-third-quarter-2026-results-top-end-guidance-ranges/)) |
| operaneon | Opera Neon | Blink | 2025-09-30 | alive | 1 | no user counts ([Opera](https://press.opera.com/2025/12/11/opera-opens-public-access-to-opera-neon-its-experimental-agentic-ai-browser/)) |
| comet | Comet | Blink | 2025-07-09 | alive | 2 | Android 1M+ installs, no vendor MAU ([Play](https://play.google.com/store/apps/details?id=ai.perplexity.comet)) |
| atlas | ChatGPT Atlas | Blink | 2025-10-21 | dead 2026-08-09 | 1 | no user counts ([OpenAI](https://help.openai.com/en/articles/20001371-chatgpt-atlas-retirement)) |
| helium | Helium | Blink | 2025-05-04 | alive | 1 | 23.9k stars ([GitHub](https://github.com/imputnet/helium)) |
| ungoogled | ungoogled-chromium | Blink | 2015 | alive | 1 | 28.5k stars, 1.29M Flathub installs ([GitHub](https://github.com/ungoogled-software/ungoogled-chromium)) |
| cromite | Cromite | Blink | 2023-07-21 | alive | 1 | 8.6k stars ([GitHub](https://github.com/uazo/cromite)) |
| supermium | Supermium | Blink | 2023-05-09 | alive | 1 | 5.0k stars ([GitHub](https://github.com/win32ss/supermium)) |
| whale | Naver Whale | Blink | 2017-10-16 | alive | 2 | 7.02% of South Korea ([StatCounter](https://gs.statcounter.com/browser-market-share/all/south-korea)) |
| coccoc | Cốc Cốc | Blink | 2013-05-14 | alive | 3 | 30.5M monthly users ([Cốc Cốc](https://qc-landing-static.coccoc.com/2021/05/VIET-Credential-2026-Full.pdf)) |
| qqbrowser | QQ Browser | Blink (+Trident mode) | 2012-11-29 | alive | 4 | 430M+ MAU Jan 2025 ([Yicai](https://www.yicaiglobal.com/news/tencent-moves-qq-browser-ima-other-key-products-to-cloud-unit-in-ai-push)) |
| se360 | 360 Secure Browser | Blink (+Trident mode) | 2008 | alive | 4 | ~400M PC MAU per 2025 annual report ([cninfo](https://static.cninfo.com.cn/finalpage/2026-04-30/1225257356.PDF)) |
| atom | Atom (VK) | Blink | 2019-02-05 | dead 2024-09-13 | 1 | unmeasured ([platforms.su](https://platforms.su/platform/18508)) |
| kiwi | Kiwi Browser | Blink | 2018 | dead 2025 | 2 | ~1M downloads/month at shutdown ([Neowin](https://www.neowin.net/news/kiwi-browser-takes-final-breath-but-at-least-some-of-it-will-live-on-in-microsoft-edge/)) |
| duckduckgo | DuckDuckGo Browser | WebKit (Mac) / WebView | 2022-10-18 | alive | 3 | Android 50M+ installs ([Play](https://play.google.com/store/apps/details?id=com.duckduckgo.mobile.android)) |
| orion | Orion (Kagi) | WebKit | 2022-06-01 | alive | 2 | "4 million users" on iOS ([Orion](https://orionbrowser.com/)) |
| epiphany | GNOME Web | WebKitGTK | 2002-12-24 | alive | 1 | 523k Flathub installs ([Flathub](https://flathub.org/api/v2/stats/org.gnome.Epiphany)) |
| librewolf | LibreWolf | Gecko | 2020-03-07 | alive | 1 | 2.08M Flathub installs ([Flathub](https://flathub.org/api/v2/stats/io.gitlab.librewolf-community)) |
| waterfox | Waterfox | Gecko | 2011-03-27 | alive | 1 | 434k Flathub, Play 100K+ ([Flathub](https://flathub.org/api/v2/stats/net.waterfox.waterfox)) |
| floorp | Floorp | Gecko | 2021-09-19 | alive | 1 | 8.5k stars ([GitHub](https://github.com/Floorp-Projects/Floorp)) |
| mullvad | Mullvad Browser | Gecko | 2023-04-03 | alive | 1 | 372k Flathub installs ([Flathub](https://flathub.org/api/v2/stats/net.mullvad.MullvadBrowser)) |
| focus | Firefox Focus | Gecko (Android) | 2016-11-17 | alive | 2 | Play 10M+ ([Play](https://play.google.com/store/apps/details?id=org.mozilla.focus)) |
| basilisk | Basilisk | Goanna | 2018-12-17 | alive | 1 | unmeasured ([site](https://www.basilisk-browser.org/)) |
| servo | Servo (servoshell) | Servo | 2025-10-20 | alive | 1 | 38.9k stars ([GitHub](https://github.com/servo/servo)) |
| flow | Flow (Ekioh) | own | 2020-12-29 | alive | 1 | unmeasured ([Ekioh](https://support.ekioh.com/download/)) |

Spread: Blink 14, Gecko 5, Goanna 1, WebKit 3, Servo 1, own engine 1. AI browsers: Comet, Atlas, Neon. Regional giants: QQ, 360, Whale, Cốc Cốc, Atom.

Date notes: `born` is the first public release. Helium uses its first public GitHub build (public beta announced September 2025). Orion uses the public Mac beta (1.0 came 2025-11-25). DuckDuckGo uses the open Mac beta. Servo uses the first tagged servoshell release (the engine started in 2012). Floorp uses 7.0.0, the first public build (a developer-only Chromium build came on 2021-08-22).

## Added on 2026-12-21 (10)

Agentic browsers, current alternatives and legends of the 2000s, picked by the site's author.

| id | Name | Line | Born | Status | Bracket | Evidence |
|---|---|---|---|---|---|---|
| aside | Aside | Blink | 2026-06-23 | alive | 1 | More than 250,000 users since the June 2026 launch, by Aside's own count on 4 December 2026. ([source](https://aside.com/)) |
| egolite | ego lite | Blink | 2026-05-29 | alive | 1 | Unmeasured: no user counts. The GitHub repository of its agent skill has 28.9k stars (December 2026); stars are not users. ([source](https://github.com/citrolabs/ego-lite)) |
| browseros | BrowserOS | Blink | 2025-06-24 | alive | 1 | No current user counts. 14.8k GitHub stars (December 2026); the 2025 YC launch post cited 25,000+ downloads. ([source](https://github.com/browseros-ai/BrowserOS)) |
| thorium | Thorium | Blink | 2021-10-18 | alive | 1 | Users unmeasured. GitHub: 7,716 stars on the main repository and about 3.07 million release-asset downloads across its seven release repositories (Linux, Windows, macOS, Android, Raspberry Pi, Windows on ARM, Legacy), counted on 2026-12-21. Deleted older releases are not counted. ([source](https://github.com/Alex313031/thorium)) |
| sigmaos | SigmaOS | WebKit | 2021-08-16 | alive | 1 | Monthly users unmeasured. The founders' Y Combinator profiles say SigmaOS was used by 100,000+ people (undated, cumulative); in November 2022 the company spoke of tens of thousands of users. Its update feed lists no release after 1.19.0 of 4 February 2025; the site still offers the download. ([source](https://news.ycombinator.com/item?id=28197537)) |
| mighty | Mighty | cloud (server renders) | 2021-04-27 | dead 2022-11-13 | 1 | Unmeasured: Mighty never published user counts. It was a paid, invite-only beta with a waitlist ($30, later $35 a month), for macOS only, from April 2021 to November 2022. ([source](https://web.archive.org/web/20210427142519/https://blog.mightyapp.com/mightys-secret-plan-to-invent-the-future-of-computing/)) |
| beaker | Beaker Browser | Blink | 2016-08-10 | dead 2022-12-27 | 1 | Users unmeasured. GitHub: 6,725 stars and about 1.15 million release-asset downloads across all versions from 0.1 (2016) to 1.1 (2020), counted on 2026-12-21. ([source](https://github.com/beakerbrowser/beaker)) |
| flock | Flock | Gecko | 2005-10-20 | dead 2011-04-26 | 2 | Peak by the company's own count, November 2010: 2.36 million monthly active users, 9.5 million users in total, 21 million downloads. ([source](https://venturebeat.com/business/flock-browser-finally-out-for-public-use)) |
| camino | Camino | Gecko | 2002-02-13 | dead 2013-05-30 | 1 | Users were never counted. In a talk at Google in 2007 project lead Mike Pinkerton gave a very rough guess of 200,000 to 250,000 users over all versions, from 100,000 to 200,000 downloads per release. ([source](https://caminobrowser.org/releases/0.1/)) |
| icab | iCab | own (iCab) | 1999-02 | alive | 1 | Unmeasured: in 2011 the author said he never kept statistics for the Mac version. Version 6.3.7 came out on 10 April 2026. ([source](https://icab.de/news.html)) |

## Added on 2026-12-22 (4)

Browsers from two browser tier lists posted on X that day that the iceberg did not have yet. The tier lists also named Radian without a link (radian.to by Lustral Studio, not the unrelated open-source Arc clone of the same name on GitHub); it was added and swapped for Bark the same day, see below.

| id | Name | Line | Born | Status | Bracket | Evidence |
|---|---|---|---|---|---|---|
| dew | Dew | Blink | 2026-12-01 | alive | 1 | Users unmeasured. GitHub: 159 stars on 2026-12-22; the repository opened on 7 December 2026. ([source](https://github.com/computer-agent-labs/dew)) |
| yab | Yab | WebKit, Blink since 2026-11 | 2026-09-26 | alive | 1 | Users unmeasured. GitHub: 990 stars on 2026-12-22. ([source](https://github.com/yetanotherbrowser/yab)) |
| strawberry | Strawberry | Blink | 2025-10 | alive | 1 | Unmeasured: the company declined to give user counts in November 2026. The closed beta opened in October 2025 to 10,000 people from the waiting list. ([source](https://thenextweb.com/news/strawberry-ai-browser-1-0-launch)) |

## Swapped on 2026-12-22

Two swaps, so the count stays at 100.

Bark took Radian's place. Both wrap Chromium in an interface written for the Mac, but Radian is a closed beta with no measured users, while Bark has open code (MIT), switches a tab between Chromium and WebKit, and lets agents work in tabs of their own.

| id | Name | Line | Born | Status | Bracket | Evidence |
|---|---|---|---|---|---|---|
| bark | Bark | Blink, WebKit per tab | 2026-12-07 | alive | 1 | Users unmeasured. GitHub: 186 stars on 2026-12-22; the code opened on 9 December 2026. ([source](https://github.com/Makisuo/bark)) |
| erwise | Erwise | libwww | 1992-04-15 | dead | 1 | Users unmeasured; an alpha with no support. ([source](https://www.w3.org/History/19921103-hypertext/hypertext/WWW/Erwise/Status.html)) |

Erwise took Zephium's place: a visitor asked for it on Reddit, it is the first graphical browser for X, and Zephium was one of nine heirs of Arc on the same skin. Its labels and dialogs come from the source code at [FUNET](http://ftp.funet.fi/pub/networking/services/www/erwisE/), its behaviour from [Berners-Lee's review](https://www.w3.org/History/19921103-hypertext/hypertext/Erwise/Review.html). Wikipedia gives April 1994 for the last version 0.1; the source was announced on www-talk in July 1992, so the card names no last year.

## Rejected or deferred

| Candidate | Why |
|---|---|
| Mi Browser (Xiaomi) | 1B+ Play installs ([Play](https://play.google.com/store/apps/details?id=com.mi.globalbrowser)), but I could not verify its engine or first-release date from a primary source. Good candidate once those are found; its 2020 incognito data story is well documented ([Forbes](https://www.forbes.com/sites/thomasbrewster/2020/04/30/exclusive-warning-over-chinese-mobile-giant-xiaomi-recording-millions-of-peoples-private-web-and-phone-use/)). |
| Huawei Browser | Not on Google Play, no public user numbers found. |
| Opera Air | Opera does not report its users separately ([20-F](https://www.sec.gov/Archives/edgar/data/1737450/000173745026000005/opra-20251231.htm)); less distinct than GX and Neon. |
| Thorium (added 2026-12-21) | 7.7k stars ([GitHub](https://github.com/Alex313031/thorium)); performance-tuned Chromium, close to Supermium and ungoogled-chromium, which are more distinct. |
| Zephium (swapped out 2026-12-22) | 1,411 stars on 2026-12-19 ([GitHub](https://github.com/zephium-browser/Zephium)); a WebKit and WebView2 shell with a canvas for agents, the ninth heir of Arc on the shared skin. |
| Radian (swapped out 2026-12-22) | Closed public beta for 1,000 people from 4 December 2026, users unmeasured ([radian.to](https://radian.to/)); Bark tells the same story of a Mac interface around Chromium with open code and agents. |
| Min | 9.3k stars ([GitHub](https://github.com/minbrowser/min)); Electron shell, low measured use. Next in line if a 26th slot opens. |
| Mercury | 1.5k stars ([GitHub](https://github.com/Alex313031/Mercury)); low measured use, overlaps LibreWolf and Waterfox. |
| GNU IceCat | No usage data found; overlaps LibreWolf. |
| Sidekick, SigmaOS (SigmaOS added 2026-12-21) | No usage data found and current status not verified; skipped rather than guessed. |
| Ecosia browser | 0.03% worldwide on StatCounter ([StatCounter](https://gs.statcounter.com/browser-market-share)); distinctive (tree planting) but smaller than the picks. |
| Sogou Explorer | 0.55% in China on StatCounter ([StatCounter](https://gs.statcounter.com/browser-market-share/all/china)); QQ and 360 already cover the dual-engine Chinese model. |

## Existing ids

Brackets for the 23 existing modern ids are in `existing`. Highlights: Chrome 5 (69.6% worldwide; Google says 3B+ users), Safari 5, Firefox 4 (223M monthly clients, Mozilla), Edge 4, Opera 4 (279M MAU all products), Yandex 4 (104M monthly devices), Brave 4 (133.7M MAU), Samsung 4, Opera Mini 4 (100M+ users), UC 3, Vivaldi 2 (4.6M), Tor 2 (about 3M concurrent daily), everything else 1.

## Open points

- Tor bracket counts concurrent users; distinct monthly users are higher but unmeasured.
- Atom's link to Amigo is `people` (same company); Mail.ru publicly said Atom was unrelated to Amigo.
