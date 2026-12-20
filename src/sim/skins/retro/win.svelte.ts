// The shell of the three Windows desktops (95, XP, 7): which accessories run, folders and files,
// the desktop's background, the screen saver, the Run dialog. The desktops draw the taskbar and the
// Start menu; parts/WinApp.svelte draws the windows.
import type { Sim } from "$lib/sim.svelte";
import { display } from "$lib/sim.svelte";
import type { Browser } from "$lib/catalog";
import { BROWSERS, byId, nameOf } from "$lib/catalog";
import { mark } from "$lib/icons.js";
import { prefs } from "$lib/prefs.svelte";
import { printPage } from "$sim/parts/menus";
import { os, launch, type Rect } from "./os.svelte";
import { ICON32 } from "./glyphs";
import { WIN_ICONS } from "./icons-win";

export type WinKind = "w95" | "xp" | "w7";
export interface Cascade { label: string; icon?: string; act?: () => void; items?: Cascade[]; sep?: boolean; disabled?: boolean; bold?: boolean; checked?: boolean; note?: string }
export interface Entry { id: string; name: string; icon: string; type: string; size?: string; open: () => void; del?: () => void; info?: string }
export interface Doc { name: string; text: string }
interface Binned { name: string; url?: string; text?: string; kind: "shortcut" | "file" | "doc" }

export const CSEP: Cascade = { label: "", sep: true };
const YEAR_NAME: Record<WinKind, string> = { w95: "Windows 95", xp: "Windows XP", w7: "Windows 7" };

export class WinShell {
  sim: Sim;
  b: Browser;
  kind: WinKind;
  /** The browser's own name on the desktop. */
  appName: string;
  wall = $state("default");
  /** A picture made in Paint and set as the background. */
  wallImg = $state("");
  saver = $state<"stars" | "floes" | "none">("stars");
  saving = $state(false);
  docs = $state<Doc[]>([]);
  bin = $state<Binned[]>([]);
  shutdown = $state(false);

  constructor(sim: Sim, b: Browser, kind: WinKind) {
    this.sim = sim; this.b = b; this.kind = kind;
    this.appName = b.id === "ie" ? "Internet Explorer" : b.id === "netscape" ? "Netscape Navigator" : b.id === "presto" ? "Opera" : nameOf(b, sim.lang);
    this.wall = sim.getState("win-wall", "default");
    this.wallImg = sim.getState("win-wall-img", "");
    this.saver = sim.getState("win-saver", "stars");
    this.docs = sim.getState("win-docs", [
      { name: sim.t("Список дел.txt", "To do.txt"), text: sim.t("1. Дочитать Ледовые ведомости: news.ice\n2. Записаться в гостевую книгу Пингвина: penguin.ice\n3. Посмотреть древо браузеров: wiki.ice/tree\n4. Никому не давать снимать трубку!", "1. Finish reading the Ice Gazette: news.ice\n2. Sign Penguin's guestbook: penguin.ice\n3. Look at the browser family tree: wiki.ice/tree\n4. Do not let anybody pick up the phone!") },
    ]);
    this.bin = sim.getState("win-bin", [{ name: sim.t("Старая страничка.htm", "Old home page.htm"), url: "penguin.ice/", kind: "file" }]);
  }
  t(ru: string, en: string) { return this.sim.t(ru, en); }
  get osName() { return YEAR_NAME[this.kind]; }
  get screen(): { w: number; h: number } { const s = this.b.sim.screen ?? [1024, 768]; return { w: s[0], h: s[1] }; }
  private at(w: number, h: number): Rect {
    const n = os.wins.length % 6, s = this.screen;
    return { x: Math.max(4, Math.round((s.w - w) / 2) - 60 + n * 22), y: Math.max(4, Math.round((s.h - h) / 2) - 70 + n * 20), w, h };
  }
  saveDocs() { this.sim.setState("win-docs", $state.snapshot(this.docs)); }
  saveBin() { this.sim.setState("win-bin", $state.snapshot(this.bin)); }
  setWall(w: string, img = "") { this.wall = w; this.wallImg = img; this.sim.setState("win-wall", w); this.sim.setState("win-wall-img", img); }
  setSaver(s: "stars" | "floes" | "none") { this.saver = s; this.sim.setState("win-saver", s); }

