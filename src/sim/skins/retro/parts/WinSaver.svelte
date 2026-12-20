<!-- The screen savers: a star field and drifting ice floes. Any key, click or movement wakes the computer. -->
<script lang="ts">
  import { prefs } from "$lib/prefs.svelte";
  let { kind, onwake, mini = false, label }: { kind: "stars" | "floes" | "none"; onwake?: () => void; mini?: boolean; label?: string } = $props();
  let cv = $state<HTMLCanvasElement>();
  let t0 = performance.now();
  $effect(() => {
    if (!cv || kind === "none") return;
    const c = cv.getContext("2d")!, W = cv.width = cv.offsetWidth, H = cv.height = cv.offsetHeight;
    let raf = 0;
    const stars = Array.from({ length: mini ? 50 : 220 }, () => ({ x: (Math.random() - .5) * W, y: (Math.random() - .5) * H, z: Math.random() * W }));
    const fl = Array.from({ length: mini ? 4 : 9 }, (_, i) => ({ x: Math.random() * W, y: Math.random() * H, vx: (Math.random() - .5) * 1.6 + .3, vy: (Math.random() - .5) * 1.4, s: (mini ? 8 : 34) + (i % 3) * (mini ? 4 : 14), a: Math.random() * 6 }));
    const draw = () => {
      c.fillStyle = "#000"; c.fillRect(0, 0, W, H);
      if (kind === "stars") for (const s of stars) {
        s.z -= mini ? 1.5 : 6; if (s.z < 1) { s.z = W; s.x = (Math.random() - .5) * W; s.y = (Math.random() - .5) * H; }
        const k = W / 2 / s.z, r = Math.max(.6, (1 - s.z / W) * 2.6);
        c.fillStyle = "#fff"; c.fillRect(W / 2 + s.x * k, H / 2 + s.y * k, r, r);
      } else for (const f of fl) {
        f.x += f.vx; f.y += f.vy; f.a += .004;
        if (f.x < -f.s || f.x > W + f.s) f.vx *= -1; if (f.y < -f.s || f.y > H + f.s) f.vy *= -1;
        c.save(); c.translate(f.x, f.y); c.rotate(Math.sin(f.a) * .4);
        c.fillStyle = "#e9f6fd"; c.beginPath(); c.moveTo(-f.s, 0); c.lineTo(-f.s * .3, -f.s); c.lineTo(f.s * .1, -f.s * .55); c.lineTo(f.s * .45, -f.s * .85); c.lineTo(f.s, 0); c.closePath(); c.fill();
        c.fillStyle = "#4fa6d2"; c.beginPath(); c.moveTo(-f.s, 0); c.lineTo(f.s, 0); c.lineTo(f.s * .6, f.s * .8); c.lineTo(-f.s * .6, f.s * .9); c.closePath(); c.fill(); c.restore();
      }
      if (!prefs.reducedMotion) raf = requestAnimationFrame(draw);
    };
    draw();
    return () => cancelAnimationFrame(raf);
  });
  const wake = () => { if (performance.now() - t0 > 500) onwake?.(); };
</script>

<svelte:window onkeydowncapture={(e) => { if (onwake) { e.preventDefault(); e.stopPropagation(); onwake(); } }} />
{#if mini}<canvas bind:this={cv} class="mini"></canvas>{:else}<button class="full" aria-label={label} onclick={() => onwake?.()} onpointermove={(e) => { if (Math.abs(e.movementX) + Math.abs(e.movementY) > 12) wake(); }}><canvas bind:this={cv}></canvas></button>{/if}

<style>
  .full { position: absolute; inset: 0; z-index: 9500; border: 0; padding: 0; background: #000; cursor: none; }
  canvas { display: block; width: 100%; height: 100%; }
</style>
