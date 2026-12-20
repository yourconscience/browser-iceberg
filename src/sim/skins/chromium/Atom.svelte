<!--
  Atom on Windows 11 in 2024: Mail.ru's second browser. A smart address line that answers by itself,
  a security panel with real switches for the open site, incognito tabs inside the normal window,
  quick panels for VK, Odnoklassniki and Mail, the Marusya assistant, and a start page with visual
  bookmarks, the Pulse feed and the notice that the browser gets no more updates.
-->
<script lang="ts">
  import { untrack } from "svelte";
  import "./cr.css";
  import type { Sim, Tab } from "$lib/sim.svelte";
  import type { Browser } from "$lib/catalog";
  import Icon from "$lib/Icon.svelte";
  import { Cr, FONT_WIN, SITES, type CrItem, type Fork, type Sugg } from "./kit.svelte";
  import { BASE_PAGES } from "./forks";
  import { baseSkill } from "./askskills";
  import CrWindow from "./CrWindow.svelte";
  import CrPhone from "./CrPhone.svelte";
  import CrSide from "./CrSide.svelte";
  import CrNtp from "./CrNtp.svelte";
  import CrAsk, { type AskSkill } from "./CrAsk.svelte";
  import CrSocial, { NETS } from "./CrSocial.svelte";
  import AtomStart from "./AtomStart.svelte";
  import AtomMail from "./AtomMail.svelte";
  import { iceNews } from "../distinct/kit";

  let { sim, b, compact }: { sim: Sim; b: Browser; compact: boolean } = $props();
  // svelte-ignore state_referenced_locally
  sim.start = "newtab";
  const cfg: Fork = { scheme: "atom", product: "Atom", short: "Atom", translate: true, pages: [...BASE_PAGES], shortcuts: [...SITES, { title: "", url: "wiki.ice/tree" }].map((s) => ({ title: "", url: s.url })) };
  // svelte-ignore state_referenced_locally
  const cr = new Cr(sim, cfg);
  const t = (ru: string, en: string) => cr.t(ru, en);
  const pageOk = $derived(!!sim.page && sim.url !== "newtab" && !cr.page);
  const host = $derived(pageOk ? sim.url.split(/[/?]/)[0] : "");

  // ---------- incognito tabs inside the window ----------
  let priv = $state<Record<number, string>>({});
  const isPriv = (x: Tab | undefined) => !!x && x.id in priv;
  const here = $derived(isPriv(sim.tab));
  cr.tabClass = (x) => (isPriv(x) ? "priv" : "");
  function openPriv(url = "newtab") { cr.newTab(url); priv[sim.tab.id] = "[]"; }
  // svelte-ignore state_referenced_locally
  let kept = sim.visits;
  $effect(() => {
    const v = sim.visits, last = v[v.length - 1];
    untrack(() => {
      if (v === kept) return;
      const secret = last && sim.tabs.some((x) => isPriv(x) && cr.tabUrl(x) === last.url) && !sim.tabs.some((x) => !isPriv(x) && cr.tabUrl(x) === last.url);
      if (secret) sim.visits = kept; else kept = v;
    });
  });
  // A closed incognito tab leaves nothing to reopen.
  $effect(() => {
    for (const x of sim.tabs) if (x.id in priv) { const h = JSON.stringify(x.h); untrack(() => { priv[x.id] = h; }); }
    const gone = Object.keys(priv).filter((id) => !sim.tabs.some((x) => x.id === +id));
    if (gone.length) untrack(() => { for (const id of gone) { const h = priv[+id]; sim.closed = sim.closed.filter((c) => JSON.stringify(c.h) !== h); delete priv[+id]; } cr.flash(t("Вкладка инкогнито закрыта, история не сохранена", "Incognito tab closed, nothing was saved")); });
  });

  // ---------- the security panel ----------
  type Perm = { cam: boolean; mic: boolean; geo: boolean; note: boolean; cookies: boolean; img: boolean; js: boolean };
  const DEF: Perm = { cam: false, mic: false, geo: false, note: false, cookies: true, img: true, js: true };
  const PERMS = $derived<[keyof Perm, string, string][]>([["cam", "camera", t("Камера", "Camera")], ["mic", "microphone", t("Микрофон", "Microphone")], ["geo", "map-pin", t("Местоположение", "Location")], ["note", "bell", t("Уведомления", "Notifications")], ["cookies", "database", t("Файлы cookie", "Cookies")], ["img", "image", t("Картинки", "Images")], ["js", "code-simple", "JavaScript"]]);
  const map = $derived<Record<string, Partial<Perm>>>(cr.set.x.perm ?? {});
  const perm = $derived<Perm>({ ...DEF, ...map[host] });
  const devices = $derived(PERMS.filter(([k]) => ["cam", "mic", "geo"].includes(k) && perm[k]));
  let toast = $state<{ host: string; title: string; go: string } | null>(null);
  let tt: ReturnType<typeof setTimeout> | undefined;
  $effect(() => () => clearTimeout(tt));
  function flip(k: keyof Perm) {
    const h = host, v = !perm[k];
    cr.saveX("perm", { ...map, [h]: { ...map[h], [k]: v } });
    if (k === "img" || k === "js") sim.reload();
    if (k === "cookies") cr.flash(v ? t(`${h} снова может хранить cookie`, `${h} can store cookies again`) : t(`Cookie сайта ${h} удалены и запрещены`, `Cookies of ${h} deleted and blocked`));
    if (k === "note") {
      clearTimeout(tt); toast = null;
      const news = iceNews(sim, 40).find((x) => x.text !== x.title.split(": ")[0]);
      if (v) tt = setTimeout(() => { toast = { host: h, title: h === "news.ice" && news ? news.title : t("Спасибо! Теперь новости сайта придут сюда.", "Thank you! News from this site will show up here."), go: h === "news.ice" && news ? news.href : h + "/" }; tt = setTimeout(() => (toast = null), 9000); }, 900);
    }
  }
  $effect(() => {
    const img = perm.img, js = perm.js;
    untrack(() => { const o: Record<string, number> = {}; if (!img) o.img = 0; if (!js) { o.js = 0; o.marquee = 0; } sim.capsOverride = o; cr.applyPageTheme(); });
  });
  const ruled = $derived(Object.entries(map).filter(([, m]) => Object.entries(m).some(([k, v]) => v !== DEF[k as keyof Perm])));

  // ---------- Marusya ----------
  let maru = $state(false);
  let queue = $state<{ id: number; q: string; op?: "summary" } | null>(null);
  function ask(q: string, op?: "summary") { maru = true; cr.panel = null; if (q.trim()) queue = { id: Date.now(), q: q.trim(), op }; }
  let quiz: { a: number; b: number; n: number; ok: number } | null = null;
  let tale = -1;
  const TALE = $derived([
    t("Жил-был Пингвин, и был у него модем на 33.6. Каждый вечер модем пел, и вся льдина знала: Пингвин выходит в интернет.", "Once there was a Penguin who had a 33.6 modem. Every evening the modem sang, and the whole floe knew: Penguin is going online."),
    t("Однажды модем замолчал. Пингвин обошёл всех соседей. Морж одолжил провод, Тюлень принёс батарейку, а Чайка сказала: «Просто сними трубку с телефона».", "One day the modem fell silent. Penguin went round the neighbours. Walrus lent a wire, Seal brought a battery, and Gull said: “Just check the phone is on the hook.”"),
    t("Пингвин положил трубку на место, модем запел, и страничка загрузилась. А внизу счётчик показал: вы посетитель номер один. Вот и сказке конец. Сладких снов!", "Penguin put the receiver back, the modem sang, and the page loaded. The counter at the bottom said: you are visitor number one. The end. Sleep well!"),
  ]);
  const nextQ = () => { quiz = { a: 2 + Math.floor(Math.random() * 8), b: 2 + Math.floor(Math.random() * 8), n: (quiz?.n ?? 0) + 1, ok: quiz?.ok ?? 0 }; return `${quiz.a} × ${quiz.b} = ?`; };
  function skill(q: string): AskSkill | null {
    const s = q.toLowerCase().replace(/[?!.]+$/, "").trim();
    if (/сказк|дальше|tale|story|go on/.test(s)) { tale = /дальше|go on/.test(s) ? tale + 1 : 0; if (tale >= TALE.length || tale < 0) tale = 0; return { text: TALE[tale], chips: tale < TALE.length - 1 ? [t("Дальше", "Go on")] : [t("Ещё раз сказку", "The story again")] }; }
    if (/таблиц|умножен|times table/.test(s)) { quiz = null; return { text: t("Потренируемся! Отвечайте числом, закончить: «хватит». ", "Let's practise! Answer with a number, say “enough” to stop. ") + nextQ(), chips: [t("Хватит", "Enough")] }; }
    if (quiz && /^(хватит|стоп|enough|stop)$/.test(s)) { const r = quiz; quiz = null; return { text: t(`Верных ответов: ${r.ok}. Приходите ещё!`, `Right answers: ${r.ok}. Come back soon!`), chips: [t("Таблица умножения", "Times tables")] }; }
    if (quiz && /^\d+$/.test(s)) { const good = +s === quiz.a * quiz.b, was = `${quiz.a} × ${quiz.b} = ${quiz.a * quiz.b}`; if (good) quiz.ok++; return { text: (good ? t("Верно! ", "Right! ") : t(`Почти: ${was}. `, `Almost: ${was}. `)) + nextQ(), chips: [t("Хватит", "Enough")] }; }
    if (/что нового|новост|what's new|news/.test(s) && !/^(открой|open)/.test(s)) { const n = iceNews(sim, 40).filter((x) => x.text !== x.title.split(": ")[0]).slice(0, 3); return { text: n.map((x) => `${x.y}: ${x.title}`).join("\n"), chips: [t("Открой новости", "Open the news")] }; }
    return baseSkill(cr, q);
  }

  // ---------- the smart line answers right in the address bar ----------
  function smart(q: string): Sugg[] {
    const s = q.trim().toLowerCase();
    const m = s.replace(/,/g, ".").match(/^(-?\d+(?:\.\d+)?)\s*([-+*/x×:÷])\s*(-?\d+(?:\.\d+)?)$/);
    if (m) { const a = +m[1], c = +m[3], v = m[2] === "+" ? a + c : m[2] === "-" ? a - c : /[*x×]/.test(m[2]) ? a * c : a / c; return Number.isFinite(v) ? [{ kind: "fix", text: "= " + Math.round(v * 1e6) / 1e6, sub: t("Калькулятор", "Calculator"), go: q }] : []; }
    if (s.length > 2 && ["погода", "weather"].some((w) => w.startsWith(s))) return [{ kind: "fix", text: t("−12°, облачно", "−12°, cloudy"), sub: t("Погода на льдине сейчас", "Weather on the floe now"), go: "news.ice/" }];
    if (s.length > 1 && ["время", "time"].some((w) => w.startsWith(s))) return [{ kind: "fix", text: new Date().toLocaleTimeString(cr.ru ? "ru-RU" : "en-GB", { hour: "2-digit", minute: "2-digit" }), sub: t("Точное время", "The time now"), go: "home.ice/" }];
    return [];
  }

  const menu = (): CrItem[] => cr.appMenu({
    extra: [
      { label: t("Новая вкладка инкогнито", "New Incognito tab"), icon: "detective", act: () => openPriv() },
      { sep: true },
      { label: t("Маруся", "Marusya"), icon: "microphone", checked: maru, act: () => (maru = !maru) },
      { label: t("Безопасность сайта", "Site security"), icon: "shield-check", disabled: !pageOk, act: () => (cr.pop = "guard") },
    ],
    help: [{ label: t("О браузере Atom", "About Atom"), act: () => cr.open("help") }, { label: t("Статья в энциклопедии", "Encyclopedia article"), act: () => sim.go("wiki.ice/atom") }, { label: t("Карточка на айсберге", "Card on the iceberg"), act: () => sim.info() }],
  });
  const phoneMenu = (): CrItem[] => [
    { label: t("Новая вкладка", "New tab"), icon: "plus", act: () => cr.newTab() }, { label: t("Новая вкладка инкогнито", "New Incognito tab"), icon: "detective", act: () => openPriv() },
    { label: t("История", "History"), icon: "clock-counter-clockwise", act: () => cr.open("history") }, { label: t("Загрузки", "Downloads"), icon: "download-simple", act: () => cr.open("downloads") }, { label: t("Закладки", "Bookmarks"), icon: "star", act: () => cr.open("bookmarks") },
    { sep: true }, { label: "VK", icon: "users", act: () => (cr.panel = "vk") }, { label: t("Почта", "Mail"), icon: "envelope", act: () => (cr.panel = "mail") },
    { sep: true }, { label: t("Найти на странице", "Find in page"), icon: "magnifying-glass", disabled: !pageOk, act: () => (cr.findOpen = true) }, { label: t("Удалить данные...", "Delete data..."), icon: "trash", act: () => (cr.clearing = true) }, { label: t("Настройки", "Settings"), icon: "gear-six", act: () => cr.open("settings") }, { label: t("О браузере", "About"), icon: "info", act: () => cr.open("help") },
  ];
  const unread = $derived(4 - (cr.set.x.mailRead ?? []).filter((x: string) => !x.startsWith("-")).length);
  const QUICK = $derived<[string, string, string, string][]>([["vk", "VK", NETS[0].color, t("ВКонтакте", "VKontakte")], ["ok", "ОК", NETS[1].color, t("Одноклассники", "Odnoklassniki")], ["mail", "@", "#005ff9", t("Почта", "Mail")]]);
</script>

{#snippet orb()}<i class="mar"><Icon name="microphone" size="12px" /></i>{/snippet}
{#snippet marusya()}
  <CrAsk {cr} name={t("Маруся", "Marusya")} glyph={orb} {queue} {skill} onclose={() => (maru = false)}
    greeting={t("Привет, я Маруся! Открою сайт, расскажу новости и погоду, почитаю сказку и проверю таблицу умножения.", "Hi, I'm Marusya! I open sites, tell the news and weather, read bedtime stories and drill the times tables.")} placeholder={t("Скажите или напишите", "Say or type something")}
    chips={[{ label: t("Расскажи сказку", "Tell me a story"), icon: "moon-stars" }, { label: t("Таблица умножения", "Times tables"), icon: "x" }, { label: t("Что нового?", "What's new?"), icon: "newspaper" }, { label: t("Погода", "Weather"), icon: "cloud" }, { label: t("Перескажи страницу", "Retell this page"), icon: "list-bullets", op: "summary" }]} />
{/snippet}
{#snippet guard()}
  <div class="gd" data-popkeep role="dialog" aria-label={t("Безопасность", "Security")}>
    <header><Icon name="shield-check" size="30px" /><span><b>{host || "Atom"}</b><small>{here ? t("Вкладка инкогнито", "Incognito tab") : t("Подключение защищено", "The connection is secure")}</small></span></header>
    {#if host}{#each PERMS as [k, icon, label] (k)}<label><Icon name={icon} size="18px" /><span>{label}</span><input type="checkbox" checked={perm[k]} onchange={() => flip(k)} aria-label={label} /></label>{/each}
      <button class="rst" disabled={!map[host]} onclick={() => { const { [host]: _, ...rest } = map; cr.saveX("perm", rest); sim.reload(); }}>{t("Сбросить для этого сайта", "Reset for this site")}</button>
    {:else}<p>{t("Откройте сайт, и здесь появятся переключатели: камера, микрофон, уведомления, cookie.", "Open a site and its switches appear here: camera, microphone, notifications, cookies.")}</p><button class="rst" onclick={() => { cr.close(); sim.go("news.ice/"); }}>{t("Открыть «Ведомости»", "Open the Gazette")}</button>{/if}
  </div>
{/snippet}
{#snippet ntp()}{#if here}<CrNtp {cr} incognito />{:else}<AtomStart {cr} onask={ask} phone={compact} />{/if}{/snippet}
{#snippet settings(query: string)}
  {#if !query || "безопасность разрешения сайты security permissions sites".includes(query.toLowerCase())}
    <section id="crs-perm"><h2 class="ph2">{t("Разрешения сайтов", "Site permissions")}</h2><div class="pcard">
      {#each ruled as [h, m] (h)}<div class="pr1"><span><b>{h}</b><small>{Object.entries(m).filter(([k, v]) => v !== DEF[k as keyof Perm]).map(([k, v]) => `${PERMS.find((p) => p[0] === k)?.[2]}: ${v ? t("разрешено", "allowed") : t("запрещено", "blocked")}`).join(", ")}</small></span><button onclick={() => { const { [h]: _, ...rest } = map; cr.saveX("perm", rest); }}>{t("Сбросить", "Reset")}</button></div>
      {:else}<div class="pr1"><span><b>{t("У всех сайтов обычные разрешения", "Every site has the usual permissions")}</b><small>{t("Изменить их можно щитом слева от адреса", "Change them with the shield next to the address")}</small></span></div>{/each}
    </div></section>
  {/if}
{/snippet}
{#snippet side()}{#if cr.panel === "vk" || cr.panel === "ok"}<CrSocial {cr} bind:net={() => cr.panel ?? "vk", (v) => (cr.panel = v)} nets={["vk", "ok"]} music={false} onclose={() => (cr.panel = null)} />{:else if cr.panel === "mail"}<AtomMail {cr} onclose={() => (cr.panel = null)} />{:else}<CrSide {cr} customize={false} />{/if}{/snippet}
{#snippet toasts()}{#if toast}<div class="toast" role="status"><button class="tg" onclick={() => { const g = toast!.go; toast = null; sim.newTab(g); }}><i><Icon name="bell" size="18px" /></i><span><b>{toast.title}</b><small>{toast.host}</small></span></button><button class="tx" onclick={() => (toast = null)} aria-label={t("Закрыть уведомление", "Dismiss notification")}><Icon name="x" size="14px" /></button></div>{/if}{/snippet}

<div class="at" class:dark={cr.dark} class:pv={here} style:--cr-font={FONT_WIN}>
  {#if compact}
    <CrPhone {cr} bottom menu={phoneMenu} {ntp} omniExtra={smart} settingsExtra={settings} settingsNav={[{ id: "perm", icon: "shield-check", label: t("Разрешения", "Permissions") }]} placeholder={t("Запрос или адрес", "Search or address")}>
      {#snippet barExtra()}{#if pageOk}<button class="mb" data-popkeep onclick={() => cr.toggle("guard")} aria-label={t("Безопасность", "Security")}><Icon name="shield-check" size="22px" /></button>{/if}<button class="mb" onclick={() => (maru = !maru)} aria-label={t("Маруся", "Marusya")}><i class="mar big"><Icon name="microphone" size="16px" /></i></button>{/snippet}
      {#snippet over()}{#if cr.pop === "guard"}<div class="gph">{@render guard()}</div>{/if}{#if maru}<div class="full">{@render marusya()}</div>{/if}{#if cr.panel === "vk" || cr.panel === "ok" || cr.panel === "mail"}<div class="full">{@render side()}</div>{/if}{@render toasts()}{/snippet}
    </CrPhone>
  {:else}
    <CrWindow {cr} frame="win11" shape="pill" {menu} {ntp} omniExtra={smart} sideCustomize={false} barOnNtp={false} settingsExtra={settings} settingsNav={[{ id: "perm", icon: "shield-check", label: t("Разрешения", "Permissions") }]} os="Windows 11" aboutNote={t("Обновления остановлены 13 сентября 2024 года", "Updates stopped on 13 September 2024")} placeholder={t("Умная строка: запрос, адрес, пример", "Smart line: a query, an address, a sum")}
      ctxExtra={(link) => [...(link ? [{ label: t("Открыть во вкладке инкогнито", "Open in an Incognito tab"), icon: "detective", act: () => openPriv(link) }] : []), { label: t("Спросить Марусю о странице", "Ask Marusya about this page"), icon: "microphone", disabled: !pageOk, act: () => ask(t("Перескажи страницу", "Retell this page"), "summary") }]}>
      {#snippet tabsTail()}<button class="np" onclick={() => openPriv()} aria-label={t("Новая вкладка инкогнито", "New Incognito tab")} title={t("Новая вкладка инкогнито", "New Incognito tab")}><Icon name="detective" size="18px" /></button>{/snippet}
      {#snippet omniLead()}<div class="pw"><button class="gb" class:warn={devices.length > 0} data-popkeep onclick={() => cr.toggle("guard")} aria-label={t("Безопасность", "Security")} title={t("Безопасность", "Security")}><Icon name={here ? "detective" : "shield-check"} size="18px" /></button>{#if cr.pop === "guard"}{@render guard()}{/if}</div>{/snippet}
      {#snippet omniTail()}{#each devices as [k, icon, label] (k)}<button class="dv" data-popkeep onclick={() => cr.toggle("guard")} aria-label={label} title={t(`Разрешено: ${label}`, `Allowed: ${label}`)}><Icon name={icon} size="15px" /></button>{/each}{/snippet}
      {#snippet toolTail()}<div class="qk">{#each QUICK as [id, ch, color, label] (id)}<button class:on={cr.panel === id} style:--c={color} onclick={() => (cr.panel = cr.panel === id ? null : id)} aria-label={label} title={label}>{ch}{#if id === "mail" && unread > 0}<b>{unread}</b>{/if}</button>{/each}</div><button class="mbt" class:on={maru} onclick={() => (maru = !maru)} aria-pressed={maru} aria-label={t("Маруся", "Marusya")} title={t("Маруся", "Marusya")}><i class="mar big"><Icon name="microphone" size="15px" /></i></button>{/snippet}
      {#snippet right()}{#if maru}<div class="apane">{@render marusya()}</div>{/if}{/snippet}
      {#snippet sideOverride()}{@render side()}{/snippet}
      {#snippet over()}{@render toasts()}{/snippet}
    </CrWindow>
  {/if}
</div>

<style>
  .at { position: relative; width: 100%; height: 100%;
    --cr-frame: #e4e9f0; --cr-frame-ink: #222; --cr-tool: #f7f8fa; --cr-ink: #222; --cr-icon: #5a6470; --cr-muted: #7a8490; --cr-omni: #fff; --cr-omni-hover: #fff; --cr-omni-focus: #fff; --cr-accent: #0077ff; --cr-on-accent: #fff; --cr-sep: #c3ccd7; --cr-sep-soft: #e1e6ec; --cr-hover: rgba(20, 50, 90, .08); --cr-hover-strong: rgba(20, 50, 90, .15); --cr-tab-off: transparent; --cr-tab-hover: rgba(255, 255, 255, .55); --cr-frame-hover: rgba(20, 50, 90, .1);
    --cr-menu-bg: #fff; --cr-menu-ink: #222; --cr-menu-hi: #eef4fb; --cr-menu-sep: #e8ecf1; --cr-menu-muted: #7a8490; --cr-menu-radius: 12px; --cr-menu-shadow: 0 8px 32px rgba(10, 40, 80, .22), 0 0 0 1px rgba(10, 40, 80, .06); --cr-chip: rgba(20, 50, 90, .07);
    --ip-bg: #f0f2f5; --ip-card: #fff; --ip-ink: #222; --ip-muted: #7a8490; --ip-line: #e8ecf1; --ip-field: #e6eaf0; --ip-accent: #0077ff; --ip-nav-hi: #d9eaff; --ip-nav-ink: #003c84; --omni-ring: inset 0 0 0 2px #0077ff; --strip-h: 44px; --tab-h: 34px; --tool-h: 48px; --omni-r: 10px; --omni-r-open: 10px 10px 0 0; --ask-me: #0077ff; --ask-w: 340px; }
  .at.dark { --cr-frame: #17191d; --cr-frame-ink: #e6e9ee; --cr-tool: #24272c; --cr-ink: #e6e9ee; --cr-icon: #aab3bf; --cr-muted: #8a94a1; --cr-omni: #17191d; --cr-omni-hover: #1b1e22; --cr-omni-focus: #14161a; --cr-accent: #4d9fff; --cr-on-accent: #04213f; --cr-sep: #434a53; --cr-sep-soft: #343a42; --cr-hover: rgba(255, 255, 255, .08); --cr-hover-strong: rgba(255, 255, 255, .15); --cr-tab-hover: rgba(255, 255, 255, .07); --cr-frame-hover: rgba(255, 255, 255, .1); --cr-cap-hover: rgba(255, 255, 255, .1);
    --cr-menu-bg: #2a2e34; --cr-menu-ink: #e6e9ee; --cr-menu-hi: rgba(77, 159, 255, .16); --cr-menu-sep: #3b424b; --cr-menu-muted: #8a94a1; --cr-menu-shadow: 0 8px 32px rgba(0, 0, 0, .6), 0 0 0 1px rgba(255, 255, 255, .07); --cr-chip: rgba(255, 255, 255, .08); --cr-status-bg: #2a2e34; --cr-status-ink: #e6e9ee;
    --ip-bg: #17191d; --ip-card: #24272c; --ip-ink: #e6e9ee; --ip-muted: #8a94a1; --ip-line: #343a42; --ip-field: #2d3238; --ip-accent: #4d9fff; --ip-on-accent: #04213f; --ip-nav-hi: #15406f; --ip-nav-ink: #d4e8ff; --ip-hover: rgba(255, 255, 255, .06); --ip-tg-off: transparent; --ip-tg-ring: #8a94a1; --cr-page-bg: #17191d; --cr-note-bg: #e6e9ee; --cr-note-ink: #17191d;
    --soc-bg: #17191d; --soc-ink: #e6e9ee; --soc-line: #343a42; --soc-head: #24272c; --soc-mut: #8a94a1; --soc-card: #24272c; --soc-field: #1b1e22; }
  /* an incognito tab darkens the toolbar, not the whole window */
  .at.pv { --cr-tool: #2b2f36; --cr-ink: #e6e9ee; --cr-icon: #b3bcc8; --cr-muted: #98a2af; --cr-omni: #1d2025; --cr-omni-hover: #20242a; --cr-omni-focus: #191c20; --cr-sep-soft: #3b424b; --cr-hover: rgba(255, 255, 255, .1); --cr-page-bg: #24272c; --ntp-bg: #24272c; --omni-ring: inset 0 0 0 2px #9d7bff; --soc-bg: #1d2025; --soc-ink: #e6e9ee; --soc-line: #3b424b; --soc-head: #2b2f36; --soc-mut: #98a2af; --soc-card: #2b2f36; --soc-field: #1d2025; --ip-card: #2b2f36; --ip-ink: #e6e9ee; --ip-muted: #98a2af; --ip-line: #3b424b; --ip-bg: #1d2025; --ip-field: #363b43; }
  .at :global(.shape-pill .tab.priv .bg) { background: #4b4466; } .at :global(.tab.priv) { color: #f0ecff; } .at :global(.shape-pill .tab.priv.on .bg) { background: #2b2f36; }
  .at :global(.omni:not(.focus)) { box-shadow: inset 0 0 0 1px var(--cr-sep-soft); }
  .np { align-self: center; width: 34px; height: 30px; margin: 0 6px 0 2px; padding: 0; border: 0; border-radius: 9px; display: grid; place-items: center; background: transparent; color: var(--cr-frame-ink); cursor: default; } .np:hover { background: #6b5aa8; color: #fff; }
  .pw { position: relative; display: flex; } .gb, .dv { width: 30px; height: 28px; padding: 0; border: 0; border-radius: 8px; display: grid; place-items: center; background: transparent; color: #12a150; cursor: default; } .pv .gb { color: #b49cff; } .gb:hover, .dv:hover { background: var(--cr-hover); } .gb.warn { color: #f08c00; } .dv { width: 26px; color: #f08c00; }
  .gd { position: absolute; z-index: 66; left: 0; top: calc(100% + 8px); width: 310px; padding: 16px 18px; box-sizing: border-box; border-radius: 14px; background: var(--cr-menu-bg); color: var(--cr-menu-ink); box-shadow: var(--cr-menu-shadow); font: 14px/1.35 var(--cr-font); } .gd header { display: flex; align-items: center; gap: 12px; margin-bottom: 8px; color: #12a150; } .gd header span { display: grid; color: var(--cr-menu-ink); min-width: 0; } .gd header b { font-size: 16px; } .gd small, .gd p { color: var(--cr-menu-muted); } .gd p { margin: 6px 0 10px; }
  .gd label { display: flex; align-items: center; gap: 12px; min-height: 38px; } .gd label :global(.ic) { color: var(--cr-menu-muted); } .gd label span { flex: 1; } .gd input { appearance: none; -webkit-appearance: none; width: 38px; height: 22px; margin: 0; border-radius: 11px; background: #a9b3bf; position: relative; transition: background .15s; flex: none; } .gd input::after { content: ""; position: absolute; left: 3px; top: 3px; width: 16px; height: 16px; border-radius: 50%; background: #fff; transition: left .15s; } .gd input:checked { background: #0077ff; } .gd input:checked::after { left: 19px; }
  .rst { width: 100%; min-height: 34px; margin-top: 8px; border: 0; border-radius: 10px; background: var(--cr-menu-hi); color: inherit; font: inherit; font-size: 13px; cursor: default; } .rst:hover:not(:disabled) { filter: brightness(.96); } .rst:disabled { opacity: .5; }
  .qk { display: flex; gap: 5px; margin: 0 4px; } .qk button { position: relative; width: 30px; height: 30px; padding: 0; border: 0; border-radius: 9px; background: color-mix(in srgb, var(--c) 15%, transparent); color: color-mix(in srgb, var(--c) 80%, var(--cr-ink)); font: 700 12px/1 var(--cr-font); cursor: default; } .qk button:hover { background: color-mix(in srgb, var(--c) 30%, transparent); } .qk .on, .qk .on:hover { background: var(--c); color: #fff; } .qk b { position: absolute; right: -4px; top: -4px; min-width: 15px; padding: 2px 3px; border-radius: 8px; box-sizing: border-box; background: #ff3347; color: #fff; font: 700 10px/1.1 var(--cr-font); }
  .mar { display: inline-grid; place-items: center; width: 22px; height: 22px; border-radius: 50%; background: radial-gradient(circle at 30% 25%, #ff9bd0, #c13bff 45%, #5b3bff); color: #fff; } .mar.big { width: 28px; height: 28px; } .mbt { width: 34px; height: 34px; padding: 0; border: 0; border-radius: 50%; background: transparent; display: grid; place-items: center; cursor: default; } .mbt:hover, .mbt.on { background: var(--cr-hover-strong); }
  .apane { display: flex; border-left: 1px solid var(--cr-sep-soft); min-height: 0; }
  .toast { position: absolute; z-index: 70; right: 16px; bottom: 16px; display: flex; width: 330px; max-width: calc(100% - 32px); border-radius: 12px; background: var(--cr-menu-bg); color: var(--cr-menu-ink); box-shadow: 0 10px 40px rgba(0, 0, 0, .35); animation: up .25s ease-out; font: 14px/1.35 var(--cr-font); } @keyframes up { from { transform: translateY(20px); opacity: 0; } } .tg { flex: 1; min-width: 0; display: flex; align-items: center; gap: 12px; padding: 14px; border: 0; background: transparent; color: inherit; font: inherit; text-align: left; cursor: pointer; } .tg i { width: 38px; height: 38px; border-radius: 10px; display: grid; place-items: center; background: #0077ff; color: #fff; flex: none; } .tg span { display: grid; } .tg b { font-weight: 600; } .tg small { color: var(--cr-menu-muted); } .tx { width: 34px; height: 34px; margin: 4px; padding: 0; border: 0; border-radius: 8px; background: transparent; color: inherit; display: grid; place-items: center; cursor: default; } .tx:hover { background: var(--cr-hover); }
  .ph2 { margin: 22px 0 10px; font: 500 16px/1.2 var(--cr-font); } .pcard { border-radius: 12px; background: var(--ip-card); box-shadow: 0 1px 3px rgba(0, 0, 0, .12); overflow: hidden; } .pr1 { display: flex; align-items: center; gap: 16px; padding: 12px 20px; } .pr1 + .pr1 { border-top: 1px solid var(--ip-line); } .pr1 span { flex: 1; display: grid; } .pr1 b { font-weight: 500; } .pr1 small { color: var(--ip-muted); } .pr1 button { min-height: 34px; padding: 0 16px; border: 0; border-radius: 10px; background: var(--ip-field); color: var(--ip-ink); font: inherit; cursor: default; }
  .mb { width: 42px; height: 44px; padding: 0; border: 0; border-radius: 12px; display: grid; place-items: center; background: transparent; color: #12a150; flex: none; } .full { position: absolute; inset: 0; z-index: 26; display: flex; --ask-w: 100%; --soc-w: 100%; } .full > :global(*) { flex: 1; width: 100%; border: 0; } .gph { position: absolute; inset: 0; z-index: 40; background: rgba(0, 0, 0, .35); } .gph .gd { left: 8px; right: 8px; top: auto; bottom: 8px; width: auto; }
  @media (pointer: coarse) { .gd label { min-height: 44px; } .rst { min-height: 42px; } }
  @media (prefers-reduced-motion: reduce) { .toast { animation: none; } }
</style>