  /** Send the browser to an address and bring its window to the front. */
  browse(url: string) { os.raiseApp(); this.sim.go(url); }

  // ---------- accessories ----------
  open(kind: string, data: Record<string, any> = {}) {
    const t = (ru: string, en: string) => this.t(ru, en);
    const I = this.icons;
    switch (kind) {
      case "notepad": {
        const name = data.name as string | undefined;
        const title = `${name ?? t("Безымянный", "Untitled")} - ${t("Блокнот", "Notepad")}`;
        return os.open("notepad", title, this.at(430, 300), { key: name ? "n:" + name : "*", data: { name, text: data.text ?? "" }, icon: I.notepad });
      }
      case "calc": return os.open("calc", t("Калькулятор", "Calculator"), this.at(262, 250), { icon: I.calc });
      case "mines": return os.open("mines", t("Сапёр", "Minesweeper"), this.at(192, 284), { icon: I.mine });
      case "paint": return os.open("paint", `${t("Безымянный", "untitled")} - Paint`, this.at(Math.min(560, this.screen.w - 60), Math.min(430, this.screen.h - 80)), { icon: I.paint });
      case "cmd": return os.open("cmd", this.kind === "w95" ? t("Сеанс MS-DOS", "MS-DOS Prompt") : t("Командная строка", "Command Prompt"), this.at(Math.min(620, this.screen.w - 60), 340), { icon: I.dos });
      case "run": return os.open("run", t("Запуск программы", "Run"), { x: 8, y: this.screen.h - (this.kind === "w95" ? 206 : 226), w: 350, h: 168 }, { data: { notask: true } });
      case "find": return os.open("find", this.kind === "w95" ? t("Найти: Все файлы", "Find: All Files") : t("Результаты поиска", "Search Results"), this.at(460, 320), { icon: I.find });
      case "display": return os.open("display", this.kind === "w7" ? t("Персонализация", "Personalization") : t("Свойства: Экран", "Display Properties"), this.at(404, 430), { data: { tab: data.tab ?? 0, notask: true } });
      case "datetime": return os.open("datetime", t("Свойства: Дата и время", "Date/Time Properties"), this.at(400, 316), { data: { notask: true } });
      case "help": return os.open("help", this.kind === "w95" ? t("Справка Windows", "Windows Help") : t("Центр справки и поддержки", "Help and Support"), this.at(440, 380), { icon: I.help });
      case "folder": {
        const key = data.key as string;
        return os.open("folder", this.folderName(key), this.at(this.kind === "w95" ? 420 : 560, this.kind === "w95" ? 270 : 380), { key, icon: this.folderIcon(key) });
      }
      case "props": return os.open("props", t("Свойства", "Properties") + ": " + data.name, this.at(330, 300), { key: "*", data: { ...data, notask: true } });
      case "about": return os.open("about", t("О программе", "About") + " " + (data.what ?? "Windows"), this.at(360, 230), { key: "*", data: { ...data, notask: true } });
    }
  }
  get icons() { return this.kind === "w95" ? WIN_ICONS.w95 : WIN_ICONS.luna; }

