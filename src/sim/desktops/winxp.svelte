<!--
  Windows XP, Luna blue: a green hill under a blue sky (drawn here), the two-column Start menu with
  All Programs, recent documents, log off and turn off, Quick Launch, window buttons and the tray.
  Log Off shows the welcome screen; the accessories, folders and the screen saver work.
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
  os.reset("xp");
  os.rect = { x: 60, y: 40, w: 860, h: 620 };
  // svelte-ignore state_referenced_locally
  const win = new WinShell(sim, b, "xp");
  // svelte-ignore state_referenced_locally
  const time = ticker(b.sim.year);
  const t = (ru: string, en: string) => sim.t(ru, en);
  const BAR = $derived(compact ? 44 : 30);
  const user = $derived(t("Морж", "Walrus"));

  let boot = $state(!prefs.reducedMotion);
  $effect(() => { if (!boot) return; const i = setTimeout(() => (boot = false), 1400); return () => clearTimeout(i); });
  let welcome = $state(false);

  // ---------- Start menu ----------
  let start = $state(false);
  let all = $state(false);
  let recent = $state(false);
  let vol = $state(false);
  let net = $state(false);
  let barEl: HTMLDivElement;
  const I = $derived(win.icons);
  const shut = () => { start = all = recent = vol = net = false; };
  const go = (f: () => void) => () => { shut(); f(); };
  const allItems = $derived<Cascade[]>([
    { label: t("Стандартные", "Accessories"), icon: I.folder, items: win.accessories }, { label: t("Игры", "Games"), icon: I.folder, items: win.games }, CSEP, ...win.browserItems(),
    { label: t("Проводник", "Windows Explorer"), icon: I.folder, act: () => win.open("folder", { key: "computer" }) },
  ]);
  const left = $derived<[string, string, () => void][]>([
    [t("Блокнот", "Notepad"), I.notepad, () => win.open("notepad")], [t("Сапёр", "Minesweeper"), I.mine, () => win.open("mines")], ["Paint", I.paint, () => win.open("paint")], [t("Калькулятор", "Calculator"), I.calc, () => win.open("calc")], [t("Командная строка", "Command Prompt"), I.dos, () => win.open("cmd")],
  ]);
  $effect(() => {
    if (!start && !vol && !net) return;
    const away = (e: PointerEvent) => { if (!barEl.contains(e.target as Node)) shut(); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") { shut(); e.stopPropagation(); e.preventDefault(); } };
    document.addEventListener("pointerdown", away, true); document.addEventListener("keydown", esc, true);
    return () => { document.removeEventListener("pointerdown", away, true); document.removeEventListener("keydown", esc, true); };
  });
  function showDesktop() {
    const any = !os.min || os.wins.some((w) => !w.min);
    os.min = any;
    os.wins.forEach((w) => (w.min = any));
  }
  const suffix = $derived(b.id === "ie" ? " - Microsoft Internet Explorer" : "");
  const tasks = $derived([
    ...sim.tabs.map((x, i) => ({ id: "t" + x.id, icon: mark(b, "w-mk tk"), title: (x.title || win.appName) + suffix, on: os.active === "app" && !os.min && i === sim.ti && os.appFront,
      act: () => { if (!os.min && i === sim.ti && os.appFront && os.active === "app") os.min = true; else { sim.switchTab(i); os.raiseApp(); } } })),
    ...os.wins.filter((w) => !w.data?.notask).map((w) => ({ id: "w" + w.id, icon: w.icon ?? "", title: w.title, on: os.isFront(w.id), act: () => { if (os.isFront(w.id)) w.min = true; else os.raise(w.id); } })),
  ]);
</script>

{#snippet sealMark()}<svg class="seal" viewBox="0 0 48 48" aria-hidden="true"><rect width="48" height="48" rx="4" fill="#8fd0ee"/><path d="M0 34h48v10a4 4 0 0 1-4 4H4a4 4 0 0 1-4-4z" fill="#1d6f9f"/><ellipse cx="24" cy="27" rx="13" ry="14" fill="#8a5a3c"/><ellipse cx="24" cy="29" rx="8" ry="6" fill="#c99a72"/><circle cx="19" cy="21" r="1.800"/><circle cx="29" cy="21" r="1.800"/><ellipse cx="24" cy="25.500" rx="2.600" ry="1.800"/><path d="M20 31v8M28 31v8" stroke="#fff" stroke-width="3" stroke-linecap="round"/></svg>{/snippet}

<div class="osxp xp" class:compact>
  <WinDesk {win} {b} {compact} barH={BAR} system={["docs", "computer", "net", "bin", "ie", ...(b.id === "ie" ? [] : ["app"])]} {children}>
    {#snippet bar()}
      <div class="bar" bind:this={barEl} role="toolbar" aria-label={t("Панель задач", "Taskbar")}>
        {#if start}
          <div class="sm" class:compact>
            <div class="sh">{@render sealMark()}<b>{user}</b></div>
            <div class="sb">
              <div class="sl">
                <button class="big" onclick={go(() => os.raiseApp())}><span class="i32">{@html mark(b, "w-mk")}</span><span><b>{t("Интернет", "Internet")}</b><small>{win.appName}</small></span></button>
                <button class="big" onclick={go(() => win.browse("news.ice/"))}><span class="i32">{@html I.web}</span><span><b>{t("Новости", "News")}</b><small>{t("Ледовые ведомости", "The Ice Gazette")}</small></span></button>
                <hr />
                {#each left as [l, ic, f] (l)}<button onclick={go(f)}><span class="i24">{@html ic}</span>{l}</button>{/each}
                <span class="sp"></span><hr />
                <div class="allw"><button class="all" aria-expanded={all} onclick={() => { all = !all; recent = false; }}><b>{t("Все программы", "All Programs")}</b><svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="9" fill="#3da63a"/><path d="M7 5l6 5-6 5z" fill="#fff"/></svg></button>
                  {#if all}<div class="allm"><WinCascade items={allItems} os="xp" {compact} onrun={shut} /></div>{/if}</div>
              </div>
              <div class="sr">
                <button class="bd" onclick={go(() => win.open("folder", { key: "docs" }))}><span class="i24">{@html I.docs}</span>{win.folderName("docs")}</button>
                <div class="allw"><button class="bd" aria-expanded={recent} onclick={() => { recent = !recent; all = false; }}><span class="i24">{@html I.doc}</span>{t("Недавние документы", "My Recent Documents")}<i>▸</i></button>{#if recent}<div class="recm"><WinCascade items={win.recentItems()} os="xp" {compact} onrun={shut} /></div>{/if}</div>
                <button class="bd" onclick={go(() => win.open("folder", { key: "computer" }))}><span class="i24">{@html I.computer}</span>{win.folderName("computer")}</button>
                <button class="bd" onclick={go(() => win.open("folder", { key: "net" }))}><span class="i24">{@html I.network}</span>{win.folderName("net")}</button>
                <hr />
                <button onclick={go(() => win.open("folder", { key: "control" }))}><span class="i24">{@html I.control}</span>{win.folderName("control")}</button>
                <button onclick={go(() => win.open("folder", { key: "printers" }))}><span class="i24">{@html I.printer}</span>{t("Принтеры и факсы", "Printers and Faxes")}</button>
                <hr />
                <button onclick={go(() => win.open("help"))}><span class="i24">{@html I.help}</span>{t("Справка и поддержка", "Help and Support")}</button>
                <button onclick={go(() => win.open("find"))}><span class="i24">{@html I.find}</span>{t("Поиск", "Search")}</button>
                <button onclick={go(() => win.open("run"))}><span class="i24">{@html I.run}</span>{t("Выполнить...", "Run...")}</button>
              </div>
            </div>
            <div class="sf">
              <button onclick={go(() => (welcome = true))}><i class="o"><svg viewBox="0 0 24 24"><path d="M14 4h5v16h-5M4 12h10M10 8l4 4-4 4" fill="none" stroke="#fff" stroke-width="2.200"/></svg></i>{t("Выход из системы", "Log Off")}</button>
              <button onclick={go(() => (win.shutdown = true))}><i class="r"><svg viewBox="0 0 24 24"><path d="M12 4v8M7.500 6.500a7.500 7.500 0 1 0 9 0" fill="none" stroke="#fff" stroke-width="2.400" stroke-linecap="round"/></svg></i>{t("Выключение", "Turn Off Computer")}</button>
            </div>
          </div>
        {/if}
        <button class="sbtn" class:on={start} aria-expanded={start} onclick={() => { const v = !start; shut(); start = v; }}>
          <svg viewBox="0 0 20 18" aria-hidden="true"><rect x="1" y="1" width="18" height="14" rx="2" fill="#fff"/><rect x="3" y="3" width="6.300" height="4.300" fill="#4fa6d2"/><rect x="10.700" y="3" width="6.300" height="4.300" fill="#8fd0ee"/><rect x="3" y="8.700" width="6.300" height="4.300" fill="#1d6f9f"/><rect x="10.700" y="8.700" width="6.300" height="4.300" fill="#4fa6d2"/><rect y="15" width="20" height="2.500" rx="1" fill="#d8efe0"/></svg>{t("пуск", "start")}</button>
        {#if !compact}
          <div class="ql">
            <button title={t("Свернуть все окна", "Show Desktop")} aria-label={t("Свернуть все окна", "Show Desktop")} onclick={showDesktop}>{@html I.display}</button>
            <button title={win.appName} aria-label={win.appName} onclick={() => os.raiseApp()}>{@html mark(b, "w-mk tk")}</button>
            <button title={win.folderName("docs")} aria-label={win.folderName("docs")} onclick={() => win.open("folder", { key: "docs" })}>{@html I.docs}</button>
          </div>
        {/if}
        <div class="tasks">{#each tasks as x (x.id)}<button class="task" class:on={x.on} title={x.title} onclick={x.act}><span class="ti">{@html x.icon}</span><span class="tt">{x.title}</span></button>{/each}</div>
        <div class="tray">
          {#if !compact}<button class="tic" aria-label={t("Сеть", "Network")} title={t("Подключение к «Льдине»", "Connection to The Floe")} onclick={() => { const v = !net; shut(); net = v; }}>{@html I.network}</button>{/if}
          <button class="tic" aria-label={t("Громкость", "Volume")} title={t("Громкость", "Volume")} onclick={() => { const v = !vol; shut(); vol = v; }}>{@html prefs.sound ? I.sound : I.mute}</button>
          <button class="clk" title={dateLong(time.now)} onclick={() => win.open("datetime")}>{clock(time.now)}</button>
        </div>
        {#if vol}<div class="pop"><b>{t("Громкость", "Volume")}</b><button class="xp-check" role="checkbox" aria-checked={prefs.sound} onclick={() => { prefs.setSound(!prefs.sound); if (prefs.sound) sim.sound("chime"); }}><i></i>{t("Звуки эпохи", "Period sounds")}</button></div>{/if}
        {#if net}<div class="pop balloon"><b>{t("Льдина: подключено", "The Floe is now connected")}</b><span>{t("Скорость: 56,0 Кбит/с", "Speed: 56.0 Kbps")}</span><span>{t("Получено страниц", "Pages received")}: {sim.visits.length}</span></div>{/if}
      </div>
    {/snippet}
  </WinDesk>
  {#if welcome}
    <div class="wel" role="dialog" aria-label={t("Приветствие", "Welcome")}>
      <div class="wl"><h2>{t("добро пожаловать", "welcome")}</h2><p>{t("Чтобы начать, щёлкните по имени пользователя", "To begin, click your user name")}</p></div>
      <button class="wu" onclick={() => (welcome = false)}>{@render sealMark()}<span><b>{user}</b><small>{t("Открыто программ", "Programs running")}: {1 + os.wins.length}</small></span></button>
      <button class="wo" onclick={() => sim.exit()}><i class="r"><svg viewBox="0 0 24 24"><path d="M12 4v8M7.500 6.500a7.500 7.500 0 1 0 9 0" fill="none" stroke="#fff" stroke-width="2.400" stroke-linecap="round"/></svg></i>{t("Выключить компьютер", "Turn off computer")}</button>
    </div>
  {/if}
  {#if boot}<button class="boot" onclick={() => (boot = false)} aria-label={t("Пропустить загрузку", "Skip startup")}><span class="bl"><small>Microsoft</small>Windows <em>XP</em></span><span class="pb"><i></i></span></button>{/if}
</div>

<style>
  .osxp { position: absolute; inset: 0; overflow: hidden; background: #004e98; }
  .bar { position: absolute; left: 0; right: 0; bottom: 0; height: 30px; z-index: 6000; display: flex; align-items: stretch; color: #fff; background: linear-gradient(#1f2f86 0, #3165c4 3%, #3682e5 6%, #4490e6 10%, #3883e5 12%, #2b71e0 15%, #2663da 18%, #235bd6 20%, #2258d5 23%, #2157d6 38%, #245ddb 54%, #2562df 86%, #245fdc 89%, #2158d4 92%, #1d4ec0 95%, #1941a5 98%); }
  .sbtn { display: flex; align-items: center; gap: 6px; border: 0; padding: 0 22px 2px 10px; color: #fff; font: italic 700 19px/1 "Franklin Gothic Medium", "Trebuchet MS", Tahoma, sans-serif; text-shadow: 1px 1px 2px rgba(0, 0, 0, .6); cursor: default; border-radius: 0 12px 12px 0; background: radial-gradient(circle at 50% 120%, #6cc95c, transparent 70%), linear-gradient(#5eac56, #3c9a37 20%, #2f8a2b 60%, #3f9b3a 85%, #2a7526); box-shadow: inset 0 5px 10px rgba(121, 206, 113, .7), 4px 0 8px rgba(0, 0, 0, .3), inset -3px -2px 6px rgba(0, 0, 0, .35); } .sbtn:hover { filter: brightness(1.1); } .sbtn.on { filter: brightness(.82); } .sbtn svg { width: 20px; height: 18px; filter: drop-shadow(1px 1px 1px rgba(0, 0, 0, .5)); }
  .ql { display: flex; align-items: center; gap: 1px; padding: 0 8px 0 12px; border-right: 1px solid #1b4bb8; box-shadow: 1px 0 #4f8ff0; } .ql button { width: 22px; height: 22px; padding: 3px; border: 0; border-radius: 3px; background: none; cursor: default; } .ql button:hover { background: rgba(255, 255, 255, .22); } .ql :global(svg) { width: 16px; height: 16px; display: block; } .bar :global(.w-mk.tk) { width: 16px; height: 16px; font-size: 9px; }
  .tasks { flex: 1; min-width: 0; display: flex; gap: 2px; padding: 2px 6px; align-items: center; } .task { flex: 0 1 162px; min-width: 26px; height: 24px; display: flex; align-items: center; gap: 5px; border: 0; border-radius: 3px; padding: 0 8px; color: #fff; font: inherit; text-align: left; cursor: default; overflow: hidden; background: linear-gradient(#5d9cf5, #3c81f0 12%, #3c81f0 85%, #2f6fdc); box-shadow: inset 1px 1px 1px rgba(255, 255, 255, .35), inset -1px -1px 1px rgba(0, 0, 0, .3); } .task:hover { filter: brightness(1.12); } .task.on { background: #1e52b7; box-shadow: inset 1px 1px 3px rgba(0, 0, 0, .7); } .ti { width: 16px; height: 16px; flex: none; } .ti :global(svg) { width: 16px; height: 16px; display: block; } .ti :global(.mk) { width: 16px !important; height: 16px !important; font-size: 9px; border-radius: 3px; display: grid; place-items: center; } .tt { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .tray { display: flex; align-items: center; gap: 4px; padding: 0 10px; border-left: 1px solid #1042af; box-shadow: inset 1px 0 #18bbff; background: linear-gradient(#0c59b9 1%, #139ee9 6%, #18b5f2 10%, #139beb 14%, #1290e8 19%, #0d8dea 63%, #0d9ff1 81%, #0f9eed 88%, #119be9 91%, #1392e2 94%, #137ed7 97%, #095bc9); } .tic { width: 20px; height: 20px; padding: 2px; border: 0; background: none; cursor: default; } .tic :global(svg) { width: 16px; height: 16px; display: block; } .clk { border: 0; background: none; color: #fff; font: inherit; padding: 0 2px; cursor: default; white-space: nowrap; }
  .pop { position: absolute; right: 8px; bottom: calc(100% + 5px); display: grid; gap: 7px; padding: 10px 12px; min-width: 170px; color: #000; background: #ece9d8; border: 1px solid #0831d9; box-shadow: 2px 3px 8px rgba(0, 0, 0, .4); } .balloon { background: #ffffe1; border: 1px solid #000; border-radius: 8px; }
  .sm { position: absolute; left: 0; bottom: 100%; width: 384px; color: #000; border-radius: 8px 8px 0 0; background: #fff; border: 1px solid #1a46b4; border-bottom: 0; box-shadow: 3px 0 8px rgba(0, 0, 0, .35); display: flex; flex-direction: column; }
  .sh { display: flex; align-items: center; gap: 10px; padding: 7px 8px; border-radius: 7px 7px 0 0; color: #fff; text-shadow: 1px 1px 2px #103a8a; background: linear-gradient(#1868ce, #0e60cb 12%, #1164cf 40%, #1b74df 70%, #2a83e8); border-bottom: 2px solid #f4a440; } .sh b { font: 700 15px/1 "Trebuchet MS", Tahoma, sans-serif; } .seal { width: 44px; height: 44px; border: 2px solid rgba(255, 255, 255, .85); border-radius: 5px; box-sizing: border-box; flex: none; }
  .sb { display: flex; } .sl { width: 52%; padding: 6px; display: flex; flex-direction: column; gap: 1px; box-sizing: border-box; } .sr { width: 48%; padding: 6px; background: #d3e5fa; border-left: 1px solid #95bdee; display: flex; flex-direction: column; gap: 1px; box-sizing: border-box; }
  .sm button { border: 0; background: none; font: inherit; color: #000; cursor: default; } .sl > button, .sr button.bd, .sr > button { display: flex; align-items: center; gap: 7px; width: 100%; min-height: 31px; padding: 2px 5px; text-align: left; } .sl button.big { min-height: 40px; } .sl small { display: block; color: #8a8a8a; } .sr button { color: #0a246a; } .sr .bd { font-weight: 700; } .sl > button:hover, .sr button:hover, .all:hover, .all[aria-expanded="true"], .sr .bd[aria-expanded="true"] { background: #316ac5; color: #fff; } .sl > button:hover small { color: #cfe0ff; } .sr i { margin-left: auto; font-style: normal; }
  .i32, .i24 { flex: none; } .i32 :global(svg), .i32 :global(.mk) { width: 32px; height: 32px; display: grid; } .i24 :global(svg) { width: 24px; height: 24px; display: block; } .sm hr { width: 88%; border: 0; border-top: 1px solid #d0d8e8; margin: 4px auto; } .sr hr { border-color: #a9c7ee; } .sp { flex: 1; } .allw { position: relative; } .all { display: flex; align-items: center; justify-content: center; gap: 8px; width: 100%; min-height: 30px; } .all svg { width: 20px; height: 20px; }
  .allm { position: absolute; left: 100%; bottom: 0; } .recm { position: absolute; left: 100%; top: 0; } .sf { display: flex; justify-content: flex-end; gap: 8px; padding: 6px 10px; background: linear-gradient(#4282d6, #3b85e0 10%, #418ae3 45%, #1e62c2); border-top: 1px solid #2a5bb8; } .sf button, .wo { display: flex; align-items: center; gap: 6px; color: #fff; padding: 3px 4px; } .sf button:hover { text-decoration: underline; }
  .sf i, .wo i { width: 22px; height: 22px; border-radius: 3px; border: 1px solid #fff; display: grid; place-items: center; box-shadow: inset 1px 1px 2px rgba(255, 255, 255, .6); } .sf svg, .wo svg { width: 17px; height: 17px; } .o { background: linear-gradient(#f5c94a, #d98b10); } .r { background: linear-gradient(#f07a56, #c4290c); }
  .wel { position: absolute; inset: 0; z-index: 9100; color: #fff; display: grid; grid-template-columns: 1fr 1fr; align-items: center; background: linear-gradient(#003399 0 12%, transparent 12% 88%, #003399 88%), radial-gradient(50% 40% at 20% 20%, #91b1ee, #5a7edc); box-shadow: inset 0 0 0 0 #000; } .wl { text-align: right; padding-right: 40px; border-right: 1px solid rgba(255, 255, 255, .5); } .wl h2 { margin: 0 0 14px; font: italic 700 44px/1 "Franklin Gothic Medium", Tahoma, sans-serif; text-shadow: 2px 3px 4px #24469e; } .wl p { margin: 0; font-size: 14px; } .wu { display: flex; gap: 14px; align-items: center; margin-left: 30px; padding: 10px; border: 0; border-radius: 6px 0 0 6px; background: linear-gradient(90deg, #00329a, transparent); color: #fff; text-align: left; font: 18px/1.3 Tahoma, sans-serif; cursor: pointer; } .wu :global(.seal) { width: 60px; height: 60px; border-color: #ffd43b; } .wu small { display: block; font-size: 12px; opacity: .85; } .wo { position: absolute; left: 24px; bottom: 22px; border: 0; background: none; font: 14px/1 Tahoma, sans-serif; cursor: pointer; } .wo i { width: 26px; height: 26px; }
  .boot { position: absolute; inset: 0; z-index: 9800; border: 0; padding: 0; background: #000; cursor: default; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 70px; } .bl { color: #fff; font: 600 52px/1 "Franklin Gothic Medium", Tahoma, sans-serif; } .bl small { display: block; font: 400 16px/1.6 Tahoma, sans-serif; } .bl em { font: 600 30px/1 "Franklin Gothic Medium", Tahoma, sans-serif; color: #f47b20; vertical-align: super; } .pb { width: 160px; height: 14px; border: 2px solid #b2b2b2; border-radius: 6px; padding: 2px; overflow: hidden; } .pb i { display: block; width: 46px; height: 100%; background: repeating-linear-gradient(90deg, #6f8fe8 0 12px, #000 12px 15px); animation: run 1.1s linear infinite; } @keyframes run { from { transform: translateX(-50px); } to { transform: translateX(165px); } }
  .compact .bar { height: 44px; } .compact .sm { width: 100%; max-height: calc(100dvh - 60px); overflow: auto; } .compact .sm button { min-height: 42px; } .compact .allm, .compact .recm { position: static; } .compact .sbtn { padding-right: 16px; } .compact .task { height: 38px; flex: 1 1 0; } .compact .tic { width: 34px; height: 40px; padding: 12px 9px; } .compact .wel { grid-template-columns: 1fr; grid-template-rows: 1fr 1fr; } .compact .wl { border: 0; text-align: center; padding: 0 16px; align-self: end; } .compact .wu { margin: 24px; align-self: start; }
</style>
