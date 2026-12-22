<!--
  Tor Browser: Firefox that starts on the connection screen and bootstraps before it opens
  anything. Circuit display with a new circuit per site, the security level shield that really
  switches JavaScript, images and fonts off, .onion versions of the sites, New Identity.
-->
<script lang="ts">
  import type { Sim } from "$lib/sim.svelte";
  import type { Browser } from "$lib/catalog";
  import { Gk, BRANDS, hostOf, isWeb, isHttp } from "./gecko.svelte";
  import { isReal } from "$lib/web/real";
  import GkWindow from "./parts/GkWindow.svelte";
  import GkIcon from "./parts/GkIcon.svelte";
  let { sim, b, compact }: { sim: Sim; b: Browser; compact: boolean } = $props();
  // svelte-ignore state_referenced_locally
  const gk = new Gk(sim, b, BRANDS.tor);
  const T = (ru: string, en: string) => gk.t(ru, en);
  const host = $derived(hostOf(sim.url));
  // Sites that advertise an onion address: everything except the 1997 home page. Not real ones: nothing here goes through Tor.
  const has = $derived(gk.connected && !isReal(sim.url) && isWeb(sim.url) && !isHttp(sim.url) && sim.page?.kind !== "error");
</script>

{#snippet onion()}
  {#if has}
    {#if gk.onion[host]}<button class="gk-ub" onclick={() => gk.setOnion(host, false)} title={T("Вернуться к обычному адресу", "Return to the regular address")} aria-label={T("Вернуться к обычному адресу", "Return to the regular address")}><GkIcon n="arrow-u-up-left" /></button>
    {:else}<button class="pill" onclick={() => gk.setOnion(host, true)} title={T("У сайта есть более приватный адрес в сети Tor", "There is a more private version of this site on the Tor network")}><GkIcon n="onion" size="14px" />{T("Доступен .onion", ".onion available")}</button>{/if}
  {/if}
{/snippet}

<GkWindow {gk} {compact} urlEnd={onion} />

<style>
  .pill { flex: none; display: inline-flex; align-items: center; gap: 6px; height: 24px; margin: 0 2px; padding: 0 10px; border: 0; border-radius: 4px; background: #7542e5; color: #fff; font-size: 12px; font-weight: 600; white-space: nowrap; }
  .pill:hover { background: #5b2fc0; }
</style>