  // ---------- folders ----------
  folderName(key: string) {
    const t = (ru: string, en: string) => this.t(ru, en), w7 = this.kind === "w7";
    return ({
      computer: w7 ? t("Компьютер", "Computer") : t("Мой компьютер", "My Computer"),
      docs: w7 ? t("Документы", "Documents") : t("Мои документы", "My Documents"),
      bin: t("Корзина", "Recycle Bin"),
      net: w7 ? t("Сеть", "Network") : this.kind === "xp" ? t("Сетевое окружение", "My Network Places") : t("Сетевое окружение", "Network Neighborhood"),
      control: t("Панель управления", "Control Panel"),
      c: this.kind === "w95" ? "(C:)" : t("Локальный диск (C:)", "Local Disk (C:)"),
      windows: "Windows",
      programs: "Program Files",
      printers: t("Принтеры", "Printers"),
    } as Record<string, string>)[key] ?? key;
  }
  folderIcon(key: string) {
    const I = this.icons;
    return ({ computer: I.computer, docs: I.docs, bin: this.bin.length ? I.binFull : I.bin, net: I.network, control: I.control, c: I.drive, printers: I.printer } as Record<string, string>)[key] ?? I.folder;
  }
  path(key: string) {
    return ({ c: "C:\\", windows: "C:\\WINDOWS", programs: "C:\\Program Files", docs: this.kind === "w95" ? "C:\\" + this.folderName("docs") : this.folderName("docs") } as Record<string, string>)[key] ?? this.folderName(key);
  }
  parent(key: string): string | null { return ({ c: "computer", control: "computer", printers: "control", windows: "c", programs: "c", docs: "c" } as Record<string, string>)[key] ?? null; }
  private dir(key: string): Entry { return { id: "dir:" + key, name: this.folderName(key), icon: this.folderIcon(key), type: key === "c" ? this.t("Диск", "Disk") : this.t("Папка", "Folder"), open: () => this.open("folder", { key }) }; }
  private prog(id: string, name: string, icon: string, open: () => void, size = ""): Entry { return { id, name, icon, type: this.t("Приложение", "Application"), size, open }; }
  entries(key: string): Entry[] {
    const t = (ru: string, en: string) => this.t(ru, en), I = this.icons, S = this.sim;
    switch (key) {
      case "computer": return [this.dir("c"), this.dir("control"), ...(this.kind === "w95" ? [this.dir("printers")] : [this.dir("docs"), this.dir("net")])];
      case "c": return [this.dir("programs"), this.dir("windows"), ...(this.kind === "w95" ? [this.dir("docs")] : [])];
      case "windows": return [
        this.prog("calc", "CALC.EXE", I.calc, () => this.open("calc")), this.prog("cmd", this.kind === "w95" ? "COMMAND.COM" : "cmd.exe", I.dos, () => this.open("cmd")),
        this.prog("notepad", "NOTEPAD.EXE", I.notepad, () => this.open("notepad")), this.prog("paint", "MSPAINT.EXE", I.paint, () => this.open("paint")), this.prog("mines", "WINMINE.EXE", I.mine, () => this.open("mines")),
      ];
      case "programs": return this.browsers.map((x) => this.prog("b:" + x.id, nameOf(x, S.lang), mark(x, "w-mk"), () => this.start(x)));
      case "docs": return [
        ...this.docs.map((d) => ({ id: "d:" + d.name, name: d.name, icon: I.doc, type: t("Текстовый документ", "Text Document"), size: `${Math.max(1, Math.ceil(d.text.length / 1024))} ${t("КБ", "KB")}`, open: () => this.open("notepad", { name: d.name, text: d.text }), del: () => { this.bin.push({ name: d.name, text: d.text, kind: "doc" }); this.docs = this.docs.filter((x) => x !== d); this.saveDocs(); this.saveBin(); } })),
        ...os.files.map((f) => ({ id: "f:" + f.title, name: f.title, icon: I.web, type: t("Документ HTML", "HTML Document"), open: () => this.browse(f.url), info: display(f.url, false), del: () => { this.bin.push({ name: f.title, url: f.url, kind: "file" }); os.files = os.files.filter((x) => x !== f); this.saveBin(); } })),
        ...S.bookmarks.slice(0, 12).map((m) => ({ id: "m:" + m.url, name: m.title, icon: I.url, type: t("Ярлык Интернета", "Internet Shortcut"), open: () => this.browse(m.url), info: display(m.url, false) })),
      ];
      case "bin": return this.bin.map((x, i) => ({ id: "x:" + i + x.name, name: x.name, icon: x.kind === "doc" ? I.doc : x.kind === "shortcut" ? I.url : I.web, type: t("Удалён", "Deleted"), open: () => this.restore(i), info: t("Двойной щелчок восстановит файл", "Double-click restores the file") }));
      case "net": return [["home.ice", t("Льдина", "The Floe")], ["news.ice", t("Ледовые ведомости", "The Ice Gazette")], ["wiki.ice", t("Энциклопедия", "Encyclopedia")], ["penguin.ice", t("Пингвин", "Penguin")], ["search.ice", t("Ледоруб", "Icepick")], ["test.ice", t("Тест рендеринга", "Rendering test")]]
        .map(([h, n]) => ({ id: h, name: n, icon: I.computer, type: t("Сервер", "Server"), open: () => this.browse(h + "/"), info: "http://" + h + "/" }));
      case "control": return [
        this.prog("cp-date", t("Дата и время", "Date/Time"), I.clock, () => this.open("datetime")),
        this.prog("cp-sound", t("Звук", "Sounds"), prefs.sound ? I.sound : I.mute, () => prefs.setSound(!prefs.sound)),
        this.prog("cp-disp", t("Экран", "Display"), I.display, () => this.open("display")),
        ...(this.b.sim.skin === "IE" ? [this.prog("cp-inet", t("Свойства обозревателя", "Internet Options"), I.web, () => { os.raiseApp(); os.ask = "options"; })] : []),
        this.dir("printers"),
      ];
      case "printers": return [this.prog("prn", t("Принтер Моржа", "Walrus's Printer"), I.printer, () => { os.raiseApp(); printPage(S); })];
    }
    return [];
  }
  restore(i: number) {
    const x = this.bin[i];
    if (!x) return;
    this.bin.splice(i, 1);
    if (x.kind === "doc") { this.docs.push({ name: x.name, text: x.text ?? "" }); this.saveDocs(); }
    else if (x.kind === "shortcut") os.shortcuts.push({ title: x.name, url: x.url! });
    else os.files.push({ title: x.name, url: x.url! });
    this.saveBin();
  }
  emptyBin() { this.bin = []; this.saveBin(); }
  trashShortcut(i: number) { const s = os.shortcuts[i]; if (!s) return; this.bin.push({ name: s.title, url: s.url, kind: "shortcut" }); os.shortcuts.splice(i, 1); this.saveBin(); }

