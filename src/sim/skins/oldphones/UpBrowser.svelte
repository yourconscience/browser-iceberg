<!--
  UP.Browser 4 on a 1999 phone: no address bar, no toolbar, one card of the deck at a time on a 96x65
  display. The soft key labels belong to the card: OK, Link or Go on the left, Menu on the right.
  Digits pick the numbered lines. Moving inside a deck is instant, a new deck connects and counts bytes.
-->
<script lang="ts">
  import { untrack } from "svelte";
  import type { Sim } from "$lib/sim.svelte";
  import type { Browser } from "$lib/catalog";
  import "./kit/old.css";
  import { LinkNav } from "./kit/nav.svelte";
  import { EntryCtl } from "./kit/entry.svelte";
  import { host, peek } from "./kit/pages";
  import TextField from "./kit/TextField.svelte";
  import { toDeck, deckBytes, type Card, type Row } from "./parts/wml";

  let { sim }: { sim: Sim; b: Browser; compact: boolean } = $props();
  const t = (ru: string, en: string) => sim.t(ru, en);
  const nav = new LinkNav();
  // svelte-ignore state_referenced_locally
  const entry = new EntryCtl(sim);

  // Screens of the browser itself are cards too.
  type Own = "" | "menu" | "marks" | "history" | "url" | "about" | "advanced" | "alert";
  let own = $state<Own>("");
  let path = $state<number[]>([0]);
  const deck = $derived<Card[]>(sim.page ? toDeck(sim.page.html, sim.page.title, t) : []);
  let seen: unknown = null;
  $effect(() => { const p = sim.page; if (p && p !== seen) { seen = p; untrack(() => { path = [0]; own = ""; }); } });

  // A gateway alert arrives some time after the first page, as UP.Link servers could push one.
  let alerts = $state(0);
  $effect(() => { const id = setTimeout(() => { alerts = 1; sim.sound("beep"); }, 40000); return () => clearTimeout(id); });

  interface L { t: string; n?: number; act?: () => void; b?: boolean; kind: "text" | "pick" }
  let query: Record<string, string> = {};
  function form(r: Extract<Row, { k: "form" }>, i = 0) {
    if (i === 0) query = {};
    const f = r.fields[i];
    if (!f) { sim.go(`${r.action}?${new URLSearchParams(query)}`); return; }
    entry.ask(f.label || r.t, f.value, (v) => { query[f.name] = v; form(r, i + 1); });
  }
  const go = (u: string) => { own = ""; if (/^https?:/.test(u)) { open(u, "_blank", "noopener"); return; } sim.go(u); };
  const pick = (s: string, act: () => void): L => ({ t: s, act, kind: "pick" });
  const menu = $derived<L[]>([
    pick(t("Обновить", "Reload"), () => { own = ""; sim.reload(); }), pick(t("Домой", "Home"), () => { own = ""; sim.home(); }), pick(t("Закладки", "Bookmarks"), () => (own = "marks")),
    pick(sim.isBookmarked() ? t("Удалить закл.", "Unmark Site") : t("Отметить", "Mark Site"), () => { sim.toggleBookmark(); own = "marks"; }),
    pick(t("Адрес...", "Go to URL"), () => { own = ""; entry.ask("http://", "", (v) => { if (v.trim()) sim.go(v); }, true); }), pick(t("Журнал", "History"), () => (own = "history")),
    pick(t("Показать адр.", "Show URL"), () => (own = "url")), ...(alerts ? [pick(`${t("Извещения", "Alerts")} (${alerts})`, () => (own = "alert"))] : []),
    pick(t("О браузере", "About"), () => (own = "about")), pick(t("Ещё...", "Advanced..."), () => (own = "advanced")),
  ]);
  const lines = $derived.by<L[]>(() => {
    const txt = (s: string, b = false): L => ({ t: s, b, kind: "text" });
    if (own === "menu") return menu;
    if (own === "marks") return sim.bookmarks.length ? sim.bookmarks.map((m) => pick(m.title, () => go(m.url))) : [txt(t("Закладок нет.", "No bookmarks."))];
    if (own === "history") return [...sim.visits].reverse().slice(0, 12).map((v) => pick(v.title, () => go(v.url)));
    if (own === "url") return [txt(sim.displayUrl(false)), txt(`${deckBytes(deck)} ${t("байт", "bytes")}, ${t("карт", "cards")}: ${deck.length}`)];
    if (own === "about") return [txt(sim.b.sim.ver, true), pick(t("Статья", "Article"), () => go("wiki.ice/" + sim.b.id)), pick(t("На айсберге", "On the iceberg"), () => { own = ""; sim.info(); })];
    if (own === "advanced") return [pick(t("Стереть журнал", "Clear history"), () => { sim.visits = []; own = "history"; }), pick(t("Начало сети", "Restart"), () => { own = ""; sim.home(); }), pick(t("Выход", "Exit"), () => sim.exit())];
    if (own === "alert") return [txt(t("Пингвин обновил страничку.", "Penguin has updated his page.")), pick(t("Открыть", "Open it"), () => { alerts = 0; go("penguin.ice/"); })];
    const c = deck[path[path.length - 1]];
    if (!c) return [];
    return [txt(c.title, true), ...c.rows.map((r): L => r.k === "text" ? txt(r.t) : r.k === "link" ? pick(r.t, () => go(r.href)) : r.k === "card" ? pick(r.t, () => { path = [...path, r.to]; }) : pick(r.t, () => form(r)))];
  });
  const shown = $derived.by(() => { let n = 0; const menuish = own !== "" || path.length === 1 || lines.filter((l) => l.kind === "pick").length > 2; return lines.map((l) => (l.kind === "pick" && menuish && n < 9 ? { ...l, n: ++n } : l)); });
  const busy = $derived(!!sim.tab?.busy);
  const size = $derived(busy ? deckBytes(toDeck(peek(sim, sim.url.replace(/^view-source:/, "")).html, "", t)) : 0);
  // A new card starts at the top with its first line selected.
  $effect(() => { own; path; shown; if (busy || entry.open) return; queueMicrotask(() => { if (nav.vp) nav.vp.scrollTop = 0; nav.reset(true); }); });

  const ask = $derived(/[:?/]$/.test(entry.title) ? entry.title : entry.title + ":");
  const onLink = $derived(!!nav.cur);
  const softL = $derived(entry.open ? "OK" : busy ? "" : own === "alert" ? t("Открыть", "Open") : onLink ? (own || path.length === 1 ? "OK" : t("Ссылка", "Link")) : path.length > 1 || own ? "OK" : t("Далее", "More"));
  const softR = $derived(entry.open ? (entry.tap?.mode ?? "") : busy ? t("Отмена", "Cancel") : own ? t("Назад", "Back") : t("Меню", "Menu"));
  function accept() {
    if (entry.open) return entry.enter();
    if (busy) return;
    if (nav.cur?.isConnected) { nav.cur.click(); return; }
    if (own) own = ""; else if (path.length > 1) path = path.slice(0, -1); else nav.step(1, 24);
  }
  function option() {
    if (entry.open) return entry.tap?.next();
    if (busy) return sim.stop();
    own = own ? (own === "menu" ? "" : "menu") : "menu";
  }
  function back() {
    if (entry.open) { if (entry.value && entry.el) entry.tap?.key(entry.el, "Backspace"); else entry.cancel(); return true; }
    if (busy && sim.page) { sim.stop(); return true; }
    if (own) { own = own === "menu" ? "" : "menu"; return true; }
    if (path.length > 1) { path = path.slice(0, -1); return true; }
    if (sim.canBack) { sim.back(); return true; }
    return false;
  }
  // svelte-ignore state_referenced_locally
  sim.onKey = (e, typing) => {
    const k = e.key;
    if (sim.dialog) { if (/^(Enter|SoftLeft)$/.test(k)) sim.closeDialog(sim.dialog.buttons?.[0]); else if (/^(SoftRight|GoBack|Escape)$/.test(k)) sim.closeDialog(); return true; }
    if (k === "SoftLeft" || k === "Enter") { accept(); return true; }
    if (k === "SoftRight") { option(); return true; }
    if (k === "Home") { if (typing && e.isTrusted) return false; entry.open = false; own = ""; sim.home(); return true; }
    if (k === "GoBack" || (k === "Escape" && (entry.open || own !== "" || path.length > 1))) { if (k === "Escape" && entry.open) { entry.cancel(); return true; } return back(); }
    if (entry.open) return entry.key(k, typing);
    if (typing || busy) return false;
    if (k === "ArrowDown" || k === "ArrowRight") { nav.step(1, 24); return true; }
    if (k === "ArrowUp" || k === "ArrowLeft") { nav.step(-1, 24); return true; }
    if (/^[1-9]$/.test(k)) { const l = shown.find((x) => x.n === +k); if (l) l.act?.(); return !!l; }
    return false;
  };
