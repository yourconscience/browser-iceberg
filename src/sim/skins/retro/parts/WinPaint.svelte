<!-- Paint: pencil, brush, eraser, fill, line, rectangle and ellipse, 28 colours; the picture saves as PNG or becomes the desktop background. -->
<script lang="ts">
  import type { WinShell } from "../win.svelte";
  import MenuBar from "$sim/parts/MenuBar.svelte";
  import { SEP, type Menu } from "$sim/parts/menus";

  let { win }: { win: WinShell } = $props();
  const t = (ru: string, en: string) => win.t(ru, en);
  const CW = 400, CH = 260;
  type Tool = "pencil" | "brush" | "eraser" | "fill" | "line" | "rect" | "oval" | "pick";
  let tool = $state<Tool>("brush");
  let size = $state(4);
  let fg = $state("#000080");
  let bg = $state("#ffffff");
  let cv: HTMLCanvasElement;
  let hist: ImageData[] = [];
  let undo = $state(0);
  let pos = $state("");
  const COLORS = ["#000000", "#808080", "#800000", "#808000", "#008000", "#008080", "#000080", "#800080", "#808040", "#004040", "#0080ff", "#004080", "#4000ff", "#804000", "#ffffff", "#c0c0c0", "#ff0000", "#ffff00", "#00ff00", "#00ffff", "#0000ff", "#ff00ff", "#ffff80", "#00ff80", "#80ffff", "#8080ff", "#ff0080", "#ff8040"];
  const ctx = () => cv.getContext("2d", { willReadFrequently: true })!;
  $effect(() => {
    const c = ctx();
    c.fillStyle = "#fff"; c.fillRect(0, 0, CW, CH);
    // a small drawing to start from: an iceberg
    c.fillStyle = "#9fd6ef"; c.fillRect(0, 0, CW, 150); c.fillStyle = "#1d6f9f"; c.fillRect(0, 150, CW, CH - 150);
    c.fillStyle = "#fff"; c.beginPath(); c.moveTo(120, 150); c.lineTo(175, 60); c.lineTo(205, 96); c.lineTo(232, 66); c.lineTo(280, 150); c.closePath(); c.fill();
    c.fillStyle = "#7fc3e2"; c.beginPath(); c.moveTo(120, 150); c.lineTo(280, 150); c.lineTo(250, 226); c.lineTo(150, 232); c.closePath(); c.fill();
  });
  function snap() { hist.push(ctx().getImageData(0, 0, CW, CH)); if (hist.length > 12) hist.shift(); undo = hist.length; }
  function back() { const d = hist.pop(); if (d) ctx().putImageData(d, 0, 0); undo = hist.length; }
  const hex = (d: Uint8ClampedArray, i: number) => "#" + [d[i], d[i + 1], d[i + 2]].map((v) => v.toString(16).padStart(2, "0")).join("");
  function flood(x: number, y: number, col: string) {
    const c = ctx(), im = c.getImageData(0, 0, CW, CH), d = im.data, at = (a: number, b: number) => (b * CW + a) * 4;
    const i0 = at(x, y), from = [d[i0], d[i0 + 1], d[i0 + 2]], to = [1, 3, 5].map((k) => parseInt(col.slice(k, k + 2), 16));
    if (from.every((v, k) => v === to[k])) return;
    const st = [[x, y]];
    while (st.length) {
      const [a, b] = st.pop()!;
      if (a < 0 || b < 0 || a >= CW || b >= CH) continue;
      const i = at(a, b);
      if (d[i] !== from[0] || d[i + 1] !== from[1] || d[i + 2] !== from[2]) continue;
      d[i] = to[0]; d[i + 1] = to[1]; d[i + 2] = to[2];
      st.push([a + 1, b], [a - 1, b], [a, b + 1], [a, b - 1]);
    }
    c.putImageData(im, 0, 0);
  }
  function down(e: PointerEvent) {
    e.preventDefault();
    const r = cv.getBoundingClientRect(), k = CW / r.width;
    const at = (ev: PointerEvent) => [Math.round((ev.clientX - r.left) * k), Math.round((ev.clientY - r.top) * k)] as const;
    const c = ctx(), col = e.button === 2 ? bg : fg, [x0, y0] = at(e);
    if (tool === "pick") { const h = hex(c.getImageData(x0, y0, 1, 1).data, 0); if (e.button === 2) bg = h; else fg = h; tool = "brush"; return; }
    snap();
    if (tool === "fill") { flood(x0, y0, col); return; }
    cv.setPointerCapture(e.pointerId);
    const base = c.getImageData(0, 0, CW, CH);
    c.lineCap = "round"; c.lineJoin = "round"; c.strokeStyle = tool === "eraser" ? bg : col; c.lineWidth = tool === "pencil" ? 1 : tool === "eraser" ? size * 3 : size;
    let px = x0, py = y0;
    const stroke = (x: number, y: number) => {
      if (tool === "line" || tool === "rect" || tool === "oval") {
        c.putImageData(base, 0, 0); c.beginPath();
        if (tool === "line") { c.moveTo(x0, y0); c.lineTo(x, y); } else if (tool === "rect") c.rect(x0, y0, x - x0, y - y0); else c.ellipse((x0 + x) / 2, (y0 + y) / 2, Math.abs(x - x0) / 2, Math.abs(y - y0) / 2, 0, 0, 7);
        c.stroke();
      } else { c.beginPath(); c.moveTo(px, py); c.lineTo(x + .01, y); c.stroke(); px = x; py = y; }
    };
    stroke(x0, y0);
    const mv = (ev: PointerEvent) => { const [x, y] = at(ev); pos = `${x}, ${y}`; stroke(x, y); };
    const up = () => { cv.removeEventListener("pointermove", mv); cv.removeEventListener("pointerup", up); cv.removeEventListener("pointercancel", up); };
    cv.addEventListener("pointermove", mv); cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up);
  }
  function save() { const a = document.createElement("a"); a.href = cv.toDataURL("image/png"); a.download = t("рисунок", "picture") + ".png"; a.click(); }
  function clear() { snap(); const c = ctx(); c.fillStyle = bg; c.fillRect(0, 0, CW, CH); }
  function invert() { snap(); const c = ctx(), im = c.getImageData(0, 0, CW, CH); for (let i = 0; i < im.data.length; i += 4) for (let k = 0; k < 3; k++) im.data[i + k] = 255 - im.data[i + k]; c.putImageData(im, 0, 0); }
  function flip() { snap(); const c = ctx(); c.save(); c.translate(CW, 0); c.scale(-1, 1); c.drawImage(cv, 0, 0); c.restore(); }
  const TOOLS: [Tool, string, string, string][] = [
    ["pencil", "Карандаш", "Pencil", `<path d="M3 13l1-4 7-7 3 3-7 7z" fill="#ffe14d" stroke="#000"/>`],
    ["brush", "Кисть", "Brush", `<path d="M9 2l4 4-5 5-3-3z" fill="#c98a3a" stroke="#000"/><path d="M5 8l3 3c-1 3-4 3-6 3 1-2 1-5 3-6z" fill="#2f6fd0" stroke="#000"/>`],
    ["eraser", "Ластик", "Eraser", `<path d="M2 11l7-8 5 4-7 7H4z" fill="#ffd0d8" stroke="#000"/>`],
    ["fill", "Заливка", "Fill With Color", `<path d="M3 8l5-5 6 6-5 5z" fill="#c0c0c0" stroke="#000"/><path d="M2 9c-1 3 0 4 1 4s2-1 1-4z" fill="#0000ff"/>`],
    ["pick", "Выбор цветов", "Pick Color", `<path d="M10 2l4 4-2 2-4-4zM9 5l2 2-6 6H3v-2z" fill="#fff" stroke="#000"/>`],
    ["line", "Линия", "Line", `<path d="M3 3l10 10" stroke="#000" stroke-width="1.600"/>`],
    ["rect", "Прямоугольник", "Rectangle", `<rect x="2.500" y="4.500" width="11" height="8" fill="none" stroke="#000"/>`],
    ["oval", "Эллипс", "Ellipse", `<ellipse cx="8" cy="8" rx="6" ry="4.500" fill="none" stroke="#000"/>`],
  ];
  const menus = $derived<Menu[]>([
    { label: t("Файл", "File"), items: [{ label: t("Создать", "New"), act: clear }, { label: t("Сохранить как...", "Save As..."), act: save }, SEP, { label: t("Сделать фоном рабочего стола", "Set As Wallpaper"), act: () => win.setWall("img", cv.toDataURL("image/png")) }] },
    { label: t("Правка", "Edit"), items: [{ label: t("Отменить", "Undo"), key: "Ctrl+Z", act: back, disabled: !undo }] },
    { label: t("Рисунок", "Image"), items: [{ label: t("Отразить слева направо", "Flip Horizontal"), act: flip }, { label: t("Обратить цвета", "Invert Colors"), act: invert }, { label: t("Очистить", "Clear Image"), act: clear }] },
    { label: t("Справка", "Help"), items: [{ label: t("О программе Paint", "About Paint"), act: () => win.open("about", { what: "Paint" }) }] },
  ]);
