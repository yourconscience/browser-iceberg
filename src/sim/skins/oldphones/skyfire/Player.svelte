<!--
  Skyfire's cloud video: the Flash video of a tv.ice page is "fetched" by the cloud, converted from
  FLV to H.264 and streamed back, then plays full screen. The picture is drawn on a canvas at the
  resolution the cloud chose (quality), so a data saver stream really looks softer. As in the 2.0
  beta there is no pause or seeking: Done goes back to the page, Replay starts the stream again.
-->
<script lang="ts">
  import Icon from "$lib/Icon.svelte";
  import { prefs } from "$lib/prefs.svelte";
  import { tvLen } from "$lib/web/web.js";

  interface Props {
    id: string; title: string; len: number;
    /** 0 data saver, 1 automatic, 2 best. */
    q: number;
    t: (ru: string, en: string) => string;
    ondone: () => void;
    /** A stream played to the end: seconds watched. */
    onplayed: (s: number) => void;
  }
  let { id, title, len, q, t, ondone, onplayed }: Props = $props();

  const RES: [number, number, number][] = [[128, 96, 180], [224, 168, 320], [320, 240, 560]];
  const res = $derived(RES[q] ?? RES[1]);
  let phase = $state<"find" | "convert" | "buffer" | "play" | "end">("find");
  let k = $state(0);
  let at = $state(0);
  let ui = $state(true);
  let cv = $state<HTMLCanvasElement>();
  let run = 0;

  function start() {
    const me = ++run;
    phase = "find"; k = 0; at = 0; ui = true;
    const fast = prefs.reducedMotion ? 0.05 : 1;
    const step = (fn: () => void, ms: number) => setTimeout(() => { if (me === run) fn(); }, ms * fast);
    step(() => {
      phase = "convert";
      const total = (1600 + len * 22) * (q === 2 ? 1.35 : q === 0 ? 0.6 : 1) * fast;
      const t0 = performance.now();
      const tick = () => {
        if (me !== run) return;
        k = Math.min(1, (performance.now() - t0) / Math.max(1, total));
        if (k < 1) requestAnimationFrame(tick);
        else step(() => { phase = "buffer"; step(() => { phase = "play"; hideSoon(); }, 700); }, 120);
      };
      requestAnimationFrame(tick);
    }, 650);
  }
  $effect(() => { id; q; start(); return () => { run++; }; });
  let hideT: ReturnType<typeof setTimeout> | undefined;
  function hideSoon() { clearTimeout(hideT); hideT = setTimeout(() => { if (phase === "play") ui = false; }, 2600); }

  // The stream: real time, one frame per animation frame.
  $effect(() => {
    if (phase !== "play" || !cv) return;
    const c = cv.getContext("2d")!;
    const me = run, t0 = performance.now() - at * 1000;
    let raf = 0;
    const frame = (now: number) => {
      if (me !== run) return;
      at = Math.min(len, (now - t0) / 1000);
      draw(c, res[0], res[1], at);
      if (at >= len) { phase = "end"; ui = true; onplayed(len); return; }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  });

  // ---------- the five films of tv.ice, drawn ----------
  function draw(c: CanvasRenderingContext2D, w: number, h: number, s: number) {
    const u = w / 160;
    c.save();
    c.scale(u, u);
    const W = 160, H = 120, f = s / len;
    if (id === "calving") {
      const g = c.createLinearGradient(0, 0, 0, 70); g.addColorStop(0, "#7fc0e6"); g.addColorStop(1, "#d8eef9");
      c.fillStyle = g; c.fillRect(0, 0, W, 70);
      c.fillStyle = "#1f6d9a"; c.fillRect(0, 70, W, 50);
      c.fillStyle = "#f4fbff"; c.beginPath(); c.moveTo(0, 70); c.lineTo(0, 26); c.lineTo(30, 20); c.lineTo(52, 30); c.lineTo(74, 18); c.lineTo(94, 26); c.lineTo(94, 70); c.fill();
      const drop = Math.max(0, Math.min(1, (f - 0.3) / 0.25));
      c.save(); c.translate(100 + drop * 10, 26 + drop * drop * 46); c.rotate(drop * 0.5);
      c.fillStyle = "#dff2fb"; c.fillRect(-8, 0, 16, 44 - drop * 18); c.restore();
      if (drop > 0.95) { const r = (f - 0.55) * 200; c.strokeStyle = "rgba(255,255,255,.7)"; c.lineWidth = 2; for (let i = 0; i < 3; i++) { c.beginPath(); c.ellipse(110, 76, Math.max(1, r - i * 12), Math.max(1, (r - i * 12) / 5), 0, 0, Math.PI * 2); c.stroke(); } }
      c.strokeStyle = "#cfeaf8"; c.lineWidth = 1.5; for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(((s * 12 + i * 40) % 200) - 20, 84 + i * 8); c.lineTo(((s * 12 + i * 40) % 200), 84 + i * 8); c.stroke(); }
    } else if (id === "penguin") {
      c.fillStyle = s % 1 < 0.5 ? "#ffd34d" : "#ffc02e"; c.fillRect(0, 0, W, H);
      const x = 80 + Math.sin(s * 3) * 30, y = 70 - Math.abs(Math.sin(s * 6)) * 10;
      c.fillStyle = "#151a24"; c.beginPath(); c.ellipse(x, y, 18, 24, 0, 0, Math.PI * 2); c.fill();
      c.fillStyle = "#fff"; c.beginPath(); c.ellipse(x, y + 5, 11, 16, 0, 0, Math.PI * 2); c.fill();
      c.fillStyle = "#151a24"; c.beginPath(); c.arc(x, y - 26, 12, 0, Math.PI * 2); c.fill();
      c.fillStyle = "#ff9f1a"; c.beginPath(); c.moveTo(x - 4, y - 22); c.lineTo(x + 4, y - 22); c.lineTo(x, y - 17); c.fill();
      c.strokeStyle = "#151a24"; c.lineWidth = 5; c.lineCap = "round"; const a = Math.sin(s * 6) * 0.8;
      c.beginPath(); c.moveTo(x - 16, y - 4); c.lineTo(x - 30, y - 14 + a * 12); c.moveTo(x + 16, y - 4); c.lineTo(x + 30, y - 14 - a * 12); c.stroke();
      c.strokeStyle = "#7a3b00"; c.lineWidth = 1.5; c.beginPath(); for (let i = 0; i <= 160; i += 2) c.lineTo(i, 108 + Math.sin(i * 0.6 + s * 18) * 5 * Math.abs(Math.sin(s * 2))); c.stroke();
    } else if (id === "race") {
      c.fillStyle = "#e9f1e3"; c.fillRect(0, 0, W, H);
      const wk = Math.min(1, f * 1.25), sn = Math.min(1, f * 0.9);
      const lane = (y: number, k: number, col: string, label: string) => {
        c.fillStyle = "#c9d6c0"; c.fillRect(10, y, 140, 8); c.fillStyle = col; c.fillRect(10, y, 140 * k, 8);
        c.fillStyle = "#223"; c.font = "8px sans-serif"; c.fillText(`${label} ${Math.round(k * 100)}%`, 10, y - 3);
      };
      lane(40, wk, "#8a5a3c", t("Морж", "Walrus")); lane(80, sn, "#c58f3d", t("Улитка", "Snail"));
      c.fillStyle = "#8a5a3c"; c.beginPath(); c.ellipse(10 + 140 * wk, 30, 10, 6, 0, 0, Math.PI * 2); c.fill();
      c.fillStyle = "#c58f3d"; c.beginPath(); c.arc(10 + 140 * sn, 70, 5, 0, Math.PI * 2); c.fill();
      if (f > 0.85) { c.fillStyle = "#4fa34a"; c.font = "bold 11px sans-serif"; c.fillText(t("Финиш!", "Finish!"), 52, 112); }
    } else if (id === "aurora") {
      c.fillStyle = "#06122a"; c.fillRect(0, 0, W, H);
      for (let i = 0; i < 24; i++) { c.fillStyle = `rgba(255,255,255,${0.3 + 0.7 * Math.abs(Math.sin(s * 2 + i))})`; c.fillRect((i * 53) % 160, (i * 29) % 70, 1, 1); }
      for (let b = 0; b < 3; b++) {
        c.fillStyle = ["rgba(63,242,160,.45)", "rgba(138,125,255,.35)", "rgba(80,220,255,.3)"][b];
        c.beginPath(); c.moveTo(0, 90);
        for (let x = 0; x <= 160; x += 4) c.lineTo(x, 40 + b * 10 + Math.sin(x * 0.05 + s * (0.8 + b * 0.3)) * 14 + Math.sin(x * 0.11 - s) * 6);
        c.lineTo(160, 90); c.fill();
      }
      c.fillStyle = "#dfe9f5"; c.fillRect(0, 96, W, 24);
    } else {
      c.fillStyle = "#fff"; c.fillRect(0, 0, W, H);
      const text = "World Wide Web", n = Math.min(text.length, Math.floor(s * 2.2));
      c.fillStyle = "#000"; c.font = "bold 13px 'Times New Roman', serif"; c.fillText(text.slice(0, n) + (s % 1 < 0.5 ? "_" : ""), 10, 24);
      c.strokeStyle = "#0000ee"; c.lineWidth = 2.5;
      for (let i = 0; i < 6; i++) { const k = Math.max(0, Math.min(1, s / 6 - 1 - i * 0.6)); if (k) { c.beginPath(); c.moveTo(10, 40 + i * 12); c.lineTo(10 + (60 + (i * 37) % 70) * k, 40 + i * 12); c.stroke(); } }
    }
    c.restore();
  }
  const sizeKB = $derived(Math.round((res[2] * len) / 8));
  const STEPS = $derived([t("Видео найдено на странице", "Video found on the page"), t("Облако перекодирует Flash (FLV) в H.264", "The cloud converts Flash (FLV) to H.264"), t("Поток идёт на телефон", "Streaming to the phone")]);
  const stepNo = $derived(phase === "find" ? 0 : phase === "convert" ? 1 : 2);
