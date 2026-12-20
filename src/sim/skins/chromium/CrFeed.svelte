<!--
  The recommendation feed under a fork's new tab page (Dzen-like tiles in Yandex, Pulse in Atom,
  the news of Coc Coc and QQ): real stories of the .ice chronicle with drawn covers. Like, hide and
  "show more" work and are remembered.
-->
<script lang="ts">
  import Icon from "$lib/Icon.svelte";
  import { mark } from "$lib/icons.js";
  import { iceNews, hash, type News } from "../distinct/kit";
  import type { Cr } from "./kit.svelte";

  interface Props { cr: Cr; title?: string; variant?: "tiles" | "cards" | "list"; step?: number; tabs?: { id: string; label: string }[] }
  let { cr, title, variant = "tiles", step = 8, tabs }: Props = $props();
  const sim = $derived(cr.sim);
  const t = (ru: string, en: string) => cr.t(ru, en);
  // svelte-ignore state_referenced_locally
  let n = $state(step);
  let cat = $state("all");
  const KINDS = $derived(tabs ?? [{ id: "all", label: t("Для вас", "For you") }, { id: "born", label: t("Новинки", "Releases") }, { id: "event", label: t("Хроника", "Chronicle") }, { id: "end", label: t("Прощания", "Farewells") }]);
  const likes = $derived<string[]>(cr.set.x.feedLike ?? []);
  const gone = $derived<string[]>(cr.set.x.feedHide ?? []);
  const id = (x: News) => x.y + x.title;
  // The feed mixes years so that old stories sit next to new ones, the same way every time.
  const all = $derived(iceNews(sim, 400).filter((x) => (cat === "all" || x.kind === cat) && x.text !== x.title.split(": ")[0]).filter((x) => !gone.includes(id(x))).map((x) => ({ x, h: hash(sim.b.id + x.title) })).sort((a, b) => (cat === "all" ? a.h - b.h : b.x.y - a.x.y)).map((v) => v.x));
  const list = $derived(all.slice(0, n));
  const PAL = [["#ff7a59", "#8a2be2"], ["#1fb6ff", "#0b3d91"], ["#34c38f", "#0c5a4c"], ["#f7b733", "#d1495b"], ["#7367f0", "#22224d"], ["#00c2cb", "#2d3e8b"], ["#e85d9e", "#5b2a86"], ["#8ac926", "#1b6b52"]];
  function cover(x: News) {
    const h = hash(x.title), [a, b] = PAL[h % PAL.length], r = 20 + (h >> 4) % 50, c = (h >> 9) % 100, d = (h >> 13) % 70;
    return `radial-gradient(circle at ${c}% ${d % 22}%, rgba(255,255,255,.4) 0 ${8 + (h % 9)}%, transparent ${9 + (h % 9)}%), radial-gradient(circle at ${100 - c}% ${100 - d}%, rgba(0,0,0,.28) 0 ${r / 2}%, transparent ${r / 2 + 1}%), linear-gradient(${(h >> 6) % 360}deg, ${a}, ${b})`;
  }
  const like = (x: News) => cr.saveX("feedLike", likes.includes(id(x)) ? likes.filter((i) => i !== id(x)) : [...likes, id(x)]);
  function hide(x: News) { cr.saveX("feedHide", [...gone, id(x)]); cr.flash(t("Скрыто. Вернуть: кнопка над лентой", "Hidden. Restore it with the button above the feed")); }
</script>

