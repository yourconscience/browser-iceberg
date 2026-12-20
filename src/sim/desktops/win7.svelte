<!--
  Windows 7, Aero: light rays and an ice floe as the background (drawn here), the glass taskbar with
  big icons, previews and "show desktop" at the far right, the round Start button with search,
  programs and places. Used by Opera 12, Amigo and Supermium: skins that draw their own window
  place it here through "simwindow" events, like on the Windows 11 desktop.
-->
<script lang="ts">
  import type { Snippet } from "svelte";
  import type { Sim } from "$lib/sim.svelte";
  import type { Browser } from "$lib/catalog";
  import { nameOf } from "$lib/catalog";
  import { prefs } from "$lib/prefs.svelte";
  import { mark } from "$lib/icons.js";
  import { os, ticker, clock, dateShort, dateLong } from "$sim/skins/retro/os.svelte";
  import { WinShell, type Cascade } from "$sim/skins/retro/win.svelte";
  import { pageClasses } from "$sim/skins/retro/pageutil";
  import WinDesk from "$sim/skins/retro/parts/WinDesk.svelte";
  import WinCascade from "$sim/skins/retro/parts/WinCascade.svelte";
  import "$sim/skins/retro/retro.css";

  let { sim, b, compact, children }: { sim: Sim; b: Browser; compact: boolean; w: number; h: number; children: Snippet } = $props();
  os.reset("w7");
  os.rect = { x: 140, y: 44, w: 1060, h: 620 };
  // svelte-ignore state_referenced_locally
  const win = new WinShell(sim, b, "w7");
  // svelte-ignore state_referenced_locally
  const time = ticker(b.sim.year);
  const t = (ru: string, en: string) => sim.t(ru, en);
  const BAR = $derived(compact ? 46 : 40);
  const user = $derived(t("Морж", "Walrus"));
  let boot = $state(!prefs.reducedMotion);
  $effect(() => { if (!boot) return; const i = setTimeout(() => (boot = false), 1400); return () => clearTimeout(i); });

  let start = $state(false);
  let all = $state(false);
  let pow = $state(false);
  let vol = $state(false);
  let net = $state(false);
  let cal = $state(false);
  let locked = $state(false);
  let q = $state("");
  let field = $state<HTMLInputElement>();
  let barEl: HTMLDivElement;
  const I = $derived(win.icons);
  const shut = () => { start = all = pow = vol = net = cal = false; q = ""; };
  const go = (f: () => void) => () => { shut(); f(); };
  const progs = $derived<[string, string, () => void][]>([
    [win.appName, mark(b, "w-mk"), () => os.raiseApp()], [t("Блокнот", "Notepad"), I.notepad, () => win.open("notepad")], [t("Калькулятор", "Calculator"), I.calc, () => win.open("calc")], ["Paint", I.paint, () => win.open("paint")],
    [t("Сапёр", "Minesweeper"), I.mine, () => win.open("mines")], [t("Командная строка", "Command Prompt"), I.dos, () => win.open("cmd")],
  ]);
  const browsers = $derived<[string, string, () => void][]>(win.browsers.map((x) => [nameOf(x, sim.lang), mark(x, "w-mk"), () => win.start(x)]));
  const places = $derived<[string, () => void][]>([
    [win.folderName("docs"), () => win.open("folder", { key: "docs" })], [win.folderName("computer"), () => win.open("folder", { key: "computer" })], [win.folderName("net"), () => win.open("folder", { key: "net" })],
    [win.folderName("control"), () => win.open("folder", { key: "control" })], [t("Персонализация", "Personalization"), () => win.open("display")], [t("Справка и поддержка", "Help and Support"), () => win.open("help")], [t("Выполнить...", "Run..."), () => win.open("run")],
  ]);
  const hits = $derived.by(() => {
    const s = q.trim().toLowerCase();
    if (!s) return [];
    const seen = new Set<string>();
    return [...progs, ...browsers, ...places.map(([n, f]) => [n, I.folder, f] as [string, string, () => void]), ...win.entries("docs").map((e) => [e.name, e.icon, e.open] as [string, string, () => void]), ...sim.visits.map((v) => [v.title || v.url, I.web, () => win.browse(v.url)] as [string, string, () => void])]
      .filter(([n]) => n.toLowerCase().includes(s) && !seen.has(n) && seen.add(n)).slice(0, 12);
  });
  const powItems = $derived<Cascade[]>([
    { label: t("Выйти из системы", "Log off"), act: () => (locked = true) }, { label: t("Блокировать", "Lock"), act: () => (locked = true) }, { label: "", sep: true },
    { label: t("Сон", "Sleep"), act: () => (win.saving = true) }, { label: t("Перезагрузка", "Restart"), act: () => { os.wins = []; os.raiseApp(); os.max = true; sim.tabs = []; sim.ti = 0; sim.boot(); if (!prefs.reducedMotion) boot = true; } },
  ]);
  $effect(() => { if (start && !compact) field?.focus(); });
  $effect(() => {
    if (!start && !vol && !net && !cal) return;
    const away = (e: PointerEvent) => { if (!barEl.contains(e.target as Node)) shut(); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") { shut(); e.stopPropagation(); e.preventDefault(); } };
    document.addEventListener("pointerdown", away, true); document.addEventListener("keydown", esc, true);
    return () => { document.removeEventListener("pointerdown", away, true); document.removeEventListener("keydown", esc, true); };
  });
  function showDesktop() { const any = !os.min || os.wins.some((w) => !w.min); os.min = any; os.wins.forEach((w) => (w.min = any)); }
  const front = $derived(!os.min && os.appFront);
  const tasks = $derived([
    { id: "app", icon: mark(b, "w-mk tk"), title: sim.tab?.title || win.appName, open: true, on: front, act: () => { if (front) os.min = true; else os.raiseApp(); }, count: sim.tabs.length },
    ...(os.wins.some((w) => w.kind === "folder") ? [] : [{ id: "exp", icon: I.folder, title: t("Проводник", "Windows Explorer"), open: false, on: false, act: () => win.open("folder", { key: "computer" }), count: 1 }]),
    ...os.wins.filter((w) => !w.data?.notask).map((w) => ({ id: "w" + w.id, icon: w.icon ?? I.doc, title: w.title, open: true, on: os.isFront(w.id), act: () => { if (os.isFront(w.id)) w.min = true; else os.raise(w.id); }, count: 1 })),
  ]);
  // ---------- hover preview ----------
  let peek = $state<string | null>(null);
  let px = $state(0);
  let timer: ReturnType<typeof setTimeout> | undefined;
  function over(e: PointerEvent, id: string) { if (e.pointerType !== "mouse" || compact) return; const el = e.currentTarget as HTMLElement; clearTimeout(timer); timer = setTimeout(() => { px = el.offsetLeft + el.offsetWidth / 2; peek = id; }, peek ? 60 : 420); }
  function out() { clearTimeout(timer); timer = setTimeout(() => (peek = null), 260); }
  $effect(() => () => clearTimeout(timer));
  const peeked = $derived(tasks.find((x) => x.id === peek && x.open));
  const month = $derived.by(() => { const n = time.now, ru = prefs.lang === "ru", f = new Date(n.getFullYear(), n.getMonth(), 1); return { lead: ru ? (f.getDay() + 6) % 7 : f.getDay(), days: new Date(n.getFullYear(), n.getMonth() + 1, 0).getDate(), wd: ru ? ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"] : ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"], title: n.toLocaleDateString(ru ? "ru-RU" : "en-US", { month: "long", year: "numeric" }) }; });
