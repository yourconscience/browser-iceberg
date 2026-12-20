<!--
  RISC OS in 2009: a textured backdrop with pinned icons, the icon bar (discs on the left,
  applications on the right), Filer windows over HardDisc4 and menus under the Menu button, which is
  the middle mouse button, the right one, or a long press. Applications run: !Edit, !Alarm,
  !SciCalc, !Puzzle, the Task Manager, the Display Manager and the F12 command line.
  The desktop asks NetSurf for windows through os.ask: "ns:new", "ns:hotlist", "ns:history",
  "ns:choices" or an address.
-->
<script lang="ts">
  import { tick, type Snippet } from "svelte";
  import type { Sim } from "$lib/sim.svelte";
  import type { Browser } from "$lib/catalog";
  import { prefs } from "$lib/prefs.svelte";
  import { os, ticker, type Aux, type Rect } from "$sim/skins/retro/os.svelte";
  import RoWin from "$sim/skins/webkit/ro/RoWin.svelte";
  import RoIcon from "$sim/skins/webkit/ro/RoIcon.svelte";
  import { discOf, roIconOf, type RoNode } from "$sim/skins/webkit/ro/disc.svelte";
  import { roPicture } from "$sim/skins/webkit/ro/icons";
  import WkMenu, { type WkItem } from "$sim/skins/webkit/WkMenu.svelte";
  import "$sim/skins/webkit/ro/ro.css";
  import "$sim/skins/webkit/wkfonts.css";

  let { sim, b, compact, w, h, children }: { sim: Sim; b: Browser; compact: boolean; w: number; h: number; children: Snippet } = $props();
  os.reset("motif");
  // svelte-ignore state_referenced_locally
  const disc = discOf(sim);
  // svelte-ignore state_referenced_locally
  const clock = ticker(b.sim.year);
  const T = (ru: string, en: string) => sim.t(ru, en);
  const BAR = 70;

  interface Cfg { tile: number; colours: "16m" | "256" | "16" | "2"; single: boolean }
  // svelte-ignore state_referenced_locally
  let cfg = $state<Cfg>({ tile: 0, colours: "16m", single: false, ...sim.getState<Partial<Cfg>>("ro", {}) });
  $effect(() => sim.setState("ro", $state.snapshot(cfg)));
  const tex = (a: string, b1: string, b2: string) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><filter id="n"><feTurbulence type="fractalNoise" baseFrequency=".55" numOctaves="2" stitchTiles="stitch" seed="7"/><feColorMatrix values="0 0 0 0 .5  0 0 0 0 .5  0 0 0 0 .5  .55 .55 0 0 -.38"/></filter><rect width="64" height="64" fill="${a}"/><rect width="64" height="64" filter="url(#n)"/><path d="M0 0h64M0 0v64" stroke="${b1}" stroke-opacity=".0"/><path d="M0 64h64" stroke="${b2}" stroke-opacity=".0"/></svg>`)}")`;
  const TILES: { name: [string, string]; css: string }[] = [
    { name: ["Сланец", "Slate"], css: tex("#7d8ea3", "#fff", "#000") }, { name: ["Гранит", "Granite"], css: tex("#9a9a9a", "#fff", "#000") },
    { name: ["Мох", "Moss"], css: tex("#6f8f74", "#fff", "#000") }, { name: ["Песок", "Sand"], css: tex("#b7a684", "#fff", "#000") },
  ];

  // ---------- windows ----------
  const R: Record<string, Rect> = {
    filer: { x: 70, y: 90, w: 520, h: 300 }, edit: { x: 180, y: 70, w: 560, h: 400 }, sprite: { x: 220, y: 110, w: 520, h: 370 }, alarm: { x: 640, y: 80, w: 300, h: 190 }, calc: { x: 680, y: 150, w: 250, h: 330 }, puzzle: { x: 430, y: 160, w: 286, h: 340 },
    tasks: { x: 520, y: 300, w: 460, h: 330 }, display: { x: 600, y: 300, w: 380, h: 260 }, configure: { x: 190, y: 120, w: 460, h: 380 }, info: { x: 340, y: 220, w: 360, h: 210 },
  };
  let n = 0;
  function start(kind: string, title: string, data: Record<string, unknown> = {}, key?: string) {
    const r = { ...R[kind] };
    if (kind === "filer" || kind === "edit") { n = (n + 1) % 6; r.x += n * 34; r.y += n * 26; }
    os.open(kind, title, r, { data, key: key ?? kind });
  }
  const openDir = (path: string) => start("filer", "ADFS::HardDisc4." + path, { path, sel: "", view: "large" }, path);
  function run(node: RoNode, path: string) {
    sim.sound("click-retro");
    if (node.type === "dir") openDir(path);
    else if (node.type === "url") ns(node.url!);
    else if (node.type === "text") start("edit", "ADFS::HardDisc4." + path, { path, text: node.text ?? "" }, path);
    else if (node.type === "sprite") start("sprite", "ADFS::HardDisc4." + path, { pic: node.pic }, path);
    else if (node.run === "netsurf") ns("ns:new");
    else if (node.run === "edit") start("edit", T("<без имени>", "<untitled>"), { path: "", text: "" }, "new" + Date.now());
    else if (node.run) start(node.run, node.name, {});
  }
  function ns(a: string) { os.min = false; os.raiseApp(); os.ask = a; }
  const wins = $derived(os.wins.filter((x) => x.owner === "desk" && !x.min));
  $effect(() => { const a = os.ask; if (a?.startsWith("filer:")) { os.ask = null; openDir(a.slice(6)); } });

  // ---------- menus ----------
  let menu = $state<{ title: string; items: WkItem[]; x: number; y: number; up?: boolean } | null>(null);
  let root = $state<HTMLDivElement>();
  function at(e: MouseEvent) { const r = root!.getBoundingClientRect(), s = r.width / w || 1; return { x: (e.clientX - r.left) / s, y: (e.clientY - r.top) / s }; }
  function show(e: MouseEvent, title: string, items: WkItem[], bar = false) {
    e.preventDefault(); e.stopPropagation();
    const p = at(e), mh = items.length * 27 + 30;
    menu = { title, items, x: Math.max(2, Math.min(p.x - (bar ? 90 : 10), w - 210)), y: bar ? Math.max(2, h - BAR - mh - 10) : Math.max(2, Math.min(p.y - 12, h - mh - 8)) };
  }
  const press = (title: string, items: () => WkItem[]) => ({
    oncontextmenu: (e: MouseEvent) => show(e, title, items(), true),
    onpointerdown: (e: PointerEvent) => { if (e.button === 1) show(e, title, items(), true); },
  });
  const shut: WkItem = $derived({ label: T("Выключить", "Shutdown"), act: () => (down = true) });
  const taskMenu = (): WkItem[] => [
    { label: T("Сведения", "Info"), act: () => start("info", T("О системе", "About this computer")) }, { label: T("Настройка...", "Configure..."), act: () => start("configure", "!Configure") }, { label: T("Задачи...", "Task display..."), act: () => start("tasks", T("Задачи", "Tasks")) },
    { label: T("Командная строка", "New Task"), key: "F12", act: openCli }, shut,
  ];
  const nsMenu = (): WkItem[] => [
    { label: T("Сведения", "Info"), act: () => ns("about:") }, { label: T("Открыть адрес...", "Open URL..."), act: () => ns("ns:open") }, { label: T("Открыть", "Open"), items: sim.bookmarks.slice(0, 8).map((m) => ({ label: m.title, act: () => ns(m.url) })) },
    { label: T("Избранное...", "Hotlist..."), act: () => ns("ns:hotlist") }, { label: T("Общая история...", "Global history..."), act: () => ns("ns:history") }, { label: T("Параметры...", "Choices..."), act: () => ns("ns:choices") }, { label: T("Выход", "Quit"), act: () => sim.exit() },
  ];
  const discMenu = (): WkItem[] => [{ label: T("Открыть '$'", "Open '$'"), act: () => openDir("$") }, { label: T("Свободно", "Free"), act: () => start("info", T("О диске", "Free space"), { free: true }, "free") }, { label: T("Сохранённые страницы", "Saved pages"), act: () => openDir("$.Saved") }];
  const pinMenu = (): WkItem[] => [
    { label: T("Фон", "Backdrop"), items: TILES.map((t, i) => ({ label: T(...t.name), checked: cfg.tile === i, act: () => (cfg.tile = i) })) },
    { label: T("Открыть диск", "Open HardDisc4"), act: () => openDir("$") }, { label: T("Командная строка", "Command line"), key: "F12", act: openCli }, { label: T("Настройка...", "Configure..."), act: () => start("configure", "!Configure") },
  ];
  function filerMenu(x: Aux): WkItem[] {
    const path = x.data.path as string, sel = x.data.sel as string, node = sel ? disc.get(path + "." + sel) : null;
    return [
      { label: T("Вид", "Display"), items: ([["large", T("Крупные значки", "Large icons")], ["small", T("Мелкие значки", "Small icons")], ["full", T("Полные сведения", "Full info")]] as [string, string][]).map(([k, l]) => ({ label: l, checked: x.data.view === k, act: () => (x.data.view = k) })) },
      { label: node ? `${node.type === "app" ? T("Прогр.", "App.") : node.type === "dir" ? T("Кат.", "Dir.") : T("Файл", "File")} '${sel}'` : T("Файл", "File"), disabled: !node, items: node ? [
        { label: T("Открыть", "Open"), act: () => run(node, path + "." + sel) },
        { label: T("Переименовать...", "Rename..."), act: () => sim.prompt(T("Новое имя:", "New name:"), sel, (v) => { disc.rename(path + "." + sel, v); x.data.sel = ""; }, { title: T("Переименовать", "Rename") }) },
        { label: T("Удалить", "Delete"), disabled: node.type === "app", act: () => sim.confirm(T(`Удалить '${sel}'?`, `Are you sure you want to delete '${sel}'?`), () => { disc.remove(path + "." + sel); x.data.sel = ""; }, { title: "Filer", icon: "warn" }) },
      ] : undefined },
      { label: T("Новый каталог...", "New directory..."), act: () => sim.prompt(T("Имя каталога:", "Directory name:"), "Directory", (v) => { if (v.trim()) disc.add(path, { name: v, type: "dir", kids: [] }); }, { title: T("Новый каталог", "New directory") }) },
      { label: T("Открыть уровень выше", "Open parent"), disabled: path === "$", act: () => openDir(path.slice(0, path.lastIndexOf("."))) },
    ];
  }
  function editMenu(x: Aux): WkItem[] {
    return [
      { label: T("Сохранить...", "Save..."), key: "F3", act: () => saveEdit(x) }, { label: T("Очистить", "Clear"), disabled: !x.data.text, act: () => (x.data.text = "") },
      { label: T("Вставить дату", "Insert date"), act: () => (x.data.text += clock.now.toLocaleDateString(sim.lang === "ru" ? "ru-RU" : "en-GB") + "\n") },
    ];
  }
  function saveEdit(x: Aux) {
    sim.prompt(T("Сохранить в Documents как:", "Save in Documents as:"), (x.data.path as string).split(".").pop() || "TextFile", (v) => {
      if (!v.trim()) return;
      x.data.path = disc.add("$.Documents", { name: v, type: "text", text: x.data.text });
      x.title = "ADFS::HardDisc4." + x.data.path; x.data.dirty = false;
    }, { title: T("Сохранить как", "Save as") });
  }

  // ---------- applications ----------
  const hh = $derived(`${String(clock.now.getHours()).padStart(2, "0")}:${String(clock.now.getMinutes()).padStart(2, "0")}`);
  let analogue = $state(true);
  let disp = $state("0");
  let acc = 0, op = "", first = true;
  function key(k: string) {
    const v = parseFloat(disp) || 0, calc = (a: number, o: string, c: number) => (o === "+" ? a + c : o === "-" ? a - c : o === "x" ? a * c : o === "/" ? a / c : c), put = (x: number) => (disp = Number.isFinite(x) ? String(+x.toPrecision(11)) : "Error");
    if (/^\d$/.test(k)) { disp = first || disp === "0" ? k : disp + k; first = false; }
    else if (k === ".") { if (first) { disp = "0."; first = false; } else if (!disp.includes(".")) disp += "."; }
    else if (k === "C") { disp = "0"; acc = 0; op = ""; first = true; }
    else if (k === "sin") { put(Math.sin(v)); first = true; } else if (k === "x²") { put(v * v); first = true; } else if (k === "1/x") { put(1 / v); first = true; }
    else if (k === "=") { put(calc(acc, op, v)); op = ""; acc = 0; first = true; }
    else { if (!first || !op) acc = calc(acc, op, v); put(acc); op = k; first = true; }
  }
  const KEYS = ["sin", "x²", "1/x", "C", "7", "8", "9", "/", "4", "5", "6", "x", "1", "2", "3", "-", "0", ".", "=", "+"];
  const solved = [...Array.from({ length: 15 }, (_, i) => i + 1), 0];
  let tiles = $state([...solved]);
  let moves = $state(0);
  function slide(i: number) { const z = tiles.indexOf(0), dx = Math.abs((i % 4) - (z % 4)), dy = Math.abs(((i / 4) | 0) - ((z / 4) | 0)); if (dx + dy !== 1) return false; [tiles[i], tiles[z]] = [tiles[z], tiles[i]]; return true; }
  function shuffle() { let last = -1; for (let k = 0; k < 160; k++) { const z = tiles.indexOf(0), c = [z - 1, z + 1, z - 4, z + 4].filter((i) => i >= 0 && i < 16 && i !== last && Math.abs((i % 4) - (z % 4)) + Math.abs(((i / 4) | 0) - ((z / 4) | 0)) === 1), i = c[(Math.random() * c.length) | 0]; last = z; slide(i); } moves = 0; }
  const done = $derived(tiles.every((t, i) => t === solved[i]));
  const tasks = $derived([
    { name: "Filer", k: 64 + os.wins.filter((x) => x.kind === "filer").length * 16 }, { name: "Display Manager", k: 48 }, { name: "Pinboard", k: 192 },
    { name: "NetSurf", k: Math.round(3200 + sim.tabs.reduce((a, t) => a + (t.page?.html.length ?? 0) / 90, 0)), ns: true },
    ...os.wins.filter((x) => ["edit", "alarm", "calc", "puzzle", "sprite"].includes(x.kind)).map((x) => ({ name: x.kind === "edit" ? "Edit" : x.kind === "sprite" ? "Paint" : x.title.replace("!", ""), k: 160 + (x.data?.text?.length ?? 0), id: x.id })),
  ] as { name: string; k: number; id?: number; ns?: boolean }[]);

  // ---------- F12 ----------
  let cli = $state(false);
  let log = $state<string[]>([]);
  let cmd = $state("");
  let cin = $state<HTMLInputElement>();
  async function openCli() { cli = true; log = ["RISC OS", ""]; await tick(); cin?.focus(); }
  function star() {
    const line = cmd.trim().replace(/^\*+/, ""), [c, ...rest] = line.split(/\s+/), arg = rest.join(" ");
    cmd = "";
    if (!line) { cli = false; return; }
    const out: string[] = ["*" + line];
    switch (c.toLowerCase()) {
      case "help": out.push(T("Команды: Cat [каталог], Type <файл>, Time, Echo, Run <программа>, Desktop, Shutdown", "Commands: Cat [directory], Type <file>, Time, Echo, Run <application>, Desktop, Shutdown")); break;
      case "cat": case ".": { const p = arg ? (arg.startsWith("$") ? arg : "$." + arg) : "$", d = disc.get(p); if (!d?.kids) out.push(T(`Каталог '${arg}' не найден`, `Directory '${arg}' not found`)); else out.push(`Dir. ADFS::HardDisc4.${p}`, disc.list(p).map((x) => x.name.padEnd(14)).join(" ")); break; }
      case "type": { const d = disc.get(arg.startsWith("$") ? arg : "$." + arg); out.push(d?.type === "text" ? d.text ?? "" : T(`Файл '${arg}' не найден`, `File '${arg}' not found`)); break; }
      case "time": out.push(clock.now.toString().slice(0, 24)); break;
      case "echo": out.push(arg); break;
      case "run": { const a = ["$.Apps", "$.Diversions", "$"].map((p) => ({ p, n: disc.get(p + "." + (arg.startsWith("!") ? arg : "!" + arg)) })).find((x) => x.n); if (a?.n) { cli = false; run(a.n, a.p + "." + a.n.name); return; } out.push(T(`Программа '${arg}' не найдена`, `Application '${arg}' not found`)); break; }
      case "desktop": cli = false; return;
      case "shutdown": case "quit": cli = false; down = true; return;
      default: out.push(T(`Неизвестная команда '${c}'. Попробуйте Help.`, `File '${c}' not found. Try Help.`));
    }
    log = [...log, ...out].slice(-60);
    void tick().then(() => cin?.scrollIntoView({ block: "end" }));
  }
  function wkey(e: KeyboardEvent) {
    if (e.key === "F12") { e.preventDefault(); if (cli) cli = false; else void openCli(); }
    if (e.key === "Escape" && cli) { e.preventDefault(); e.stopPropagation(); cli = false; }
    if (e.key === "F3") { const x = [...wins].sort((a, c) => c.z - a.z)[0]; if (x?.kind === "edit" && os.isFront(x.id)) { e.preventDefault(); e.stopPropagation(); saveEdit(x); } }
  }

  // ---------- session ----------
  let down = $state(false);
  let boot = $state(!prefs.reducedMotion);
  $effect(() => { if (!boot) return; const t = setTimeout(() => (boot = false), 1100); return () => clearTimeout(t); });
  const pins = $derived([{ name: "HardDisc4", icon: "disc", act: () => openDir("$") }, { name: "ReadMe", icon: "text", act: () => { const d = disc.get("$.Documents.ReadMe"); if (d) run(d, "$.Documents.ReadMe"); else openDir("$.Documents"); } }, { name: "!Puzzle", icon: "puzzle", act: () => start("puzzle", "!Puzzle") }]);
  const FILT = { "16m": "none", "256": "grayscale(1)", "16": "contrast(1.35) saturate(1.5)", "2": "grayscale(1) contrast(6)" } as const;
  // The first click selects, a click on the selected icon opens it: so a double click works, and so does patience.
  const tap = (name: string, f: () => void) => (e: MouseEvent) => { e.stopPropagation(); if (pin === name || cfg.single || compact || (e as PointerEvent).pointerType === "touch") f(); pin = name; };
  let pin = $state("");
