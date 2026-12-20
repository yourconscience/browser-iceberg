<!-- Comet's new tab: the Perplexity box with modes, shortcut cards, widgets you can choose, quick links. -->
<script lang="ts">
  import type { Snippet } from "svelte";
  import Icon from "$lib/Icon.svelte";
  import { BROWSERS } from "$lib/catalog";
  import AiFavicon from "../shared/AiFavicon.svelte";
  import { readPage } from "../shared/brain";
  import { loadPage } from "../shared/mini.svelte";
  import type { AiBase } from "../shared/base.svelte";
  import CometMark from "./CometMark.svelte";
  import type { Shortcut } from "./shortcuts";

  interface Props { base: AiBase; box: Snippet; cards: Shortcut[]; widgets: string[]; editing: boolean; busyTyping: boolean; onshortcut: (s: Shortcut) => void; ondemo: () => void; onassistant: () => void }
  let { base, box, cards, widgets = $bindable(), editing = $bindable(), busyTyping, onshortcut, ondemo, onassistant }: Props = $props();
  // svelte-ignore state_referenced_locally
  const sim = base.sim, t = base.t;
  let now = $state(new Date());
  $effect(() => { const id = setInterval(() => (now = new Date()), 1000); return () => clearInterval(id); });
  let note = $state(sim.getState("note", ""));
  $effect(() => sim.setState("note", note));
  const all = $derived<[string, string][]>([["clock", t("Часы", "Clock")], ["action", t("Ассистент в деле", "Assistant in action")], ["chart", t("Новые браузеры", "New browsers")], ["gazette", t("Газета", "Gazette")], ["note", t("Заметка", "Note")]]);
  const loc = $derived(sim.lang === "ru" ? "ru-RU" : "en-GB");
  // How many browsers of the iceberg were born in each five years.
  const bins = Array.from({ length: 8 }, (_, k) => ({ y: 1990 + k * 5, n: BROWSERS.filter((b) => b.born >= 1990 + k * 5 && b.born < 1995 + k * 5).length }));
  const top = Math.max(...bins.map((x) => x.n));
  const issue = $derived.by(() => { const d = readPage(loadPage(sim, "news.ice/"), "news.ice/"); const h = d?.heads.find((x) => x.lvl === 2)?.text ?? ""; return { h, p: d?.paras.find((x) => x.head === h)?.text ?? "" }; });
  const flip = (id: string) => (widgets = widgets.includes(id) ? widgets.filter((x) => x !== id) : [...widgets, id]);
</script>

