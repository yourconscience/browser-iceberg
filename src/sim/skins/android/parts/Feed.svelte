<!-- News cards made from the .ice chronicle, with generated pictures: Discover, Edge, Opera, Yandex. -->
<script lang="ts">
  import Icon from "$lib/Icon.svelte";
  import { mark } from "$lib/icons.js";
  import { iceNews, hash, type News } from "$sim/skins/distinct/kit";
  import type { Mob } from "./mob.svelte";
  interface Props { m: Mob<any>; look?: "cards" | "mag" | "rows"; max?: number; skip?: number; tools?: boolean }
  let { m, look = "cards", max = 12, skip = 0, tools = true }: Props = $props();
  let gone = $state<string[]>([]);
  let liked = $state<string[]>([]);
  let menu = $state<string | null>(null);
  let shown = $state(6);
  const all = $derived(iceNews(m.ui, 60).slice(skip).filter((n) => !gone.includes(n.title)));
  const list = $derived(all.slice(0, Math.min(max, shown)));
  const SRC = ["Ледовые ведомости", "The Ice Gazette"], WK = ["Энциклопедия браузеров", "Browser Encyclopedia"];
  const src = (n: News) => (n.kind === "event" ? m.t(SRC[0], SRC[1]) : m.t(WK[0], WK[1]));
  function art(n: News) {
    const h = hash(n.title), a = h % 360, b = (a + 40 + (h >> 4) % 90) % 360, x = 10 + (h >> 7) % 70, y = 10 + (h >> 11) % 40;
    return `radial-gradient(circle at ${x}% ${y}%, hsl(${b} 90% 84% / .9) 0 6%, transparent 26%), linear-gradient(${150 + (h % 50)}deg, hsl(${a} 62% 62%) 0 46%, transparent 46.4%), linear-gradient(${200 + (h % 40)}deg, hsl(${b} 55% 46%) 0 58%, transparent 58.4%), hsl(${a} 60% 30%)`;
  }
</script>

<div class="fd {look}">
  {#each list as n, i (n.title)}
    <article class:big={look === "mag" && i % 5 === 0}>
      <button class="o" onclick={() => m.sim.go(n.href)}>
        <span class="im" style:background={art(n)}>{#if n.b}{@html mark(n.b, "fmk")}{:else}<b>{n.y}</b>{/if}</span>
        <span class="tx"><b>{n.title}</b>{#if look === "cards" && n.kind === "born" && i % 3 === 0}<span>{n.text}</span>{/if}</span>
      </button>
      <div class="ft"><span>{src(n)} · {n.y}</span>
        {#if tools}
          <button class="ib" class:acc={liked.includes(n.title)} aria-pressed={liked.includes(n.title)} onclick={() => (liked = liked.includes(n.title) ? liked.filter((x) => x !== n.title) : [...liked, n.title])} aria-label={m.t("Нравится", "Like")}><Icon name="heart" /></button>
          <button class="ib" aria-expanded={menu === n.title} onclick={() => (menu = menu === n.title ? null : n.title)} aria-label={m.t("Действия с карточкой", "Card options")}><Icon name="dots-three-vertical" /></button>
        {/if}
      </div>
      {#if menu === n.title}
        <div class="mm">
          <button onclick={() => { menu = null; m.behind(n.href); }}><Icon name="plus" />{m.t("В новой вкладке", "Open in new tab")}</button>
          <button onclick={() => { menu = null; m.later(n.href, n.title); }}><Icon name="book-open" />{m.t("Прочитать позже", "Read later")}</button>
          <button onclick={() => { gone = [...gone, n.title]; menu = null; m.say(m.t("Карточка скрыта", "Story hidden"), m.t("Вернуть", "Undo"), () => (gone = gone.filter((x) => x !== n.title))); }}><Icon name="eye-slash" />{m.t("Скрыть", "Hide this story")}</button>
        </div>
      {/if}
    </article>
  {/each}
  {#if list.length < Math.min(max, all.length)}<button class="btn more" onclick={() => (shown += 6)}>{m.t("Показать ещё", "Show more")}</button>{/if}
</div>

<style>
  .fd { display: grid; gap: 12px; }
  article { position: relative; border-radius: var(--fd-r, 22px); overflow: hidden; background: var(--fd-bg, var(--a-surf)); }
  .o { width: 100%; border: 0; padding: 0; background: transparent; text-align: left; display: block; }
  .im { position: relative; display: grid; place-items: center; height: 178px; color: #fff; overflow: hidden; } .im > b { font: 800 52px/1 var(--font-d); letter-spacing: -.04em; text-shadow: 0 2px 18px rgba(0, 0, 0, .35); } .im :global(.fmk) { --s: 64px; box-shadow: 0 8px 26px rgba(0, 0, 0, .35); }
  .tx { display: grid; gap: 4px; padding: 12px 16px 2px; } .tx b { font-weight: 500; font-size: 17px; line-height: 1.3; display: -webkit-box; -webkit-line-clamp: 3; line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; } .tx span { color: var(--a-mut); font-size: 14px; display: -webkit-box; -webkit-line-clamp: 2; line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
  .ft { display: flex; align-items: center; padding: 0 4px 4px 16px; min-height: 46px; font-size: 12.5px; color: var(--a-mut); } .ft span { flex: 1; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; } .ft .ib { width: 40px; height: 40px; font-size: 19px; }
  .mm { display: grid; border-top: 1px solid var(--a-line); } .mm button { border: 0; background: transparent; min-height: 46px; padding: 0 16px; display: flex; align-items: center; gap: 14px; text-align: left; } .mm button :global(svg) { font-size: 20px; color: var(--a-mut); }
  .rows { gap: 0; } .rows article { background: transparent; border-radius: 0; border-bottom: 1px solid var(--a-line); } .rows .o { display: flex; flex-direction: row-reverse; gap: 12px; padding: 14px 4px 0; } .rows .im { flex: none; width: 92px; height: 72px; border-radius: 14px; } .rows .im > b { font-size: 24px; } .rows .im :global(.fmk) { --s: 36px; } .rows .tx { flex: 1; min-width: 0; padding: 0; align-content: start; } .rows .tx b { font-size: 16px; } .rows .ft { padding-left: 0; }
  .mag { grid-template-columns: 1fr 1fr; gap: 10px; } .mag .big { grid-column: 1 / -1; } .mag article { border-radius: var(--fd-r, 16px); display: flex; flex-direction: column; } .mag .o { flex: 1; } .mag .im { height: 104px; } .mag .im > b { font-size: 32px; } .mag .im :global(.fmk) { --s: 40px; } .mag .big .im { height: 186px; } .mag .tx { padding: 10px 12px 0; } .mag .tx b { font-size: 14.5px; } .mag .big .tx b { font-size: 18px; } .mag .ft { padding-left: 12px; } .mag .ft .ib { width: 32px; } .mag .more { grid-column: 1 / -1; } .mag .mm { grid-column: 1 / -1; }
  .more { justify-self: center; min-height: 44px; }
</style>
