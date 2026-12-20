<!--
  Cốc Cốc on Windows 11: Chrome's layout with the things Vietnam needs. A download button appears in
  the address bar when the page has pictures or video, a double click opens the dictionary, toneless
  Vietnamese gets its marks back, ads are blocked, and a video can float over other tabs.
-->
<script lang="ts">
  import "./cr.css";
  import type { Sim } from "$lib/sim.svelte";
  import type { Browser } from "$lib/catalog";
  import { mark } from "$lib/icons.js";
  import Icon from "$lib/Icon.svelte";
  import Viewport from "$sim/Viewport.svelte";
  import { Cr, FONT_WIN, SITES, favOf, siteName, type CrItem, type Fork, type Sugg } from "./kit.svelte";
  import { BASE_PAGES } from "./forks";
  import { lookup, tonesFor, WORDS, type Word } from "./ccwords";
  import CrWindow from "./CrWindow.svelte";
  import CrPhone from "./CrPhone.svelte";
  import CrFeed from "./CrFeed.svelte";
  import CrSide from "./CrSide.svelte";
  import CrShield from "./CrShield.svelte";
  import CcPlayer, { Player, CLIPS, clock } from "./CcPlayer.svelte";
  import CrScene from "./CrScene.svelte";

  let { sim, b, compact }: { sim: Sim; b: Browser; compact: boolean } = $props();
  // svelte-ignore state_referenced_locally
  sim.start = "newtab";
  const cfg: Fork = { scheme: "coccoc", product: "Cốc Cốc", short: "Cốc Cốc", translate: true, pages: [...BASE_PAGES, "tv"], own: { tv: { n: ["ТВ Льдина", "Floe TV"], icon: "television" } }, shortcuts: SITES.map((s) => ({ title: "", url: s.url })) };
  // svelte-ignore state_referenced_locally
  const cr = new Cr(sim, cfg);
  const t = (ru: string, en: string) => cr.t(ru, en);
  const pageOk = $derived(!!sim.page && sim.url !== "newtab" && !cr.page);

  // ---------- video ----------
  const player = new Player();
  $effect(() => { let last = performance.now(); const id = setInterval(() => { const n = performance.now(); player.tick((n - last) / 1000); last = n; }, 200); return () => clearInterval(id); });
  const onTv = $derived(cr.page === "tv");
  const floating = $derived(player.pip && !onTv);

  // ---------- the media downloader ----------
  interface Media { name: string; size: string; kind: "video" | "html"; src?: string; tag: string }
  const media = $derived.by((): Media[] => {
    if (onTv) { const c = player.clip; return [["1080p", 2.1], ["720p", 1.1], ["480p", 0.55], ["MP3", 0.12]].map(([q, k]) => ({ name: q === "MP3" ? `${cr.tt(c.n)}.mp3` : `${cr.tt(c.n)} ${q}.mp4`, size: `${(c.len * (k as number)).toFixed(1)} MB`, kind: "video", tag: String(q) })); }
    if (!pageOk || !sim.page) return [];
    const seen = new Set<string>();
    return [...new DOMParser().parseFromString(sim.page.html, "text/html").querySelectorAll("img")].filter((i) => !seen.has(i.src) && seen.add(i.src)).map((i, k) => ({ name: `${sim.url.split(/[/?]/)[0]}_${k + 1}.svg`, size: `${Math.max(0.1, i.src.length / 1024).toFixed(1)} KB`, kind: "html", src: i.src, tag: `${i.width}×${i.height}` }));
  });
  let jobs = $state<{ name: string; parts: number[] }[]>([]);
  let timer: ReturnType<typeof setInterval> | undefined;
  $effect(() => () => clearInterval(timer));
  /** Coc Coc pulls a file in eight parts at once. */
  function grab(m: Media) {
    if (jobs.some((j) => j.name === m.name)) return;
    jobs.push({ name: m.name, parts: Array(8).fill(0) });
    const url = sim.url;
    clearInterval(timer);
    timer = setInterval(() => {
      for (const j of jobs) j.parts = j.parts.map((x) => Math.min(1, x + 0.06 + Math.random() * 0.2));
      const ready = jobs.filter((j) => j.parts.every((x) => x >= 1));
      for (const j of ready) {
        const it = j.name === m.name ? m : null;
        if (it?.src) { const a = document.createElement("a"); a.href = it.src; a.download = it.name; a.click(); }
        cr.addDownload({ name: j.name, url: url, size: it?.size ?? "", kind: it?.kind ?? "video" });
      }
      if (ready.length) { jobs = jobs.filter((j) => !ready.includes(j)); cr.flash(t("Файл скачан в восемь потоков", "Downloaded in eight parallel parts")); }
      if (!jobs.length) clearInterval(timer);
    }, 120);
  }

  // ---------- the dictionary ----------
  let card = $state<{ w: Word | null; raw: string; x: number; y: number } | null>(null);
  let saved = $state<string[]>(cr.sim.getState<string[]>("cc.words", ["floe", "browser"]));
  let dq = $state("");
  let saying = $state("");
  const found = $derived(dq.trim() ? WORDS.filter((w) => [w.en, w.vi, w.ru].some((s) => s.toLowerCase().includes(dq.trim().toLowerCase()))).slice(0, 12) : saved.map((s) => WORDS.find((w) => w.en === s)).filter((w): w is Word => !!w));
  function pick(e: MouseEvent) {
    const raw = getSelection()?.toString().trim() ?? "";
    if (!raw || /\s/.test(raw) || raw.length > 28) return;
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    card = { w: lookup(raw), raw, x: Math.min(e.clientX - r.left, r.width - 290), y: Math.min(e.clientY - r.top + 14, r.height - 190) };
  }
  function say(w: string) {
    saying = w;
    try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(w); u.lang = "en-GB"; speechSynthesis.speak(u); } catch { /* no voices */ }
    setTimeout(() => (saying = ""), 900);
  }
  function keep(w: string) { saved = saved.includes(w) ? saved.filter((x) => x !== w) : [w, ...saved]; sim.setState("cc.words", $state.snapshot(saved)); }
  let lastUrl = "";
  $effect(() => { if (sim.url !== lastUrl) { lastUrl = sim.url; card = null; } });

  // ---------- tone marks ----------
  const tones = (q: string): Sugg[] => tonesFor(q).map((x) => ({ kind: "fix", text: x.toned, sub: t(`${x.ru}, тоны расставлены`, `${x.en}, tone marks added`), go: x.go }));
  let q = $state("");
  const fixes = $derived(tonesFor(q));

  const menu = (): CrItem[] => cr.appMenu({ extra: [{ sep: true }, { label: t("Словарь", "Dictionary"), icon: "book-open-text", act: () => (cr.panel = "dict") }, { label: t("ТВ Льдина", "Floe TV"), icon: "television", act: () => cr.open("tv") }, { label: t("Файлы на этой странице", "Media on this page"), icon: "download-simple", disabled: !media.length, act: () => (cr.pop = "media") }] });
  const RAIL = $derived<[string, string, string][]>([["bookmarks", "bookmark-simple", t("Закладки", "Bookmarks")], ["history", "clock-counter-clockwise", t("История", "History")], ["reading", "book-open", t("Список для чтения", "Reading list")], ["dict", "translate", t("Словарь", "Dictionary")]]);
