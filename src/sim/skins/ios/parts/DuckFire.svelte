<!-- The Fire Button's full-screen animations, drawn on a canvas: a wall of fire, a gust, a whirlpool. -->
<script lang="ts" module>
  export type Flame = "inferno" | "airstream" | "whirlpool" | "none";
</script>

<script lang="ts">
  let { kind, onend }: { kind: Flame; onend: () => void } = $props();
  let cv = $state<HTMLCanvasElement>();
  const MS = 1700;
  $effect(() => {
    const c = cv;
    if (!c) return;
    const W = (c.width = c.clientWidth), H = (c.height = c.clientHeight), g = c.getContext("2d")!;
    const rnd = (i: number) => { const x = Math.sin(i * 127.1) * 43758.5453; return x - Math.floor(x); };
    const t0 = performance.now();
    let raf = 0;
    // The wave rises over the screen, holds while the data is wiped, then leaves at the top.
    const ease = (x: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);
    const frame = (now: number) => {
      const t = (now - t0) / MS;
      g.clearRect(0, 0, W, H);
      const head = H * (1.15 - 1.35 * ease(t / 0.42)), tail = H * (1.2 - 1.5 * ease((t - 0.52) / 0.48));
      const layers: [string, number, number][] = kind === "whirlpool" ? [["#0b3d91", 0, 1], ["#1f6fe0", 26, 1.3], ["#62b5ff", 52, 1.7], ["#d7f0ff", 74, 2.2]] : kind === "airstream" ? [["#7fb8c9", 0, 1], ["#a9d7e2", 24, 1.2], ["#d4eff4", 48, 1.5], ["#ffffff", 70, 1.9]] : [["#a3140c", 0, 1], ["#de3a12", 30, 1.35], ["#ff8a1e", 64, 1.8], ["#ffd24a", 100, 2.4], ["#fff6cf", 140, 3]];
      layers.forEach(([col, off, k], L) => {
        const tongue = kind === "inferno" ? 86 : 34;
        // The innermost layer fills the screen: it runs from its light edge down to the deep colour.
        if (L === layers.length - 1) { const b = Math.max(tail + H * 0.35, head + 60), gr = g.createLinearGradient(0, head, 0, b); gr.addColorStop(0, col); gr.addColorStop(0.18, layers[L - 1][0]); gr.addColorStop(0.5, layers[L - 2][0]); gr.addColorStop(0.85, layers[Math.max(0, L - 3)][0]); gr.addColorStop(1, layers[0][0]); g.fillStyle = gr; } else g.fillStyle = col;
        g.beginPath();
        g.moveTo(0, tail + H * 0.02 + off * 0.2);
        for (let x = 0; x <= W; x += 8) {
          const n = Math.sin(x * 0.021 * k + t * 19 + L) * 0.5 + Math.sin(x * 0.047 * k - t * 27 + L * 2) * 0.32 + Math.sin(x * 0.11 - t * 41) * 0.18;
          g.lineTo(x, head + off - tongue * (0.5 + n * 0.5) * (kind === "inferno" ? Math.abs(n) + 0.35 : 1));
        }
        for (let x = W; x >= 0; x -= 8) g.lineTo(x, tail + H * 0.35 + Math.sin(x * 0.03 + t * 16 + L) * 26 - off * 0.3);
        g.closePath();
        if (tail + H * 0.35 > head) g.fill();
      });
      for (let i = 0; i < 70; i++) {
        const life = (t * 1.5 + rnd(i)) % 1, x0 = rnd(i + 99) * W;
        const y = head + H * 0.3 - life * H * 0.6, x = x0 + (kind === "whirlpool" ? Math.sin(life * 12 + i) * 60 : kind === "airstream" ? life * 220 - 80 : Math.sin(life * 7 + i) * 22);
        g.globalAlpha = (1 - life) * 0.9 * (t < 0.85 ? 1 : (1 - t) / 0.15);
        g.fillStyle = kind === "inferno" ? (i % 3 ? "#ffb13d" : "#fff0b0") : "#fff";
        g.beginPath(); g.arc(x, y, 1 + rnd(i + 7) * 3.2, 0, 7); g.fill();
      }
      g.globalAlpha = 1;
      if (t < 1) raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    // A timer, not the last frame, ends it: a background tab gets no frames.
    const end = setTimeout(() => onend(), MS);
    return () => { cancelAnimationFrame(raf); clearTimeout(end); };
  });
</script>

<canvas bind:this={cv} aria-hidden="true"></canvas>

<style>
  canvas { position: absolute; inset: 0; z-index: 98; width: 100%; height: 100%; }
</style>
