<!--
  The wallpapers behind the start page (and, dimmed, behind the whole frame) of Opera and Opera GX.
  Drawn with CSS and SVG: Orbit and Radiance are turning spheres, Sonic moves with the music player.
-->
<script lang="ts">
  import type { Music } from "./music.svelte";
  let { kind, anim, music = null }: { kind: string; anim: boolean; music?: Music | null } = $props();
</script>

<div class="bd k-{kind}" class:anim aria-hidden="true">
  {#if kind === "orbit" || kind === "radiance"}
    <div class="orb"><i class="o1"></i><i class="o2"></i><i class="o3"></i><i class="o4"></i></div>
  {:else if kind === "sonic"}
    <div class="son" class:on={music?.on}>{#each Array(40) as _, i (i)}<i style="--i:{i};--h:{30 + ((i * 37) % 61)}%"></i>{/each}</div>
  {:else if kind === "grid"}
    <div class="sun"></div><div class="floor"><i></i></div>
  {:else if kind === "hex"}
    <svg width="100%" height="100%"><defs><pattern id="opHex" width="56" height="97" patternUnits="userSpaceOnUse"><path d="M28 1 55 17v32L28 65 1 49V17zM28 65v32M1 49l-28 16M55 49l28 16" fill="none" stroke="currentColor" stroke-width="1" /></pattern></defs><rect width="100%" height="100%" fill="url(#opHex)" /></svg><span class="scan"></span>
  {:else if kind === "matrix"}
    <div class="rain">{#each Array(28) as _, i (i)}<i style="--i:{i};--d:{4 + ((i * 7) % 9)}s">{"01ICE10FLOE".slice(i % 6)}{"1001"}</i>{/each}</div>
  {:else if kind === "shards"}
    <svg viewBox="0 0 1200 700" preserveAspectRatio="xMidYMid slice">{#each [[0, 700, 260, 180, 420, 700], [240, 700, 520, 60, 700, 700], [560, 700, 820, 240, 980, 700], [860, 700, 1090, 120, 1200, 700], [100, 700, 360, 420, 640, 700], [700, 700, 900, 460, 1180, 700]] as p, i (i)}<polygon points="{p[0]},{p[1]} {p[2]},{p[3]} {p[4]},{p[5]}" style="--i:{i}" />{/each}</svg>
  {/if}
</div>

<style>
  .bd { position: absolute; inset: 0; overflow: hidden; pointer-events: none; background: var(--wall, transparent); }
  svg { position: absolute; inset: 0; width: 100%; height: 100%; }
  .orb { position: absolute; left: 50%; top: 46%; width: min(86vmin, 820px); aspect-ratio: 1; translate: -50% -50%; border-radius: 50%; overflow: hidden; }
  .orb i { position: absolute; inset: -8%; border-radius: 50%; }
  .k-orbit { background: radial-gradient(90% 80% at 50% 45%, #f4efff 0%, #e2d9fb 45%, #cfc6f3 100%); }
  .k-orbit .orb { box-shadow: 0 40px 120px -30px rgba(104, 72, 200, .45), inset 0 0 90px #fff; background: #efe8ff; }
  .k-orbit .o1 { background: conic-gradient(from 30deg, #fff, #cdbcff 18%, #a78bfa 30%, #f6d7ff 45%, #fff 58%, #b7a4ff 74%, #8f78f0 86%, #fff); filter: blur(26px); }
  .k-orbit .o2 { background: conic-gradient(from 200deg at 42% 58%, transparent 0 20%, rgba(255, 190, 240, .9) 32%, transparent 46% 60%, rgba(150, 180, 255, .9) 74%, transparent 88%); filter: blur(34px); }
  .k-orbit .o3 { inset: 12% 18% 34% 12%; background: radial-gradient(circle at 40% 35%, #fff, transparent 65%); }
  .k-orbit .o4 { inset: 0; box-shadow: inset -30px -40px 90px rgba(98, 62, 190, .35), inset 14px 18px 50px rgba(255, 255, 255, .9); }
  .k-radiance { background: radial-gradient(90% 80% at 50% 45%, #1a2240 0%, #0c1024 50%, #06070f 100%); }
  .k-radiance .orb { box-shadow: 0 0 140px -20px rgba(255, 160, 70, .35), 0 0 220px -30px rgba(30, 180, 190, .45); background: #080b1a; }
  .k-radiance .o1 { background: conic-gradient(from 10deg, #0a1030, #123c8a 14%, #16b3b0 28%, #0a1030 40%, #ff9d3c 55%, #ffd08a 62%, #8a2f12 70%, #0a1030 82%, #1a56c4 92%, #0a1030); filter: blur(24px); }
  .k-radiance .o2 { background: conic-gradient(from 160deg at 60% 44%, transparent 0 24%, rgba(255, 176, 80, .8) 34%, transparent 46% 64%, rgba(40, 220, 210, .75) 76%, transparent 90%); filter: blur(30px); mix-blend-mode: screen; }
  .k-radiance .o3 { inset: 14% 22% 38% 14%; background: radial-gradient(circle at 40% 35%, rgba(255, 240, 220, .5), transparent 62%); }
  .k-radiance .o4 { inset: 0; box-shadow: inset -40px -50px 120px #04050c, inset 10px 14px 60px rgba(255, 210, 150, .25); }
  .anim .o1 { animation: dx-spin 60s linear infinite; } .anim .o2 { animation: dx-spin 38s linear infinite reverse; }
  .k-classic { background: radial-gradient(70% 90% at 12% 10%, var(--c1), transparent 70%), radial-gradient(80% 90% at 92% 90%, var(--c2), transparent 72%), var(--c0); }
  .k-sonic { background: radial-gradient(90% 100% at 50% 110%, #1ed79a 0%, #0c4a55 42%, #091724 100%); }
  .son { position: absolute; inset: 35% 0 0; display: flex; align-items: flex-end; gap: .5%; padding: 0 2%; }
  .son i { flex: 1; height: 6%; border-radius: 8px 8px 0 0; background: linear-gradient(180deg, #a6ffdc, rgba(30, 215, 154, .1)); opacity: .55; transition: height .5s; }
  .son.on i { animation: son .8s ease-in-out infinite alternate; animation-delay: calc(var(--i) * -.137s); } @keyframes son { from { height: 8%; } to { height: var(--h); } }
  /* GX wallpapers follow the accent colour */
  .k-grid { background: linear-gradient(180deg, #07060d 0%, color-mix(in srgb, var(--k-acc) 16%, #0b0914) 52%, #07060d 53%); }
  .sun { position: absolute; left: 50%; top: 18%; width: 300px; height: 300px; translate: -50% 0; border-radius: 50%; background: linear-gradient(180deg, color-mix(in srgb, var(--k-acc) 60%, #ffd36b), var(--k-acc) 60%); box-shadow: 0 0 120px -10px var(--k-acc); opacity: .5;
    mask: linear-gradient(#000 48%, transparent 0 51%, #000 0 60%, transparent 0 64%, #000 0 71%, transparent 0 76%, #000 0 82%, transparent 0 88%, #000 0); }
  .floor { position: absolute; left: -50%; right: -50%; top: 53%; bottom: 0; perspective: 260px; perspective-origin: 50% 0; overflow: hidden; background: #07060d; border-top: 2px solid var(--k-acc); }
  .floor i { position: absolute; left: 0; right: 0; top: 0; height: 250px; transform-origin: top; transform: rotateX(80deg); background: linear-gradient(color-mix(in srgb, var(--k-acc) 75%, transparent) 2px, transparent 2px) 0 0 / 100% 24px, linear-gradient(90deg, color-mix(in srgb, var(--k-acc) 55%, transparent) 2px, transparent 2px) 50% 0 / 44px 100%; }
  .anim .floor i { animation: flr 1.6s linear infinite; } @keyframes flr { to { background-position: 0 24px, 50% 0; } }
  .k-hex { color: color-mix(in srgb, var(--k-acc) 34%, transparent); background: radial-gradient(70% 70% at 50% 30%, color-mix(in srgb, var(--k-acc) 26%, #0b0914), #08070e 75%); }
  .scan { position: absolute; left: 0; right: 0; height: 34%; top: -34%; background: linear-gradient(180deg, transparent, color-mix(in srgb, var(--k-acc) 22%, transparent)); } .anim .scan { animation: scn 7s linear infinite; } @keyframes scn { to { top: 110%; } }
  .k-matrix { background: linear-gradient(180deg, #050806, color-mix(in srgb, var(--k-acc) 12%, #050806)); } .rain { position: absolute; inset: 0; display: flex; justify-content: space-between; padding: 0 10px; }
  .rain i { writing-mode: vertical-rl; text-orientation: upright; font: 600 15px/1 var(--font-m, monospace); letter-spacing: .2em; color: var(--k-acc); opacity: .5; translate: 0 calc((var(--i) * 37%) - 60%); mask: linear-gradient(transparent, #000); } .anim .rain i { animation: rn var(--d) linear infinite; animation-delay: calc(var(--i) * -1.3s); } @keyframes rn { from { translate: 0 -110%; } to { translate: 0 110vh; } }
  .k-shards { background: linear-gradient(180deg, #0a0912, color-mix(in srgb, var(--k-acc) 20%, #0a0912)); } .k-shards polygon { fill: color-mix(in srgb, var(--k-acc) calc(16% + var(--i) * 6%), #12101c); stroke: var(--k-acc); stroke-width: 1.5; opacity: .75; } .anim polygon { animation: shd 6s ease-in-out infinite alternate; animation-delay: calc(var(--i) * -1.1s); } @keyframes shd { to { transform: translateY(26px); opacity: .5; } }
  .k-none { background: var(--k-bg); }
</style>
