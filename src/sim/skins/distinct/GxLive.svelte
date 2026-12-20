<!--
  The Twitch panel of Opera GX: channels you follow go live and offline by themselves, a live one plays
  in the panel (drawn on a canvas) with its chat, and can be popped out over the page.
-->
<script lang="ts" module>
  export interface Chan { id: string; ru: string; en: string; what: [string, string]; color: string }
  export const CHANS: Chan[] = [
    { id: "walrus", ru: "МоржНаЛунке", en: "WalrusAtTheHole", what: ["Подлёдная рыбалка, день 12", "Ice fishing, day 12"], color: "#5b7083" },
    { id: "seal", ru: "ТюленьСпидран", en: "SealSpeedruns", what: ["Тест рендеринга на время", "Rendering test speedrun"], color: "#3f8fbf" },
    { id: "gull", ru: "ЧайкаВЭфире", en: "GullOnAir", what: ["Читаем Ледовые ведомости вслух", "Reading the Ice Gazette aloud"], color: "#c0392b" },
    { id: "penguin", ru: "Пингвин1997", en: "Penguin1997", what: ["Верстаю страничку таблицами", "Building my page with tables"], color: "#4a4ad0" },
  ];
</script>

<script lang="ts">
  import type { Sim } from "$lib/sim.svelte";
  import Icon from "$lib/Icon.svelte";
  import GxVideo from "./GxVideo.svelte";
  interface Props { sim: Sim; live: string[]; watch: string | null; popped: boolean; onwatch: (id: string | null) => void; onpop: () => void; onclose?: () => void }
  let { sim, live, watch, popped, onwatch, onpop, onclose }: Props = $props();
  const L = (ru: string, en: string) => sim.t(ru, en);
  let lines = $state<{ who: string; c: string; text: string }[]>([]);
  let text = $state("");
  const SAY: [string, string][] = [["клюёт!", "a bite!"], ["привет из-за тороса", "hi from behind the hummock"], ["а звук у всех есть?", "does everyone have sound?"], ["ахаха", "hahaha"], ["это рекорд?", "is that a record?"], ["первый раз на стриме", "first time here"], ["подо льдом кто-то есть", "there is someone under the ice"]];
  const ch = $derived(CHANS.find((c) => c.id === watch) ?? null);
  $effect(() => {
    if (!watch) return;
    const line = (n: number) => { const c = CHANS[(n * 5 + 1) % 4]; return { who: L(c.ru, c.en), c: c.color, text: L(...SAY[n % SAY.length]) }; };
    let k = 6;
    lines = Array.from({ length: k }, (_, n) => line(n));
    const id = setInterval(() => { lines = [...lines.slice(-30), line(k++)]; }, 1900);
    return () => clearInterval(id);
  });
</script>

