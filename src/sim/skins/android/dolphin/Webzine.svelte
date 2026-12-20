<!-- Webzine: the sites of the .ice web laid out as a magazine, columns of cards that turn by swiping or with the tabs. -->
<script lang="ts">
  import Icon from "$lib/Icon.svelte";
  import type { Mob } from "../parts/mob.svelte";
  import { peek } from "../../oldphones/kit/pages";
  let { m, close }: { m: Mob<any>; close: () => void } = $props();
  interface Card { title: string; text: string; url: string; img?: string }
  let i = $state(0);
  const COLS: [string, string, string][] = [["news.ice/", "Ведомости", "Gazette"], ["wiki.ice/", "Энциклопедия", "Encyclopedia"], ["search.ice/?q=" + encodeURIComponent("chrome"), "Chrome", "Chrome"], ["home.ice/", "Льдина", "The Floe"]];
  // Articles are cut out of the real pages: a link with the text around it makes a card.
  const cards = $derived.by<Card[]>(() => {
    const d = new DOMParser().parseFromString(peek(m.sim, COLS[i][0]).html, "text/html"), out: Card[] = [];
    for (const a of d.querySelectorAll<HTMLAnchorElement>("a[href]")) {
      const url = a.getAttribute("href")!, title = a.textContent!.trim();
      if (!/\.ice\//.test(url) || title.length < 4 || out.some((c) => c.url === url)) continue;
      const box = a.closest("li, p, tr, dd, div"), text = (box?.textContent ?? "").replace(/\s+/g, " ").replace(title, "").replace(/\s+([.,:;])/g, "$1").replace(/^[\s:,.()]+/, "").trim();
      out.push({ url, title, text: text.slice(0, 150), img: box?.querySelector("img")?.getAttribute("src") ?? undefined });
      if (out.length >= 14) break;
    }
    return out;
  });
  let x0 = 0;
</script>

<div class="h-view zine" role="dialog" aria-label="Webzine">
  <div class="h-top"><button onclick={close}><Icon name="caret-left" size="20px" />Webzine</button><span class="sp"></span><button class="h-ab" onclick={() => m.go(COLS[i][0])} aria-label={m.t("Открыть сам сайт", "Open the site itself")}><Icon name="globe-simple" /></button></div>
  <div class="cols" role="tablist">{#each COLS as c, k (c[0])}<button role="tab" aria-selected={k === i} class:on={k === i} onclick={() => (i = k)}>{m.t(c[1], c[2])}</button>{/each}</div>
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div class="h-list" onpointerdown={(e) => (x0 = e.clientX)} onpointerup={(e) => { const d = e.clientX - x0; if (Math.abs(d) > 60) i = Math.max(0, Math.min(COLS.length - 1, i + (d < 0 ? 1 : -1))); }}>
    {#key i}<div class="mag">{#each cards as c, k (c.url)}{@const f = m.fav(c.url)}<button class:big={k % 5 === 0} onclick={() => m.go(c.url)}><span class="im" style:--c={f?.color ?? "#4b6b3c"} style:--a="{(k * 47) % 180}deg">{#if c.img}<img src={c.img} alt="" />{:else}{c.title[0].toUpperCase()}{/if}</span><b>{c.title}</b>{#if c.text}<small>{c.text}</small>{/if}</button>{/each}</div>{/key}
  </div>
</div>

<style>
  .zine { background: #dcdcd8; } .cols { flex: none; display: flex; overflow-x: auto; background: #2b2d2a; color: #cfd2cb; } .cols button { flex: 1 0 auto; min-height: 42px; padding: 0 13px; border: 0; border-bottom: 3px solid transparent; background: transparent; font-size: 14px; } .cols .on { color: #fff; border-color: var(--h-acc); }
  .mag { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; padding: 8px; animation: s .2s; } @keyframes s { from { opacity: 0; transform: translateX(24px); } } .mag button { display: flex; flex-direction: column; min-width: 0; padding: 0 0 9px; border: 0; background: #fff; color: #222; text-align: left; box-shadow: 0 1px 3px rgba(0, 0, 0, .3); } .mag button:active { filter: brightness(.9); } .big { grid-column: 1 / -1; }
  .im { height: 66px; display: grid; place-items: center; overflow: hidden; color: rgba(255, 255, 255, .9); font: 700 34px/1 var(--a-font); background: repeating-linear-gradient(var(--a), rgba(255, 255, 255, .13) 0 9px, transparent 9px 22px), var(--c); } .big .im { height: 118px; font-size: 60px; } .im img { height: 80%; } b { padding: 8px 9px 2px; font: 700 14.5px/1.25 var(--a-font); overflow-wrap: anywhere; } .big b { font-size: 18px; } small { padding: 0 9px; color: #666; font-size: 12.5px; display: -webkit-box; -webkit-line-clamp: 4; line-clamp: 4; -webkit-box-orient: vertical; overflow: hidden; }
</style>
