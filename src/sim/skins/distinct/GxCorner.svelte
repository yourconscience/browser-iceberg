<!-- GX Corner: free games, deals, a release calendar and news. The games are fictional and live on the Floe. -->
<script lang="ts">
  import type { Sim } from "$lib/sim.svelte";
  import Icon from "$lib/Icon.svelte";
  import { Persist } from "./store.svelte";
  import { iceNews } from "./kit";
  import GxGame from "./GxGame.svelte";
  let { sim }: { sim: Sim } = $props();
  const L = (ru: string, en: string) => sim.t(ru, en);
  let tab = $state<"free" | "deals" | "cal" | "news">("free");
  let genre = $state("all");
  let sort = $state<"off" | "price">("off");
  // svelte-ignore state_referenced_locally
  const mine = new Persist<{ wish: string[]; owned: string[]; fish: number }>(sim, "corner", { wish: [], owned: [], fish: 60 });
  type G = { id: string; ru: string; en: string; genre: "race" | "puzzle" | "rpg"; price: number; off: number; in: number; c: [string, string]; d: [string, string] };
  const GAMES: G[] = [
    { id: "hummock", ru: "Гонки по торосам", en: "Hummock Racer", genre: "race", price: 30, off: 60, in: -40, c: ["#ff7a1a", "#7a0f2b"], d: ["Собачьи упряжки против снегоходов.", "Dog sleds against snowmobiles."] },
    { id: "berg", ru: "Ледокол", en: "Berg Breaker", genre: "puzzle", price: 20, off: 75, in: -120, c: ["#2bb7ff", "#0b2c6b"], d: ["Расколите айсберг так, чтобы никого не уронить.", "Split the iceberg without dropping anyone."] },
    { id: "modem", ru: "Тайна занятого модема", en: "The Busy Modem", genre: "rpg", price: 40, off: 50, in: -15, c: ["#8f5bff", "#1d1147"], d: ["Детектив 1997 года: кто всё время в интернете?", "A 1997 mystery: who is always online?"] },
    { id: "walrus", ru: "Моржовое королевство", en: "Walrus Kingdom", genre: "rpg", price: 50, off: 30, in: 12, c: ["#19e3b1", "#0a3b3f"], d: ["Дипломатия, рыба и очень большие усы.", "Diplomacy, fish and very large whiskers."] },
    { id: "floe", ru: "Дрейф", en: "Floe Drift", genre: "race", price: 25, off: 0, in: 26, c: ["#ff3df0", "#3a0c52"], d: ["Гонки на тающих льдинах.", "Racing on melting floes."] },
    { id: "tree", ru: "Древо", en: "Family Tree", genre: "puzzle", price: 15, off: 0, in: 47, c: ["#ffc531", "#6b3d00"], d: ["Соберите родословную браузеров на время.", "Put the browser family together against the clock."] },
  ];
  const cost = (g: G) => Math.round(g.price * (1 - g.off / 100));
  const out = $derived(GAMES.filter((g) => g.in <= 0 && (genre === "all" || g.genre === genre)).sort((a, z) => (sort === "off" ? z.off - a.off : cost(a) - cost(z))));
  const soon = $derived(GAMES.filter((g) => g.in > 0));
  const date = (g: G) => new Date(Date.now() + g.in * 864e5).toLocaleDateString(sim.lang === "ru" ? "ru-RU" : "en-GB", { day: "numeric", month: "long" });
  const news = $derived(iceNews(sim, 9));
  function wish(id: string) { mine.patch({ wish: mine.v.wish.includes(id) ? mine.v.wish.filter((x) => x !== id) : [...mine.v.wish, id] }); }
  function buy(g: G) { if (mine.v.fish >= cost(g)) mine.patch({ fish: mine.v.fish - cost(g), owned: [...mine.v.owned, g.id] }); else sim.alert(L(`Нужно рыбы: ${cost(g)}. У вас: ${mine.v.fish}. Вернуть рыбу можно, отказавшись от купленной игры.`, `You need ${cost(g)} fish and have ${mine.v.fish}. Return a game you bought to get fish back.`), { title: "GX Corner", icon: "warn" }); }
  const T = $derived([["free", "gift", L("Бесплатно", "Free games")], ["deals", "tag", L("Скидки", "Deals")], ["cal", "calendar-blank", L("Календарь", "Release calendar")], ["news", "newspaper", L("Новости", "News")]] as const);