</script>

{#snippet seal()}<svg class="seal" viewBox="0 0 48 48" aria-hidden="true"><rect width="48" height="48" rx="3" fill="#8fd0ee"/><path d="M0 34h48v14H0z" fill="#1d6f9f"/><ellipse cx="24" cy="27" rx="13" ry="14" fill="#8a5a3c"/><ellipse cx="24" cy="29" rx="8" ry="6" fill="#c99a72"/><circle cx="19" cy="21" r="1.800"/><circle cx="29" cy="21" r="1.800"/><ellipse cx="24" cy="25.500" rx="2.600" ry="1.800"/><path d="M20 31v8M28 31v8" stroke="#fff" stroke-width="3" stroke-linecap="round"/></svg>{/snippet}

<div class="os7 w7" class:compact>
  <WinDesk {win} {b} {compact} barH={BAR} system={["computer", "docs", "bin", "app"]} {children}>
    {#snippet bar()}
      <div class="bar" bind:this={barEl} role="toolbar" aria-label={t("Панель задач", "Taskbar")}>
        {#if start}
          <div class="sm">
            <div class="sl">
              <div class="pl">
                {#if q.trim()}
                  <h4>{t("Программы и файлы", "Programs and files")} ({hits.length})</h4>
                  {#each hits as [n, ic, f] (n)}<button onclick={go(f)}><span class="i24">{@html ic}</span><span class="nm">{n}</span></button>{/each}
                  <button onclick={go(() => win.browse("search.ice/?q=" + encodeURIComponent(q.trim())))}><span class="i24">{@html I.globe}</span><span class="nm">{t("Искать в Интернете", "Search the Internet")}: {q}</span></button>
                {:else if all}
                  {#each browsers as [n, ic, f] (n)}<button onclick={go(f)}><span class="i24">{@html ic}</span><span class="nm">{n}</span></button>{/each}
                {:else}
                  {#each progs as [n, ic, f] (n)}<button class="lg" onclick={go(f)}><span class="i32">{@html ic}</span><span class="nm">{n}</span></button>{/each}
                {/if}
              </div>
              <button class="all" onclick={() => { all = !all; q = ""; }}><i class:bk={all}></i>{all ? t("Назад", "Back") : t("Все браузеры", "All Browsers")}</button>
              <label class="sq"><input bind:this={field} bind:value={q} placeholder={t("Найти программы и файлы", "Search programs and files")} spellcheck="false" onkeydown={(e) => { if (e.key === "Enter") { const h = hits[0]; const v = q; shut(); if (h) h[2](); else if (!win.run(v)) win.browse("search.ice/?q=" + encodeURIComponent(v)); } }} /><svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="6.500" cy="6.500" r="4" fill="none" stroke="#4b78a8" stroke-width="1.800"/><path d="M9.500 9.500l4 4" stroke="#4b78a8" stroke-width="2.200"/></svg></label>
            </div>
            <div class="sr">
              {@render seal()}<b>{user}</b>
              {#each places as [n, f] (n)}<button onclick={go(f)}>{n}</button>{/each}
              <div class="off"><button class="sd" onclick={() => sim.exit()}>{t("Завершение работы", "Shut down")}</button><button class="sa" aria-label={t("Другие действия", "More options")} aria-expanded={pow} onclick={() => (pow = !pow)}>▸</button>{#if pow}<div class="pw"><WinCascade items={powItems} os="w7" {compact} onrun={shut} /></div>{/if}</div>
            </div>
          </div>
        {/if}
        <button class="orb" class:on={start} aria-label={t("Пуск", "Start")} title={t("Пуск", "Start")} aria-expanded={start} onclick={() => { const v = !start; shut(); start = v; }}><svg viewBox="0 0 40 40" aria-hidden="true"><defs><radialGradient id="w7orb" cx=".5" cy=".85" r=".8"><stop offset="0" stop-color="#6fd6ff"/><stop offset=".5" stop-color="#1f6fb8"/><stop offset="1" stop-color="#0a2a52"/></radialGradient></defs><circle cx="20" cy="20" r="17.500" fill="url(#w7orb)" stroke="#9fc8ea" stroke-opacity=".7"/><g transform="translate(20 20.500)"><rect x="-9.500" y="-8" width="19" height="14.500" rx="1.500" fill="#eaf7ff"/><path d="M-7.500 -6h6.800v4.800h-6.800zM.7 -6h6.800v4.800H.7zM-7.500 -.1h6.800v4.600h-6.800zM.7 -.1h6.800v4.600H.7z" fill="#2c88c8"/><rect x="-11" y="6.500" width="22" height="2.200" rx="1" fill="#eaf7ff"/></g><ellipse cx="20" cy="11.500" rx="13" ry="8" fill="#fff" opacity=".32"/></svg></button>
        <div class="tasks">{#each tasks as x (x.id)}<button class="task" class:open={x.open} class:on={x.on} class:multi={x.count > 1} title={x.open ? undefined : x.title} aria-label={x.title} onclick={() => { peek = null; x.act(); }} onpointerenter={(e) => over(e, x.id)} onpointerleave={out}><span class="i32">{@html x.icon}</span></button>{/each}</div>
        {#if peeked}
          <div class="peek" style:left="{Math.max(4, px - 108)}px" role="presentation" onpointerenter={() => clearTimeout(timer)} onpointerleave={out}>
            <div class="pkh"><span class="i16">{@html peeked.icon}</span><span class="nm">{peeked.title}</span></div>
            <button class="pkb" aria-label={peeked.title} onclick={() => { const f = peeked; peek = null; if (f && !f.on) f.act(); }}>{#if peeked.id === "app" && sim.page?.html}<span class="mini"><span class={pageClasses(sim, "modern")} inert>{@html sim.page.html}</span></span>{:else}<span class="i32">{@html peeked.icon}</span>{/if}</button>
          </div>
        {/if}
        <div class="tray">
          {#if !compact}<button class="tic" aria-label={t("Сеть", "Network")} title={t("Льдина: доступ к Интернету", "The Floe: Internet access")} onclick={() => { const v = !net; shut(); net = v; }}><svg viewBox="0 0 16 16"><path d="M2 13v-2M5.500 13V9M9 13V6M12.500 13V3" stroke="#fff" stroke-width="2.200"/></svg></button>{/if}
          <button class="tic" aria-label={t("Громкость", "Volume")} title={t("Динамики", "Speakers")} onclick={() => { const v = !vol; shut(); vol = v; }}><svg viewBox="0 0 16 16"><path d="M2 6h3l4-3.500v11L5 10H2z" fill="#fff"/>{#if prefs.sound}<path d="M11 5.500c1.200 1.500 1.200 3.500 0 5M13 3.500c2.200 2.700 2.200 6.300 0 9" fill="none" stroke="#fff" stroke-width="1.300"/>{:else}<path d="M11 6l4 4M15 6l-4 4" stroke="#ff8a7a" stroke-width="1.600"/>{/if}</svg></button>
          <button class="clk" title={dateLong(time.now)} onclick={() => { const v = !cal; shut(); cal = v; }}><span>{clock(time.now)}</span>{#if !compact}<span>{dateShort(time.now)}</span>{/if}</button>
          {#if !compact}<button class="sdk" aria-label={t("Свернуть все окна", "Show desktop")} title={t("Свернуть все окна", "Show desktop")} onclick={showDesktop}></button>{/if}
        </div>
        {#if vol}<div class="pop"><b>{t("Динамики", "Speakers")}</b><button class="w7-check" role="checkbox" aria-checked={prefs.sound} onclick={() => { prefs.setSound(!prefs.sound); if (prefs.sound) sim.sound("chime"); }}><i></i>{t("Звуки эпохи", "Period sounds")}</button></div>{/if}
        {#if net}<div class="pop"><b>{t("Подключено к:", "Currently connected to:")}</b><span>{t("Льдина, доступ к Интернету", "The Floe, Internet access")}</span><button class="w7-btn" onclick={go(() => win.open("folder", { key: "net" }))}>{t("Открыть сеть", "Open Network")}</button></div>{/if}
        {#if cal}<div class="pop calp"><b>{dateLong(time.now)}</b><span class="mt">{month.title}</span><div class="cg">{#each month.wd as d (d)}<em>{d}</em>{/each}{#each Array(month.lead) as _, i (i)}<span></span>{/each}{#each Array(month.days) as _, i (i)}<span class:now={i + 1 === time.now.getDate()}>{i + 1}</span>{/each}</div><button class="w7-btn" onclick={go(() => win.open("datetime"))}>{t("Изменение настроек даты и времени...", "Change date and time settings...")}</button></div>{/if}
      </div>
    {/snippet}
  </WinDesk>
  {#if locked}<div class="lock" role="dialog" aria-label={t("Вход в систему", "Log on")}><button onclick={() => (locked = false)}>{@render seal()}<b>{user}</b><span>{t("Щёлкните, чтобы войти", "Click to log on")}</span></button></div>{/if}
  {#if boot}<button class="boot" onclick={() => (boot = false)} aria-label={t("Пропустить загрузку", "Skip startup")}><span class="dots">{#each Array(4) as _, i (i)}<i style:--a="{i * 90}deg" style:--c={["#4fc3f7", "#e9f6fd", "#1d8fd0", "#9fe3c8"][i]}></i>{/each}</span><span>{t("Запуск Windows", "Starting Windows")}</span></button>{/if}
</div>

<style>
  .os7 { position: absolute; inset: 0; overflow: hidden; background: #0b3a66; }
  .bar { position: absolute; left: 0; right: 0; bottom: 0; height: 40px; z-index: 6000; display: flex; align-items: center; color: #fff; background: linear-gradient(rgba(255, 255, 255, .35), rgba(255, 255, 255, .1) 8%, rgba(20, 50, 90, .35) 50%, rgba(10, 30, 60, .5)), rgba(40, 80, 125, .62); backdrop-filter: blur(12px) saturate(1.4); border-top: 1px solid rgba(0, 0, 0, .6); box-shadow: inset 0 1px rgba(255, 255, 255, .45); box-sizing: border-box; }
  .orb { width: 54px; height: 46px; margin: -5px 0 0; padding: 0 6px; border: 0; background: none; cursor: default; flex: none; } .orb svg { width: 42px; height: 42px; display: block; } .orb:hover svg, .orb.on svg { filter: brightness(1.25) drop-shadow(0 0 6px #8fe0ff); }
  .tasks { flex: 1; min-width: 0; display: flex; gap: 3px; align-items: center; padding: 0 4px; height: 100%; } .task { position: relative; width: 60px; flex: 0 1 60px; min-width: 40px; height: 38px; padding: 0; border: 1px solid transparent; border-radius: 4px; background: none; display: grid; place-items: center; cursor: default; } .task:hover { border-color: rgba(255, 255, 255, .45); background: linear-gradient(rgba(255, 255, 255, .35), rgba(255, 255, 255, .12)); } .task.open { border-color: rgba(0, 0, 0, .55); box-shadow: inset 0 0 0 1px rgba(255, 255, 255, .28); background: linear-gradient(rgba(255, 255, 255, .22), rgba(255, 255, 255, .05) 48%, rgba(0, 0, 0, .08) 50%, rgba(255, 255, 255, .1)); } .task.on { background: linear-gradient(rgba(255, 255, 255, .62), rgba(255, 255, 255, .3) 48%, rgba(255, 255, 255, .2) 50%, rgba(255, 255, 255, .5)); box-shadow: inset 0 0 0 1px rgba(255, 255, 255, .6); } .task.multi { box-shadow: 3px 0 0 -1px rgba(255, 255, 255, .22), 3px 0 0 0 rgba(0, 0, 0, .4), inset 0 0 0 1px rgba(255, 255, 255, .5); }
  .i32 :global(svg), .i32 :global(.mk) { width: 30px; height: 30px; display: grid; } .i24 :global(svg), .i24 :global(.mk) { width: 22px; height: 22px; display: grid; font-size: 11px; } .i16 :global(svg), .i16 :global(.mk) { width: 16px !important; height: 16px !important; display: grid; font-size: 9px; }
  .tray { display: flex; align-items: center; height: 100%; } .tic { width: 24px; height: 26px; padding: 4px; border: 1px solid transparent; border-radius: 3px; background: none; cursor: default; } .tic svg { width: 16px; height: 16px; display: block; } .tic:hover, .clk:hover { border-color: rgba(255, 255, 255, .35); background: rgba(255, 255, 255, .18); } .clk { display: grid; text-align: center; border: 1px solid transparent; border-radius: 3px; background: none; color: #fff; font: 12px/1.25 "Segoe UI", system-ui, sans-serif; padding: 2px 8px; cursor: default; text-shadow: 0 1px 2px rgba(0, 0, 0, .6); } .sdk { width: 15px; height: 100%; margin-left: 4px; padding: 0; border: 0; border-left: 1px solid rgba(0, 0, 0, .55); box-shadow: inset 1px 0 rgba(255, 255, 255, .4); background: linear-gradient(rgba(255, 255, 255, .3), rgba(255, 255, 255, .06) 50%, rgba(255, 255, 255, .16)); cursor: default; } .sdk:hover { background: rgba(255, 255, 255, .45); }
  .pop { position: absolute; right: 12px; bottom: calc(100% + 8px); display: grid; gap: 9px; padding: 12px 14px; min-width: 200px; color: #1b1b1b; background: #f1f5fb; border: 1px solid rgba(0, 0, 0, .55); border-radius: 6px; box-shadow: inset 0 0 0 1px #fff, 0 4px 18px rgba(0, 0, 0, .5); } .calp { width: 240px; } .mt { text-align: center; text-transform: capitalize; color: #1e3287; } .cg { display: grid; grid-template-columns: repeat(7, 1fr); text-align: center; row-gap: 3px; } .cg em { font-style: normal; color: #6b7b90; } .cg .now { background: #cfe6fd; box-shadow: inset 0 0 0 1px #66a7e8; border-radius: 2px; }
  .sm { position: absolute; left: 0; bottom: calc(100% + 1px); width: 432px; height: 470px; padding: 7px; display: flex; gap: 7px; border-radius: 7px 7px 0 0; border: 1px solid rgba(0, 0, 0, .6); background: linear-gradient(90deg, rgba(150, 195, 235, .55), rgba(20, 45, 80, .82) 70%), rgba(30, 60, 100, .75); box-shadow: inset 0 0 0 1px rgba(255, 255, 255, .4), 0 4px 24px rgba(0, 0, 0, .5); backdrop-filter: blur(12px); box-sizing: border-box; }
  .sl { width: 248px; flex: none; display: flex; flex-direction: column; background: #fff; border-radius: 4px; border: 1px solid rgba(0, 0, 0, .5); color: #000; overflow: hidden; } .pl { flex: 1; min-height: 0; overflow: auto; padding: 6px; } .pl h4 { margin: 4px 6px; font: 12px/1.2 inherit; font-weight: 400; color: #1e3287; border-bottom: 1px solid #d5dfee; padding-bottom: 3px; } .pl button, .all { display: flex; align-items: center; gap: 8px; width: 100%; min-height: 28px; border: 1px solid transparent; border-radius: 3px; background: none; font: inherit; color: #000; text-align: left; padding: 2px 6px; cursor: default; } .pl button.lg { min-height: 38px; } .pl button:hover, .all:hover { border-color: #aecff7; background: linear-gradient(#f2f8ff, #d5e7fb); } .nm { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .all { margin: 0 6px 4px; width: auto; border-top-color: #d5dfee; } .all i { width: 0; height: 0; border: 5px solid transparent; border-left-color: #333; border-right: 0; } .all i.bk { border: 5px solid transparent; border-right-color: #333; border-left: 0; } .sq { display: flex; align-items: center; background: #f1f5fb; border-top: 1px solid #d5dfee; padding: 9px 10px; gap: 4px; position: relative; } .sq input { flex: 1; min-width: 0; border: 1px solid #a7b9cf; border-radius: 2px; padding: 4px 26px 4px 8px; font: italic 12px/1.3 "Segoe UI", system-ui, sans-serif; outline: 0; } .sq svg { position: absolute; right: 16px; width: 15px; height: 15px; }
  .sr { flex: 1; min-width: 0; position: relative; display: flex; flex-direction: column; gap: 1px; padding-top: 30px; } .sr :global(.seal) { position: absolute; top: -40px; left: 50%; margin-left: -28px; width: 56px; height: 56px; border-radius: 6px; border: 4px solid rgba(220, 238, 255, .75); box-shadow: 0 2px 8px rgba(0, 0, 0, .6); } .sr b { padding: 4px 8px 8px; font-weight: 600; text-shadow: 0 1px 2px #000; } .sr > button { border: 1px solid transparent; border-radius: 3px; background: none; color: #fff; font: inherit; text-align: left; padding: 7px 8px; cursor: default; text-shadow: 0 1px 2px #000; } .sr > button:hover { border-color: rgba(255, 255, 255, .4); background: linear-gradient(rgba(255, 255, 255, .25), rgba(255, 255, 255, .08)); } .off { margin-top: auto; display: flex; position: relative; align-self: stretch; padding: 4px 0; } .off .sd { flex: 1; min-width: 0; } .off button { border: 1px solid rgba(0, 0, 0, .6); color: #fff; font: inherit; padding: 4px 6px; cursor: default; background: linear-gradient(rgba(255, 255, 255, .35), rgba(255, 255, 255, .12) 48%, rgba(0, 0, 0, .12) 50%, rgba(255, 255, 255, .12)); box-shadow: inset 0 0 0 1px rgba(255, 255, 255, .3); } .off .sd { border-radius: 3px 0 0 3px; white-space: nowrap; } .off .sa { border-radius: 0 3px 3px 0; border-left: 0; padding: 4px 6px; } .off button:hover { filter: brightness(1.3); } .pw { position: absolute; left: 100%; bottom: 0; }
  .peek { position: absolute; bottom: calc(100% + 4px); width: 216px; padding: 8px; border-radius: 6px; background: linear-gradient(rgba(255, 255, 255, .4), rgba(255, 255, 255, .12)), rgba(60, 100, 150, .72); border: 1px solid rgba(0, 0, 0, .6); box-shadow: inset 0 0 0 1px rgba(255, 255, 255, .45), 0 4px 18px rgba(0, 0, 0, .5); backdrop-filter: blur(10px); box-sizing: border-box; } .pkh { display: flex; align-items: center; gap: 6px; padding-bottom: 6px; text-shadow: 0 1px 2px #000; } .pkb { display: grid; place-items: center; width: 100%; height: 118px; padding: 0; border: 1px solid rgba(0, 0, 0, .5); background: #fff; overflow: hidden; cursor: default; text-align: left; } .mini { display: block; width: 198px; height: 118px; overflow: hidden; position: relative; } .mini > span { display: block; width: 990px; transform: scale(.2); transform-origin: 0 0; pointer-events: none; min-height: 0; }
  .lock, .boot { position: absolute; inset: 0; border: 0; padding: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; } .lock { z-index: 9100; background: radial-gradient(70% 70% at 50% 45%, #2f8fce, #0a3866); } .lock button { display: flex; flex-direction: column; align-items: center; gap: 10px; border: 0; background: none; color: #fff; font: 14px/1.3 "Segoe UI", system-ui, sans-serif; cursor: pointer; text-shadow: 0 1px 3px #000; } .lock :global(.seal) { width: 128px; height: 128px; border: 8px solid rgba(220, 238, 255, .5); border-radius: 10px; } .lock b { font-size: 20px; font-weight: 400; }
  .boot { z-index: 9800; background: #000; color: #fff; gap: 46px; font: 16px/1 "Segoe UI", system-ui, sans-serif; cursor: default; } .dots { position: relative; width: 90px; height: 90px; } .dots i { position: absolute; left: 36px; top: 36px; width: 18px; height: 18px; border-radius: 50%; background: var(--c); box-shadow: 0 0 18px 6px var(--c); animation: join 1.2s cubic-bezier(.3, .7, .2, 1) both; } @keyframes join { from { transform: rotate(var(--a)) translateX(60px); opacity: 0; } to { transform: rotate(calc(var(--a) + 220deg)) translateX(17px); opacity: 1; } }
  .compact .bar { height: 46px; } .compact .sm { width: 100%; height: min(520px, calc(100dvh - 80px)); } .compact .sl { width: 58%; } .compact .pl button, .compact .sr > button, .compact .off button { min-height: 42px; } .compact .sr :global(.seal) { display: none; } .compact .sr { padding-top: 0; overflow: auto; } .compact .pw { left: auto; right: 0; bottom: 100%; } .compact .task { height: 42px; } .compact .tic { width: 40px; height: 42px; padding: 12px; } .compact .clk { min-height: 42px; place-content: center; } .compact .sq input { font-size: 16px; }
</style>
