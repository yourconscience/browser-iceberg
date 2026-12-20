<!-- The phone's tab overview: a card per tab with the first words of its page. -->
<script lang="ts">
  import Icon from "$lib/Icon.svelte";
  import type { Tab } from "$lib/sim.svelte";
  import AiFavicon from "./AiFavicon.svelte";
  import { readPage } from "./brain";
  import { urlOf, type AiBase } from "./base.svelte";
  interface Props { base: AiBase; onclose: () => void; only?: (t: Tab) => boolean; onnew?: () => void; onx?: (i: number) => void; title?: string }
  let { base, onclose, only, onnew, onx, title }: Props = $props();
  // svelte-ignore state_referenced_locally
  const sim = base.sim, t = base.t;
  const list = $derived(sim.tabs.map((x, i) => ({ x, i })).filter(({ x }) => !only || only(x)));
  const lead = (x: Tab) => readPage(x.page, urlOf(x))?.paras.find((p) => p.text.length > 30)?.text.slice(0, 150) ?? (base.openThread && urlOf(x).startsWith("about:chat") ? t("Ответ с источниками", "An answer with sources") : t("Спросите что-нибудь или введите адрес", "Ask anything or type an address"));
</script>

<div class="sx">
  <header><b>{title ?? t(`Вкладок: ${list.length}`, `${list.length} ${list.length === 1 ? "tab" : "tabs"}`)}</b><button onclick={onclose}>{t("Готово", "Done")}</button></header>
  <div class="g">
    {#each list as { x, i } (x.id)}
      <div class="c" class:on={i === sim.ti}>
        <button class="o" onclick={() => { sim.switchTab(i); onclose(); }}><span class="h">{#if base.icon(urlOf(x))}<Icon name={base.icon(urlOf(x))!} />{:else}<AiFavicon url={urlOf(x)} size={16} />{/if}<em>{base.title(x)}</em></span><span class="p">{lead(x)}</span></button>
        <button class="x" onclick={() => (onx ? onx(i) : sim.closeTab(i))} aria-label={t("Закрыть вкладку", "Close tab")}><Icon name="x" /></button>
      </div>
    {/each}
    <button class="n" onclick={() => { onnew ? onnew() : sim.newTab(); onclose(); }}><Icon name="plus" size="26px" />{t("Новая вкладка", "New tab")}</button>
  </div>
</div>

<style>
  .sx { position: absolute; inset: 0; z-index: 56; display: flex; flex-direction: column; background: var(--sx-bg, var(--ai-page, #fff)); color: var(--ai-ink, #111); animation: sx-in .18s ease-out; }
  @keyframes sx-in { from { opacity: 0; transform: scale(.97); } }
  header { display: flex; align-items: center; justify-content: space-between; padding: 10px 14px 6px 18px; font-size: 18px; }
  header button { min-height: 42px; padding: 0 12px; border: 0; background: none; color: var(--ai-acc, #2563eb); font: inherit; font-size: 16px; font-weight: 650; }
  .g { flex: 1; overflow: auto; display: grid; grid-template-columns: 1fr 1fr; grid-auto-rows: 190px; gap: 12px; padding: 8px 14px 28px; align-content: start; }
  .c { position: relative; min-width: 0; border-radius: 18px; background: var(--ai-pop, #fff); box-shadow: 0 0 0 1px var(--ai-line, rgba(0, 0, 0, .1)), 0 8px 22px -14px rgba(0, 0, 0, .4); overflow: hidden; }
  .c.on { box-shadow: 0 0 0 2.5px var(--ai-acc, #2563eb); }
  .o { width: 100%; height: 100%; display: flex; flex-direction: column; padding: 0; border: 0; background: none; color: inherit; font: inherit; text-align: left; }
  .h { display: flex; align-items: center; gap: 8px; height: 44px; padding: 0 42px 0 12px; border-bottom: 1px solid var(--ai-line, rgba(0, 0, 0, .08)); width: 100%; }
  .h em { font-style: normal; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-size: 13.5px; }
  .p { padding: 11px 12px; color: var(--ai-muted, #777); font-size: 13px; line-height: 1.45; overflow: hidden; }
  .x { position: absolute; right: 2px; top: 2px; width: 40px; height: 40px; display: grid; place-items: center; border: 0; background: none; color: var(--ai-muted, #777); }
  .n { display: grid; place-content: center; justify-items: center; gap: 8px; border: 2px dashed var(--ai-line, rgba(0, 0, 0, .18)); border-radius: 18px; background: none; color: var(--ai-muted, #777); font: inherit; font-weight: 600; }
</style>
