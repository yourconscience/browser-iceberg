<!--
  A running simulation, full screen: the screen (native resolution, CRT), the desktop of its
  operating system, the browser skin inside it, and the HUD on top.
-->
<script lang="ts">
  import type { Component } from "svelte";
  import type { Browser } from "$lib/catalog";
  import { Sim } from "$lib/sim.svelte";
  import { prefs, tr } from "$lib/prefs.svelte";
  import { play, stopAll, type SoundName } from "$lib/audio";
  import { loadSkin, loadDesk } from "./registry";
  import { count, report } from "$lib/count";
  import { bridge } from "$lib/web/real";
  import Screen from "./Screen.svelte";
  import Hud from "./Hud.svelte";
  import "./pages.css";

  interface Props { b: Browser; onexit: () => void; oninfo: () => void; onfamily: (id: string) => void; hidden?: boolean }
  let { b, onexit, oninfo, onfamily, hidden = false }: Props = $props();

  // One Sim per browser; the shell is keyed by id in App, so b does not change under it.
  // svelte-ignore state_referenced_locally
  const sim = new Sim(b);
  sim.exit = () => onexit();
  sim.info = () => oninfo();
  if (bridge?.test) (window as any).sim = sim;

  let Skin = $state<Component<any> | null>(null);
  let Desk = $state<Component<any> | null>(null);
  let fallback = $state(false);
  let failed = $state(false);

  const BOOT: Partial<Record<string, SoundName>> = { nextstep: "boot-next", win95: "boot-win", winxp: "boot-win", win7: "boot-win", x11: "boot-linux", kde3: "boot-linux", terminal: "beep" };

  $effect(() => {
    let alive = true;
    Promise.all([loadSkin(b.sim.skin), loadDesk(b.sim.desk)]).then(([s, d]) => {
      if (!alive) return;
      Skin = s.c; fallback = s.fallback; Desk = d;
      const snd = BOOT[b.sim.desk];
      if (snd) play(snd);
    }, (e) => {
      // A page opened before a deploy asks for file names that may be gone, and a phone can
      // drop a request. One reload fetches the current files; after that, say so and offer it.
      const key = "reloaded:" + b.id;
      let again = false;
      try { again = !sessionStorage.getItem(key); sessionStorage.setItem(key, "1"); } catch { /* private mode */ }
      if (again) location.reload();
      else if (alive) { failed = true; count(`err ${b.id}`); report(e, b.id); }
    });
    return () => { alive = false; };
  });
  // Start browsing once the skin has mounted and set its start page.
  $effect(() => { if (Skin && Desk) queueMicrotask(() => sim.boot()); });
  $effect(() => () => { sim.destroy(); stopAll(); });

  function onkeydown(e: KeyboardEvent) {
    if (hidden) return;
    const t = e.target as HTMLElement;
    const typing = !!t.closest?.("input, textarea, select, [contenteditable=true]");
    if (sim.onKey?.(e, typing)) { e.preventDefault(); e.stopPropagation(); return; }
    if (e.key === "Escape") {
      if (sim.dialog) { sim.closeDialog(); e.preventDefault(); return; }
      if (sim.find) { sim.find = null; e.preventDefault(); return; }
      if (typing) { t.blur(); return; }
      e.preventDefault();
      onexit();
      return;
    }
    if (!typing && e.altKey && e.key === "ArrowLeft") { e.preventDefault(); sim.back(); }
    if (!typing && e.altKey && e.key === "ArrowRight") { e.preventDefault(); sim.fwd(); }
  }
</script>

<svelte:window {onkeydown} />

<div class="shell" class:dark={prefs.dark && !b.retro} data-retro={b.retro || undefined} data-desk={b.sim.desk} data-skin={b.sim.skin} data-fallback={fallback || undefined} aria-hidden={hidden || undefined}>
  <Screen size={b.sim.screen} crt={prefs.crt && b.sim.year < 2000 && b.form === "desktop"}>
    {#snippet children({ compact, w, h })}
      {#if Skin && Desk}
        <Desk {sim} {b} {compact} {w} {h}>
          <Skin {sim} {b} {compact} />
        </Desk>
      {:else}
        <div class="boot" aria-live="polite">{#if failed}<button onclick={() => location.reload()}>{tr("Не загрузилось. Обновить", "It did not load. Reload")}</button>{:else}<span></span>{/if}</div>
      {/if}
    {/snippet}
  </Screen>
  {#if !hidden}
    <Hud {b} {sim} {onexit} {oninfo} {onfamily} />
  {/if}
</div>

<style>
  .shell { position: fixed; inset: 0; z-index: 2000; background: #000; color-scheme: light; }
  .shell.dark { color-scheme: dark; }
  .boot { position: absolute; inset: 0; display: grid; place-items: center; }
  .boot span { width: 28px; height: 28px; border-radius: 50%; border: 3px solid rgba(255, 255, 255, .15); border-top-color: #ff7a45; animation: spin .8s linear infinite; }
  @keyframes spin { to { transform: rotate(1turn); } }
  .boot button { min-height: 44px; padding: 0 20px; border: 0; border-radius: 999px; background: #ff7a45; color: #1a0d05; font: 600 15px/1 var(--font-b); cursor: pointer; }
</style>
