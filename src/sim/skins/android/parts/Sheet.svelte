<!-- A bottom sheet with a title; closes on the scrim, its button, or Back. -->
<script lang="ts">
  import type { Snippet } from "svelte";
  import Icon from "$lib/Icon.svelte";
  import type { Mob } from "./mob.svelte";
  interface Props { m: Mob<any>; title?: string; tall?: boolean; pad?: boolean; icon?: Snippet; children: Snippet; onclose?: () => void; class?: string }
  let { m, title, tall = false, pad = true, icon, children, onclose, class: cls = "" }: Props = $props();
  const shut = () => (onclose ? onclose() : (m.sheet = null));
</script>

<button class="scrim" aria-label={m.t("Закрыть", "Close")} onclick={shut}></button>
<div class="sheet {cls}" class:tall role="dialog" aria-label={title}>
  <span class="grab"></span>
  {#if title}<div class="sh-t">{#if icon}<i class="ic0">{@render icon()}</i>{/if}<b>{title}</b><button class="ib" onclick={shut} aria-label={m.t("Закрыть", "Close")}><Icon name="x" /></button></div>{/if}
  {#if pad}<div class="sh-b">{@render children()}</div>{:else}{@render children()}{/if}
</div>

<style>.ic0 { font-size: 22px; display: grid; color: var(--a-acc); font-style: normal; }</style>