</script>

<div class="op up" {@attach nav.attach}>
  {#if busy}
    <div class="con"><span class="lnk"><i></i><i></i><i></i></span><p>{sim.tab.progress < 0.4 ? t("Соединение...", "Connecting...") : t("Получение...", "Receiving...")}</p><p>{sim.tab.progress < 0.4 ? host(sim.url).slice(0, 18) : `${Math.round(size * Math.min(1, (sim.tab.progress - 0.4) / 0.5))} ${t("байт", "bytes")}`}</p></div>
  {:else if entry.open && entry.tap}
    <div class="ent"><p>{ask}</p><div class="fld"><TextField bind:value={entry.value} bind:el={entry.el} tap={entry.tap} label={entry.title} /></div></div>
  {:else if sim.dialog}
    <div class="card"><p>{sim.dialog.text}</p></div>
  {:else}
    <div class="card" data-nav>
      {#each shown as l, i (i)}
        {#if l.kind === "pick"}<button type="button" tabindex="-1" onclick={l.act}>{#if l.n}<b>{l.n}</b>{:else}<b>&gt;</b>{/if}<span>{l.t}</span></button>{:else}<p class:b={l.b}>{l.t}</p>{/if}
      {/each}
    </div>
    {#if alerts && !own}<svg class="env" viewBox="0 0 11 8" width="11" height="8" shape-rendering="crispEdges" aria-label={t("Извещение", "Alert")}><path d="M0 0h11v8H0z" fill="#1c2614" /><path d="M1 1h1v1h1v1h1v1h1v1h1V4h1V3h1V2h1V1h1v6H1z" fill="#b4c495" /></svg>{/if}
  {/if}
  <div class="sk"><button type="button" tabindex="-1" disabled={!softL} onclick={accept}>{softL}</button><button type="button" tabindex="-1" onclick={option}>{softR}</button></div>
</div>

<style>
  .up { display: flex; flex-direction: column; color: #1c2614; font: 10px/12px var(--op-10); --opf: 0; --opf-off: 0; --opf-bg: #1c2614; --opf-ink: #b4c495; -webkit-font-smoothing: none; }
  .card { flex: 1; min-height: 0; overflow-y: auto; scrollbar-width: none; position: relative; } .card::-webkit-scrollbar { display: none; }
  .card p { margin: 0; padding: 0 2px; overflow-wrap: anywhere; } .card p.b { text-align: center; border-bottom: 1px solid #1c2614; }
  .card button { display: flex; gap: 3px; width: 100%; min-height: 12px; padding: 0 2px; border: 0; background: transparent; text-align: left; line-height: 12px; outline: 0; } .card button b { font-weight: 400; flex: none; min-width: 6px; } .card button span { overflow-wrap: anywhere; min-width: 0; }
  .sk { flex: none; display: flex; justify-content: space-between; height: 12px; border-top: 1px solid #1c2614; } .sk button { min-width: 40px; padding: 0 3px; border: 0; background: transparent; text-align: left; line-height: 11px; white-space: nowrap; } .sk button + button { text-align: right; } .sk button:disabled { color: inherit; }
  .con { flex: 1; display: grid; place-content: center; justify-items: center; gap: 1px; } .con p { margin: 0; } .lnk { display: flex; gap: 3px; margin-bottom: 3px; } .lnk i { width: 5px; height: 5px; border: 1px solid #1c2614; animation: ln .9s steps(1) infinite; } .lnk i:nth-child(2) { animation-delay: .3s; } .lnk i:nth-child(3) { animation-delay: .6s; } @keyframes ln { 0% { background: #1c2614; } 34% { background: transparent; } }
  .ent { flex: 1; padding: 2px 3px; } .ent p { margin: 0 0 3px; } .fld { padding: 1px 2px; border: 1px solid #1c2614; height: 16px; } .fld :global(.tf) { display: block; height: 12px; line-height: 12px; caret-color: #1c2614; } .fld :global(.tf::selection) { background: #1c2614; color: #b4c495; }
  .env { position: absolute; right: 2px; top: 2px; animation: ev 1.2s steps(1) infinite; } @keyframes ev { 60% { opacity: 0; } }
  @media (prefers-reduced-motion: reduce) { .lnk i, .env { animation: none; } }
</style>
