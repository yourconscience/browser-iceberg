<!--
  Chrome Labs, as Thorium ships it: a flask button in the toolbar whose bubble lists Thorium's two
  experiments (Thorium 2024 UI, Restore Tab Button) with Default/Enabled/Disabled and a Relaunch
  button. Changes wait for the relaunch, like the real flags.
-->
<script lang="ts">
  import type { Cr } from "../kit.svelte";
  import { LABS } from "./flags";

  interface Props { cr: Cr }
  let { cr }: Props = $props();
  const t = (ru: string, en: string) => cr.t(ru, en);
</script>

<div class="pw">
  <button class="labs" class:on={cr.pop === "labs"} data-popkeep onclick={() => cr.toggle("labs")} aria-label="Chrome Labs" title="Chrome Labs">
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 3h6M10 3v6.2L4.6 18.4A1.7 1.7 0 0 0 6.1 21h11.8a1.7 1.7 0 0 0 1.5-2.6L14 9.2V3" /><path d="M7.2 15h9.6" /></svg>
  </button>
  {#if cr.pop === "labs"}
    <div class="lb" data-popkeep role="dialog" aria-label="Chrome Labs">
      <header><b>{t("Экспериментальные функции", "Experiments")}</b><small>{t("Эти функции пока в работе и могут меняться.", "These features are works in progress and may change.")}</small></header>
      {#each LABS as l (l.id)}
        <div class="ex">
          <b>{l.n}</b>
          <p>{l.d}</p>
          <select value={cr.flagValue(l.id)} onchange={(e) => cr.setFlag(l.id, (e.target as HTMLSelectElement).value)} aria-label={l.n}>
            {#each ["Default", "Enabled", "Disabled"] as o (o)}<option value={o}>{o}</option>{/each}
          </select>
        </div>
      {/each}
      <footer>
        <button class="fl" onclick={() => { cr.close(); cr.open("flags"); }}>{cr.pageUrl("flags")}</button>
        {#if cr.flagsNext}<button class="rl" onclick={() => cr.relaunch()}>{t("Перезапустить", "Relaunch")}</button>{/if}
      </footer>
    </div>
  {/if}
</div>

<style>
  .pw { position: relative; display: flex; align-items: center; }
  .labs { position: relative; flex: none; width: 34px; height: 34px; border-radius: 50%; border: 0; display: grid; place-items: center; background: transparent; color: var(--cr-icon, #474747); cursor: default; padding: 0; }
  .labs:hover, .labs.on { background: var(--cr-hover, rgba(31, 31, 31, .08)); }
  .labs svg { width: 18px; height: 18px; fill: none; stroke: var(--th-labs, currentColor); stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
  .lb { position: absolute; z-index: 66; right: 0; top: calc(100% + 6px); width: 320px; max-width: calc(100vw - 24px); max-height: 460px; overflow: auto; padding: 14px 0 8px; border-radius: 8px; background: var(--cr-menu-bg, #fff); color: var(--cr-menu-ink, #1f1f1f);
    box-shadow: 0 2px 6px 2px rgba(60, 64, 67, .15), 0 1px 2px rgba(60, 64, 67, .3); font: 13px/1.35 var(--cr-font, system-ui); text-align: left; }
  header { display: grid; gap: 2px; padding: 0 16px 10px; border-bottom: 1px solid var(--cr-menu-sep, #e3e3e3); }
  header b { font-size: 15px; font-weight: 500; } header small { color: var(--cr-menu-muted, #5e5e5e); }
  .ex { padding: 10px 16px; border-bottom: 1px solid var(--cr-menu-sep, #e3e3e3); }
  .ex b { font-weight: 500; } .ex p { margin: 2px 0 8px; color: var(--cr-menu-muted, #5e5e5e); font-size: 12px; }
  select { min-height: 30px; padding: 0 8px; border: 1px solid var(--cr-sep-soft, #c4c7c5); border-radius: 6px; background: var(--cr-menu-bg, #fff); color: inherit; font: inherit; }
  footer { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 8px 16px 0; }
  .fl { border: 0; background: none; padding: 0; color: var(--cr-accent, #0b57d0); font: inherit; text-decoration: underline; cursor: pointer; min-height: 28px; }
  .rl { min-height: 30px; padding: 0 14px; border: 0; border-radius: 15px; background: var(--cr-accent, #0b57d0); color: var(--cr-on-accent, #fff); font: 500 13px/1 var(--cr-font, system-ui); cursor: default; }
  @media (pointer: coarse) { select, .rl, .fl { min-height: 40px; } .labs { width: 40px; height: 40px; } }
</style>
