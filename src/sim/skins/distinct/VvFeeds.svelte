<!-- Vivaldi's feed reader: the feeds of the .ice web (news and the encyclopedia), read state kept. -->
<script lang="ts">
  import type { Sim } from "$lib/sim.svelte";
  import Icon from "$lib/Icon.svelte";
  import { Persist } from "./store.svelte";
  import { iceNews, type News } from "./kit";
  interface Props { sim: Sim; on: string[]; onset: (v: string[]) => void; onclose?: () => void; page?: boolean }
  let { sim, on, onset, onclose, page = false }: Props = $props();
  const L = (ru: string, en: string) => sim.t(ru, en);
  // svelte-ignore state_referenced_locally
  const read = new Persist<string[]>(sim, "feeds.read", []);
  let open = $state<string | null>(null);
  let unreadOnly = $state(false);
  const FEEDS = $derived([["news", "event", L("Ледовые ведомости: хроника", "The Ice Gazette: chronicle"), "#8a4b14"], ["born", "born", L("Энциклопедия: новые браузеры", "Encyclopedia: new browsers"), "#2a86d1"], ["end", "end", L("Энциклопедия: прощания", "Encyclopedia: farewells"), "#6b6b78"]] as [string, string, string, string][]);
  const all = $derived(iceNews(sim, 400));
  // Stable in both languages: the kind, the year, the address and the place among the items that share them.
  const keys = $derived.by(() => { const c: Record<string, number> = {}; return new Map(all.map((n) => { const k = `${n.kind}|${n.y}|${n.href}`; c[k] = (c[k] ?? 0) + 1; return [n, `${k}|${c[k]}`] as const; })); });
  const key = (n: News) => keys.get(n)!;
  const list = $derived(all.filter((n) => FEEDS.some(([id, k]) => on.includes(id) && k === n.kind)).filter((n) => !unreadOnly || !read.v.includes(key(n)) || key(n) === open).slice(0, 60));
  const left = (k: string) => all.filter((n) => n.kind === k).slice(0, 60).filter((n) => !read.v.includes(key(n))).length;
  function pick(k: string) { open = open === k ? null : k; if (!read.v.includes(k)) read.v = [...read.v, k]; }
</script>

<section class="fd" class:page aria-label={L("Ленты", "Feeds")}>
  <header><b>{L("Ленты", "Feeds")}</b><button class="sm" class:on={unreadOnly} aria-pressed={unreadOnly} onclick={() => (unreadOnly = !unreadOnly)}>{L("Непрочитанные", "Unread")}</button><button class="sm" disabled={list.every((n) => read.v.includes(key(n)))} onclick={() => (read.v = [...new Set([...read.v, ...list.map(key)])])}>{L("Прочитать всё", "Mark all read")}</button>{#if onclose}<button class="ib" aria-label={L("Закрыть", "Close")} onclick={onclose}><Icon name="x" /></button>{/if}</header>
  <div class="src">{#each FEEDS as [id, k, lab, c] (id)}{@const s = on.includes(id)}<button role="checkbox" aria-checked={s} class:off={!s} onclick={() => onset(s ? on.filter((x) => x !== id) : [...on, id])}><i style:background={c}><Icon name="rss" /></i><span>{lab}</span>{#if s}<em>{left(k)}</em>{/if}</button>{/each}</div>
  <div class="ls">
    {#each list as n (key(n))}
      {@const k = key(n)}
      <article class:un={!read.v.includes(k)} class:open={open === k}><button class="h" aria-expanded={open === k} onclick={() => pick(k)}><time>{n.y}</time><span>{n.title}</span></button>{#if open === k}<div class="bd"><p>{n.text}</p><button class="go" onclick={() => sim.go(n.href)}>{L("Открыть статью", "Open article")}</button></div>{/if}</article>
    {:else}<p class="e">{on.length ? L("Всё прочитано.", "You are all caught up.") : L("Включите хотя бы одну ленту выше.", "Turn on at least one feed above.")}</p>{/each}
  </div>
</section>

<style>
  .fd { display: flex; flex-direction: column; height: 100%; min-height: 0; background: var(--k-bg); color: var(--k-ink); font-size: 13.5px; } .fd.page { padding: 0 max(16px, calc(50% - 400px)); } header { display: flex; align-items: center; gap: 4px; min-height: 48px; padding: 0 8px 0 14px; } header b { flex: 1; font-size: 15px; } button { cursor: pointer; }
  .sm { min-height: 28px; padding: 0 8px; border: 1px solid transparent; border-radius: var(--k-r); background: transparent; font-size: 12px; color: var(--k-acc) !important; } .sm:hover:not(:disabled) { background: var(--k-hi); } .sm.on { border-color: var(--k-acc); } .sm:disabled { opacity: .4; cursor: default; } .ib { width: 32px; height: 32px; display: grid; place-items: center; border: 0; background: transparent; } .ib:hover { background: var(--k-hi); }
  .src { padding: 0 8px 8px; border-bottom: 1px solid var(--k-line); } .src button { width: 100%; display: flex; align-items: center; gap: 10px; min-height: 34px; padding: 0 8px; border: 0; border-radius: var(--k-r); background: transparent; text-align: left; } .src button:hover { background: var(--k-hi); } .src i { flex: none; width: 20px; height: 20px; border-radius: 5px; display: grid; place-items: center; color: #fff; font-size: 12px; } .src span { flex: 1; } .off { opacity: .45; } em { font: 700 11px/18px system-ui; padding: 0 6px; border-radius: 9px; background: var(--k-hi); }
  .ls { flex: 1; min-height: 0; overflow: auto; padding: 4px 8px 20px; } article { border-bottom: 1px solid var(--k-line); } .h { width: 100%; display: flex; gap: 12px; padding: 10px 8px; border: 0; background: transparent; text-align: left; line-height: 1.4; } .h:hover { background: var(--k-hi); } time { flex: none; color: var(--k-mut); font-variant-numeric: tabular-nums; } .un .h span { font-weight: 700; } .bd { padding: 0 8px 14px 52px; } .bd p { margin: 0 0 10px; line-height: 1.5; } .go { min-height: 32px; padding: 0 14px; border: 0; border-radius: var(--k-r); background: var(--k-acc); color: #fff !important; } .e { padding: 24px 10px; color: var(--k-mut); text-align: center; }
  @media (pointer: coarse) { .src button, .sm, .go { min-height: 42px; } }
</style>