<section class="lv" aria-label="Twitch">
  <header>{#if ch}<button class="ib" aria-label={L("К списку каналов", "Back to channels")} onclick={() => onwatch(null)}><Icon name="arrow-left" /></button>{/if}<b>{ch ? L(ch.ru, ch.en) : "Twitch"}</b>{#if onclose}<button class="ib" aria-label={L("Закрыть", "Close")} onclick={onclose}><Icon name="x" /></button>{/if}</header>
  {#if ch}
    {#if popped}<div class="gone"><p>{L("Видео открыто в отдельном окне", "The video is popped out")}</p><button onclick={onpop}>{L("Вернуть сюда", "Bring it back")}</button></div>
    {:else}<div class="vd"><GxVideo id={ch.id} /><button class="pop" onclick={onpop}><Icon name="picture-in-picture" />{L("Отдельно", "Pop out")}</button></div>{/if}
    <p class="wh">{L(...ch.what)}</p>
    <div class="chat">{#each lines as l, i (i)}<p><b style:color={l.c}>{l.who}</b> {l.text}</p>{/each}</div>
    <form onsubmit={(e) => { e.preventDefault(); if (text.trim()) { lines = [...lines, { who: L("Вы", "You"), c: "var(--k-acc)", text: text.trim() }]; text = ""; } }}><input bind:value={text} placeholder={L("Сообщение в чат", "Send a message")} aria-label={L("Сообщение в чат", "Send a message")} /><button disabled={!text.trim()} aria-label={L("Отправить", "Send")}><Icon name="arrow-up" /></button></form>
  {:else}
    <h3>{L("Вы следите", "Followed channels")}</h3>
    {#each [...CHANS].sort((a, b) => +live.includes(b.id) - +live.includes(a.id)) as c (c.id)}
      {@const on = live.includes(c.id)}
      <button class="ch" class:on disabled={!on} onclick={() => onwatch(c.id)}><i style:background={c.color}>{L(c.ru, c.en)[0]}</i><span><b>{L(c.ru, c.en)}</b><small>{on ? L(...c.what) : L("Не в эфире", "Offline")}</small></span>{#if on}<em>LIVE</em>{/if}</button>
    {/each}
  {/if}
</section>

<style>
  .lv { display: flex; flex-direction: column; height: 100%; min-height: 0; background: var(--k-bg); color: var(--k-ink); font-size: 13px; } header { display: flex; align-items: center; gap: 4px; min-height: 50px; padding: 0 8px 0 14px; font-size: 15px; } header b { flex: 1; }
  .ib { width: 34px; height: 34px; display: grid; place-items: center; border: 0; background: transparent; font-size: 16px; cursor: pointer; } .ib:hover { background: var(--k-hi); }
  h3 { margin: 4px 14px 8px; font-size: 12px; color: var(--k-mut); text-transform: uppercase; letter-spacing: .06em; } .ch { display: flex; align-items: center; gap: 12px; padding: 9px 14px; border: 0; background: transparent; text-align: left; cursor: pointer; } .ch:disabled { opacity: .5; cursor: default; } .ch:hover:not(:disabled) { background: var(--k-hi); }
  i { flex: none; width: 36px; height: 36px; border-radius: 50%; display: grid; place-items: center; color: #fff; font: 700 14px/1 system-ui; } .ch.on i { box-shadow: 0 0 0 2px var(--k-bg), 0 0 0 4px var(--k-acc); } .ch span { flex: 1; min-width: 0; display: flex; flex-direction: column; } small { color: var(--k-mut); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; } em { font: 700 10px/1 system-ui; padding: 4px 6px; background: var(--k-acc); color: var(--k-acc-ink, #fff); }
  .vd { position: relative; aspect-ratio: 16 / 9; background: #000; } .pop { position: absolute; left: 50%; top: 10px; translate: -50% 0; display: flex; align-items: center; gap: 7px; height: 32px; padding: 0 14px; border: 0; border-radius: 4px; background: rgba(0, 0, 0, .7); color: #fff !important; cursor: pointer; } .pop:hover { background: var(--k-acc); }
  .gone { display: grid; justify-items: center; gap: 8px; padding: 22px; background: #000; color: #fff; } .gone p { margin: 0; } .gone button { height: 34px; padding: 0 14px; border: 1px solid var(--k-acc); background: transparent; cursor: pointer; } .wh { margin: 10px 14px; font-weight: 600; }
  .chat { flex: 1; min-height: 0; overflow: auto; padding: 4px 14px; border-top: 1px solid var(--k-line); display: flex; flex-direction: column; justify-content: flex-end; } .chat p { margin: 4px 0; } form { display: flex; gap: 8px; padding: 10px; } input { flex: 1; min-width: 0; height: 36px; padding: 0 12px; border: 1px solid var(--k-line); background: var(--k-field); color: var(--k-ink); font: inherit; outline: 0; } input:focus { border-color: var(--k-acc); } form button { width: 38px; border: 0; background: var(--k-acc); color: var(--k-acc-ink, #fff) !important; cursor: pointer; } form button:disabled { opacity: .4; }
</style>