</script>

<div class="paint k-{win.kind}">
  <MenuBar {menus} />
  <div class="mid">
    <div class="tb">
      <div class="tools">{#each TOOLS as [k, r, e, ic] (k)}<button class:on={tool === k} title={t(r, e)} aria-label={t(r, e)} aria-pressed={tool === k} onclick={() => (tool = k)}><svg viewBox="0 0 16 16">{@html ic}</svg></button>{/each}</div>
      <div class="sizes">{#each [2, 4, 8] as s (s)}<button class:on={size === s} aria-label="{s}px" aria-pressed={size === s} onclick={() => (size = s)}><i style:height="{Math.min(6, s)}px"></i></button>{/each}</div>
    </div>
    <div class="desk"><canvas bind:this={cv} width={CW} height={CH} onpointerdown={down} oncontextmenu={(e) => { e.preventDefault(); e.stopPropagation(); }}></canvas></div>
  </div>
  <div class="pal">
    <span class="cur" aria-hidden="true"><i style:background={bg}></i><i style:background={fg}></i></span>
    <div class="cols">{#each COLORS as c (c)}<button style:background={c} aria-label={c} class:sel={fg === c} onclick={() => (fg = c)} oncontextmenu={(e) => { e.preventDefault(); e.stopPropagation(); bg = c; }}></button>{/each}</div>
    <span class="pos">{pos}</span>
  </div>
</div>

<style>
  .paint { display: flex; flex-direction: column; flex: 1; min-height: 0; }
  .mid { flex: 1; min-height: 0; display: flex; }
  .tb { width: 58px; flex: none; padding: 4px; display: flex; flex-direction: column; gap: 6px; }
  .tools { display: grid; grid-template-columns: 1fr 1fr; gap: 1px; }
  .tools button, .sizes button { height: 25px; padding: 0; border: 0; display: grid; place-items: center; background: transparent; box-shadow: inset 1px 1px #fff, inset -1px -1px #808080; cursor: default; }
  .tools button.on, .sizes button.on { background: #e8e8e8; box-shadow: inset 1px 1px #808080, inset -1px -1px #fff; }
  .tools svg { width: 16px; height: 16px; }
  .sizes { display: grid; gap: 1px; } .sizes button { height: 16px; } .sizes i { display: block; width: 30px; background: #000; }
  .desk { flex: 1; min-width: 0; overflow: auto; background: #808080; box-shadow: inset 1px 1px #404040; padding: 4px; }
  .k-w7 .desk { background: #ced9e7; box-shadow: inset 1px 1px #8e9fb5; }
  canvas { display: block; background: #fff; touch-action: none; cursor: crosshair; max-width: none; }
  .pal { display: flex; align-items: center; gap: 8px; padding: 5px 6px; }
  .cur { position: relative; width: 32px; height: 32px; background: #e0e0e0; box-shadow: inset 1px 1px #808080, inset -1px -1px #fff; }
  .cur i { position: absolute; width: 15px; height: 15px; border: 1px solid #404040; right: 4px; bottom: 4px; } .cur i + i { left: 4px; top: 4px; right: auto; bottom: auto; }
  .cols { display: grid; grid-template-columns: repeat(14, 16px); gap: 1px; }
  .cols button { width: 16px; height: 16px; padding: 0; border: 0; box-shadow: inset 1px 1px #808080, inset -1px -1px #fff; cursor: default; } .cols .sel { outline: 1px dotted #000; outline-offset: -3px; }
  .pos { margin-left: auto; color: #404040; min-width: 56px; text-align: right; }
  :global(.compact) .tools button { height: 36px; } :global(.compact) .tb { width: 80px; } :global(.compact) .sizes button { height: 30px; }
  :global(.compact) .cols { grid-template-columns: repeat(14, minmax(0, 1fr)); flex: 1; } :global(.compact) .cols button { width: 100%; height: 28px; }
</style>