</script>

<div class="pl" role="dialog" aria-label="{t('Видео', 'Video')}: {title}">
  {#if phase === "play" || phase === "end"}
    <button type="button" class="scr" onclick={() => { ui = !ui; if (ui) hideSoon(); }} aria-label={ui ? t("Скрыть панель", "Hide the controls") : t("Показать панель", "Show the controls")}>
      <canvas bind:this={cv} width={res[0]} height={res[1]}></canvas>
    </button>
  {:else}
    <div class="wait">
      <div class="cl" aria-hidden="true"><Icon name="cloud" size="58px" /><i style:width="{Math.round((phase === "find" ? 0.04 : phase === "convert" ? k : 1) * 100)}%"></i></div>
      <ol>{#each STEPS as s, i (i)}<li class:done={i < stepNo} class:now={i === stepNo}>{#if i < stepNo}<Icon name="check" size="14px" />{:else}<span></span>{/if}{s}{#if i === 1 && phase === "convert"} <b>{Math.round(k * 100)}%</b>{/if}</li>{/each}</ol>
      <p class="sm">{res[0]}x{res[1]}, H.264, {res[2]} {t("кбит/с", "kbit/s")}, ~{sizeKB >= 1024 ? (sizeKB / 1024).toFixed(1) + " " + t("МБ", "MB") : sizeKB + " " + t("КБ", "KB")}</p>
    </div>
  {/if}
  {#if ui || phase !== "play"}
    <div class="top"><b>{title}</b><button type="button" class="dn" onclick={ondone}>{t("Готово", "Done")}</button></div>
    {#if phase === "play" || phase === "end"}
      <div class="bot">
        <span class="tm">{tvLen(Math.floor(at))}</span><span class="tr" aria-hidden="true"><i style:width="{(at / len) * 100}%"></i></span><span class="tm">{tvLen(len)}</span>
        {#if phase === "end"}<button type="button" class="rp" onclick={start}><Icon name="arrow-counter-clockwise" size="18px" />{t("Ещё раз", "Replay")}</button>{/if}
      </div>
    {/if}
  {/if}
</div>

<style>
  .pl { position: absolute; inset: 0; z-index: 40; display: grid; place-items: center; background: #000; color: #fff; font: 14px/1.3 "Droid Sans", "OP Noto", Roboto, sans-serif; }
  .scr { position: absolute; inset: 0; border: 0; padding: 0; background: #000; display: grid; place-items: center; }
  canvas { width: 100%; aspect-ratio: 4 / 3; image-rendering: auto; }
  .wait { display: grid; justify-items: center; gap: 14px; padding: 0 18px; text-align: left; }
  .cl { position: relative; color: #9fd0ff; display: grid; justify-items: center; } .cl i { display: block; height: 4px; min-width: 2px; margin-top: 6px; border-radius: 2px; background: linear-gradient(90deg, #ff9a2e, #e4471b); justify-self: start; max-width: 100%; transition: width .15s; }
  .cl { width: 200px; }
  ol { margin: 0; padding: 0; list-style: none; display: grid; gap: 8px; }
  li { display: flex; align-items: center; gap: 8px; color: #8b8b8b; } li.now { color: #fff; } li.done { color: #9ee58a; } li span { width: 14px; height: 14px; border-radius: 50%; border: 2px solid currentColor; box-sizing: border-box; } li.now span { border-color: #ff9a2e; border-top-color: transparent; animation: sp .8s linear infinite; } li b { color: #ff9a2e; }
  @keyframes sp { to { transform: rotate(1turn); } }
  .sm { margin: 0; color: #888; font-size: 12px; }
  .top { position: absolute; left: 0; right: 0; top: 0; display: flex; align-items: center; gap: 8px; padding: 6px 6px 6px 12px; background: linear-gradient(rgba(0, 0, 0, .85), rgba(0, 0, 0, .55)); }
  .top b { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .dn, .rp { min-height: 40px; padding: 0 14px; border: 1px solid #777; border-radius: 6px; background: linear-gradient(#5d5d5d, #2b2b2b); color: #fff; font: inherit; display: flex; align-items: center; gap: 6px; }
  .dn:active, .rp:active { background: linear-gradient(#ffb15c, #e4471b); }
  .bot { position: absolute; left: 0; right: 0; bottom: 0; display: flex; align-items: center; gap: 8px; padding: 8px 10px; background: linear-gradient(rgba(0, 0, 0, .55), rgba(0, 0, 0, .85)); font-variant-numeric: tabular-nums; }
  .tr { flex: 1; height: 6px; border-radius: 3px; background: #444; overflow: hidden; } .tr i { display: block; height: 100%; background: linear-gradient(90deg, #ff9a2e, #e4471b); }
  .tm { font-size: 12px; color: #ccc; }
  @media (prefers-reduced-motion: reduce) { li.now span { animation: none; } }
</style>
