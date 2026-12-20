<!-- Long press on a link: the context menu, with a live preview of the page behind it. -->
<script lang="ts">
  import Icon from "$lib/Icon.svelte";
  import { normalize } from "$lib/sim.svelte";
  import { load } from "$lib/web/web.js";
  import type { Mob } from "./mob.svelte";
  import Fav from "./Fav.svelte";
  import Thumb from "./Thumb.svelte";
  let { m, groups = true, priv, reading = true }: { m: Mob<any>; groups?: boolean; priv?: string; reading?: boolean } = $props();
  const sim = $derived(m.sim);
  const c = $derived(m.ctx!);
  const ext = $derived(/^https?:/.test(c.href));
  const url = $derived(ext ? c.href : normalize(c.href) || c.href);
  let peek = $state(false);
  const page = $derived(peek && !ext ? load(url, { b: sim.b, lang: sim.pageLang ?? sim.lang, caps: sim.caps, sim: sim.b.sim }) : null);
  const fake = $derived(page ? { id: -1, h: [url], i: 0, title: page.title, busy: false, progress: 1, page, pinned: false, muted: false } : null);
  const done = (f: () => void) => { m.ctx = null; f(); };
</script>

<button class="scrim" aria-label={m.t("Закрыть", "Close")} onclick={() => (m.ctx = null)}></button>
<div class="cx" role="menu">
  <div class="h"><Fav {m} {url} size={30} /><span><b>{c.text || m.addr(url)}</b><small>{ext ? c.href : m.addr(url)}</small></span></div>
  {#if fake}<div class="pk"><Thumb {sim} tab={fake as any} scale={0.62} dark={sim.caps.dark === 1 && sim.dark} /></div>{/if}
  {#if !ext}
    <button class="row" role="menuitem" onclick={() => done(() => m.behind(url))}><span class="rt"><span>{m.t("Открыть в новой вкладке", "Open in new tab")}</span></span></button>
    {#if groups}<button class="row" role="menuitem" onclick={() => done(() => { const g = m.groupOf(sim.tab) ?? m.makeGroup([sim.tab.id]); m.behind(url, g.id); })}><span class="rt"><span>{m.t("Открыть в новой вкладке в группе", "Open in new tab in group")}</span></span></button>{/if}
    {#if !m.priv.on}<button class="row" role="menuitem" onclick={() => done(() => { m.private(); sim.go(url); })}><span class="rt"><span>{priv ?? m.t("Открыть в режиме инкогнито", "Open in Incognito tab")}</span></span></button>{/if}
    <button class="row" role="menuitem" onclick={() => (peek = !peek)}><span class="rt"><span>{peek ? m.t("Скрыть предпросмотр", "Hide preview") : m.t("Предпросмотр страницы", "Preview page")}</span></span></button>
  {:else}
    <a class="row" href={c.href} target="_blank" rel="noopener" role="menuitem"><span class="rt"><span>{m.t("Открыть в вашем браузере", "Open in your real browser")}</span></span><Icon name="arrow-square-out" /></a>
  {/if}
  <button class="row" role="menuitem" onclick={() => done(() => m.copy(ext ? c.href : m.link(url)))}><span class="rt"><span>{m.t("Копировать адрес ссылки", "Copy link address")}</span></span></button>
  {#if c.text}<button class="row" role="menuitem" onclick={() => done(() => m.copy(c.text, m.t("Текст скопирован", "Text copied")))}><span class="rt"><span>{m.t("Копировать текст ссылки", "Copy link text")}</span></span></button>{/if}
  {#if reading && !ext}<button class="row" role="menuitem" onclick={() => done(() => m.later(url, c.text || m.addr(url)))}><span class="rt"><span>{m.t("В список для чтения", "Add to reading list")}</span></span></button>{/if}
</div>

<style>
  .cx { position: absolute; z-index: 62; left: 22px; right: 22px; top: 50%; transform: translateY(-50%); max-height: 86%; overflow: auto; border-radius: var(--a-dlg-r, 24px); background: var(--a-pop); padding: 8px 0 10px; box-shadow: 0 20px 60px -14px rgba(0, 0, 0, .5); animation: an-fade .14s; }
  .h { display: flex; align-items: center; gap: 12px; padding: 12px 20px; border-bottom: 1px solid var(--a-line); margin-bottom: 4px; }
  .h span:last-child { min-width: 0; display: grid; } .h b, .h small { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-weight: 500; } .h small { font-weight: 400; color: var(--a-mut); }
  .pk { height: 250px; margin: 6px 16px; border-radius: 14px; overflow: hidden; border: 1px solid var(--a-line); }
  .row { min-height: 50px; text-decoration: none; color: inherit; }
</style>