  // ---------- browsers of the same time ----------
  get browsers(): Browser[] {
    const y = this.sim.year;
    const ids = this.kind === "w95" ? ["netscape", "ie", "mosaic", "lynx"] : this.kind === "xp" ? ["ie", "netscape", "mosaic", "links"]
      : BROWSERS.filter((x) => x.form === "desktop" && x.born <= y && ["win7", "win11"].includes(x.sim.desk)).map((x) => x.id);
    const list = ids.map((i) => byId[i]).filter(Boolean);
    const seen = [this.b, ...list.filter((x) => x.id !== this.b.id)];
    return this.kind === "w7" && y < 2020 ? [...seen, byId.ie].filter(Boolean) : seen;
  }
  start(x: Browser) { if (x.id === this.b.id) os.raiseApp(); else launch(x.id); }

  // ---------- Run ----------
  /** Runs a typed command; returns false when nothing by that name exists. */
  run(text: string): boolean {
    const v = text.trim();
    const c = v.toLowerCase().replace(/\.exe$|\.com$/, "");
    const MAP: Record<string, () => void> = {
      notepad: () => this.open("notepad"), calc: () => this.open("calc"), mspaint: () => this.open("paint"), pbrush: () => this.open("paint"), paint: () => this.open("paint"), winmine: () => this.open("mines"),
      command: () => this.open("cmd"), cmd: () => this.open("cmd"), explorer: () => this.open("folder", { key: "computer" }), control: () => this.open("folder", { key: "control" }),
      winver: () => this.open("about"), "c:\\": () => this.open("folder", { key: "c" }), "c:": () => this.open("folder", { key: "c" }), "c:\\windows": () => this.open("folder", { key: "windows" }),
      iexplore: () => this.start(byId.ie), netscape: () => this.start(byId.netscape), opera: () => this.start(byId.presto), mosaic: () => this.start(byId.mosaic), lynx: () => this.start(byId.lynx), links: () => this.start(byId.links),
      firefox: () => this.start(byId.firefox), chrome: () => this.start(byId.chrome),
    };
    if (!v) return false;
    if (MAP[c]) { MAP[c](); return true; }
    if (/^(https?:\/\/)?[a-z0-9-]+\.[a-z]{2,}(\/|$)/i.test(v) || /^about:/i.test(v)) { this.browse(v); return true; }
    return false;
  }