<div class="h"><div class="c">
  {@render box()}
  {#if !busyTyping}
    <div class="g">{#each cards.slice(0, 4) as s (s.id)}<button class="w card" onclick={() => onshortcut(s)}><span class="n"><CometMark size={15} />/{s.name}</span><b>{s.text}</b></button>{/each}</div>
    {#if editing}<div class="ed"><span>{t("Что показывать:", "Show:")}</span>{#each all as [id, l] (id)}<button aria-pressed={widgets.includes(id)} class:on={widgets.includes(id)} onclick={() => flip(id)}><Icon name={widgets.includes(id) ? "check" : "plus"} />{l}</button>{/each}</div>{/if}
    <div class="g">
      {#each widgets as id (id)}
        {#if id === "clock"}
          <button class="w clock" onclick={() => sim.newTab("news.ice/")} aria-label={t("Часы, открыть газету", "Clock, open the Gazette")}><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="46" class="f" />{#each Array(60) as _, k (k)}<line x1="50" y1={k % 5 ? 7 : 6} x2="50" y2={k % 5 ? 10 : 14} transform="rotate({k * 6} 50 50)" class:b={k % 5 === 0} />{/each}<line class="hh" x1="50" y1="50" x2="50" y2="27" transform="rotate({now.getHours() * 30 + now.getMinutes() / 2} 50 50)" /><line class="mm" x1="50" y1="50" x2="50" y2="15" transform="rotate({now.getMinutes() * 6} 50 50)" /><line class="ss" x1="50" y1="57" x2="50" y2="13" transform="rotate({now.getSeconds() * 6} 50 50)" /></svg><span>{now.toLocaleDateString(loc, { weekday: "short", day: "numeric", month: "short" })}</span></button>
        {:else if id === "action"}
          <button class="w act" onclick={ondemo}><svg viewBox="0 0 160 160" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><linearGradient id="cs" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#071a24" /><stop offset=".7" stop-color="#1c5a66" /><stop offset="1" stop-color="#e7b878" /></linearGradient><linearGradient id="ct" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#bff5ee" stop-opacity="0" /><stop offset="1" stop-color="#eafffb" /></linearGradient></defs><rect width="160" height="160" fill="url(#cs)" />{#each [[20, 30], [52, 16], [110, 22], [138, 48], [34, 70], [84, 40], [124, 84], [64, 88]] as [x, y] (x)}<circle cx={x} cy={y} r="1.100" fill="#fff" opacity=".8" />{/each}<path d="M8 22 104 84l-6 9z" fill="url(#ct)" /><circle cx="101" cy="88" r="5.500" fill="#f4fffd" /><path d="M0 132q40-16 80-4t80-6v38H0z" fill="#0c2c36" /></svg><span>{t("Ассистент в деле", "Try Assistant in action")}</span></button>
        {:else if id === "chart"}
          <button class="w chart" onclick={() => sim.newTab("wiki.ice/")}><span class="hd"><b>{BROWSERS.length}</b><small>{t("браузеров на айсберге", "browsers on the iceberg")}</small></span><svg viewBox="0 0 120 52" role="img" aria-label={bins.map((x) => `${x.y}: ${x.n}`).join(", ")}>{#each bins as x, k (x.y)}<rect x={k * 15 + 2} y={50 - (x.n / top) * 46} width="11" height={(x.n / top) * 46} rx="2" />{/each}</svg><span class="ax"><i>1990</i><i>2025</i></span></button>
        {:else if id === "gazette"}
          <button class="w gaz" onclick={() => sim.newTab("news.ice/")}><small>{t("Ледовые ведомости", "The Ice Gazette")}</small><b>{issue.h}</b><span>{issue.p}</span></button>
        {:else if id === "note"}
          <label class="w note"><small>{t("Заметка", "Note")}</small><textarea bind:value={note} placeholder={t("Запишите что-нибудь...", "Jot something down...")}></textarea></label>
        {/if}
      {/each}
    </div>
    <div class="g q">{#each sim.bookmarks.slice(0, 4) as b (b.url)}<button class="w lk" onclick={() => sim.go(b.url)}><AiFavicon url={b.url} size={18} /><span>{b.title}</span></button>{/each}</div>
    <div class="ft"><button onclick={onassistant}><CometMark size={14} />{t("Открыть ассистента", "Try Assistant")}</button><button class:on={editing} aria-pressed={editing} onclick={() => (editing = !editing)}><Icon name="dots-nine" />{editing ? t("Готово", "Done") : t("Настроить виджеты", "Edit widgets")}</button></div>
  {/if}
</div></div>

<style>
  .h { height: 100%; overflow: auto; background: var(--ai-page); container-type: inline-size; } .c { width: min(640px, 100% - 36px); margin: 0 auto; padding: max(34px, 11vh) 0 40px; display: grid; gap: 11px; }
  button { font: inherit; color: inherit; cursor: pointer; }
  .g { display: grid; grid-template-columns: repeat(4, 1fr); gap: 11px; } .w { position: relative; min-width: 0; height: 148px; border: 1px solid var(--ai-line); border-radius: 11px; background: var(--ai-pop); overflow: hidden; text-align: left; padding: 12px; transition: border-color .12s, transform .12s; } button.w:hover { border-color: var(--ai-acc); transform: translateY(-1px); }
  .card { display: flex; flex-direction: column; justify-content: space-between; } .n { display: flex; align-items: center; gap: 7px; color: var(--ai-muted); font-size: 12px; } .n :global(svg) { color: var(--ai-acc); } .card b { font-size: 13.5px; line-height: 1.32; font-weight: 600; }
  .clock { display: grid; justify-items: center; align-content: center; gap: 6px; padding: 8px; } .clock svg { width: 106px; } .f { fill: var(--ai-page); stroke: var(--ai-line); } .clock line { stroke: var(--ai-muted); stroke-width: .8; } .clock .b { stroke-width: 2; stroke: var(--ai-ink); } .clock .hh { stroke: var(--ai-ink); stroke-width: 4; stroke-linecap: round; } .clock .mm { stroke: var(--ai-ink); stroke-width: 2.6; stroke-linecap: round; } .clock .ss { stroke: #e0572e; stroke-width: 1; } .clock span { font-size: 11.5px; color: var(--ai-muted); }
  .act { padding: 0; } .act svg { width: 100%; height: 100%; } .act span { position: absolute; left: 14px; right: 14px; bottom: 11px; text-align: center; color: #fff; font: 700 10.5px/1.25 "JetBrains Mono", ui-monospace, monospace; text-transform: uppercase; letter-spacing: .02em; text-shadow: 0 1px 4px #000; }
  .chart { display: flex; flex-direction: column; justify-content: space-between; } .hd { display: grid; } .hd b { font-size: 24px; line-height: 1.1; font-weight: 550; } small { color: var(--ai-muted); font-size: 12px; } .chart rect { fill: var(--ai-acc); } .ax { display: flex; justify-content: space-between; } .ax i { font-style: normal; font-size: 10.5px; color: var(--ai-muted); }
  .gaz { display: flex; flex-direction: column; gap: 5px; background: var(--ai-acc); border-color: transparent; color: #fff; } .gaz small { color: rgba(255, 255, 255, .8); } .gaz b { font-size: 15.5px; line-height: 1.2; } .gaz span { font-size: 12.5px; line-height: 1.38; overflow: hidden; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 3; line-clamp: 3; }
  .note { display: flex; flex-direction: column; gap: 5px; background: #fdf3c4; border-color: #ecdf9a; color: #463c10; } .note small { color: #84763a; } .note textarea { flex: 1; resize: none; border: 0; outline: 0; background: none; color: inherit; font: inherit; line-height: 1.4; padding: 0; } .note textarea::placeholder { color: #9d8f52; }
  .lk { height: 42px; display: flex; align-items: center; gap: 9px; padding: 0 12px; } .lk span:last-child { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 13px; }
  .ft { display: flex; justify-content: center; flex-wrap: wrap; gap: 8px; margin-top: 22px; } .ft button, .ed button { display: inline-flex; align-items: center; gap: 7px; min-height: 34px; padding: 0 14px; border: 1px solid var(--ai-line); border-radius: 999px; background: var(--ai-pop); font-size: 13px; } .ft button:hover, .ed button:hover, .ft .on, .ed .on { border-color: var(--ai-acc); color: var(--ai-acc); } .ed { display: flex; flex-wrap: wrap; align-items: center; gap: 7px; padding: 10px 0; } .ed span { color: var(--ai-muted); }
  @container (max-width: 560px) { .g { grid-template-columns: 1fr 1fr; } .card { height: 112px; } .ft button, .ed button { min-height: 42px; } .lk { height: 46px; } }
</style>
