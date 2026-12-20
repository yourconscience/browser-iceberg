<!--
  KDE 3.5 in 2006: a wallpaper drawn here, desktop icons that open with one click, and Kicker, the
  panel with the K menu, quick launchers, the pager of four desktops, the taskbar, the tray and the
  clock. Every program in the K menu runs: Konsole, KWrite, KCalc, KMines, Control Centre, Find.
  The desktop asks Konqueror to open a place through os.ask; os.allWs means Konqueror is full screen.
-->
<script lang="ts">
  import type { Snippet } from "svelte";
  import type { Sim } from "$lib/sim.svelte";
  import { BROWSERS, nameOf, type Browser } from "$lib/catalog";
  import { prefs } from "$lib/prefs.svelte";
  import { os, ticker, launch, type Rect } from "$sim/skins/retro/os.svelte";
  import KWin from "$sim/skins/webkit/kde/KWin.svelte";
  import KIcon from "$sim/skins/webkit/kde/KIcon.svelte";
  import KApp from "$sim/skins/webkit/kde/KApp.svelte";
  import KDialog from "$sim/skins/webkit/kde/KDialog.svelte";
  import WkMenu, { type WkItem } from "$sim/skins/webkit/WkMenu.svelte";
  import { diskOf, HOME, iconOf } from "$sim/skins/webkit/kde/fs.svelte";
  import "$sim/skins/webkit/kde/kde.css";
  import "$sim/skins/webkit/wkfonts.css";

  let { sim, b, compact, w, h, children }: { sim: Sim; b: Browser; compact: boolean; w: number; h: number; children: Snippet } = $props();
  // The window store is shared by all retro desktops; its "kind" only matters to their own windows.
  os.reset("motif");
  os.rect = { x: 70, y: 24, w: 900, h: 640 };
  // svelte-ignore state_referenced_locally
  const clock = ticker(b.sim.year);
  // svelte-ignore state_referenced_locally
  const fs = diskOf(sim);
  const T = (ru: string, en: string) => sim.t(ru, en);

  const uri = (s: string) => `url("data:image/svg+xml,${encodeURIComponent(s)}") center / cover no-repeat`;
  const WALLS: { name: [string, string]; css: string }[] = [
    { name: ["Течение", "Current"], css: uri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 768" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="a" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0b2d5e"/><stop offset=".55" stop-color="#2a6fb5"/><stop offset="1" stop-color="#8cc3ea"/></linearGradient><linearGradient id="b" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".4"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient><radialGradient id="c" cx=".78" cy=".7" r=".6"><stop offset="0" stop-color="#dff2ff" stop-opacity=".85"/><stop offset="1" stop-color="#dff2ff" stop-opacity="0"/></radialGradient></defs><rect width="1024" height="768" fill="url(#a)"/><rect width="1024" height="768" fill="url(#c)"/><path d="M-40 560C220 380 380 720 640 520S980 260 1080 330v60C960 340 820 470 650 590S240 470-40 640z" fill="url(#b)"/><path d="M-40 470C200 330 420 640 660 440S960 200 1080 250v26C950 240 840 350 670 480S230 400-40 520z" fill="url(#b)"/><path d="M-40 660C260 470 420 780 690 600s300-210 390-180" stroke="#fff" stroke-opacity=".35" stroke-width="2" fill="none"/><path d="M-40 690C270 510 430 800 700 630s290-190 380-160" stroke="#fff" stroke-opacity=".2" stroke-width="2" fill="none"/></svg>`) },
    { name: ["Вечер на льдине", "Evening on the floe"], css: uri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 768" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1b2250"/><stop offset=".45" stop-color="#8a4374"/><stop offset=".68" stop-color="#ee8a5a"/><stop offset=".72" stop-color="#23406b"/><stop offset="1" stop-color="#0d1c36"/></linearGradient></defs><rect width="1024" height="768" fill="url(#s)"/><circle cx="700" cy="500" r="56" fill="#ffe3a0"/><path d="M0 545h1024v8H0z" fill="#1a3258"/><path d="M120 548l96-150 70 64 50-60 130 146z" fill="#5b5f93"/><path d="M216 398l70 64-30 86h-60z" fill="#7d7fb0"/><path d="M600 586h200M630 616h150M650 648h100M670 682h60" stroke="#ffb877" stroke-opacity=".7" stroke-width="9" stroke-linecap="round"/></svg>`) },
    { name: ["Лесное озеро", "Forest lake"], css: uri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 768" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#cfe8ee"/><stop offset=".6" stop-color="#86b9a0"/><stop offset="1" stop-color="#2f6657"/></linearGradient></defs><rect width="1024" height="768" fill="url(#s)"/><path d="M0 420l150-120 130 90 170-190 190 210 140-100 244 140v40H0z" fill="#5f9c86"/><path d="M0 470h1024v298H0z" fill="#3f7d6d"/>${Array.from({ length: 26 }, (_, i) => `<path d="M${i * 42 - 20} 486l22-${70 + ((i * 37) % 60)} 22 ${70 + ((i * 37) % 60)}z" fill="${i % 2 ? "#1f4f41" : "#28604e"}"/>`).join("")}<path d="M0 540h1024M0 600h1024M0 680h1024" stroke="#8fc4b0" stroke-opacity=".35" stroke-width="3"/></svg>`) },
    { name: ["Ровный синий", "Plain blue"], css: "linear-gradient(#5b8fc9, #234b80)" },
  ];
  // svelte-ignore state_referenced_locally
  let wall = $state<number>(sim.getState("wall", 0));

  const R: Record<string, Rect> = {
    kwrite: { x: 180, y: 90, w: 560, h: 420 }, konsole: { x: 150, y: 140, w: 640, h: 380 }, kcalc: { x: 640, y: 120, w: 260, h: 320 }, mines: { x: 420, y: 110, w: 280, h: 390 },
    control: { x: 190, y: 70, w: 620, h: 480 }, run: { x: 290, y: 240, w: 440, h: 190 }, find: { x: 220, y: 110, w: 520, h: 380 }, calendar: { x: 760, y: 470, w: 250, h: 240 },
  };
  const APP = $derived<Record<string, [string, string]>>({
    kwrite: ["KWrite", "kwrite"], konsole: ["Konsole", "terminal"], kcalc: [T("Калькулятор", "KCalc"), "kcalc"], mines: ["KMines", "mines"], control: [T("Центр управления", "Control Centre"), "settings"],
    run: [T("Выполнить команду", "Run Command"), "run"], find: [T("Поиск файлов", "Find Files"), "find"], calendar: [T("Календарь", "Calendar"), "history"],
  });
  let nth = 0;
  function start(kind: string, data: Record<string, unknown> = {}, title?: string) {
    kmenu = false;
    const many = kind === "kwrite" || kind === "konsole", r = { ...R[kind] };
    if (many) { nth = (nth + 1) % 5; r.x += nth * 24; r.y += nth * 22; }
    r.y = Math.min(r.y, h - 60 - r.h);
    os.open(kind, title ?? (kind === "kwrite" ? `${T("Без имени", "Untitled")} - KWrite` : APP[kind][0]), r, { data: { ...data, ws: os.ws }, key: many ? "*" : kind });
  }
  function konq(url: string) { kmenu = false; os.ws = 1; os.raiseApp(); os.ask = url; }
  function command(c: string): boolean {
    const [p, ...rest] = c.split(/\s+/), name = p.toLowerCase();
    const alias: Record<string, string> = { kwrite: "kwrite", kate: "kwrite", konsole: "konsole", xterm: "konsole", kcalc: "kcalc", kmines: "mines", kcontrol: "control", kfind: "find" };
    if (alias[name]) { start(alias[name]); return true; }
    if (name === "konqueror" || name === "kfmclient") { konq(rest.join(" ") || "about:konqueror"); return true; }
    if (/[:/.]/.test(c) || c.startsWith("~")) { konq(c); return true; }
    return false;
  }
  // Files opened in Konqueror that belong to another program arrive here.
  $effect(() => { const a = os.ask; if (a?.startsWith("kwrite:")) { os.ask = null; const p = a.slice(7); start("kwrite", { path: p }, `${p.split("/").pop()} - KWrite`); } else if (a?.startsWith("run:")) { os.ask = null; start(a.slice(4).split("|")[0], a.includes("|") ? { cwd: a.split("|")[1] } : {}); } });

  // ---------- K menu ----------
  let kmenu = $state(false);
  let kpath = $state<string | null>(null);
  const linuxish = $derived(BROWSERS.filter((x) => x.form === "desktop" && x.id !== b.id && ["netscape", "lynx", "links", "firefox", "epiphany", "mosaic"].includes(x.id)));
  interface KM { icon: string; label: string; act?: () => void; sub?: string }
  const top = $derived<(KM | null)[]>([
    { icon: "services", label: T("Программы", "Utilities"), sub: "util" },
    { icon: "konqueror", label: T("Интернет", "Internet"), sub: "net" },
    { icon: "mines", label: T("Игры", "Games"), sub: "games" },
    null,
    { icon: "settings", label: T("Центр управления", "Control Centre"), act: () => start("control") },
    { icon: "folder-home", label: T("Личная папка", "Home Folder"), act: () => konq("file:" + HOME) },
    { icon: "find", label: T("Найти файлы...", "Find Files..."), act: () => start("find") },
    { icon: "info", label: T("Справка", "Help"), act: () => konq("man:konqueror") },
    null,
    { icon: "run", label: T("Выполнить команду...", "Run Command..."), act: () => start("run") },
    { icon: "lock", label: T("Заблокировать сеанс", "Lock Session"), act: () => { kmenu = false; locked = true; pw = ""; } },
    { icon: "exit", label: T("Завершить сеанс...", "Log Out..."), act: () => { kmenu = false; leaving = true; } },
  ]);
  const subs = $derived<Record<string, KM[]>>({
    util: [
      { icon: "kwrite", label: "KWrite", act: () => start("kwrite") }, { icon: "kcalc", label: T("Калькулятор KCalc", "KCalc"), act: () => start("kcalc") },
      { icon: "terminal", label: T("Терминал Konsole", "Konsole"), act: () => start("konsole") }, { icon: "history", label: T("Календарь", "Calendar"), act: () => start("calendar") },
    ],
    net: [
      { icon: "konqueror", label: T("Konqueror: веб", "Konqueror: web"), act: () => konq("about:konqueror") },
      ...linuxish.map((x) => ({ icon: "globe", label: nameOf(x, sim.lang), act: () => launch(x.id) })),
    ],
    games: [{ icon: "mines", label: "KMines", act: () => start("mines") }],
  });
  function away(node: HTMLElement) {
    const f = (e: PointerEvent) => { if (!node.contains(e.target as Node) && !(e.target as Element).closest(".kbut")) kmenu = false; };
    document.addEventListener("pointerdown", f, true);
    return { destroy: () => document.removeEventListener("pointerdown", f, true) };
  }

  // ---------- desktop ----------
  let sel = $state("");
  let ctx = $state<{ x: number; y: number; items: WkItem[] } | null>(null);
  const icons = $derived([
    { id: "home", icon: "folder-home", label: T("Личная папка", "Home"), act: () => konq("file:" + HOME) },
    { id: "sys", icon: "hdd", label: T("Система", "System"), act: () => konq("media:/") },
    ...fs.list(HOME + "/Desktop").map((n) => ({ id: n.name, icon: iconOf(n), label: n.name.replace(/\.desktop$/, ""), act: () => konq(n.type === "link" ? n.url! : "file:" + HOME + "/Desktop" + (n.type === "dir" ? "/" + n.name : "")) })),
    { id: "trash", icon: fs.trash.length ? "trash-full" : "trash", label: T("Корзина", "Trash"), act: () => konq("trash:/") },
  ]);
  function deskMenu(e: MouseEvent) {
    e.preventDefault();
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect(), s = r.width / w || 1;
    ctx = { x: Math.min((e.clientX - r.left) / s, w - 240), y: Math.min((e.clientY - r.top) / s, h - 220), items: [
      { label: T("Создать папку...", "Create New Folder..."), act: () => sim.prompt(T("Имя новой папки:", "New folder name:"), T("Новая папка", "New Folder"), (v) => { if (v.trim()) fs.mkdir(HOME + "/Desktop", v.trim()); }, { title: T("Новая папка", "New Folder") }) },
      { label: T("Выполнить команду...", "Run Command..."), act: () => start("run") },
      { label: "", sep: true },
      { label: T("Настроить рабочий стол...", "Configure Desktop..."), act: () => start("control") },
      { label: T("Следующий рисунок", "Next background"), act: () => { wall = (wall + 1) % WALLS.length; sim.setState("wall", wall); } },
      { label: "", sep: true },
      { label: T("Заблокировать сеанс", "Lock Session"), act: () => { locked = true; pw = ""; } },
      { label: T("Завершить сеанс...", "Log Out..."), act: () => (leaving = true) },
    ] };
  }

  // ---------- panel ----------
  const wins = $derived(os.wins.filter((x) => x.owner === "desk"));
  const here = $derived(wins.filter((x) => x.data?.ws === os.ws));
  const appShown = $derived(os.ws === 1 && !os.min);
  const time = $derived(`${String(clock.now.getHours()).padStart(2, "0")}:${String(clock.now.getMinutes()).padStart(2, "0")}`);
  const date = $derived(`${clock.now.getFullYear()}-${String(clock.now.getMonth() + 1).padStart(2, "0")}-${String(clock.now.getDate()).padStart(2, "0")}`);
  function task(id: number | null) {
    if (id === null) { if (os.ws === 1 && os.appFront && !os.min) os.min = true; else { os.ws = 1; os.raiseApp(); } return; }
    const x = os.win(id)!;
    if (os.isFront(id)) x.min = true; else { os.ws = (x.data?.ws as number) ?? os.ws; os.raise(id); }
  }
  let bare = $state(false);
  let held: number[] = [];
  function showDesk() {
    if (bare) { bare = false; os.min = false; os.wins.forEach((x) => { if (held.includes(x.id)) x.min = false; }); return; }
    held = here.filter((x) => !x.min).map((x) => x.id);
    here.forEach((x) => (x.min = true));
    os.min = true; bare = true;
  }
  $effect(() => { if (!os.min) bare = false; });

  // ---------- session ----------
  let locked = $state(false);
  let pw = $state("");
  let leaving = $state(false);
  let boot = $state(prefs.reducedMotion ? 0 : 1);
  $effect(() => { if (!boot) return; const t = setTimeout(() => (boot = boot >= 6 ? 0 : boot + 1), 190); return () => clearTimeout(t); });
  const SPLASH = ["hdd", "services", "network", "desktop", "trash", "konqueror"];
  const pager = [1, 2, 3, 4];
</script>

<div class="kd3 kde" class:compact>
  <!-- svelte-ignore a11y_no_static_element_interactions, a11y_click_events_have_key_events -->
  <div class="wall" style:background={WALLS[wall]?.css} oncontextmenu={deskMenu} onclick={() => (sel = "")}>
    <div class="icons">
      {#each icons as ic (ic.id)}
        <button class="dic" class:on={sel === ic.id} onclick={(e) => { e.stopPropagation(); sel = ic.id; ic.act(); }}><KIcon name={ic.icon} size={44} /><span>{ic.label}</span></button>
      {/each}
    </div>
  </div>

  <div class="app" class:gone={!appShown} class:full={os.allWs} style:z-index={os.allWs ? 1100 : os.appZ + 10} role="presentation" onpointerdowncapture={() => { if (!os.appFront) os.raiseApp(); }}>{@render children()}</div>

  <div class="area">
    {#each here.filter((x) => !x.min) as x (x.id)}
      <KWin {sim} title={x.title} icon={APP[x.kind][1]} rect={x.rect} z={x.z + 10} active={os.isFront(x.id)} {compact} dialog={["run", "calendar", "kcalc", "mines"].includes(x.kind)} resizable={!["run", "calendar", "kcalc", "mines"].includes(x.kind)}
        onclose={() => os.close(x.id)} onmin={() => (x.min = true)} onfocus={() => { if (!os.isFront(x.id)) os.raise(x.id); }}>
        <KApp {sim} {fs} w={x} now={clock.now} {wall} walls={WALLS} onwall={(i) => { wall = i; sim.setState("wall", i); }} onopen={konq} onrun={command} oncommand={(k) => start(k)} />
      </KWin>
    {/each}
  </div>

  <div class="kicker">
    <button class="kbut" class:on={kmenu} onclick={() => { kmenu = !kmenu; kpath = null; }} aria-label={T("Меню K", "K Menu")} title={T("Меню K", "K Menu")}><b>K</b></button>
    {#if !compact}
      <button class="ql" onclick={showDesk} class:on={bare} aria-label={T("Показать рабочий стол", "Show Desktop")} title={T("Показать рабочий стол", "Show Desktop")}><KIcon name="desktop" size={32} /></button>
      <button class="ql" onclick={() => konq("file:" + HOME)} aria-label={T("Личная папка", "Home Folder")} title={T("Личная папка", "Home Folder")}><KIcon name="folder-home" size={32} /></button>
      <button class="ql" onclick={() => konq("about:konqueror")} aria-label={T("Веб-браузер Konqueror", "Konqueror Web Browser")} title={T("Веб-браузер Konqueror", "Konqueror Web Browser")}><KIcon name="konqueror" size={32} /></button>
      <button class="ql" onclick={() => start("konsole")} aria-label="Konsole" title="Konsole"><KIcon name="terminal" size={32} /></button>
      <div class="pager" role="group" aria-label={T("Рабочие столы", "Desktops")}>
        {#each pager as p (p)}
          <button class:on={os.ws === p} onclick={() => (os.ws = p)} aria-label={T(`Рабочий стол ${p}`, `Desktop ${p}`)}>{#if p === 1 && !os.min}<i class="mini"></i>{/if}{#each wins.filter((x) => x.data?.ws === p && !x.min) as x (x.id)}<i class="mini s" style:left="{(x.rect.x / w) * 100}%" style:top="{(x.rect.y / h) * 100}%"></i>{/each}<span>{p}</span></button>
        {/each}
      </div>
    {/if}
    <div class="tasks">
      <button class="task" class:on={appShown && os.appFront} class:min={os.min} onclick={() => task(null)} title={sim.tab?.title}><KIcon name="konqueror" size={20} /><span>{sim.tab?.title && !sim.tab.title.startsWith("about") && sim.tab.title !== "Konqueror" ? sim.tab.title + " - " : ""}Konqueror</span></button>
      {#each wins as x (x.id)}<button class="task" class:on={os.isFront(x.id) && x.data?.ws === os.ws} class:min={x.min} onclick={() => task(x.id)} title={x.title}><KIcon name={APP[x.kind][1]} size={20} /><span>{x.title}</span></button>{/each}
    </div>
    {#if !compact}
      <div class="tray">
        <button onclick={() => prefs.setSound(!prefs.sound)} aria-pressed={prefs.sound} aria-label={T("Громкость", "Volume")} title={prefs.sound ? T("Звук включён", "Sound is on") : T("Звук выключен", "Muted")}><KIcon name={prefs.sound ? "volume" : "mute"} size={20} /></button>
        <button onclick={() => prefs.setLang(sim.lang === "ru" ? "en" : "ru")} aria-label={T("Раскладка клавиатуры и язык", "Keyboard layout and language")} title={T("Язык", "Language")} class="lng">{sim.lang === "ru" ? "ru" : "us"}</button>
      </div>
    {/if}
    <button class="clk" onclick={() => { const o = os.wins.find((x) => x.kind === "calendar"); if (o) os.close(o.id); else { R.calendar.x = w - 264; R.calendar.y = h - 310; start("calendar"); } }} aria-label={T("Часы, открыть календарь", "Clock, open the calendar")}><b>{time}</b><small>{date}</small></button>
  </div>

  {#if kmenu}
    <div class="km" class:narrow={compact} use:away role="menu" aria-label={T("Меню K", "K Menu")}>
      <div class="strip"><span>KDE <b>3.5</b></span></div>
      <div class="kmi">
        {#if compact && kpath}
          <button class="mi" onclick={() => (kpath = null)}><span class="ar">‹</span><span>{T("Назад", "Back")}</span></button>
          {#each subs[kpath] as it (it.label)}<button class="mi" role="menuitem" onclick={it.act}><KIcon name={it.icon} size={22} /><span>{it.label}</span></button>{/each}
        {:else}
          <div class="mh">{T("Все программы", "All Applications")}</div>
          {#each top as it, i (i)}
            {#if it === null}{#if i === 8}<div class="mh">{T("Действия", "Actions")}</div>{:else}<div class="ms"></div>{/if}
            {:else}
              <div class="mslot">
                <button class="mi" class:on={kpath === it.sub && !!it.sub} role="menuitem" aria-haspopup={it.sub ? "true" : undefined} onpointerenter={(e) => { if (e.pointerType === "mouse") kpath = it.sub ?? null; }} onclick={() => { if (it.sub) kpath = it.sub; else it.act?.(); }}><KIcon name={it.icon} size={22} /><span>{it.label}</span>{#if it.sub}<span class="ar">▸</span>{/if}</button>
                {#if it.sub && kpath === it.sub && !compact}
                  <div class="kms" role="menu">{#each subs[it.sub] as s (s.label)}<button class="mi" role="menuitem" onclick={s.act}><KIcon name={s.icon} size={22} /><span>{s.label}</span></button>{/each}</div>
                {/if}
              </div>
            {/if}
          {/each}
        {/if}
      </div>
    </div>
  {/if}
  {#if ctx}<WkMenu items={ctx.items} variant="kde" style="left:{ctx.x}px;top:{ctx.y}px;z-index:1500" onclose={() => (ctx = null)} />{/if}

  <KDialog {sim} {compact} {w} {h} />

  {#if leaving}
    <div class="lv" role="dialog" aria-label={T("Завершить сеанс", "Log Out")}>
      <div class="lvb">
        <h2>{T("Завершить сеанс «penguin»", "End session for \"penguin\"")}</h2>
        <div class="lvr">
          <button class="kbtn" onclick={() => sim.exit()}><KIcon name="exit" size={26} />{T("Завершить сеанс", "End Current Session")}</button>
          <button class="kbtn" onclick={() => sim.exit()}><KIcon name="stop" size={26} />{T("Выключить компьютер", "Turn Off Computer")}</button>
          <button class="kbtn" onclick={() => { leaving = false; boot = 1; os.wins = []; os.ws = 1; os.raiseApp(); sim.sound("boot-linux"); }}><KIcon name="reload" size={26} />{T("Перезагрузить", "Restart Computer")}</button>
          <button class="kbtn" onclick={() => (leaving = false)}>{T("Отмена", "Cancel")}</button>
        </div>
      </div>
    </div>
  {/if}
  {#if locked}
    <form class="lk" onsubmit={(e) => { e.preventDefault(); locked = false; }} aria-label={T("Сеанс заблокирован", "Session locked")}>
      <div class="lkb">
        <KIcon name="lock" size={48} />
        <div><b>{T("Сеанс заблокирован пользователем penguin", "The session was locked by penguin")}</b>
          <label>{T("Пароль:", "Password:")} <input class="kin" type="password" bind:value={pw} autocomplete="off" /></label>
          <small>{T("Подойдёт любой пароль.", "Any password will do.")}</small></div>
        <button class="kbtn" type="submit">{T("Разблокировать", "Unlock")}</button>
      </div>
    </form>
  {/if}
  {#if boot}
    <button class="bt" onclick={() => (boot = 0)} aria-label={T("Пропустить загрузку", "Skip startup")}>
      <span class="btb"><b>KDE <i>3.5</i></b><span class="bti">{#each SPLASH as s, i (s)}<span class:lit={boot > i}><KIcon name={s} size={40} /></span>{/each}</span></span>
    </button>
  {/if}
</div>

<style>
  .kd3 { position: absolute; inset: 0; overflow: hidden; --ph: 46px; user-select: none; }
  .wall { position: absolute; inset: 0; }
  .icons { position: absolute; left: 10px; top: 10px; bottom: calc(var(--ph) + 10px); display: flex; flex-flow: column wrap; gap: 10px; }
  .dic { width: 92px; display: grid; justify-items: center; gap: 4px; padding: 4px 2px; border: 0; background: none; color: #fff; text-shadow: 1px 1px 2px #000, 0 0 2px rgba(0, 0, 0, .6); cursor: pointer; text-align: center; }
  .dic span { padding: 0 3px; overflow-wrap: anywhere; }
  .dic:hover { filter: brightness(1.12); } .dic.on span { background: #678db2; }
  .app { position: absolute; inset: 0 0 var(--ph); pointer-events: none; }
  .app > :global(*) { pointer-events: auto; }
  .app.gone { visibility: hidden; }
  .app.full { bottom: 0; }
  .area { position: absolute; inset: 0 0 var(--ph); pointer-events: none; }
  .kicker { position: absolute; left: 0; right: 0; bottom: 0; height: var(--ph); z-index: 1000; display: flex; align-items: stretch; gap: 2px; padding: 2px 4px 1px; border-top: 1px solid #fff; box-shadow: 0 -1px 0 #8b8f96; background: linear-gradient(#f4f5f7, #dfe2e7 45%, #cfd3da); color: #000; }
  .kbut, .ql { flex: none; width: 42px; display: grid; place-items: center; padding: 0; border: 1px solid transparent; border-radius: 4px; background: none; cursor: default; }
  .ql:hover { background: rgba(255, 255, 255, .65); border-color: #b1b8c3; } .ql.on { background: rgba(0, 0, 0, .1); }
  .kbut b { width: 34px; height: 34px; display: grid; place-items: center; border-radius: 9px; background: radial-gradient(circle at 35% 25%, #9fd0ff, #2b6cc4 60%, #17458c); color: #fff; font: 800 22px/1 "Wk Noto Sans", Verdana, sans-serif; text-shadow: 0 1px 2px rgba(0, 20, 60, .7); box-shadow: inset 0 0 0 1px rgba(0, 20, 60, .4), 0 1px 2px rgba(0, 0, 0, .35); }
  .kbut:hover b { filter: brightness(1.12); } .kbut.on b { filter: brightness(.85); }
  .pager { flex: none; display: grid; grid-template: 1fr 1fr / 30px 30px; gap: 1px; align-self: center; margin: 0 5px; border: 1px solid #8b93a0; background: #8b93a0; height: 41px; }
  .pager button { position: relative; padding: 0; border: 0; background: #c3cad4; overflow: hidden; font-size: 10px; color: #3a4658; cursor: default; }
  .pager button.on { background: #7fa6ce; color: #fff; }
  .pager span { position: relative; font-weight: 700; }
  .mini { position: absolute; inset: 2px; background: rgba(255, 255, 255, .45); border: 1px solid rgba(40, 60, 90, .45); } .mini.s { inset: auto; width: 45%; height: 45%; }
  .tasks { flex: 1; min-width: 0; display: flex; gap: 3px; align-items: center; overflow: hidden; }
  .task { flex: 0 1 210px; min-width: 44px; height: 34px; display: flex; align-items: center; gap: 6px; padding: 0 8px; border: 1px solid #9aa3b0; border-radius: 4px; background: linear-gradient(#fdfdfe, #dde1e7); text-align: left; cursor: default; }
  .task span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .task.on { background: linear-gradient(#bcc9d8, #d5dee9); box-shadow: inset 0 1px 3px rgba(0, 0, 0, .28); }
  .task.min { color: #6d7582; background: linear-gradient(#eef0f3, #d5d9e0); }
  .tray { flex: none; display: flex; align-items: center; gap: 2px; padding: 0 4px; border-left: 1px solid #a8afba; }
  .tray button { min-width: 26px; height: 28px; display: grid; place-items: center; padding: 0 3px; border: 0; background: none; border-radius: 3px; cursor: default; } .tray button:hover { background: rgba(255, 255, 255, .7); }
  .lng { font-weight: 700; color: #1d4f8f !important; }
  .clk { flex: none; min-width: 84px; display: grid; align-content: center; justify-items: center; padding: 0 8px; border: 0; border-left: 1px solid #a8afba; background: none; cursor: default; } .clk:hover { background: rgba(255, 255, 255, .6); }
  .clk b { font-size: 18px; line-height: 1.1; } .clk small { font-size: 10px; }
  .km { position: absolute; left: 2px; bottom: calc(var(--ph) + 1px); z-index: 1200; display: flex; background: #f8f8f7; border: 1px solid #6f7887; box-shadow: 3px 3px 8px rgba(0, 0, 0, .4); }
  .strip { width: 26px; flex: none; background: linear-gradient(#8fc0ec, #1f5aa8); position: relative; }
  .strip span { position: absolute; left: 4px; bottom: 8px; writing-mode: vertical-rl; transform: rotate(180deg); color: #fff; font: 400 16px/18px "Wk Noto Sans", Verdana, sans-serif; letter-spacing: .04em; white-space: nowrap; }
  .kmi { min-width: 220px; padding: 2px; }
  .mh { padding: 3px 8px; background: linear-gradient(#dfe7f0, #c9d5e2); font-weight: 700; text-align: center; } .ms { border-top: 1px solid #c4c4c4; margin: 3px 0; }
  .mslot { position: relative; }
  .mi { width: 100%; min-height: 28px; display: flex; align-items: center; gap: 8px; padding: 2px 8px; border: 0; background: none; text-align: left; white-space: nowrap; cursor: default; } .mi:hover, .mi.on { background: #678db2; color: #fff; }
  .ar { margin-left: auto; } .narrow .mi { min-height: 42px; } .narrow .ar:first-child { margin: 0 8px; font-size: 18px; }
  .kms { position: absolute; left: 100%; top: -3px; min-width: 190px; padding: 2px; background: #f8f8f7; border: 1px solid #6f7887; box-shadow: 3px 3px 8px rgba(0, 0, 0, .4); max-height: 420px; overflow: auto; }
  .lv { position: absolute; inset: 0; z-index: 4000; display: grid; place-items: center; background: rgba(120, 125, 133, .62); }
  .lvb { background: linear-gradient(#f7f9fb, #d8e0ea); border: 1px solid #55657a; border-radius: 6px; box-shadow: 0 10px 34px rgba(0, 0, 0, .5); padding: 16px 18px; width: min(92%, 420px); }
  h2 { margin: 0 0 12px; font-size: 15px; text-align: center; } .lvr { display: grid; gap: 8px; } .lvr .kbtn { justify-content: flex-start; min-height: 40px; }
  .lk { position: absolute; inset: 0; z-index: 4100; display: grid; place-items: center; background: #05070b radial-gradient(circle at 30% 30%, #1b3a66, transparent 55%); }
  .lkb { display: flex; flex-wrap: wrap; align-items: center; gap: 14px; padding: 16px; background: #efefef; border: 1px solid #55657a; border-radius: 4px; max-width: 92%; } .lkb > div { display: grid; gap: 6px; } .lkb small { color: #555; }
  .bt { position: absolute; inset: 0; z-index: 5000; border: 0; display: grid; place-items: center; background: #0a1626; cursor: default; }
  .btb { display: grid; width: min(92%, 420px); border: 1px solid #5c7fa8; border-radius: 4px; overflow: hidden; background: radial-gradient(circle at 70% 20%, #9fd0f7, #2a6bb8 50%, #123a75); box-shadow: 0 10px 40px #000; }
  .btb > b { padding: 48px 24px 26px; color: #fff; font: 300 44px/1 "Wk Noto Sans", Verdana, sans-serif; text-align: left; } .btb > b i { font-style: normal; font-weight: 700; }
  .bti { display: flex; justify-content: space-between; padding: 10px 18px; background: rgba(255, 255, 255, .9); } .bti span { opacity: .18; filter: grayscale(1); transition: opacity .2s; } .bti .lit { opacity: 1; filter: none; }
  .compact .icons { bottom: 60px; }
  .compact .kbut { width: 46px; }
</style>
