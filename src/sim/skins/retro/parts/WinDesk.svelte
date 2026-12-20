<!--
  The desktop of Windows 95, XP and 7: background, icons (drag, open, right click), the browser's
  window, the windows of the accessories, the right-click menu, the screen saver and the shutdown
  box. The desktops pass their taskbar as children of this one through the "bar" snippet.
-->
<script lang="ts">
  import type { Snippet } from "svelte";
  import type { Browser } from "$lib/catalog";
  import type { WinShell, Cascade } from "../win.svelte";
  import { wallCss } from "../walls";
  import { os, launch } from "../os.svelte";
  import { mark } from "$lib/icons.js";
  import RWin from "./RWin.svelte";
  import WinApp from "./WinApp.svelte";
  import WinCascade from "./WinCascade.svelte";
  import WinSaver from "./WinSaver.svelte";

  interface Icon { id: string; name: string; icon: string; act: () => void; menu?: Cascade[] }
  interface Props { win: WinShell; b: Browser; compact: boolean; bar: Snippet; barH: number; system: string[]; children: Snippet }
  let { win, b, compact, bar, barH, system, children }: Props = $props();
  const t = (ru: string, en: string) => win.t(ru, en);

  // Skins that know this desktop draw their own frame at os.rect; others get their window placed here.
  // svelte-ignore state_referenced_locally
  const aware = ["Netscape", "IE", "Opera12"].includes(b.sim.skin);
  let appEl = $state<HTMLDivElement>();
  let full = $state(false);
  $effect(() => {
    const el = appEl;
    if (!el) return;
    const on = (e: Event) => {
      const d = (e as CustomEvent<string>).detail;
      if (d === "minimize") os.min = true;
      else if (d === "maximize") os.max = true;
      else if (d === "restore") os.max = false;
      else if (d === "fullscreen") full = true;
      else if (d === "unfullscreen") full = false;
      else if (d === "snap-left" || d === "snap-right") { const s = win.screen; os.max = false; os.rect = { x: d === "snap-left" ? 0 : s.w / 2, y: 0, w: s.w / 2, h: s.h - barH }; }
      os.raiseApp();
      if (d === "minimize") os.min = true;
    };
    el.addEventListener("simwindow", on);
    return () => el.removeEventListener("simwindow", on);
  });
  const box = $derived(full ? "inset:0;z-index:8000" : os.max || compact ? `inset:0 0 ${barH}px 0` : `left:${os.rect.x}px;top:${os.rect.y}px;width:${os.rect.w}px;height:${os.rect.h}px`);

  // ---------- icons ----------
  const icons = $derived<Icon[]>([
    ...system.map((k): Icon =>
      k === "app" ? { id: k, name: win.appName, icon: mark(b, "w-mk"), act: () => os.raiseApp() }
      : k === "ie" ? { id: k, name: win.kind === "w95" ? t("Интернет", "The Internet") : "Internet Explorer", icon: win.icons.globe, act: () => launch("ie") }
      : { id: k, name: win.folderName(k), icon: win.folderIcon(k), act: () => win.open("folder", { key: k }), menu: k === "bin" ? [{ label: t("Очистить корзину", "Empty Recycle Bin"), act: () => win.emptyBin(), disabled: !win.bin.length }] : undefined }),
    ...os.shortcuts.map((s, i): Icon => ({ id: "s" + i + s.url, name: s.title, icon: win.icons.url, act: () => win.browse(s.url), menu: [{ label: t("Удалить", "Delete"), act: () => win.trashShortcut(i) }] })),
  ]);
  let sel = $state("");
  let moved = $state<Record<string, { x: number; y: number }>>({});
  let sorted = $state(false);
  const shown = $derived(sorted ? [...icons].sort((a, c) => a.name.localeCompare(c.name)) : icons);
  function arrange() { moved = {}; sorted = !sorted; win.flash = !win.flash; }
  function grab(e: PointerEvent, id: string) {
    if (e.button !== 0 || compact) return;
    const el = e.currentTarget as HTMLElement, scr = el.closest(".scr") as HTMLElement, k = scr.getBoundingClientRect().width / scr.offsetWidth || 1;
    const x0 = e.clientX, y0 = e.clientY, p = moved[id] ?? { x: 0, y: 0 };
    sel = id;
    const mv = (ev: PointerEvent) => { const dx = (ev.clientX - x0) / k, dy = (ev.clientY - y0) / k; if (Math.abs(dx) + Math.abs(dy) > 5) moved[id] = { x: p.x + dx, y: p.y + dy }; };
    const up = () => { removeEventListener("pointermove", mv); removeEventListener("pointerup", up); };
    addEventListener("pointermove", mv); addEventListener("pointerup", up);
  }

  // ---------- right click ----------
  let ctx = $state<{ x: number; y: number; items: Cascade[] } | null>(null);
  let deskEl: HTMLDivElement;
  function context(e: MouseEvent, items: Cascade[]) {
    e.preventDefault(); e.stopPropagation();
    const r = deskEl.getBoundingClientRect(), k = r.width / deskEl.offsetWidth || 1;
    ctx = { x: (e.clientX - r.left) / k, y: (e.clientY - r.top) / k, items };
  }
  const iconMenu = (i: Icon): Cascade[] => [
    { label: t("Открыть", "Open"), bold: true, act: i.act }, ...(i.menu ? [{ label: "", sep: true }, ...i.menu] : []), { label: "", sep: true },
    { label: t("Свойства", "Properties"), act: () => win.open("props", { name: i.name, icon: i.icon, type: i.id.startsWith("s") ? t("Ярлык Интернета", "Internet Shortcut") : t("Системный значок", "System icon"), where: t("Рабочий стол", "Desktop") }) },
  ];
  $effect(() => {
    if (!ctx) return;
    const away = (e: PointerEvent) => { if (!(e.target as Element).closest?.(".ctx")) ctx = null; };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") { ctx = null; e.stopPropagation(); e.preventDefault(); } };
    document.addEventListener("pointerdown", away, true); document.addEventListener("keydown", esc, true);
    return () => { document.removeEventListener("pointerdown", away, true); document.removeEventListener("keydown", esc, true); };
  });

  const wins = $derived(os.wins.filter((w) => w.owner === "desk" && !w.min));
  const fixedSize = (k: string) => ["calc", "mines", "run", "display", "datetime", "props", "about"].includes(k);
  let zoomed = $state<Record<number, { x: number; y: number; w: number; h: number }>>({});
  function maxWin(id: number) {
    const w = os.win(id);
    if (!w) return;
    if (zoomed[id]) { Object.assign(w.rect, zoomed[id]); delete zoomed[id]; }
    else { zoomed[id] = { ...w.rect }; Object.assign(w.rect, { x: 0, y: 0, w: win.screen.w, h: win.screen.h - barH }); }
  }
  $effect(() => { if (!win.shutdown) return; const esc = (e: KeyboardEvent) => { if (e.key === "Escape") { win.shutdown = false; e.stopPropagation(); e.preventDefault(); } }; document.addEventListener("keydown", esc, true); return () => document.removeEventListener("keydown", esc, true); });
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="wd {win.kind}" class:compact class:k-luna={win.kind !== "w95"} bind:this={deskEl} style:background={wallCss(win.kind, win.wall, win.wallImg)} style:--bar="{barH}px">
  <div class="surface" oncontextmenu={(e) => context(e, win.deskMenu(arrange))} onpointerdown={(e) => { if (e.target === e.currentTarget) { sel = ""; os.active = "desk"; } }} role="presentation">
    {#key win.flash}
      <div class="icons">
        {#each shown as i (i.id)}
          <button class="dicon" class:sel={sel === i.id} style:transform={moved[i.id] ? `translate(${moved[i.id].x}px, ${moved[i.id].y}px)` : null} onpointerdown={(e) => grab(e, i.id)} onclick={() => (compact ? i.act() : (sel = i.id))} ondblclick={() => !compact && i.act()} onkeydown={(e) => { if (e.key === "Enter") { e.preventDefault(); e.stopPropagation(); i.act(); } }}
            oncontextmenu={(e) => { sel = i.id; context(e, iconMenu(i)); }}><span class="ii">{@html i.icon}</span><span class="nn">{i.name}</span></button>
        {/each}
      </div>
    {/key}
  </div>

  <div class="app" class:alone={!aware} class:gone={os.min} class:windowed={!os.max && !compact && !full} bind:this={appEl} style="{box}{!aware && !full ? `;z-index:${os.appZ}` : ''}" onpointerdown={(e) => { if (!(e.target as Element).closest(".rw")) os.raiseApp(); }} role="presentation">{@render children()}</div>

  {#each wins as w (w.id)}
    <RWin os={win.kind} title={w.title} rect={w.rect} z={w.z} compact={compact && !fixedSize(w.kind) || compact && w.kind === "mines"} icon={w.data?.notask ? "" : w.icon} active={os.isFront(w.id)} resizable={!fixedSize(w.kind)} dialog={!!w.data?.notask} bounds={win.screen} cls="dw {compact && fixedSize(w.kind) && w.kind !== 'mines' ? 'sheetw' : ''}"
      onclose={() => os.close(w.id)} onmin={() => (w.min = true)} onmax={fixedSize(w.kind) || compact ? undefined : () => maxWin(w.id)} onfocus={() => os.raise(w.id)}>
      <WinApp {win} {w} {compact} />
    </RWin>
  {/each}

  {#if ctx}<div class="ctx"><WinCascade items={ctx.items} os={win.kind} {compact} x={ctx.x} y={ctx.y} onrun={() => (ctx = null)} /></div>{/if}

  {@render bar()}

  {#if win.shutdown}
    <div class="shade k-{win.kind}">
      {#if win.kind === "w95"}
        <div class="w95-win w95 sd" role="alertdialog" aria-label={t("Завершение работы", "Shut Down Windows")}>
          <div class="w95-title"><span class="t">{t("Завершение работы с Windows", "Shut Down Windows")}</span></div>
          <div class="sdb"><span class="si">{@html win.icons.shutdown}</span><div><p>{t("Выключить компьютер и вернуться на айсберг?", "Shut down the computer and go back to the iceberg?")}</p></div></div>
          <div class="sdf"><button class="w95-btn def" onclick={() => win.sim.exit()}>{t("Да", "Yes")}</button><button class="w95-btn" onclick={() => (win.shutdown = false)}>{t("Нет", "No")}</button></div>
        </div>
      {:else}
        <div class="xpoff" role="alertdialog" aria-label={t("Выключение", "Turn off")}>
          <div class="xh">{t("Выключить компьютер", "Turn off computer")}</div>
          <div class="xb">
            <button onclick={() => { win.shutdown = false; win.saving = true; }}><i class="y"><svg viewBox="0 0 24 24"><path d="M15 4a8 8 0 1 0 5 11A7 7 0 0 1 15 4z" fill="#fff"/></svg></i>{t("Ждущий режим", "Stand By")}</button>
            <button onclick={() => win.sim.exit()}><i class="r"><svg viewBox="0 0 24 24"><path d="M12 4v8M7.500 6.500a7.500 7.500 0 1 0 9 0" fill="none" stroke="#fff" stroke-width="2.600" stroke-linecap="round"/></svg></i>{t("Выключение", "Turn Off")}</button>
            <button onclick={() => { win.shutdown = false; os.wins = []; os.raiseApp(); os.max = true; win.sim.tabs = []; win.sim.ti = 0; win.sim.boot(); }}><i class="g"><svg viewBox="0 0 24 24"><path d="M12 3v5M6 7l2.500 3M18 7l-2.500 3M4 13h4M16 13h4M7 18l2.500-2M17 18l-2.500-2" stroke="#fff" stroke-width="2.200" stroke-linecap="round"/></svg></i>{t("Перезагрузка", "Restart")}</button>
          </div>
          <div class="xf"><button class="xp-btn" onclick={() => (win.shutdown = false)}>{t("Отмена", "Cancel")}</button></div>
        </div>
      {/if}
    </div>
  {/if}
  {#if win.saving}<WinSaver kind={win.saver === "none" ? "stars" : win.saver} onwake={() => (win.saving = false)} label={t("Закрыть заставку", "Close the screen saver")} />{/if}
</div>

<style>
  .wd { position: absolute; inset: 0; overflow: hidden; }
  .w95 { --mb-font: 11px/1.2 "MS Sans Serif", Tahoma, Geneva, sans-serif; --mb-pad: 3px 7px; --mb-dd-border: 0; --mb-dd-pad: 3px; --mb-dd-shadow: inset -1px -1px #000, inset 1px 1px #dfdfdf, inset -2px -2px #808080, inset 2px 2px #fff; }
  .xp { --mb-bg: #ece9d8; --mb-font: 11px/1.2 Tahoma, Verdana, sans-serif; --mb-pad: 4px 8px; --mb-hi: #316ac5; --mb-dd-bg: #fff; --mb-dd-border: 1px solid #aca899; --mb-dd-shadow: 3px 3px 5px rgba(0, 0, 0, .3); --mb-sep: 1px solid #aca899; --mb-sep2: 0; --mb-dis: #aca899; --mb-dis-shadow: none; }
  .w7 { --mb-bg: linear-gradient(#f5f8fc, #dde6f2); --mb-font: 12px/1.2 "Segoe UI", system-ui, sans-serif; --mb-pad: 4px 8px; --mb-hi: #d6e7fb; --mb-hi-ink: #000; --mb-dd-bg: #f2f2f2; --mb-dd-border: 1px solid #979797; --mb-dd-shadow: 4px 4px 6px -2px rgba(0, 0, 0, .4); --mb-it-radius: 3px; --mb-sep: 1px solid #e0e0e0; --mb-sep2: 1px solid #fff; --mb-dis: #8a8a8a; --mb-dis-shadow: none; }
  .surface { position: absolute; inset: 0 0 var(--bar) 0; }
  .icons { position: absolute; left: 4px; top: 6px; bottom: 0; display: flex; flex-direction: column; flex-wrap: wrap; align-content: flex-start; gap: 4px; animation: blinkin .12s steps(2); pointer-events: none; }
  @keyframes blinkin { from { opacity: 0; } }
  .dicon { pointer-events: auto; width: 76px; min-height: 66px; display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 4px 2px; border: 0; background: none; font: inherit; color: #fff; cursor: default; touch-action: none; }
  .ii { width: 32px; height: 32px; position: relative; } .ii :global(svg) { width: 32px; height: 32px; display: block; }
  .wd :global(.w-mk) { width: 32px; height: 32px; display: grid; place-items: center; background: var(--mk-bg); color: var(--mk-fg); font: 700 15px/1 Georgia, serif; border-radius: 5px; box-shadow: inset 0 0 0 1px rgba(0, 0, 0, .35), inset 1px 1px 0 1px rgba(255, 255, 255, .35); }
  .wd :global(.mk-c.w-mk) { border-radius: 50%; }
  .wd :global(.wc .w-mk) { width: 16px; height: 16px; font-size: 8px; border-radius: 3px; } .wd :global(.wc.big > .row > .it .w-mk) { width: 24px; height: 24px; }
  .nn { max-width: 74px; max-height: 40px; overflow: hidden; padding: 0 2px; text-align: center; overflow-wrap: anywhere; line-height: 1.250; }
  .w95 .nn { background: transparent; } .k-luna .nn { text-shadow: 0 1px 2px #000, 0 0 3px rgba(0, 0, 0, .8); }
  .sel .nn { background: #000080; outline: 1px dotted #ffffbf; } .xp .sel .nn { background: #316ac5; outline: 0; } .w7 .dicon.sel { background: rgba(180, 215, 250, .35); box-shadow: inset 0 0 0 1px rgba(220, 240, 255, .7); border-radius: 3px; } .w7 .sel .nn { background: none; outline: 0; } .w7 .dicon:hover:not(.sel) { background: rgba(200, 225, 250, .2); border-radius: 3px; }
  .sel .ii::after { content: ""; position: absolute; inset: 0; background: rgba(0, 0, 128, .35); } .w7 .sel .ii::after { display: none; }
  .app { position: absolute; } .app.gone { visibility: hidden; } .app.alone.windowed { box-shadow: 0 0 0 1px rgba(0, 0, 0, .5), 0 10px 40px rgba(0, 0, 0, .55); border-radius: 7px 7px 0 0; overflow: hidden; }
  .ctx { position: absolute; inset: 0; z-index: 7000; pointer-events: none; } .ctx > :global(*) { pointer-events: auto; }
  .shade { position: absolute; inset: 0; z-index: 9000; display: grid; place-items: center; background: rgba(0, 0, 0, .4); } .shade.k-w95 { background: repeating-conic-gradient(#000 0 25%, transparent 0 50%) 0 0 / 2px 2px; }
  .sd { width: 320px; } .sdb { display: flex; gap: 14px; align-items: center; padding: 16px; } .sdb p { margin: 0; } .si :global(svg) { width: 36px; height: 36px; } .sdf { display: flex; justify-content: center; gap: 8px; padding: 0 0 12px; }
  .xpoff { width: min(312px, 94%); border: 1px solid #0a2a7c; box-shadow: 0 6px 24px rgba(0, 0, 0, .5); color: #fff; font: 11px/1.3 Tahoma, "Segoe UI", sans-serif; background: linear-gradient(#5f86dd, #4a70cf); } .xh { background: #0b3aa0; padding: 11px 14px; font: 500 17px/1 "Franklin Gothic Medium", Tahoma, sans-serif; } .xb { display: flex; justify-content: space-around; padding: 24px 10px; } .xf { background: #0b3aa0; display: flex; justify-content: flex-end; padding: 8px 10px; }
  .xb button { display: flex; flex-direction: column; align-items: center; gap: 7px; border: 0; background: none; color: #fff; font: 700 11px/1.2 Tahoma, sans-serif; cursor: pointer; } .xb i { width: 34px; height: 34px; border-radius: 6px; border: 1px solid #fff; display: grid; place-items: center; box-shadow: inset 0 2px 3px rgba(255, 255, 255, .5); } .xb svg { width: 24px; height: 24px; } .y { background: linear-gradient(#f5c94a, #cf8f10); } .r { background: linear-gradient(#f07a56, #c4290c); } .g { background: linear-gradient(#7fce5a, #2f8a1c); } .xb button:hover i { filter: brightness(1.2); }
  .w7 .xpoff { border-radius: 6px; overflow: hidden; background: linear-gradient(#3d7ab8, #1d4f86); border-color: rgba(255, 255, 255, .5); font-family: "Segoe UI", sans-serif; } .w7 .xh, .w7 .xf { background: rgba(0, 0, 0, .25); font-family: inherit; }
  .wd :global(.rw.sheetw) { left: 4% !important; top: 12% !important; width: 92% !important; height: auto !important; min-height: 220px; } .wd :global(.rw.sheetw .w95-title), .wd :global(.rw.compact .w95-title) { height: 30px; }
  .wd.compact :global(.rw.compact) { bottom: var(--bar); } .compact .dicon { width: 88px; min-height: 76px; }
</style>
