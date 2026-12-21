<!-- ego lite's new tab: Chrome's, with a grey search wordmark, a search box and round shortcuts. -->
<script lang="ts">
  import Icon from "$lib/Icon.svelte";
  import type { Sim } from "$lib/sim.svelte";
  import { normalize } from "$lib/sim.svelte";
  import AiFavicon from "../shared/AiFavicon.svelte";
  let { sim, focus = false }: { sim: Sim; focus?: boolean } = $props();
  const t = (ru: string, en: string) => sim.t(ru, en);
  let q = $state("");
  let el = $state<HTMLInputElement>();
  $effect(() => { if (focus) el?.focus({ preventScroll: true }); });
  const tiles: [string, string, string][] = [["home.ice/", "Льдина", "The Floe"], ["wiki.ice/", "Энциклопедия", "Wiki"], ["news.ice/", "Ведомости", "Gazette"], ["market.ice/", "Рынок", "Market"], ["penguin.ice/", "Пингвин", "Penguin"], ["test.ice/", "Тест", "Test"]];
  function go(e: Event) { e.preventDefault(); const n = normalize(q); if (n) sim.go(n); else el?.focus(); }
</script>

<div class="en">
  <h1 class="wm">{t("Ледоруб", "Icepick")}</h1>
  <form onsubmit={go}><Icon name="magnifying-glass" /><input bind:this={el} bind:value={q} placeholder={t("Искать в Ледорубе или ввести адрес", "Search Icepick or type a URL")} aria-label={t("Поиск или адрес", "Search or address")} /></form>
  <div class="tiles">{#each tiles as [u, ru, en] (u)}<button onclick={() => sim.go(u)}><span class="c"><AiFavicon url={u} size={22} /></span><span>{t(ru, en)}</span></button>{/each}</div>
</div>

<style>
  .en { height: 100%; overflow: auto; display: flex; flex-direction: column; align-items: center; padding: 16vh 20px 30px; background: var(--eg-page); color: var(--eg-ink); }
  .wm { margin: 0 0 28px; font: 500 64px/1 "Product Sans", "Google Sans", -apple-system, system-ui, sans-serif; letter-spacing: -.02em; color: var(--eg-wm); }
  form { width: min(584px, 100%); display: flex; align-items: center; gap: 12px; height: 48px; padding: 0 18px; border-radius: 24px; background: var(--eg-box); box-shadow: 0 1px 6px rgba(32, 33, 36, .18); color: var(--eg-muted); }
  input { flex: 1; min-width: 0; border: 0; outline: 0; background: none; color: var(--eg-ink); font: inherit; font-size: 16px; }
  .tiles { display: flex; flex-wrap: wrap; justify-content: center; gap: 4px; max-width: 560px; margin-top: 30px; }
  .tiles button { width: 112px; display: grid; justify-items: center; gap: 9px; padding: 14px 4px 10px; border: 0; border-radius: 10px; background: none; color: inherit; font: inherit; font-size: 13px; cursor: pointer; } .tiles button:hover { background: var(--eg-hov); }
  .c { width: 48px; height: 48px; display: grid; place-items: center; border-radius: 50%; background: var(--eg-tile); }
</style>