</script>

<div class="co">
  <header><div><h1>GX CORNER</h1><p>{L("Игры, скидки и даты выхода в одном углу", "Games, deals and release dates in one corner")}</p></div><span class="fish" title={L("Рыба: валюта Льдины", "Fish: the currency of the Floe")}><Icon name="coins" />{mine.v.fish} {L("рыбы", "fish")}</span></header>
  <nav>{#each T as [k, ic, lab] (k)}<button class:on={tab === k} onclick={() => (tab = k)}><Icon name={ic} />{lab}</button>{/each}</nav>
  {#if tab === "free"}
    <div class="two"><div><h2>{L("Бесплатно на этой неделе", "Free this week")}</h2><GxGame {sim} /></div>
      <aside><h2>{L("Скоро выйдут", "Coming soon")}</h2>{#each soon as g (g.id)}{@render row(g)}{/each}</aside></div>
  {:else if tab === "deals"}
    <div class="fl"><div class="seg">{#each [["all", L("Все", "All")], ["race", L("Гонки", "Racing")], ["puzzle", L("Головоломки", "Puzzle")], ["rpg", L("Ролевые", "RPG")]] as [k, lab] (k)}<button class:on={genre === k} onclick={() => (genre = k)}>{lab}</button>{/each}</div>
      <select bind:value={sort} aria-label={L("Сортировка", "Sort")}><option value="off">{L("По скидке", "Biggest discount")}</option><option value="price">{L("По цене", "Lowest price")}</option></select></div>
    <div class="gr">{#each out as g (g.id)}<article>{@render art(g)}<div class="in"><b>{L(g.ru, g.en)}</b><p>{L(...g.d)}</p><div class="pr-r"><em>-{g.off}%</em><s>{g.price}</s><strong>{cost(g)}</strong>
      {#if mine.v.owned.includes(g.id)}<button onclick={() => mine.patch({ owned: mine.v.owned.filter((x) => x !== g.id), fish: mine.v.fish + cost(g) })}>{L("Вернуть", "Refund")}</button>{:else}<button class="pri" onclick={() => buy(g)}>{L("Купить", "Buy")}</button>{/if}</div></div></article>{:else}<p>{L("В этом жанре скидок нет.", "No deals in this genre.")}</p>{/each}</div>
  {:else if tab === "cal"}
    <div class="cal">{#each soon as g (g.id)}<div class="cr"><time>{date(g)}</time>{@render row(g)}</div>{/each}</div>
  {:else}
    <div class="nw">{#each news as n (n.href + n.title)}<button onclick={() => sim.go(n.href)}><em>{n.y}</em><span><b>{n.title}</b>{#if n.text}<small>{n.text}</small>{/if}</span></button>{/each}</div>
  {/if}
</div>

{#snippet art(g: G)}<div class="art" style="--a:{g.c[0]};--b:{g.c[1]}"><b>{L(g.ru, g.en)[0]}</b></div>{/snippet}
{#snippet row(g: G)}
  {@const w = mine.v.wish.includes(g.id)}
  <div class="rw">{@render art(g)}<div><b>{L(g.ru, g.en)}</b><small>{L(...g.d)}</small>{#if tab === "free"}<small>{date(g)}</small>{/if}</div><button class:on={w} aria-pressed={w} onclick={() => wish(g.id)}><Icon name={w ? "check" : "bell"} />{w ? L("Напомним", "Reminder set") : L("Напомнить", "Remind me")}</button></div>
{/snippet}

<style>
  .co { height: 100%; overflow: auto; padding: 26px clamp(14px, 4cqw, 48px) 48px; background: radial-gradient(80% 60% at 80% 0%, color-mix(in srgb, var(--k-acc) 26%, transparent), transparent), var(--k-bg); color: var(--k-ink); }
  header { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; } h1 { margin: 0; font: 900 34px/1 var(--font-d, system-ui); letter-spacing: .02em; color: var(--k-ink); text-shadow: 0 0 28px color-mix(in srgb, var(--k-acc) 70%, transparent); } header p { margin: 8px 0 0; color: var(--k-mut); }
  .fish { flex: none; display: flex; align-items: center; gap: 8px; padding: 8px 14px; border: 1px solid var(--k-line); background: var(--k-pop); font-weight: 600; }
  button { cursor: pointer; } nav { display: flex; gap: 6px; margin: 22px 0; overflow-x: auto; } nav button { flex: none; display: flex; align-items: center; gap: 8px; height: 40px; padding: 0 18px; border: 1px solid var(--k-line); background: var(--k-pop); font-weight: 600; } nav .on { border-color: var(--k-acc); color: var(--k-acc); box-shadow: inset 0 -2px 0 var(--k-acc); }
  h2 { margin: 0 0 12px; font-size: 16px; } .two { display: grid; grid-template-columns: minmax(0, 2fr) minmax(0, 1fr); gap: 24px; }
  .rw { display: grid; grid-template-columns: 54px 1fr auto; align-items: center; gap: 12px; padding: 8px; margin-bottom: 8px; background: var(--k-pop); border: 1px solid var(--k-line); } .rw > div:nth-child(2) { display: flex; flex-direction: column; min-width: 0; } small { color: var(--k-mut); font-size: 12px; }
  .rw button { display: flex; align-items: center; gap: 6px; min-height: 32px; padding: 0 10px; border: 1px solid var(--k-line); background: transparent; font-size: 12px; } .rw .on { border-color: var(--k-acc); color: var(--k-acc); } .two .rw { grid-template-columns: 54px 1fr; } .two .rw button { grid-column: 1 / -1; justify-content: center; }
  .art { aspect-ratio: 1; display: grid; place-items: center; color: #fff; background: radial-gradient(90% 90% at 25% 15%, var(--a), transparent 75%), var(--b); } .art b { font: 900 26px/1 var(--font-d, system-ui); }
  .fl { display: flex; justify-content: space-between; gap: 12px; flex-wrap: wrap; margin-bottom: 14px; } .seg { display: flex; flex-wrap: wrap; } .seg button { height: 34px; padding: 0 14px; border: 1px solid var(--k-line); background: transparent; } .seg .on { background: color-mix(in srgb, var(--k-acc) 16%, transparent); border-color: var(--k-acc); } select { height: 34px; padding: 0 10px; border: 1px solid var(--k-line); background: var(--k-pop); color: var(--k-ink); font: inherit; }
  .gr { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 14px; } article { background: var(--k-pop); border: 1px solid var(--k-line); } article .art { aspect-ratio: 16 / 9; } article .art b { font-size: 56px; } .in { padding: 12px; } .in p { margin: 6px 0 12px; color: var(--k-mut); font-size: 13px; min-height: 36px; }
  .pr-r { display: flex; align-items: center; gap: 8px; } .pr-r em { font-style: normal; font-weight: 700; padding: 3px 7px; background: var(--k-acc); color: var(--k-acc-ink, #fff); } s { color: var(--k-mut); } .pr-r button { margin-left: auto; height: 34px; padding: 0 16px; border: 1px solid var(--k-line); background: transparent; font-weight: 600; } .pr-r .pri { background: var(--k-acc); border-color: transparent; color: var(--k-acc-ink, #fff) !important; }
  .cr { display: grid; grid-template-columns: 110px 1fr; align-items: center; gap: 14px; } .cr time { font-weight: 700; color: var(--k-acc); }
  .nw { display: grid; grid-template-columns: repeat(auto-fill, minmax(290px, 1fr)); gap: 10px; } .nw button { display: flex; gap: 14px; padding: 14px; border: 1px solid var(--k-line); background: var(--k-pop); text-align: left; } .nw button:hover { border-color: var(--k-acc); } .nw em { font: 800 18px/1.2 var(--font-d, system-ui); color: var(--k-acc); } .nw span { display: flex; flex-direction: column; gap: 4px; min-width: 0; } .nw small { display: -webkit-box; -webkit-line-clamp: 2; line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
  @container (max-width: 760px) { .two { grid-template-columns: 1fr; } .cr { grid-template-columns: 1fr; gap: 4px; } h1 { font-size: 25px; } .rw { grid-template-columns: 46px 1fr; } .rw button { grid-column: 1 / -1; justify-content: center; min-height: 40px; } }
</style>
