<!--
  The Spaces Overview of ego lite: every Space as a live card (yours and your agents'), a card for
  a new Space, and Clear for the finished ones.
-->
<script lang="ts" module>
  import type { Sim } from "$lib/sim.svelte";
  export interface SpaceRow { id: number; name: string; who: string; sim: Sim; state: string; profile: string }
</script>

<script lang="ts">
  import Icon from "$lib/Icon.svelte";
  import LanePreview from "../crew/LanePreview.svelte";
  interface Props { spaces: SpaceRow[]; cur: number; t: (ru: string, en: string) => string; agentName: (who: string) => string; onpick: (id: number) => void; onnew: () => void; onclear: () => void; clearable: number }
  let { spaces, cur, t, agentName, onpick, onnew, onclear, clearable }: Props = $props();
  let hot = $state(false);
</script>

<div class="ov">
  <header><span>{t(`Пространств: ${spaces.length}`, `${spaces.length} space(s)`)}</span>{#if clearable}<button class="clr" onmouseenter={() => (hot = true)} onmouseleave={() => (hot = false)} onclick={onclear}>{t("Очистить", "Clear")}</button>{/if}</header>
  <div class="grid">
    {#each spaces as s (s.id)}
      <button class="card" class:cur={s.id === cur} class:gone={hot && s.id !== cur && s.who !== "you" && s.state !== "run" && s.state !== "need" && s.state !== "you"} data-state={s.state} onclick={() => onpick(s.id)}>
        <div class="pv"><LanePreview sim={s.sim} scale={0.3} />{#if s.who !== "you" && (s.state === "run" || s.state === "need" || s.state === "you")}<span class="ctl">{#if s.state === "need"}<Icon name="hand-pointing" />{t("Нужны вы", "Needs you")}{:else if s.state === "you"}<Icon name="hand-pointing" />{t("Управляете вы", "You are in control")}{:else}<span class="sp"></span>{t("Агент управляет", "Agent is in control")}{/if}</span>{/if}</div>
        <span class="nm"><b>{s.name}</b><small>{s.who === "you" ? s.profile : agentName(s.who)}</small></span>
      </button>
    {/each}
    <button class="card add" onclick={onnew} aria-label={t("Новое пространство", "New Space")}><Icon name="plus" size="40px" /></button>
  </div>
</div>

<style>
  .ov { position: absolute; inset: 0; z-index: 50; overflow: auto; padding: 18px 26px 30px; background: var(--eg-frame); color: var(--eg-ink); animation: zo .2s ease-out; }
  @keyframes zo { from { opacity: 0; transform: scale(1.03); } }
  header { display: flex; justify-content: center; align-items: center; gap: 12px; margin-bottom: 22px; color: var(--eg-muted); font-size: 17px; }
  .clr { min-height: 30px; padding: 0 12px; border: 0; border-radius: 999px; background: var(--eg-chip); color: var(--eg-ink); font: inherit; font-size: 13px; cursor: pointer; }
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 26px 22px; }
  .card { display: flex; flex-direction: column; gap: 10px; padding: 0; border: 0; background: none; color: inherit; font: inherit; text-align: left; cursor: pointer; }
  .pv { position: relative; border-radius: 18px; overflow: hidden; box-shadow: 0 0 0 1px var(--eg-line), 0 10px 30px -18px rgba(0, 0, 0, .5); }
  .pv :global(.lp) { height: 180px; }
  .cur .pv { box-shadow: 0 0 0 4px var(--eg-cur), 0 10px 30px -18px rgba(0, 0, 0, .5); }
  [data-state="run"] .pv { box-shadow: 0 0 0 3px var(--eg-acc), 0 0 24px color-mix(in srgb, var(--eg-acc) 50%, transparent); } [data-state="need"] .pv { box-shadow: 0 0 0 3px #e5a50a; }
  .gone { opacity: .35; filter: grayscale(1); }
  .ctl { position: absolute; left: 50%; bottom: 10px; transform: translateX(-50%); display: inline-flex; align-items: center; gap: 6px; padding: 4px 10px; border-radius: 999px; background: rgba(20, 22, 28, .86); color: #fff; font-size: 11.5px; white-space: nowrap; }
  .sp { width: 10px; height: 10px; border-radius: 50%; border: 2px solid #fff; border-right-color: transparent; animation: sp .8s linear infinite; } @keyframes sp { to { transform: rotate(1turn); } }
  .nm { display: flex; justify-content: space-between; gap: 10px; padding: 0 8px; } .nm b { font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .nm small { flex: none; color: var(--eg-muted); font-size: 13px; }
  .add { height: 180px; justify-content: center; align-items: center; border-radius: 18px; box-shadow: 0 0 0 1px var(--eg-line); color: var(--eg-muted); background: var(--eg-page); }
  .add:hover { color: var(--eg-ink); }
  @media (prefers-reduced-motion: reduce) { .ov, .sp { animation: none; } }
  @container (max-width: 520px) { .grid { grid-template-columns: 1fr 1fr; gap: 16px 12px; } .pv :global(.lp), .add { height: 130px; } .ov { padding: 12px; } .clr { min-height: 40px; } }
</style>