<section class="feed v-{variant}">
  <div class="fh">
    {#if title}<h2>{title}</h2>{/if}
    <div class="ft" role="tablist">{#each KINDS as k (k.id)}<button role="tab" aria-selected={cat === k.id} class:on={cat === k.id} onclick={() => { cat = k.id; n = step; }}>{k.label}</button>{/each}</div>
    {#if gone.length}<button class="rs" onclick={() => cr.saveX("feedHide", [])}><Icon name="eye" size="14px" />{t(`Вернуть скрытые: ${gone.length}`, `Restore hidden: ${gone.length}`)}</button>{/if}
  </div>
  <div class="grid">
    {#each list as x, i (id(x))}
      <article class:wide={variant === "tiles" && (i % 7 === 0 || i % 7 === 4)}>
        <button class="op" onclick={() => sim.go(x.href)} aria-label={x.title}>
          <span class="cv" style:background={cover(x)}>{#if x.b}{@html mark(x.b)}{:else}<b>{x.y}</b>{/if}</span>
          <span class="tx"><b>{x.title}</b><span>{x.text}</span></span>
        </button>
        <footer><small>{x.b ? t("Энциклопедия", "Encyclopedia") : t("Ледовые ведомости", "The Ice Gazette")} · {x.y}</small>
          <button class="ic" class:on={likes.includes(id(x))} onclick={() => like(x)} aria-pressed={likes.includes(id(x))} aria-label={t("Нравится", "Like")} title={t("Нравится", "Like")}><Icon name="heart" size="16px" /></button>
          <button class="ic" onclick={() => hide(x)} aria-label={t("Скрыть", "Hide")} title={t("Меньше такого", "Less like this")}><Icon name="eye-slash" size="16px" /></button></footer>
      </article>
    {/each}
  </div>
  {#if n < all.length}<button class="more" onclick={() => (n += step)}>{t("Показать ещё", "Show more")}</button>{/if}
</section>

<style>
  .feed { width: min(var(--feed-w, 1080px), 100%); margin: 0 auto; color: var(--feed-ink, var(--cr-ink, #1f1f1f)); font: 14px/1.35 var(--cr-font, system-ui); text-align: left; container-type: inline-size; }
  .fh { display: flex; align-items: center; gap: 8px 16px; flex-wrap: wrap; margin: 0 4px 12px; }
  h2 { margin: 0; font: 700 20px/1.2 var(--cr-font, system-ui); }
  .ft { display: flex; gap: 4px; flex-wrap: wrap; }
  .ft button, .rs, .more { display: inline-flex; align-items: center; gap: 6px; min-height: 32px; padding: 0 14px; border: 0; border-radius: 16px; background: transparent; color: inherit; font: 500 13px/1 var(--cr-font, system-ui); cursor: default; }
  .ft button:hover { background: var(--cr-hover, rgba(127, 127, 127, .14)); } .ft .on { background: var(--feed-on, var(--cr-ink, #1f1f1f)); color: var(--feed-on-ink, var(--cr-tool, #fff)); } .ft .on:hover { background: var(--feed-on, var(--cr-ink, #1f1f1f)); }
  .rs { margin-left: auto; background: var(--feed-card, var(--cr-menu-bg, #fff)); }
  .grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; }
  article { display: flex; flex-direction: column; border-radius: var(--feed-r, 18px); overflow: hidden; background: var(--feed-card, var(--cr-menu-bg, #fff)); box-shadow: var(--feed-sh, 0 1px 3px rgba(0, 0, 0, .12)); min-width: 0; }
  .op { flex: 1; display: flex; flex-direction: column; padding: 0; border: 0; background: transparent; color: inherit; font: inherit; text-align: left; cursor: pointer; min-width: 0; }
  .cv { position: relative; height: 132px; display: grid; place-items: center; overflow: hidden; } .cv :global(.mk) { --s: 56px; box-shadow: 0 8px 22px rgba(0, 0, 0, .35); } .cv b { color: #fff; font: 800 44px/1 "Onest", var(--cr-font, system-ui); text-shadow: 0 2px 14px rgba(0, 0, 0, .35); letter-spacing: -.03em; }
  .tx { display: grid; gap: 6px; padding: 12px 14px 4px; } .tx b { font-weight: 600; font-size: 15px; line-height: 1.3; display: -webkit-box; -webkit-line-clamp: 3; line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
  .tx span { font-size: 13px; opacity: .7; display: -webkit-box; -webkit-line-clamp: 2; line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; } .op:hover .tx b { color: var(--feed-hi, var(--cr-accent, #0b57d0)); }
  footer { display: flex; align-items: center; padding: 4px 8px 8px 14px; } footer small { flex: 1; min-width: 0; opacity: .6; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .ic { width: 30px; height: 30px; padding: 0; border: 0; border-radius: 50%; display: grid; place-items: center; background: transparent; color: inherit; opacity: .6; cursor: default; flex: none; } .ic:hover { background: var(--cr-hover, rgba(127, 127, 127, .16)); opacity: 1; } .ic.on { color: #e0245e; opacity: 1; }
  .v-tiles .wide { grid-column: span 2; } .v-tiles .wide .cv { height: 132px; }
  .v-cards .grid { grid-template-columns: repeat(3, 1fr); }
  .v-list .grid { grid-template-columns: 1fr; gap: 8px; } .v-list article { flex-direction: row; align-items: center; } .v-list .op { flex-direction: row; } .v-list .tx { align-content: center; padding: 8px 14px; gap: 3px; } .v-list .tx b { -webkit-line-clamp: 2; line-clamp: 2; } .v-list .cv { width: 150px; height: 96px; flex: none; } .v-list .cv :global(.mk) { --s: 38px; } .v-list .cv b { font-size: 30px; } .v-list footer { flex: none; width: 210px; padding-right: 14px; }
  .more { display: flex; justify-content: center; width: 100%; min-height: 42px; margin: 16px 0 8px; background: var(--feed-card, var(--cr-menu-bg, #fff)); border-radius: 14px; } .more:hover { filter: brightness(.97); }
  @container (max-width: 820px) { .grid, .v-cards .grid { grid-template-columns: repeat(2, 1fr); } .v-list footer { width: 100px; } .v-list footer small { display: none; } }
  @container (max-width: 520px) { .grid, .v-cards .grid { grid-template-columns: 1fr; } .v-tiles .wide { grid-column: auto; } .v-list .cv { width: 96px; } .v-list .tx span { display: none; } .ic { width: 40px; height: 40px; } }
</style>
