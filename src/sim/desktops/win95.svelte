<!--
  Windows 95: the teal desktop with icons, the taskbar with a button per window, the Start menu with
  cascading branches (the browsers of the time, accessories, documents, settings, find, help, run,
  shut down), and the tray: modem lights, volume, clock. The accessories really work.
-->
<script lang="ts">
  import type { Snippet } from "svelte";
  import type { Sim } from "$lib/sim.svelte";
  import type { Browser } from "$lib/catalog";
  import { prefs } from "$lib/prefs.svelte";
  import { mark } from "$lib/icons.js";
  import { os, ticker, clock, dateLong } from "$sim/skins/retro/os.svelte";
  import { WinShell, CSEP, type Cascade } from "$sim/skins/retro/win.svelte";
  import WinDesk from "$sim/skins/retro/parts/WinDesk.svelte";
  import WinCascade from "$sim/skins/retro/parts/WinCascade.svelte";
  import "$sim/skins/retro/retro.css";

  let { sim, b, compact, children }: { sim: Sim; b: Browser; compact: boolean; w: number; h: number; children: Snippet } = $props();
  os.reset("w95");
  os.rect = { x: 26, y: 22, w: 700, h: 500 };
  // svelte-ignore state_referenced_locally
  const win = new WinShell(sim, b, "w95");
  // svelte-ignore state_referenced_locally
  const time = ticker(b.sim.year);
  const t = (ru: string, en: string) => sim.t(ru, en);
  const BAR = $derived(compact ? 44 : 28);

  // ---------- startup ----------
  let boot = $state(!prefs.reducedMotion);
  $effect(() => { if (!boot) return; const i = setTimeout(() => (boot = false), 1300); return () => clearTimeout(i); });

  // ---------- Start menu ----------
  let start = $state(false);
  let vol = $state(false);
  let net = $state(false);
  let barEl: HTMLDivElement;
  const I = $derived(win.icons);
  const items = $derived<Cascade[]>([
    { label: t("Программы", "Programs"), icon: I.folder, items: [
      { label: t("Стандартные", "Accessories"), icon: I.folder, items: [{ label: t("Игры", "Games"), icon: I.folder, items: win.games }, ...win.accessories] },
      ...win.browserItems(), CSEP,
      { label: t("Сеанс MS-DOS", "MS-DOS Prompt"), icon: I.dos, act: () => win.open("cmd") },
      { label: t("Проводник", "Windows Explorer"), icon: I.folder, act: () => win.open("folder", { key: "computer" }) },
    ] },
    { label: t("Документы", "Documents"), icon: I.docs, items: win.recentItems() },
    { label: t("Настройка", "Settings"), icon: I.settings, items: [
      { label: t("Панель управления", "Control Panel"), icon: I.control, act: () => win.open("folder", { key: "control" }) }, { label: t("Принтеры", "Printers"), icon: I.printer, act: () => win.open("folder", { key: "printers" }) }, { label: t("Экран", "Display"), icon: I.display, act: () => win.open("display") },
    ] },
    { label: t("Поиск", "Find"), icon: I.find, items: [{ label: t("Файлы и папки...", "Files or Folders..."), icon: I.find, act: () => win.open("find") }, { label: t("В Интернете...", "On the Internet..."), icon: I.globe, act: () => win.browse("search.ice/") }] },
    { label: t("Справка", "Help"), icon: I.help, act: () => win.open("help") },
    { label: t("Выполнить...", "Run..."), icon: I.run, act: () => win.open("run") },
    CSEP,
    { label: t("Завершение работы...", "Shut Down..."), icon: I.shutdown, act: () => (win.shutdown = true) },
  ]);
  $effect(() => {
    if (!start && !vol && !net) return;
    const away = (e: PointerEvent) => { if (!barEl.contains(e.target as Node)) start = vol = net = false; };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") { start = vol = net = false; e.stopPropagation(); e.preventDefault(); } };
    document.addEventListener("pointerdown", away, true); document.addEventListener("keydown", esc, true);
    return () => { document.removeEventListener("pointerdown", away, true); document.removeEventListener("keydown", esc, true); };
  });

  // ---------- taskbar ----------
  const tasks = $derived([
    ...sim.tabs.map((x, i) => ({ id: "t" + x.id, icon: mark(b, "w-mk tk"), title: b.sim.skin === "Netscape" ? `Netscape - [${x.title || "Untitled"}]` : x.title || win.appName, on: os.active === "app" && !os.min && i === sim.ti && os.appFront,
      act: () => { if (!os.min && i === sim.ti && os.appFront && os.active === "app") os.min = true; else { sim.switchTab(i); os.raiseApp(); } } })),
    ...os.wins.filter((w) => !w.data?.notask).map((w) => ({ id: "w" + w.id, icon: w.icon ?? "", title: w.title, on: os.isFront(w.id), act: () => { if (os.isFront(w.id)) w.min = true; else os.raise(w.id); } })),
  ]);
  const busy = $derived(!!sim.tab?.busy);
