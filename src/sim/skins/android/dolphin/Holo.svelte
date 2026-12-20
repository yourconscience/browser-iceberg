<!-- What every Android 4 application here shows on top of itself: dialogs, the link menu, toasts. -->
<script lang="ts">
  import type { Mob } from "../parts/mob.svelte";
  import "./holo.css";
  interface Item { label: string; act: () => void }
  let { m, link }: { m: Mob<any>; /** Items added to the menu of a link. */ link?: (href: string, text: string) => Item[] } = $props();
  const d = $derived(m.sim.dialog);
  const items = $derived.by<Item[]>(() => {
    const c = m.ctx;
    if (!c) return [];
    return [{ label: m.t("Открыть", "Open"), act: () => m.go(c.href) }, { label: m.t("Открыть в новой вкладке", "Open in new tab"), act: () => m.newTab(c.href) }, { label: m.t("Открыть в фоне", "Open in background"), act: () => m.behind(c.href) }, { label: m.t("Копировать ссылку", "Copy link URL"), act: () => m.copy(m.link(c.href)) }, ...(link?.(c.href, c.text) ?? [])];
  });
  let el = $state<HTMLInputElement>();
  $effect(() => { if (d?.input && el) { el.focus(); el.select(); } });
</script>

{#if m.ctx}
  <button class="h-scrim" onclick={() => (m.ctx = null)} aria-label={m.t("Закрыть меню", "Close the menu")}></button>
  <div class="h-dlg" role="dialog" aria-label={m.ctx.text || m.ctx.href}><h2>{m.ctx.text || m.ctx.href}</h2><div class="h-list">{#each items as x (x.label)}<button class="h-row" onclick={() => { m.ctx = null; x.act(); }}><b>{x.label}</b></button>{/each}</div></div>
{/if}
{#if d}
  <button class="h-scrim" onclick={() => m.sim.closeDialog()} aria-label={m.t("Закрыть", "Close")}></button>
  <div class="h-dlg" role="alertdialog" aria-label={d.title ?? d.text}><form onsubmit={(e) => { e.preventDefault(); m.sim.closeDialog(d.buttons?.find((b) => b.primary) ?? d.buttons?.[0]); }}>
    {#if d.title}<h2>{d.title}</h2>{/if}
    <div class="bd">{#if d.text}<p>{d.text}</p>{/if}{#if d.input}<label>{d.input.label}<input class="h-inp" bind:this={el} bind:value={d.input.value} autocomplete="off" spellcheck="false" /></label>{/if}</div>
    <div class="bt">{#each [...(d.buttons ?? [{ label: "OK", primary: true }])].reverse() as x (x.label)}<button type={x.primary ? "submit" : "button"} onclick={x.primary ? undefined : () => m.sim.closeDialog(x)}>{x.label}</button>{/each}</div>
  </form></div>
{/if}
{#if m.snack}<div class="h-toast" role="status"><span>{m.snack.text}</span>{#if m.snack.act}<button onclick={() => { const f = m.snack?.act; m.snack = null; f?.(); }}>{m.snack.label}</button>{/if}</div>{/if}
