<!--
  Window buttons drawn by the browser: Windows 11 (with the snap layouts flyout on the maximize
  button), Windows 7 Aero, GNOME and macOS traffic lights. They send "simwindow" events that the
  desktop turns into minimize, maximize/restore, snap and full screen; close leaves the browser.
-->
<script lang="ts">
  import type { Cr } from "./kit.svelte";

  interface Props { cr: Cr; kind: "win11" | "win7" | "gnome" | "mac"; onclose?: () => void }
  let { cr, kind, onclose }: Props = $props();
  let max = $state(true);
  let snap = $state(false);
  let timer: ReturnType<typeof setTimeout> | undefined;
  const close = () => (onclose ? onclose() : cr.closeWindow());
  function maximize() { max = !max; snap = false; cr.win(max ? "maximize" : "restore"); }
  function snapTo(z: string) { snap = false; max = false; cr.win("snap-" + z); }
  const t = (ru: string, en: string) => cr.t(ru, en);
  $effect(() => () => clearTimeout(timer));
  const LAYOUTS = [
    [["left", "50%"], ["right", "50%"]],
    [["l23", "66%"], ["r13", "34%"]],
    [["tl", "q"], ["tr", "q"], ["bl", "q"], ["br", "q"]],
  ];
</script>

{#if kind === "mac"}
  <div class="lights" role="group" aria-label={t("Окно", "Window")}>
    <button class="l r" onclick={close} aria-label={t("Закрыть", "Close")}><svg viewBox="0 0 12 12"><path d="M3.5 3.5l5 5M8.5 3.5l-5 5" /></svg></button>
    <button class="l y" onclick={() => cr.win("minimize")} aria-label={t("Свернуть", "Minimize")}><svg viewBox="0 0 12 12"><path d="M3 6h6" /></svg></button>
    <button class="l g" onclick={() => cr.setFull(!cr.full)} aria-label={t("Во весь экран", "Enter Full Screen")}><svg viewBox="0 0 12 12"><path d="M3.5 7.8V3.5h4.3zM8.5 4.2v4.3H4.2z" class="fill" /></svg></button>
  </div>
{:else}
  <div class="caps {kind}" role="group" aria-label={t("Окно", "Window")}>
    <button class="c min" onclick={() => cr.win("minimize")} aria-label={t("Свернуть", "Minimize")} title={kind === "win7" ? t("Свернуть", "Minimize") : undefined}>
      <svg viewBox="0 0 10 10"><path d="M0 5.5h10" /></svg>
    </button>
    <span class="mw" role="presentation" onpointerenter={() => { if (kind === "win11") { clearTimeout(timer); timer = setTimeout(() => (snap = true), 450); } }}
      onpointerleave={() => { clearTimeout(timer); timer = setTimeout(() => (snap = false), 300); }}>
      <button class="c max" onclick={maximize} aria-label={max ? t("Свернуть в окно", "Restore Down") : t("Развернуть", "Maximize")} title={kind === "win7" ? (max ? t("Свернуть в окно", "Restore Down") : t("Развернуть", "Maximize")) : undefined}>
        {#if max}<svg viewBox="0 0 10 10"><path d="M2.5 2.5V.5h7v7h-2M.5 2.5h7v7h-7z" /></svg>{:else}<svg viewBox="0 0 10 10"><path d="M.5.5h9v9h-9z" /></svg>{/if}
      </button>
      {#if snap}
        <div class="snap" role="menu" aria-label={t("Макеты прикрепления", "Snap layouts")}>
          {#each LAYOUTS as lay, k (k)}
            <div class="lay" class:quad={lay.length === 4}>
              {#each lay as [z, w] (z)}
                <button role="menuitem" style:flex-basis={w === "q" ? null : w} onclick={() => snapTo(z)} aria-label={z}></button>
              {/each}
            </div>
          {/each}
        </div>
      {/if}
    </span>
    <button class="c x" onclick={close} aria-label={t("Закрыть", "Close")} title={kind === "win7" ? t("Закрыть", "Close") : undefined}>
      <svg viewBox="0 0 10 10"><path d="M.5.5l9 9M9.5.5l-9 9" /></svg>
    </button>
  </div>
{/if}

<style>
  .caps { display: flex; align-self: flex-start; flex: none; height: var(--cap-h, 100%); }
  .c { border: 0; background: transparent; color: var(--cr-frame-ink, #1f1f1f); display: grid; place-items: center; cursor: default; padding: 0; }
  .c svg { width: 10px; height: 10px; fill: none; stroke: currentColor; stroke-width: 1; overflow: visible; }
  .mw { position: relative; display: flex; }
  /* Windows 11 */
  .win11 .c { width: 46px; height: var(--cap-h, 34px); }
  .win11 .c:hover { background: var(--cr-cap-hover, rgba(0, 0, 0, .06)); }
  .win11 .x:hover { background: #c42b1c; color: #fff; }
  .snap { position: absolute; z-index: 90; top: calc(100% + 4px); right: -60px; display: grid; grid-template-columns: repeat(3, 72px); gap: 10px; padding: 12px; border-radius: 8px;
    background: var(--cr-menu-bg, #f9f9f9); box-shadow: 0 8px 24px rgba(0, 0, 0, .22), 0 0 0 1px rgba(0, 0, 0, .06); }
  .lay { display: flex; gap: 3px; height: 46px; }
  .lay.quad { flex-wrap: wrap; }
  .lay button { flex: 1 1 0; border: 1px solid var(--cr-sep, #8a8a8a); border-radius: 4px; background: var(--cr-snap, rgba(0, 0, 0, .04)); cursor: default; padding: 0; }
  .lay.quad button { flex: 0 0 calc(50% - 2px); height: calc(50% - 2px); }
  .lay button:hover { background: var(--cr-accent, #0067c0); border-color: var(--cr-accent, #0067c0); }
  /* Windows 7 Aero */
  .win7 { align-self: flex-start; height: 20px; margin: 0 6px 0 0; border-radius: 0 0 5px 5px; overflow: visible; box-shadow: 0 0 0 1px rgba(0, 0, 0, .55), inset 0 0 0 1px rgba(255, 255, 255, .45); }
  .win7 .c { height: 20px; width: 27px; color: #fff; background: linear-gradient(rgba(255, 255, 255, .45), rgba(255, 255, 255, .12) 50%, rgba(0, 0, 0, .08) 51%, rgba(255, 255, 255, .25)); border-right: 1px solid rgba(0, 0, 0, .4); }
  .win7 .min { border-radius: 0 0 0 5px; }
  .win7 .c svg { width: 9px; height: 9px; stroke-width: 2; filter: drop-shadow(0 0 1px rgba(0, 0, 0, .8)); }
  .win7 .x { width: 47px; border-right: 0; border-radius: 0 0 5px 0; background: linear-gradient(#e8a493, #d1634a 50%, #c13a1f 51%, #d9846c); }
  .win7 .c:hover { background: linear-gradient(rgba(255, 255, 255, .7), rgba(140, 200, 255, .5) 50%, rgba(40, 140, 230, .6) 51%, rgba(150, 230, 255, .8)); }
  .win7 .x:hover { background: linear-gradient(#f4b7a6, #e5654a 50%, #d4321b 51%, #f6a27f); }
  /* GNOME (Adwaita) */
  .gnome { align-self: center; gap: 12px; padding: 0 12px 0 8px; height: auto; }
  .gnome .c { width: 24px; height: 24px; border-radius: 50%; background: var(--cr-cap-bg, rgba(0, 0, 0, .08)); }
  .gnome .c:hover { background: var(--cr-cap-hover, rgba(0, 0, 0, .15)); }
  .gnome .c svg { width: 8px; height: 8px; stroke-width: 1.6; }
  /* macOS */
  .lights { display: flex; gap: 8px; align-items: center; padding: 0 8px 0 14px; flex: none; align-self: center; }
  .l { width: 12px; height: 12px; border-radius: 50%; border: 0; padding: 0; display: grid; place-items: center; cursor: default; box-shadow: inset 0 0 0 .5px rgba(0, 0, 0, .18); }
  .l svg { width: 8px; height: 8px; fill: none; stroke: rgba(0, 0, 0, .6); stroke-width: 1.2; opacity: 0; }
  .l svg .fill { fill: rgba(0, 0, 0, .6); stroke: none; }
  .lights:hover .l svg { opacity: 1; }
  .r { background: #ff5f57; } .y { background: #febc2e; } .g { background: #28c840; }
  @media (pointer: coarse) { .l { width: 18px; height: 18px; } .lights { gap: 12px; } }
</style>