</script>

<div class="os95 w95" class:compact>
  <WinDesk {win} {b} {compact} barH={BAR} system={["computer", "net", "bin", "ie", ...(b.id === "ie" ? [] : ["app"])]} {children}>
    {#snippet bar()}
      <div class="bar" bind:this={barEl} role="toolbar" aria-label={t("Панель задач", "Taskbar")}>
        {#if start}
          <div class="start w95-raised" class:compact>
            {#if !compact}<div class="band" aria-hidden="true"><span><b>Windows</b>95</span></div>{/if}
            <div class="menu"><WinCascade {items} os="w95" {compact} big onrun={() => (start = false)} /></div>
          </div>
        {/if}
        <button class="sbtn w95-btn" class:on={start} aria-expanded={start} onclick={() => { sim.sound("click-retro"); start = !start; vol = net = false; }}>
          <svg viewBox="0 0 16 14" aria-hidden="true" shape-rendering="crispEdges"><rect x="1" y="1" width="14" height="11" fill="#808080"/><rect x="2" y="2" width="12" height="9" fill="#fff"/><rect x="3" y="3" width="4.500" height="3" fill="#4fa6d2"/><rect x="8.500" y="3" width="4.500" height="3" fill="#8fd0ee"/><rect x="3" y="7" width="4.500" height="3" fill="#1d6f9f"/><rect x="8.500" y="7" width="4.500" height="3" fill="#4fa6d2"/><rect y="12" width="16" height="2" fill="#404040"/></svg>{t("Пуск", "Start")}</button>
        <div class="tasks">
          {#each tasks as x (x.id)}<button class="task w95-btn" class:on={x.on} title={x.title} onclick={x.act}><span class="ti">{@html x.icon}</span><span class="tt">{x.title}</span></button>{/each}
        </div>
        <div class="tray">
          {#if !compact}
            <button class="tic" aria-label={t("Модем", "Modem")} title={busy ? t("Приём данных", "Receiving data") : t("Подключено", "Connected")} onclick={() => { net = !net; vol = false; }}><svg viewBox="0 0 16 16"><rect x="1" y="6" width="14" height="6" fill="#c0c0c0" stroke="#000"/><rect x="3" y="8" width="3" height="2" fill={busy ? "#f00" : "#600"}/><rect x="8" y="8" width="3" height="2" fill="#0c0"/></svg></button>
          {/if}
          <button class="tic" aria-label={t("Громкость", "Volume")} title={t("Громкость", "Volume")} onclick={() => { vol = !vol; net = false; }}>{@html prefs.sound ? I.sound : I.mute}</button>
          <button class="clk" title={dateLong(time.now)} onclick={() => win.open("datetime")}>{clock(time.now)}</button>
        </div>
        {#if vol}<div class="pop w95-raised"><b>{t("Громкость", "Volume")}</b><button class="w95-check" role="checkbox" aria-checked={prefs.sound} onclick={() => { prefs.setSound(!prefs.sound); if (prefs.sound) sim.sound("chime"); }}><i></i>{t("Звуки эпохи", "Period sounds")}</button></div>{/if}
        {#if net}<div class="pop w95-raised"><b>{t("Подключено к «Льдине»", "Connected to The Floe")}</b><span>{t("Скорость", "Speed")}: 33 600 {t("бит/с", "bps")}</span><span>{t("Открыто страниц", "Pages received")}: {sim.visits.length}</span><button class="w95-btn" disabled={!busy} onclick={() => sim.stop()}>{t("Прервать", "Interrupt")}</button></div>{/if}
      </div>
    {/snippet}
  </WinDesk>
  {#if boot}
    <button class="boot" onclick={() => (boot = false)} aria-label={t("Пропустить загрузку", "Skip startup")}>
      <span class="bt"><small>{t("Запуск", "Starting")}</small>Windows 95</span><i></i>
    </button>
  {/if}
</div>

<style>
  .os95 { position: absolute; inset: 0; overflow: hidden; background: #008080; }
  .bar { position: absolute; left: 0; right: 0; bottom: 0; height: 28px; z-index: 6000; display: flex; align-items: center; gap: 4px; padding: 3px 3px 2px; box-sizing: border-box; background: #c0c0c0; box-shadow: inset 0 1px #dfdfdf, inset 0 2px #fff; }
  .sbtn { min-width: 0; padding: 0 5px; display: flex; align-items: center; gap: 3px; font-weight: 700; height: 22px; min-height: 22px; } .sbtn svg { width: 17px; height: 15px; }
  .tasks { flex: 1; min-width: 0; display: flex; gap: 3px; } .task { flex: 0 1 158px; min-width: 24px; height: 22px; min-height: 22px; padding: 0 5px; display: flex; align-items: center; gap: 4px; text-align: left; overflow: hidden; } .task.on { font-weight: 700; background: repeating-conic-gradient(#fff 0 25%, #c0c0c0 0 50%) 0 0 / 2px 2px; }
  .ti { width: 16px; height: 16px; flex: none; } .ti :global(svg) { width: 16px; height: 16px; } .bar :global(.w-mk.tk) { width: 16px; height: 16px; font-size: 9px; } .ti :global(.mk) { width: 16px !important; height: 16px !important; font-size: 9px; } .tt { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .tray { display: flex; align-items: center; gap: 3px; height: 22px; padding: 0 5px; box-shadow: inset -1px -1px #fff, inset 1px 1px #808080; } .tic { width: 18px; height: 18px; padding: 1px; border: 0; background: none; cursor: default; } .tic :global(svg) { width: 16px; height: 16px; display: block; } .clk { border: 0; background: none; font: inherit; padding: 0 2px 0 4px; cursor: default; color: #000; white-space: nowrap; }
  .start { position: absolute; left: 2px; bottom: calc(100% - 2px); display: flex; padding: 3px; } .band { width: 22px; background: #808080; position: relative; } .band span { position: absolute; left: 3px; bottom: 6px; writing-mode: vertical-rl; transform: rotate(180deg); color: #fff; font: 400 17px/1 "Arial Narrow", Arial, sans-serif; letter-spacing: .5px; } .band b { color: #c0c0c0; font-weight: 900; } .menu :global(.wc:not(.sub)) { box-shadow: none; padding: 0; min-width: 152px; }
  .start.compact { max-height: calc(100dvh - 60px); overflow: auto; min-width: 250px; }
  .pop { position: absolute; right: 4px; bottom: calc(100% + 2px); padding: 10px 12px; display: grid; gap: 7px; min-width: 170px; }
  .boot { position: absolute; inset: 0; z-index: 9800; border: 0; padding: 0; cursor: default; overflow: hidden; background: radial-gradient(60% 34% at 24% 26%, #fff 0, transparent 70%), radial-gradient(52% 28% at 80% 18%, #fff 0, transparent 70%), radial-gradient(60% 30% at 62% 64%, rgba(255, 255, 255, .9) 0, transparent 70%), linear-gradient(#3b78c8, #a9d0f2); display: grid; place-items: center; }
  .bt { font: 700 64px/1 "Arial Narrow", Arial, sans-serif; color: #0a1f4a; letter-spacing: -2px; text-align: left; } .bt small { display: block; font: 400 18px/1.4 Arial, sans-serif; letter-spacing: 0; } .boot i { position: absolute; left: 0; right: 0; bottom: 0; height: 12px; background: repeating-linear-gradient(90deg, #0a2a7a 0, #6fa8ee 80px, #fff 120px, #6fa8ee 160px, #0a2a7a 240px); animation: band 1.2s linear infinite; } @keyframes band { to { background-position: 240px 0; } }
  .compact .bar { height: 44px; } .compact .sbtn, .compact .task { height: 38px; min-height: 38px; } .compact .task { flex: 1 1 0; } .compact .tray { height: 38px; } .compact .tic { width: 30px; height: 36px; padding: 10px 7px; } .compact .clk { min-height: 36px; } .compact .bt { font-size: 44px; }
</style>
