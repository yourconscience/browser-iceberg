# Mobile catalogue notes (as of 2026-12-19)

Data: `research/mobile.json`. Same brackets as the desktop catalogue: 5 >500M, 4 50-500M, 3 5-50M, 2 0.5-5M, 1 <0.5M or unmeasured.

## How popularity was measured

- StatCounter mobile browser share, worldwide, monthly from January 2009 to November 2026, taken from the CSV export of [this chart](https://gs.statcounter.com/browser-market-share/mobile/worldwide/#monthly-200901-202611). It is a share of page views, not of people.
- User proxy for living browsers: mobile share x 60.92% (mobile part of all page views in November 2026, [StatCounter](https://gs.statcounter.com/platform-market-share/desktop-mobile-tablet/worldwide/#monthly-200901-202611)) x 6.0 billion people online (the ITU figure already used by the desktop catalogue).
- Dead browsers use the peak and say so. Shipments, licenses and installs are labelled as such. Where only shipments exist, the bracket sits one step below them: billions shipped give 4, about 100 million gives 3. These brackets are estimates.
- Play install counts were read from the store pages on 2026-12-19, App Store versions and dates from the iTunes lookup API.

| Browser | StatCounter peak, mobile | November 2026 |
|---|---|---|
| Chrome (Android and iPhone) | 71.27%, 2026-11 | 71.27% |
| Safari | 41.91%, 2009-04 | 21.25% |
| Android Browser | 31.54%, 2013-02 | 0.04% |
| Opera (Mini and Mobile together) | 26.92%, 2009-10 | 1.76% |
| Nokia (S60 and Series 40 together) | 20.84%, 2009-10 | 0 |
| UC Browser | 20.49%, 2016-05 | 0.94% |
| BlackBerry | 19.05%, 2010-11 | 0 |
| Samsung Internet | 7.43%, 2019-01 | 3.03% |
| NetFront | 4.05%, 2011-08 | 0 |
| Openwave (UP.Browser) | 2.61%, 2009-01 (first month of data) | 0 |
| IEMobile | 2.4%, 2014-07 | 0 |
| KaiOS | 1.13%, 2018-12 | 0.01% |
| Firefox | 0.82%, 2018-01 | 0.6% |
| Edge | 0.61%, 2026-05 | 0.38% |
| Brave | 0.52%, 2026-03 | 0.02% |
| Yandex Browser | 0.3%, 2025-10 | 0.21% (22.71% in Russia) |
| Puffin | 0.26%, 2020-07 | 0.01% |

## Decisions

- **Two Safari stations.** `safari-2007` is only the first version (June 2007 to iPhone OS 2 on 11 July 2008). `safari-ios` is the whole line since 2007, so both start in 2007 and are joined by a `successor` link.
- **Pocket Internet Explorer** sits on the Trident line as in T, but sources say it was written from scratch and shares no code with the desktop one, so the link to `ie` is `people` and `engineName` says it plainly. `died` 2010 is the arrival of Windows Phone 7, not a documented shutdown date.
- **UP.Browser** `died` 2008-06 is the sale of Openwave's phone software business to Purple Labs. The product went on as the Myriad browser. One blog ([parentnode](https://parentnode.dk/blog/the-openwave-myriad-browser)) says version 9 moved to WebKit but gives no year, so there is no WebKit transfer in `engines`.
- **NetFront** start date conflicts: ACCESS's own history says February 1996, older press releases and Wikipedia say 1995. I used the company history. Transfers: WebKit (NX, June 2011), Blink (BE, September 2014). NetFront has no parents, because a link from Chrome would point backwards in time.
- **BlackBerry** `born` is the announcement of the 5810 with the "BlackBerry browser" (4 March 2002). Older RIM devices used a third-party browser. Transfer to WebKit: BlackBerry 6, August 2010.
- **Opera Mobile** ends at the move to Chromium. The Blink part of the story is `opera-android`, so `opera-mobile` has only the Presto line. Versions before 7 used Elektra, which the catalogue keeps on the same line.
- **Dolphin** never had a main engine of its own. Its transfer to Blink in 2013 is the Android 4.4 system WebView, so it depends on the Android version of the phone.
- **Firefox for Android** never changed engines: Gecko all along, GeckoView since 2020. No `engines` list.
- **Opera for Android** 14 was Chromium with WebKit for a few weeks before Blink. It is placed on the Blink line from 2013, like Chrome.
- **Arc Search** is set in January 2024, not 2026: Browse for Me, the reason to show it, was switched off on 2026-11-23. Android version leaves Google Play on 2026-12-22, the iPhone app stays as a plain browser. Status `sunset`.
- **Chrome** toolbars are in the middle of a redesign on both platforms. `ui.layout` describes the new and the old variant; Android has an official switch, the iPhone only a flag.
- **Kiwi to Edge**: the author said Kiwi's extension code went into Edge Canary, hence the `code` link ([Neowin](https://www.neowin.net/news/kiwi-browser-takes-final-breath-but-at-least-some-of-it-will-live-on-in-microsoft-edge/)).

## Engine lines

| Line | Years | Why |
|---|---|---|
| wap | 1996-2008 | first commercial UP.Browser (HDML), June 1996; Openwave sold the business in June 2008. WML pages lived longer. |
| netfront | 1996-2011 | own engine until NetFront Browser NX on WebKit |
| own-mobile | 2002-2010 | RIM's engine from the 5810 to BlackBerry 6 |

No parents: I found no source for a descent from another engine.

## Doubts

- Palettes are approximations, not pixel measurements.
- Not checked against a live screenshot: order of the bottom buttons in Opera, Edge 159 and Brave 1.101, default toolbar position of Firefox 162, softkey labels of KaiOS and phone NetFront, Puffin 4.0 icon positions (one review of December 2014). Each `ui.layout` says so.
- The iPhone OS 1 detail that the page title stood above the address, and the plugin placeholder icon, come from general knowledge and not from a quoted review.
- Brave: its own 133.7M monthly users and StatCounter's 0.02% cannot both describe the same thing. The bracket follows the vendor, and the phone share of that number is not published. The same goes for Yandex (104M devices of all kinds).
- Chrome on iPhone: no official count. The bracket rests on one July 2024 report by The Information, read through Forbes and Windows Central, which retell it differently (30% of searches against 30% of users).
- DuckDuckGo does not count users. Bracket 3 is an estimate.
- KaiOS: 100M+ phones shipped, but the page views suggest far fewer people browsing, so 3 and not 4.
- The desktop text about Kiwi says Yandex Browser got Chrome extensions on Android in 2018. Yandex's own post shows them in the alpha in [September 2016](https://habr.com/ru/companies/yandex/articles/309014/).
- Edge on Android and extensions: sources disagree on what stable builds allow, so no claim is made.

## Added on 2026-12-21 (2)

| id | Name | Line | Born | Status | Bracket | Evidence |
|---|---|---|---|---|---|---|
| skyfire | Skyfire | cloud (server renders) | 2008-09-24 | dead 2014 | 2 | Peak users unmeasured. Skyfire said the 1.x beta had more than a million users (May 2009) and the Android browser more than a million downloads in its first months (November 2010); the iPhone app sold well over 300,000 copies in its first weekend (November 2010). Opera said Skyfire's consumer apps had more than 20 million downloads in total (February 2013). Downloads are not users, so the bracket sits one step below them. ([source](https://techcrunch.com/2008/09/24/skyfire-mobile-browser-now-open-to-everybody/)) |
| coast | Opera Coast | WebKit | 2013-09-09 | dead 2017-07 | 1 | Users unmeasured: Opera named Coast's top ten countries (Russia and the US first) in its Q1 2014 report but gave no counts. ([source](https://press.opera.com/2013/09/09/coast-by-opera-ipad-gets-the-browser-it-deserves/)) |

## Added on 2026-12-22 (1)

| id | Name | Line | Born | Status | Bracket | Evidence |
|---|---|---|---|---|---|---|
| lens | Lens | WebKit | 2026-10-26 | alive | 1 | Users unmeasured. US App Store: 4.9 stars from 265 ratings (December 2026). ([source](https://apps.apple.com/us/app/lens-simple-private-browser/id6817076945)) |

## More candidates

| Candidate | Measured popularity | Doubt |
|---|---|---|
| Huawei Browser | 330M monthly users, Huawei, September 2020 ([Huxiu](https://www.huxiu.com/moment/118849.html)); 200M a year earlier ([Al Bawaba](https://www.albawaba.com/business/pr/rethinking-digital-lifestyle-huawei-mobile-services-huawei-mate-30-series-1311807)) | no newer number, not on Google Play, engine not verified |
| Quark | about 159M monthly users, June 2026 ([Marketing to China, citing AICPB](https://marketingtochina.com/top-5-chinese-search-engines/)) | launched by the UC Browser team in 2016, now sold as an AI app rather than a browser |
| Phoenix | over 140M average monthly users in 2025 ([Transsion draft prospectus](https://torrentfreak.com/images/sehk26061801864.pdf)); 1B+ Play installs | described as a content platform; preinstalled on Tecno, Infinix and itel phones is likely but not checked |
| Mi Browser | 1B+ Play installs ([Play](https://play.google.com/store/apps/details?id=com.mi.globalbrowser)); about 105M monthly users is a third-party estimate ([AppGoblin](https://www.appgoblin.info/apps/com.mi.globalbrowser)) | no vendor count, engine not verified |

My pick if one slot opens: Phoenix. It has the freshest number from a filing and shows a part of the world the map otherwise misses. Via has 10M+ installs and no user count, so it stays out. QQ Browser is bigger than all of them but already stands on the desktop map.
