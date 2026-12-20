<!-- A drawn landscape behind a new tab page: mountains over water at four times of day, aurora, dunes. -->
<script lang="ts" module>
  export interface Scene { id: string; n: [string, string]; sky: [string, string, string]; far: string; mid: string; near: string; water: [string, string]; orb?: [number, number, number, string]; aurora?: boolean; dark?: boolean }
  export const SCENES: Scene[] = [
    { id: "dawn", n: ["Утро на озере", "Morning lake"], sky: ["#7fa7d8", "#f3c7b5", "#ffe7c2"], far: "#b9a9c4", mid: "#6f7ea6", near: "#2c3f5e", water: ["#e9b7a6", "#4a6a94"], orb: [1090, 330, 46, "#fff6dc"] },
    { id: "day", n: ["Полдень", "Noon"], sky: ["#2f7fd6", "#8ec6f5", "#e3f4ff"], far: "#a9c9e6", mid: "#5d90bd", near: "#24537a", water: ["#79bfe6", "#1f6498"], orb: [420, 170, 40, "#ffffff"] },
    { id: "dusk", n: ["Закат", "Sunset"], sky: ["#31285e", "#c0506f", "#ffb36b"], far: "#8a4f7d", mid: "#53356a", near: "#241a3d", water: ["#f09365", "#352457"], orb: [800, 420, 64, "#ffe3a8"], dark: true },
    { id: "aurora", n: ["Сияние", "Aurora"], sky: ["#050b1f", "#0d2340", "#17455a"], far: "#17344f", mid: "#0f2439", near: "#071424", water: ["#14505a", "#050d1b"], aurora: true, dark: true },
    { id: "forest", n: ["Туман", "Mist"], sky: ["#b9cdc8", "#dbe7df", "#f4f6ec"], far: "#a9c0b6", mid: "#6b9384", near: "#24493f", water: ["#c6d9cd", "#4d776a"] },
  ];
</script>

<script lang="ts">
  let { id, still = false }: { id: string; still?: boolean } = $props();
  const s = $derived(SCENES.find((x) => x.id === id) ?? SCENES[0]);
  // svelte-ignore state_referenced_locally
  const u = "sc" + Math.random().toString(36).slice(2, 7);
</script>

<svg class="scene" class:still viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
  <defs>
    <linearGradient id="{u}s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color={s.sky[0]} /><stop offset=".62" stop-color={s.sky[1]} /><stop offset="1" stop-color={s.sky[2]} /></linearGradient>
    <linearGradient id="{u}w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color={s.water[0]} /><stop offset="1" stop-color={s.water[1]} /></linearGradient>
    <linearGradient id="{u}n" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color={s.near} /><stop offset="1" stop-color={s.mid} /></linearGradient>
    <linearGradient id="{u}a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7cf7c0" stop-opacity="0" /><stop offset=".6" stop-color="#4ff0a8" stop-opacity=".7" /><stop offset="1" stop-color="#5ad1ff" stop-opacity="0" /></linearGradient>
    <filter id="{u}b" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="22" /></filter>
    <filter id="{u}g" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="30" /></filter>
  </defs>
  <rect width="1600" height="680" fill="url(#{u}s)" />
  {#if s.orb}<circle cx={s.orb[0]} cy={s.orb[1]} r={s.orb[2] * 2.4} fill={s.orb[3]} opacity=".5" filter="url(#{u}g)" /><circle cx={s.orb[0]} cy={s.orb[1]} r={s.orb[2]} fill={s.orb[3]} />{/if}
  {#if s.aurora}
    <g filter="url(#{u}b)"><path class="au a1" d="M-100 120C200 20 380 260 700 150S1240 40 1700 190V430C1260 260 980 420 680 350S200 240-100 380Z" fill="url(#{u}a)" /><path class="au a2" d="M-100 60C320 200 520 20 860 110S1380 220 1700 70V290C1340 380 1120 200 840 270S300 330-100 240Z" fill="url(#{u}a)" opacity=".55" /></g>
    {#each Array(46) as _, i (i)}<circle cx={(i * 367) % 1600} cy={(i * 191) % 430} r={1 + (i % 3) * 0.6} fill="#fff" opacity={0.35 + (i % 5) * 0.12} />{/each}
  {/if}
  <path d="M0 560 150 440 250 500 400 350 520 470 640 400 800 520 960 380 1080 480 1230 330 1390 470 1500 410 1600 480V700H0Z" fill={s.far} />
  <path d="M0 620 120 540 300 600 470 470 640 610 820 530 1010 620 1190 480 1370 600 1600 520V720H0Z" fill={s.mid} />
  <path d="M0 660C200 610 320 650 520 640S900 600 1100 645 1450 620 1600 640V720H0Z" fill="url(#{u}n)" />
  <rect y="676" width="1600" height="324" fill="url(#{u}w)" />
  <g opacity=".28"><path d="M0 690 120 760 300 712 470 830 640 706 820 770 1010 700 1190 815 1370 712 1600 780V676H0Z" fill={s.near} /></g>
  {#each [716, 748, 790, 842, 905] as y, i (y)}<rect x={120 + i * 170} {y} width={540 - i * 40} height={2 + i} rx="2" fill="#fff" opacity=".13" />{/each}
</svg>

<style>
  .scene { position: absolute; inset: 0; width: 100%; height: 100%; }
  .au { animation: sway 14s ease-in-out infinite alternate; } .a2 { animation-duration: 19s; animation-direction: alternate-reverse; }
  .still .au { animation: none; }
  @keyframes sway { from { transform: translateX(-60px) scaleY(.9); } to { transform: translateX(60px) scaleY(1.12); } }
  @media (prefers-reduced-motion: reduce) { .au { animation: none; } }
</style>