  // ---------- the Programs branch of every Start menu ----------
  get accessories(): Cascade[] {
    const t = (ru: string, en: string) => this.t(ru, en), I = this.icons;
    return [
      { label: t("Блокнот", "Notepad"), icon: I.notepad, act: () => this.open("notepad") },
      { label: t("Калькулятор", "Calculator"), icon: I.calc, act: () => this.open("calc") },
      { label: "Paint", icon: I.paint, act: () => this.open("paint") },
      { label: this.kind === "w95" ? t("Проводник", "Windows Explorer") : t("Командная строка", "Command Prompt"), icon: this.kind === "w95" ? I.folder : I.dos, act: () => (this.kind === "w95" ? this.open("folder", { key: "c" }) : this.open("cmd")) },
    ];
  }
  get games(): Cascade[] { return [{ label: this.t("Сапёр", "Minesweeper"), icon: this.icons.mine, act: () => this.open("mines") }]; }
  browserItems(): Cascade[] { return this.browsers.map((x) => ({ label: nameOf(x, this.sim.lang), icon: mark(x, "w-mk"), act: () => this.start(x) })); }
  recentItems(n = 10): Cascade[] {
    const r = [...this.sim.visits].reverse().slice(0, n).map((v) => ({ label: v.title || display(v.url, false), icon: this.icons.web, act: () => this.browse(v.url) }));
    return [...this.docs.slice(0, 3).map((d) => ({ label: d.name, icon: this.icons.doc, act: () => this.open("notepad", { name: d.name, text: d.text }) })), ...(r.length ? [CSEP, ...r] : [])];
  }
  /** The menu of a right click on the desktop. */
  deskMenu(arrange: () => void): Cascade[] {
    const t = (ru: string, en: string) => this.t(ru, en);
    return [
      { label: this.kind === "w7" ? t("Сортировка по имени", "Sort by Name") : t("Упорядочить значки", "Arrange Icons"), act: arrange },
      { label: t("Обновить", "Refresh"), act: () => { os.shortcuts = [...os.shortcuts]; this.flash = !this.flash; } },
      CSEP,
      { label: t("Создать", "New"), items: [
        { label: t("Текстовый документ", "Text Document"), icon: this.icons.doc, act: () => { const base = t("Новый текстовый документ", "New Text Document"); let n = `${base}.txt`; for (let i = 2; this.docs.some((d) => d.name === n); i++) n = `${base} (${i}).txt`; this.docs.push({ name: n, text: "" }); this.saveDocs(); this.open("notepad", { name: n, text: "" }); } },
        { label: t("Точечный рисунок", "Bitmap Image"), icon: this.icons.paint, act: () => this.open("paint") },
        { label: t("Ярлык этой страницы", "Shortcut to this page"), icon: this.icons.url, disabled: !this.sim.url || this.sim.url.startsWith("about:") || this.sim.url === "newtab", act: () => os.shortcuts.push({ title: this.sim.tab?.title || this.sim.url, url: this.sim.url }) },
      ] },
      CSEP,
      { label: this.kind === "w7" ? t("Персонализация", "Personalize") : t("Свойства", "Properties"), act: () => this.open("display") },
    ];
  }
  /** Toggles on Refresh: the desktop icons blink once, as they did. */
  flash = $state(false);
}

export const cascadeIcon = (i?: string) => i ?? ICON32.app;
