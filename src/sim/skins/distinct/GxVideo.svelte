<!-- A looping "live stream" drawn on a canvas: an ice hole, a bobber, snow, and the streamer's colour. -->
<script lang="ts">
  import { prefs } from "$lib/prefs.svelte";
  let { id }: { id: string } = $props();
  let cv: HTMLCanvasElement;
  $effect(() => {
    const c = cv.getContext("2d")!, seed = id.length * 13 + id.charCodeAt(0);
    let raf = 0;
    const draw = (ms: number) => {
      const t = ms / 1000, hue = (seed * 37) % 360;
      const g = c.createLinearGradient(0, 0, 0, 180); g.addColorStop(0, `hsl(${hue} 55% 16%)`); g.addColorStop(0.6, `hsl(${hue + 30} 60% 38%)`); g.addColorStop(0.61, "#e8f4fb"); g.addColorStop(1, "#b7d6e6"); c.fillStyle = g; c.fillRect(0, 0, 320, 180);
      c.fillStyle = "rgba(255,255,255,.75)"; for (let i = 0; i < 5; i++) { const x = ((i * 83 + seed) % 380) - 30; c.beginPath(); c.moveTo(x, 110); c.lineTo(x + 30, 68 + (i % 3) * 12); c.lineTo(x + 66, 110); c.fill(); }
      c.fillStyle = "#0d2f47"; c.beginPath(); c.ellipse(170, 148, 46, 13, 0, 0, 7); c.fill();
      const b = 146 + Math.sin(t * 2) * 2 + (Math.sin(t * .7) > .93 ? 9 : 0); c.strokeStyle = "#333"; c.beginPath(); c.moveTo(106, 92); c.quadraticCurveTo(150, 80, 170, b); c.stroke(); c.fillStyle = "#ff3b3b"; c.beginPath(); c.arc(170, b, 4, 0, 7); c.fill();
      c.fillStyle = `hsl(${hue} 22% 26%)`; c.beginPath(); c.ellipse(86, 128, 22, 32 + Math.sin(t * 1.6), 0, 0, 7); c.fill(); c.beginPath(); c.arc(90, 92, 15, 0, 7); c.fill(); c.fillStyle = "#fff"; c.beginPath(); c.arc(95, 89, 3, 0, 7); c.fill(); c.fillStyle = "#111"; c.beginPath(); c.arc(96, 89, 1.5, 0, 7); c.fill();
      c.fillStyle = "#fff"; for (let i = 0; i < 46; i++) { const x = (i * 71 + t * (9 + (i % 5) * 5)) % 330, y = (i * 47 + t * (20 + (i % 7) * 7)) % 190; c.fillRect(x, y, 2, 2); }
      if (!prefs.reducedMotion) raf = requestAnimationFrame(draw);
    };
    draw(1200);
    return () => cancelAnimationFrame(raf);
  });
</script>
<canvas bind:this={cv} width="320" height="180" aria-hidden="true"></canvas>
<style>canvas { display: block; width: 100%; height: 100%; }</style>