</script>

<svelte:window onkeydowncapture={wkey} />

<div class="rd ro" class:compact bind:this={root} style:filter={FILT[cfg.colours]} style:--bar="{BAR}px">
  <!-- svelte-ignore a11y_no_static_element_interactions, a11y_click_events_have_key_events -->
  <div class="board" style:background-image={TILES[cfg.tile].css} onclick={() => (pin = "")} oncontextmenu={(e) => show(e, "Pinboard", pinMenu())} onpointerdown={(e) => { if (e.button === 1) show(e, "Pinboard", pinMenu()); }}>
    <div class="pins">
      {#each pins as p (p.name)}<button class="pin" class:on={pin === p.name} onclick={tap(p.name, p.act)}><RoIcon name={p.icon} size={44} /><span>{p.name}</span></button>{/each}
      {#if os.min}<button class="pin ns" onclick={() => os.raiseApp()}><RoIcon name="netsurf" size={44} /><span>{sim.tab?.title || "NetSurf"}</span></button>{/if}
      {#each os.wins.filter((x) => x.min) as x (x.id)}<button class="pin ns" onclick={() => os.raise(x.id)}><RoIcon name={x.kind === "filer" ? "dir" : x.kind === "edit" ? "text" : "apps"} size={44} /><span>{x.title.split(".").pop()}</span></button>{/each}
    </div>
  </div>

  <div class="app" class:gone={os.min} style:z-index={os.appZ + 10} role="presentation" onpointerdowncapture={(e) => { if (!os.appFront && !(e.target as Element).closest("[data-noraise]")) os.raiseApp(); }}>{@render children()}</div>

  <div class="area">
    {#each wins as x (x.id)}
      <RoWin {sim} title={x.title + (x.data?.dirty ? " *" : "")} rect={x.rect} z={x.z + 10} active={os.isFront(x.id)} {compact} dialog={["alarm", "calc", "puzzle", "display", "info", "tasks"].includes(x.kind)} fixed={["alarm", "calc", "puzzle", "display", "info", "configure"].includes(x.kind)}
        onback={() => { const lo = Math.min(os.appZ, ...os.wins.map((y) => y.z)); x.z = lo - 1; }} onclose={() => os.close(x.id)} onicon={() => (x.min = true)} onfocus={() => { if (!os.isFront(x.id)) os.raise(x.id); }}
        onmenu={x.kind === "filer" ? (e) => show(e, "Filer", filerMenu(x)) : x.kind === "edit" ? (e) => show(e, "Edit", editMenu(x)) : x.kind === "tasks" ? (e) => show(e, T("Задачи", "Task Manager"), taskMenu()) : undefined}>
        {#if x.kind === "filer"}
          <!-- svelte-ignore a11y_no_static_element_interactions, a11y_click_events_have_key_events -->
          <div class="filer {x.data.view}" onclick={(e) => { if (e.target === e.currentTarget) x.data.sel = ""; }}>
            {#each disc.list(x.data.path) as f (f.name)}
              <button class="fi" class:on={x.data.sel === f.name} onclick={(e) => { if (x.data.sel === f.name || cfg.single || compact || (e as unknown as PointerEvent).pointerType === "touch") run(f, x.data.path + "." + f.name); x.data.sel = f.name; }} oncontextmenu={() => (x.data.sel = f.name)}><RoIcon name={roIconOf(f)} size={x.data.view === "large" ? 40 : 20} /><span>{f.name}</span>{#if x.data.view === "full"}<small>{{ dir: "Directory", app: "Application", text: "Text", sprite: "Sprite", url: "URL" }[f.type]}</small><small>WR/</small>{/if}</button>
            {:else}<p>{T("Пусто", "Empty")}</p>{/each}
          </div>
        {:else if x.kind === "edit"}
          <textarea class="ed" bind:value={x.data.text} oninput={() => (x.data.dirty = true)} spellcheck="false" aria-label="!Edit"></textarea>
          <div class="edb"><button class="ro-b" onclick={() => saveEdit(x)}>{T("Сохранить (F3)", "Save (F3)")}</button><span>{T("Знаков", "Characters")}: {x.data.text.length}</span></div>
        {:else if x.kind === "sprite"}<div class="spr"><svg viewBox="0 0 320 200">{@html roPicture(x.data.pic)}</svg></div>
        {:else if x.kind === "alarm"}
          <button class="al" onclick={() => (analogue = !analogue)} title={T("Сменить вид", "Change display")}>{#if analogue}<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="46" fill="#fff" stroke="#000" stroke-width="2" />{#each Array(12) as _, i (i)}<path d="M50 8v7" stroke="#000" stroke-width="2" transform="rotate({i * 30} 50 50)" />{/each}<path d="M50 50V24" stroke="#000" stroke-width="5" transform="rotate({(clock.now.getHours() % 12) * 30 + clock.now.getMinutes() / 2} 50 50)" /><path d="M50 50V14" stroke="#004499" stroke-width="3" transform="rotate({clock.now.getMinutes() * 6} 50 50)" /><circle cx="50" cy="50" r="4" fill="#dd0000" /></svg>{:else}<b>{hh}</b>{/if}<span>{clock.now.toLocaleDateString(sim.lang === "ru" ? "ru-RU" : "en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</span></button>
        {:else if x.kind === "calc"}<div class="calc"><output>{disp}</output><div>{#each KEYS as k (k)}<button class="ro-b" onclick={() => key(k)}>{k}</button>{/each}</div></div>
        {:else if x.kind === "puzzle"}
          <div class="puz"><div class="pz">{#each tiles as t, i (t)}{#if t}<button class="ro-b" class:ok={t === i + 1} onclick={() => { if (slide(i)) moves++; else sim.sound("beep"); }} style:grid-area="{((i / 4) | 0) + 1} / {(i % 4) + 1}">{t}</button>{/if}{/each}</div><div class="pzf"><button class="ro-b" onclick={shuffle}>{T("Перемешать", "Shuffle")}</button><span>{done && moves ? T("Собрано!", "Solved!") : `${T("Ходов", "Moves")}: ${moves}`}</span></div></div>
        {:else if x.kind === "tasks"}
          <div class="tk"><p><b>{T("Задачи приложений", "Application tasks")}</b></p>{#each tasks as t (t.name + (t.id ?? ""))}<div><span>{t.name}</span><span class="num">{t.k}K</span><span class="bar"><i style:width="{Math.min(100, t.k / 60)}%"></i></span>{#if t.id}<button class="ro-b" onclick={() => os.close(t.id!)}>{T("Выйти", "Quit")}</button>{:else if t.ns}<button class="ro-b" onclick={() => sim.exit()}>{T("Выйти", "Quit")}</button>{:else}<span></span>{/if}</div>{/each}</div>
        {:else if x.kind === "display"}
          <div class="pad"><div class="ro-grp"><b>{T("Цвета", "Colours")}</b>{#each [["16m", T("16 миллионов", "16 million")], ["16", T("16 цветов", "16 colours")], ["256", T("256 серых", "256 greys")], ["2", T("Чёрно-белый", "Black and white")]] as [k, l] (k)}<label class="ro-chk"><input type="radio" name="rocol" checked={cfg.colours === k} onchange={() => (cfg.colours = k as Cfg["colours"])} />{l}</label>{/each}</div><p>{T("Разрешение", "Resolution")}: {w} x {h}</p></div>
        {:else if x.kind === "configure"}
          <div class="pad"><div class="ro-grp"><b>{T("Фон", "Pinboard backdrop")}</b><div class="tiles">{#each TILES as t, i (i)}<button class:on={cfg.tile === i} onclick={() => (cfg.tile = i)}><i style:background-image={t.css}></i>{T(...t.name)}</button>{/each}</div></div>
            <div class="ro-grp"><b>{T("Мышь и звук", "Mouse and sound")}</b><label class="ro-chk"><input type="checkbox" bind:checked={cfg.single} />{T("Открывать одним щелчком", "Open with a single click")}</label><label class="ro-chk"><input type="checkbox" checked={prefs.sound} onchange={() => prefs.setSound(!prefs.sound)} />{T("Звук", "Sound")}</label></div>
            <div class="ro-grp"><b>{T("Язык", "Language")}</b><label class="ro-chk"><input type="radio" name="rolang" checked={sim.lang === "en"} onchange={() => prefs.setLang("en")} />English</label><label class="ro-chk"><input type="radio" name="rolang" checked={sim.lang === "ru"} onchange={() => prefs.setLang("ru")} />Русский</label></div></div>
        {:else if x.kind === "info"}
          <div class="pad inf">{#if x.data.free}<RoIcon name="disc" size={48} /><div><b>ADFS::HardDisc4</b><p>{T("Объектов на диске", "Objects on disc")}: {JSON.stringify(disc.root).split('"name"').length - 1}</p><p>{T("Сохранено страниц", "Saved pages")}: {disc.list("$.Saved").length}</p></div>
            {:else}<RoIcon name="switcher" size={48} /><div><b>RISC OS</b><p>{T("Система компьютеров Acorn, для процессоров ARM.", "The system of Acorn computers, for ARM processors.")}</p><p>{T("Экран", "Screen")}: {w} x {h}, {sim.year}</p><button class="ro-b" onclick={() => ns("wiki.ice/netsurf")}>{T("Про NetSurf", "About NetSurf")}</button></div>{/if}</div>
        {/if}
      </RoWin>
    {/each}
  </div>

  <div class="ibar">
    <button onclick={() => openDir("$")} {...press("ADFS", discMenu)}><RoIcon name="disc" /><span>HardDisc4</span></button>
    <button onclick={() => openDir("$.Apps")} {...press("Apps", discMenu)}><RoIcon name="apps" /><span>Apps</span></button>
    {#if !compact}<button onclick={() => openDir("$.Documents")} {...press("Docs", discMenu)}><RoIcon name="dir" /><span>Documents</span></button>{/if}
    <span class="sp"></span>
    {#if !compact}{#each [...new Set(os.wins.filter((x) => x.kind === "edit").map(() => "edit"))] as k (k)}<button onclick={() => start("edit", T("<без имени>", "<untitled>"), { path: "", text: "" }, "new" + Date.now())}><RoIcon name="edit" /><span>!Edit</span></button>{/each}{/if}
    <button onclick={() => { if (os.min || !os.appFront) os.raiseApp(); else ns("ns:new"); }} {...press("NetSurf", nsMenu)} title={T("Щелчок: новое окно. Правая кнопка: меню.", "Click: new window. Right button: menu.")}><RoIcon name="netsurf" /><span>!NetSurf</span></button>
    <button onclick={() => start("display", T("Экран", "Display"))} {...press(T("Экран", "Display"), () => [{ label: T("Цвета...", "Mode..."), act: () => start("display", T("Экран", "Display")) }])}><RoIcon name="display" /><span>{cfg.colours === "16m" ? "16M" : cfg.colours}</span></button>
    <button onclick={() => start("tasks", T("Задачи", "Tasks"))} {...press(T("Задачи", "Task Manager"), taskMenu)}><RoIcon name="switcher" /><span>{hh}</span></button>
  </div>

  {#if menu}<WkMenu items={menu.items} title={menu.title} variant="ro" style="left:{menu.x}px;top:{menu.y}px;z-index:1500" onclose={() => (menu = null)} />{/if}

  {#if sim.dialog}
    {@const d = sim.dialog}
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div class="dl" onkeydown={(e) => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); sim.closeDialog(); } if (e.key === "Enter" && d.input) { e.preventDefault(); e.stopPropagation(); sim.closeDialog(d.buttons?.find((q) => q.primary)); } }}>
      <div class="dlb" role="alertdialog" aria-modal="true" aria-label={d.title ?? "NetSurf"}><div class="dlt">{d.title ?? T("Сообщение", "Message from NetSurf")}</div>
        <div class="dlc">{#if !d.input}<RoIcon name={d.icon === "warn" || d.icon === "error" ? "warn" : "info"} size={44} />{/if}<div>{#if d.text}<p>{d.text}</p>{/if}{#if d.input}<label>{d.input.label}<!-- svelte-ignore a11y_autofocus --><input class="ro-in" bind:value={d.input.value} autofocus spellcheck="false" autocomplete="off" /></label>{/if}</div></div>
        <div class="dlf">{#each [...(d.buttons ?? [{ label: "OK", primary: true }])].sort((a, c) => +!!a.primary - +!!c.primary) as q, i (i)}{#if q.primary}<span class="ro-def"><button class="ro-b" onclick={() => sim.closeDialog(q)}>{q.label}</button></span>{:else}<button class="ro-b" onclick={() => sim.closeDialog(q)}>{q.label}</button>{/if}{/each}</div></div>
    </div>
  {/if}
  {#if cli}<div class="cli">{#each log as l, i (i)}<pre>{l || " "}</pre>{/each}<form onsubmit={(e) => { e.preventDefault(); star(); }}><b>*</b><input bind:this={cin} bind:value={cmd} spellcheck="false" autocomplete="off" autocapitalize="off" aria-label={T("Командная строка", "Command line")} /></form><small>{T("Return на пустой строке вернёт на рабочий стол", "Press Return on an empty line to go back to the desktop")}</small></div>{/if}
  {#if down}<div class="off"><div><p>{T("Теперь компьютер можно выключить.", "It is now safe to switch off your computer.")}</p><button class="ro-b" onclick={() => sim.exit()}>{T("Выключить", "Switch off")}</button><button class="ro-b" onclick={() => { down = false; os.wins = []; os.raiseApp(); boot = true; }}>{T("Перезапустить", "Restart")}</button></div></div>{/if}
  {#if boot}<button class="bt" onclick={() => (boot = false)} aria-label={T("Пропустить загрузку", "Skip startup")}><span><b>RISC OS</b><i></i></span></button>{/if}
</div>

<style>
  .rd { position: absolute; inset: 0; overflow: hidden; user-select: none; }
  .board { position: absolute; inset: 0; background-color: #7d8ea3; }
  .pins { position: absolute; left: 12px; right: 12px; bottom: calc(var(--bar) + 10px); top: 10px; display: flex; flex-flow: column wrap-reverse; align-content: flex-start; justify-content: flex-start; gap: 12px; }
  .pin { width: 100px; display: grid; justify-items: center; gap: 4px; padding: 4px; border: 0; background: none; cursor: default; } .pin span { padding: 1px 5px; background: #ddd; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .pin.on span { background: #000; color: #fff; } .pin.ns span { background: #eeeebb; }
  .app, .area { position: absolute; inset: 0 0 var(--bar); pointer-events: none; } .app > :global(*) { pointer-events: auto; } .app.gone { visibility: hidden; }
  .ibar { position: absolute; left: 0; right: 0; bottom: 0; height: var(--bar); z-index: 1000; display: flex; align-items: flex-end; gap: 4px; padding: 0 10px 4px; background: #ddd; border-top: 1px solid #000; box-shadow: inset 0 2px #fff; }
  .ibar button { min-width: 76px; display: grid; justify-items: center; gap: 2px; padding: 4px 6px 2px; border: 0; background: none; cursor: default; } .ibar button:active { background: #999; } .ibar button:hover { background: #eeeebb; }
  .sp { flex: 1; }
  .filer { flex: 1; overflow-y: scroll; background: #ddd; padding: 8px; display: flex; flex-wrap: wrap; align-content: flex-start; gap: 6px; } .filer p { margin: 6px; color: #555; }
  .fi { border: 0; background: none; cursor: default; padding: 4px; } .fi span { padding: 1px 4px; } .fi.on span { background: #000; color: #fff; } .fi.on :global(svg) { filter: invert(.75) hue-rotate(180deg); }
  .large .fi { width: 108px; display: grid; justify-items: center; gap: 3px; } .small .fi { width: 160px; display: flex; align-items: center; gap: 6px; text-align: left; } .full { flex-direction: column; flex-wrap: nowrap; gap: 0; } .full .fi { display: grid; grid-template-columns: 24px 150px 110px 60px; align-items: center; text-align: left; }
  .ed { flex: 1; min-height: 0; resize: none; border: 0; outline: 0; padding: 6px 8px; background: #fff; font: 14px/1.35 "JetBrains Mono", "DejaVu Sans Mono", monospace !important; overflow-y: scroll; } .edb { flex: none; display: flex; align-items: center; gap: 14px; padding: 5px 30px 5px 8px; border-top: 1px solid #000; }
  .spr { flex: 1; min-height: 0; display: grid; place-items: center; background: #999; padding: 10px; } .spr svg { width: 100%; max-height: 100%; border: 1px solid #000; }
  .al { flex: 1; display: grid; place-items: center; gap: 4px; padding: 8px; border: 0; background: #ddd; } .al svg { height: 112px; } .al b { font-size: 60px; line-height: 112px; }
  .calc { flex: 1; display: grid; grid-template-rows: auto 1fr; gap: 8px; padding: 10px; } output { display: block; padding: 6px 8px; text-align: right; font-size: 22px; background: #fff; border: 2px solid; border-color: #777 #fff #fff #777; overflow: hidden; } .calc > div { display: grid; grid-template-columns: repeat(4, 1fr); gap: 5px; } .calc .ro-b { padding: 0; min-height: 34px; }
  .puz { flex: 1; padding: 10px; display: grid; gap: 10px; align-content: start; justify-items: center; } .pz { width: 248px; height: 248px; display: grid; grid-template: repeat(4, 1fr) / repeat(4, 1fr); gap: 2px; padding: 4px; background: #555; } .pz .ro-b { padding: 0; font-size: 20px; font-weight: 700; background: #ffdd88; } .pz .ok { background: #eeeebb; } .pzf { width: 248px; display: flex; align-items: center; justify-content: space-between; }
  .tk { flex: 1; overflow-y: scroll; padding: 8px; } .tk p { margin: 2px 0 8px; } .tk div { display: grid; grid-template-columns: 1fr 60px 110px 74px; align-items: center; gap: 10px; min-height: 30px; } .num { text-align: right; } .bar { height: 14px; background: #fff; border: 1px solid #000; } .bar i { display: block; height: 100%; background: #dd0000; } .tk .ro-b { min-height: 24px; padding: 0 8px; }
  .pad { flex: 1; overflow: auto; padding: 10px 14px; } .tiles { display: flex; gap: 8px; flex-wrap: wrap; } .tiles button { display: grid; gap: 4px; padding: 4px; border: 2px solid transparent; background: none; } .tiles .on { border-color: #000; background: #eeeebb; } .tiles i { width: 78px; height: 48px; border: 1px solid #000; }
  .inf { display: flex; gap: 16px; align-items: flex-start; } .inf p { margin: 6px 0; }
  .dl { position: absolute; inset: 0; z-index: 2000; display: grid; place-items: center; } .dlb { width: min(94%, 430px); background: #ddd; border: 1px solid #000; box-shadow: 5px 5px 0 rgba(0, 0, 0, .25); } .dlt { padding: 4px; text-align: center; background: #eeeebb; border-bottom: 1px solid #000; } .dlc { display: flex; gap: 14px; padding: 14px 14px 8px; } .dlc > div { flex: 1; min-width: 0; } .dlc p { margin: 2px 0; white-space: pre-wrap; overflow-wrap: anywhere; } .dlc label { display: grid; gap: 6px; } .dlf { display: flex; justify-content: flex-end; align-items: center; gap: 10px; padding: 8px 14px 12px; }
  .cli { position: absolute; left: 0; right: 0; bottom: 0; max-height: 60%; z-index: 3000; overflow: auto; background: #fff; border-top: 2px solid #000; padding: 8px 12px; font: 16px/1.3 "JetBrains Mono", monospace; } .cli pre { margin: 0; font: inherit; white-space: pre-wrap; } .cli form { display: flex; } .cli input { flex: 1; border: 0; outline: 0; background: none; padding: 0; font: inherit; } .cli small { color: #777; font: 12px "Arimo", sans-serif; }
  .off { position: absolute; inset: 0; z-index: 4000; display: grid; place-items: center; background: #004499; } .off div { display: flex; flex-wrap: wrap; gap: 10px; padding: 18px; background: #ddd; border: 1px solid #000; max-width: 90%; } .off p { flex: 1 0 100%; margin: 0 0 6px; }
  .bt { position: absolute; inset: 0; z-index: 5000; border: 0; background: #999; display: grid; place-items: center; } .bt span { width: 300px; padding: 26px; background: #ddd; border: 1px solid #000; box-shadow: 6px 6px 0 rgba(0, 0, 0, .25); display: grid; gap: 14px; } .bt b { font-size: 34px; } .bt i { height: 14px; border: 1px solid #000; background: linear-gradient(#558800, #558800) no-repeat #fff; animation: ld 1s linear forwards; } @keyframes ld { from { background-size: 0 100%; } to { background-size: 100% 100%; } }
  .compact .ibar { gap: 0; padding: 0 2px 4px; } .compact .ibar button { min-width: 62px; padding: 4px 2px 2px; font-size: 12px; } .compact .fi { min-height: 44px; }
</style>