</script>

{#snippet word(w: Word)}<div class="wd"><b>{w.en}</b><i>/{w.ipa}/</i><button onclick={() => say(w.en)} class:say={saying === w.en} aria-label={t(`Послушать: ${w.en}`, `Listen to ${w.en}`)}><Icon name="speaker-high" size="16px" /></button><button class:on={saved.includes(w.en)} onclick={() => keep(w.en)} aria-pressed={saved.includes(w.en)} aria-label={t(`В словарик: ${w.en}`, `Save ${w.en}`)}><Icon name="star" size="16px" /></button></div><p><small>VI</small>{w.vi}</p><p><small>RU</small>{w.ru}</p>{/snippet}
{#snippet mediaPop()}
  <div class="mp" data-popkeep role="dialog" aria-label={t("Скачать файлы", "Download media")}>
    <b>{onTv ? t("Скачать видео", "Download video") : t(`Картинки на странице: ${media.length}`, `Pictures on this page: ${media.length}`)}</b>
    {#each media as m (m.name)}{@const j = jobs.find((x) => x.name === m.name)}
      <div class="mi">{#if m.src}<img src={m.src} alt="" />{:else}<i><Icon name={m.tag === "MP3" ? "music-notes" : "video-camera"} size="18px" /></i>{/if}<span><b>{m.name}</b>{#if j}<em>{#each j.parts as x, i (i)}<u style:--p="{x * 100}%"></u>{/each}</em>{:else}<small>{m.tag} · {m.size}</small>{/if}</span><button disabled={!!j} onclick={() => grab(m)} aria-label={t(`Скачать ${m.tag}`, `Download ${m.tag}`)}><Icon name="download-simple" size="18px" /></button></div>
    {/each}
    <button class="all" onclick={() => cr.open("downloads")}>{t("Все загрузки", "All downloads")}</button>
  </div>
{/snippet}
{#snippet dict()}
  <aside class="side dict" aria-label={t("Словарь", "Dictionary")}><header><Icon name="translate" size="18px" /><b>{t("Словарь", "Dictionary")}</b><button onclick={() => (cr.panel = null)} aria-label={t("Закрыть словарь", "Close dictionary")}><Icon name="x" size="18px" /></button></header>
    <label><Icon name="magnifying-glass" size="16px" /><input bind:value={dq} placeholder={t("Слово по-английски, вьетнамски, русски", "A word in English, Vietnamese, Russian")} aria-label={t("Найти слово", "Look up a word")} /></label>
    <div class="ws"><h4>{dq.trim() ? t("Найдено", "Found") : t("Мои слова", "My words")}</h4>{#each found as w (w.en)}<div class="wc">{@render word(w)}</div>{:else}<p class="em">{dq.trim() ? t("Такого слова нет в словаре.", "That word is not in the dictionary.") : t("Дважды щёлкните слово на странице и нажмите звёздочку.", "Double-click a word on a page and press the star.")}</p>{/each}</div></aside>
{/snippet}

{#snippet view()}
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div class="vw" ondblclick={pick} onpointerdown={(e) => { if (card && !(e.target as Element).closest(".card")) card = null; }}><Viewport {sim} />
    {#if card}<div class="card" style:left="{Math.max(8, card.x)}px" style:top="{card.y}px" role="dialog" aria-label={t("Словарь", "Dictionary")}>{#if card.w}{@render word(card.w)}{:else}<div class="wd"><b>{card.raw}</b></div><p>{t("Этого слова нет в словаре.", "This word is not in the dictionary.")}</p><button class="all" onclick={() => { const r = card!.raw; card = null; sim.go("search.ice/?q=" + encodeURIComponent(r)); }}>{t("Искать в сети", "Search the web")}</button>{/if}</div>{/if}
  </div>
{/snippet}
{#snippet skinPage(id: string)}{#if id === "tv"}
  <div class="tv"><div class="tin"><CcPlayer {cr} p={player} /><h1>{cr.tt(player.clip.n)}</h1><p>{t("Короткие фильмы о жизни на льдине. Скачать ролик: зелёная кнопка в адресной строке.", "Short films about life on the floe. To save a clip, use the green button in the address bar.")}</p>
    <div class="clips">{#each CLIPS as c (c.id)}<button class:on={player.clip.id === c.id} onclick={() => player.open(c)}><span><CrScene id={c.scene} still /><small>{clock(c.len)}</small></span>{cr.tt(c.n)}</button>{/each}</div></div></div>
{/if}{/snippet}

{#snippet ntp()}
  <div class="cn">
    <div class="hd"><span class="lg">{@html mark(b)}</span><b>Cốc Cốc</b></div>
    <form onsubmit={(e) => { e.preventDefault(); const s = q.trim(); if (!s) return; const f = fixes.find((x) => x.plain === s.toLowerCase()); q = ""; if (f) sim.go(f.go); else cr.navigate(s); }}><Icon name="magnifying-glass" size="20px" /><input bind:value={q} placeholder={t("Поиск или адрес", "Search or type an address")} aria-label={t("Поиск", "Search")} spellcheck="false" autocomplete="off" /><button aria-label={t("Искать", "Search")}><Icon name="arrow-right" size="20px" /></button></form>
    <div class="fx">{#if fixes.length}<span>{t("Расставить тоны:", "Add tone marks:")}</span>{#each fixes as f (f.plain)}<button onclick={() => (q = f.toned)}><b>{f.toned}</b><small>{cr.ru ? f.ru : f.en}</small></button>{/each}{:else}<span>{t("Пишите по-вьетнамски без значков:", "Type Vietnamese without marks:")}</span>{#each ["trinh duyet", "tin tuc", "chim canh cut"] as p (p)}<button onclick={() => (q = p)}>{p}</button>{/each}{/if}</div>
    <div class="ti">{#each cr.shortcuts as s, i (s.url + i)}{@const f = favOf(s.url, cr.ru)}<button onclick={() => sim.go(s.url)}><i style:background={f?.bg ?? "#00b14f"}>{f?.ch ?? "•"}</i>{s.title || siteName(s.url, cr.ru)}</button>{/each}<button onclick={() => cr.open("tv")}><i style:background="#00b14f"><Icon name="television" size="22px" /></i>{t("ТВ Льдина", "Floe TV")}</button></div>
    <div class="fd"><CrFeed {cr} variant="list" title={t("Новости", "News")} step={6} /></div>
  </div>
{/snippet}

<div class="co" class:dark={cr.dark} style:--cr-font={FONT_WIN}>
  {#if compact}
    <CrPhone {cr} bottom {ntp} {view} {skinPage} skinPages={["tv"]} omniExtra={tones} placeholder={t("Поиск или адрес", "Search or address")}>
      {#snippet barExtra()}{#if media.length}<button class="mb" data-popkeep onclick={() => cr.toggle("media")} aria-label={t("Скачать файлы", "Download media")}><Icon name="download-simple" size="22px" /></button>{/if}<button class="mb" onclick={() => (cr.panel = cr.panel === "dict" ? null : "dict")} aria-label={t("Словарь", "Dictionary")}><Icon name="translate" size="22px" /></button>{/snippet}
      {#snippet over()}{#if cr.pop === "media" && media.length}<div class="mph">{@render mediaPop()}</div>{/if}{#if cr.panel === "dict"}<div class="full">{@render dict()}</div>{/if}{#if floating}<CcPlayer {cr} p={player} mini onback={() => { player.pip = false; cr.open("tv"); }} />{/if}{/snippet}
    </CrPhone>
  {:else}
    <CrWindow {cr} frame="win11" {menu} tabSearch="left" {ntp} {view} {skinPage} skinPages={["tv"]} omniExtra={tones} sideCustomize={false} os="Windows 11" aboutNote={t("Название значит «тук-тук»", "The name means “knock knock”")} placeholder={t("Поиск Cốc Cốc или адрес", "Search Cốc Cốc or type a URL")}>
      {#snippet omniTail()}{#if media.length}<div class="pw"><button class="dlb" data-popkeep onclick={() => cr.toggle("media")} aria-label={t("Скачать файлы", "Download media")} title={onTv ? t("Скачать видео", "Download video") : t("Скачать картинки", "Download pictures")}><Icon name="download-simple" size="16px" />{onTv ? t("Скачать", "Download") : media.length}</button>{#if cr.pop === "media"}{@render mediaPop()}{/if}</div>{/if}{/snippet}
      {#snippet toolTail()}<CrShield {cr} name={t("Блокировщик рекламы", "Ad blocker")} />{/snippet}
      {#snippet right()}<nav class="rail" aria-label={t("Боковая панель", "Sidebar")}>{#each RAIL as [id, icon, label] (id)}<button class:on={cr.panel === id} onclick={() => (cr.panel = cr.panel === id ? null : id)} aria-label={label} title={label}><Icon name={icon} size="20px" /></button>{/each}<button class:on={onTv} onclick={() => cr.open("tv")} disabled={onTv} aria-label={t("ТВ Льдина", "Floe TV")} title={t("ТВ Льдина", "Floe TV")}><Icon name="television" size="20px" /></button><span></span><button onclick={() => cr.open("settings")} aria-label={t("Настройки", "Settings")} title={t("Настройки", "Settings")}><Icon name="gear-six" size="20px" /></button></nav>{/snippet}
      {#snippet sideOverride()}{#if cr.panel === "dict"}{@render dict()}{:else}<CrSide {cr} customize={false} />{/if}{/snippet}
      {#snippet over()}{#if floating}<CcPlayer {cr} p={player} mini onback={() => { player.pip = false; cr.open("tv"); }} />{/if}{/snippet}
    </CrWindow>
  {/if}
</div>

<style>
  .co { position: relative; width: 100%; height: 100%;
    --cr-frame: #d5efe0; --cr-frame-ink: #1c3527; --cr-tool: #fff; --cr-ink: #202124; --cr-icon: #4a5b51; --cr-muted: #6b7a71; --cr-omni: #f1f3f4; --cr-omni-hover: #e8ecea; --cr-omni-focus: #fff; --cr-accent: #00a047; --cr-on-accent: #fff; --cr-sep: #a6cfb7; --cr-sep-soft: #e2e8e4; --cr-hover: rgba(0, 80, 35, .08); --cr-hover-strong: rgba(0, 80, 35, .15); --cr-tab-hover: rgba(255, 255, 255, .55); --cr-frame-hover: rgba(0, 80, 35, .1); --cr-menu-bg: #fff; --cr-menu-ink: #202124; --cr-menu-hi: rgba(0, 160, 71, .09); --cr-menu-sep: #e8ece9; --cr-menu-muted: #6b7a71; --cr-menu-shadow: 0 6px 26px rgba(0, 50, 20, .24), 0 0 0 1px rgba(0, 50, 20, .06); --cr-chip: rgba(0, 80, 35, .07);
    --ip-bg: #f6faf7; --ip-card: #fff; --ip-ink: #202124; --ip-muted: #6b7a71; --ip-line: #e8ece9; --ip-field: #e6efe9; --ip-accent: #00913f; --ip-nav-hi: #cdf0db; --ip-nav-ink: #00572a; --feed-on: #00a047; }
  .co.dark { --cr-frame: #14251b; --cr-frame-ink: #dcebe2; --cr-tool: #26302a; --cr-ink: #e8eeea; --cr-icon: #b9c8bf; --cr-muted: #93a399; --cr-omni: #1a211d; --cr-omni-hover: #1f2823; --cr-omni-focus: #161c18; --cr-accent: #3ddc84; --cr-on-accent: #06301a; --cr-sep: #486454; --cr-sep-soft: #38443d; --cr-hover: rgba(255, 255, 255, .08); --cr-hover-strong: rgba(255, 255, 255, .15); --cr-tab-hover: rgba(255, 255, 255, .07); --cr-frame-hover: rgba(255, 255, 255, .1); --cr-cap-hover: rgba(255, 255, 255, .1); --cr-menu-bg: #2b362f; --cr-menu-ink: #e8eeea; --cr-menu-hi: rgba(61, 220, 132, .14); --cr-menu-sep: #3d4a43; --cr-menu-muted: #93a399; --cr-menu-shadow: 0 6px 26px rgba(0, 0, 0, .6), 0 0 0 1px rgba(255, 255, 255, .06); --cr-chip: rgba(255, 255, 255, .08);
    --cr-status-bg: #2b362f; --cr-status-ink: #e8eeea; --ip-bg: #1a211d; --ip-card: #26302a; --ip-ink: #e8eeea; --ip-muted: #93a399; --ip-line: #38443d; --ip-field: #2c3831; --ip-accent: #3ddc84; --ip-on-accent: #06301a; --ip-nav-hi: #1b4a30; --ip-nav-ink: #c9f7dc; --ip-hover: rgba(255, 255, 255, .06); --ip-tg-off: transparent; --ip-tg-ring: #93a399; --cr-page-bg: #1a211d; --cr-note-bg: #e8eeea; --cr-note-ink: #1a211d; }
  .co :global(.mid > .rail) { order: 5; } .co :global(.mid > .side) { order: 4; }
  .rail { width: 46px; flex: none; display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 8px 0; background: var(--cr-tool); border-left: 1px solid var(--cr-sep-soft); } .rail span { flex: 1; } .rail button { width: 36px; height: 36px; padding: 0; border: 0; border-radius: 10px; display: grid; place-items: center; background: transparent; color: var(--cr-icon); cursor: default; } .rail button:hover:not(:disabled) { background: var(--cr-hover); } .rail .on { background: color-mix(in srgb, var(--cr-accent) 18%, transparent); color: var(--cr-accent); }
  .pw { position: relative; display: flex; } .dlb { display: flex; align-items: center; gap: 5px; height: 26px; padding: 0 10px 0 7px; border: 0; border-radius: 13px; background: var(--cr-accent); color: var(--cr-on-accent); font: 600 12px/1 var(--cr-font); cursor: default; } .dlb:hover { filter: brightness(1.08); }
  .mp { position: absolute; z-index: 66; right: 0; top: calc(100% + 8px); width: 350px; padding: 14px 0 8px; border-radius: 12px; background: var(--cr-menu-bg); color: var(--cr-menu-ink); box-shadow: var(--cr-menu-shadow); font: 13px/1.35 var(--cr-font); } .mp > b { display: block; padding: 0 18px 8px; font-size: 15px; }
  .mi { display: flex; align-items: center; gap: 12px; min-height: 52px; padding: 2px 10px 2px 18px; } .mi:hover { background: var(--cr-menu-hi); } .mi img, .mi > i { width: 40px; height: 34px; object-fit: contain; border-radius: 6px; background: var(--cr-omni); display: grid; place-items: center; color: var(--cr-accent); flex: none; } .mi span { flex: 1; min-width: 0; display: grid; gap: 3px; } .mi span b { font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .mi small { color: var(--cr-muted); } .mi em { display: grid; grid-template-columns: repeat(8, 1fr); gap: 2px; } .mi u { height: 6px; border-radius: 2px; background: linear-gradient(var(--cr-accent), var(--cr-accent)) 0 0 / var(--p) 100% no-repeat var(--cr-sep-soft); }
  .mi button, .wd button, .dict header button { width: 34px; height: 34px; padding: 0; border: 0; border-radius: 50%; display: grid; place-items: center; background: transparent; color: var(--cr-accent); cursor: default; flex: none; } .mi button:hover:not(:disabled), .wd button:hover, .dict header button:hover { background: var(--cr-hover-strong); } .mi button:disabled { opacity: .4; }
  .all { display: block; width: calc(100% - 24px); min-height: 34px; margin: 6px 12px 4px; border: 0; border-radius: 10px; background: var(--cr-hover); color: inherit; font: inherit; cursor: default; } .all:hover { background: var(--cr-hover-strong); }
  .vw { position: absolute; inset: 0; } .card { position: absolute; z-index: 20; width: 280px; padding: 10px 10px 12px 16px; box-sizing: border-box; border-radius: 14px; background: var(--cr-menu-bg); color: var(--cr-menu-ink); box-shadow: var(--cr-menu-shadow); border-top: 3px solid var(--cr-accent); font: 14px/1.4 var(--cr-font); } .card .all { width: 100%; margin: 8px 0 0; }
  .wd { display: flex; align-items: center; gap: 8px; } .wd b { font-size: 18px; } .wd i { flex: 1; color: var(--cr-muted); font-style: normal; } .wd button { width: 30px; height: 30px; color: var(--cr-icon); } .wd .on { color: #f5a400; } .wd .say { color: var(--cr-accent); transform: scale(1.15); } .card p, .wc p { margin: 2px 0; } .card small, .wc small { display: inline-block; width: 26px; color: var(--cr-muted); font-size: 11px; }
  .dict { width: 310px; flex: none; display: flex; flex-direction: column; min-height: 0; background: var(--cr-tool); color: var(--cr-ink); border-left: 1px solid var(--cr-sep-soft); font: 14px/1.4 var(--cr-font); } .dict header { display: flex; align-items: center; gap: 8px; height: 48px; padding: 0 8px 0 16px; } .dict header b { flex: 1; font-weight: 600; } .dict header button { color: var(--cr-icon); } .dict label { display: flex; align-items: center; gap: 8px; height: 38px; margin: 0 12px; padding: 0 12px; border-radius: 19px; background: var(--cr-omni); color: var(--cr-muted); } .dict input { flex: 1; min-width: 0; border: 0; outline: 0; background: transparent; color: var(--cr-ink); font: inherit; font-size: 13px; }
  .ws { flex: 1; min-height: 0; overflow: auto; padding: 4px 12px 16px; } .ws h4 { margin: 12px 4px 6px; font: 600 12px/1 var(--cr-font); color: var(--cr-muted); } .wc { padding: 8px 8px 10px 14px; margin-bottom: 8px; border-radius: 12px; background: var(--cr-omni); } .em { color: var(--cr-muted); padding: 10px 4px; }
  .tv { position: absolute; inset: 0; overflow: auto; background: var(--ip-bg); color: var(--cr-ink); font: 14px/1.45 var(--cr-font); } .tin { width: min(900px, 100%); margin: 0 auto; padding: 24px 20px 40px; box-sizing: border-box; } .tin h1 { margin: 16px 0 4px; font: 600 22px/1.2 var(--cr-font); } .tin p { margin: 0 0 18px; color: var(--cr-muted); } .clips { display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px; } .clips button { display: grid; gap: 8px; padding: 0; border: 0; background: transparent; color: inherit; font: 500 14px/1.3 var(--cr-font); text-align: left; cursor: pointer; } .clips span { position: relative; aspect-ratio: 16 / 9; border-radius: 12px; overflow: hidden; } .clips .on span { box-shadow: 0 0 0 3px var(--cr-accent); } .clips small { position: absolute; right: 6px; bottom: 6px; padding: 2px 6px; border-radius: 5px; background: rgba(0, 0, 0, .7); color: #fff; }
  .cn { position: absolute; inset: 0; overflow: auto; padding: 50px 20px 40px; box-sizing: border-box; background: linear-gradient(color-mix(in srgb, #00b14f 13%, var(--ip-bg)), var(--ip-bg) 320px); color: var(--cr-ink); font: 14px/1.35 var(--cr-font); container-type: inline-size; } .hd { display: flex; align-items: center; justify-content: center; gap: 14px; margin-bottom: 22px; } .hd b { font: 700 38px/1 "CR Noto", var(--cr-font); letter-spacing: -.03em; color: #00a047; } .dark .hd b { color: #3ddc84; } .lg :global(.mk) { --s: 48px; box-shadow: none; }
  .cn form { display: flex; align-items: center; gap: 12px; width: min(640px, 100%); height: 52px; margin: 0 auto; padding: 0 6px 0 20px; box-sizing: border-box; border-radius: 26px; background: var(--ip-card); color: var(--cr-muted); box-shadow: 0 0 0 1px var(--cr-sep-soft), 0 6px 24px rgba(0, 80, 35, .12); } .cn form:focus-within { box-shadow: 0 0 0 2px var(--cr-accent); } .cn form input { flex: 1; min-width: 0; border: 0; outline: 0; background: transparent; color: var(--cr-ink); font: inherit; font-size: 16px; } .cn form button { width: 42px; height: 42px; padding: 0; border: 0; border-radius: 50%; background: var(--cr-accent); color: var(--cr-on-accent); display: grid; place-items: center; cursor: default; flex: none; }
  .fx { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 8px; min-height: 34px; margin: 14px 0 22px; color: var(--cr-muted); } .fx button { display: flex; gap: 6px; align-items: center; min-height: 30px; padding: 0 12px; border: 0; border-radius: 15px; background: var(--ip-card); color: var(--cr-ink); font: 13px/1 "CR Noto", var(--cr-font); box-shadow: 0 0 0 1px var(--cr-sep-soft); cursor: default; } .fx button:hover { box-shadow: 0 0 0 1.5px var(--cr-accent); } .fx small { color: var(--cr-muted); }
  .ti { display: flex; flex-wrap: wrap; justify-content: center; gap: 4px; margin-bottom: 34px; } .ti button { width: 108px; display: grid; justify-items: center; gap: 10px; padding: 14px 4px; border: 0; border-radius: 14px; background: transparent; color: inherit; font: 13px/1.2 var(--cr-font); cursor: pointer; } .ti button:hover { background: var(--cr-hover); } .ti i { width: 50px; height: 50px; border-radius: 50%; display: grid; place-items: center; color: #fff; font: 700 20px/1 var(--cr-font); box-shadow: 0 3px 10px rgba(0, 0, 0, .16); }
  .fd { --feed-w: 820px; --feed-card: var(--ip-card); --feed-r: 14px; }
  .mb { width: 42px; height: 44px; padding: 0; border: 0; border-radius: 12px; display: grid; place-items: center; background: transparent; color: var(--cr-accent); flex: none; } .mph .mp { top: auto; bottom: 8px; left: 8px; right: 8px; width: auto; } .full { position: absolute; inset: 0; z-index: 26; display: flex; } .full .dict { width: 100%; border: 0; }
  @container (max-width: 560px) { .ti button { width: 82px; font-size: 12px; } .hd b { font-size: 30px; } .clips { gap: 8px; } }
  @media (pointer: coarse) { .fx button { min-height: 40px; } .mi button, .wd button { width: 40px; height: 40px; } }
</style>
