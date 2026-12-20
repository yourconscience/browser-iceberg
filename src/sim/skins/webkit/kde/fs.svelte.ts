// The small disk of the KDE 3.5 computer. Konqueror, Konsole, KWrite and the desktop share it:
// a file saved in KWrite shows up in Konqueror, a page saved in Konqueror lands in Downloads,
// deleted files wait in the trash. The home folder and the trash are kept between visits.
import type { Sim } from "$lib/sim.svelte";

export type FType = "dir" | "text" | "image" | "audio" | "link" | "bin";
export interface FNode {
  name: string;
  type: FType;
  /** Days before today the file was last changed. */
  age: number;
  text?: string;
  /** link: the page it opens. */
  url?: string;
  /** image: which drawing to show. audio: which sound to play. */
  art?: string;
  size?: number;
  root?: boolean;
  kids?: FNode[];
}

export const HOME = "/home/penguin";
const d = (name: string, kids: FNode[] = [], age = 3, root = false): FNode => ({ name, type: "dir", kids, age, root });
const t = (name: string, text: string, age = 5, root = false): FNode => ({ name, type: "text", text, age, root });

function homeDir(L: (ru: string, en: string) => string): FNode {
  return d("penguin", [
    d("Desktop", [
      { name: L("Льдина.desktop", "The Floe.desktop"), type: "link", url: "home.ice/", age: 40 },
      { name: L("Энциклопедия.desktop", "Encyclopedia.desktop"), type: "link", url: "wiki.ice/", age: 40 },
    ], 1),
    d(L("Документы", "Documents"), [
      t(L("письмо моржу.txt", "letter to walrus.txt"), L(
        "Дорогой Морж!\n\nСпасибо, что зашёл на мою страничку. Я наконец поставил KDE 3.5, и теперь у меня один\nбраузер и для файлов, и для интернета. Попробуй набрать в адресной строке man:ls.\n\nПриплывай на льдину.\nПингвин\n",
        "Dear Walrus,\n\nThank you for visiting my page. I finally installed KDE 3.5, and now one program shows both\nmy files and the internet. Try typing man:ls in the location bar.\n\nDrop by the floe.\nPenguin\n"), 2),
      t("khtml.txt", L(
        "Что я знаю про KHTML\n====================\n\n* Движок браузера Konqueror.\n* Konqueror появился в KDE 2.0, в октябре 2000 года.\n* В 2001 году Apple взяла KHTML и KJS за основу WebKit.\n* Поначалу исправления Apple приходили огромными патчами без истории.\n",
        "What I know about KHTML\n=======================\n\n* The engine of the Konqueror browser.\n* Konqueror arrived with KDE 2.0 in October 2000.\n* In 2001 Apple took KHTML and KJS as the base for WebKit.\n* At first Apple's changes came back as huge patches with no history.\n"), 12),
      t(L("список покупок.txt", "shopping list.txt"), L("- сельдь, 2 кг\n- лёд (своего хватает, вычеркнуть)\n- модем на 56к\n- дискеты\n", "- herring, 2 kg\n- ice (have enough, cross out)\n- 56k modem\n- floppy disks\n"), 1),
    ], 1),
    d(L("Картинки", "Pictures"), [
      { name: L("айсберг.png", "iceberg.png"), type: "image", art: "berg", size: 48213, age: 20 },
      { name: L("автопортрет.png", "self portrait.png"), type: "image", art: "penguin", size: 31770, age: 33 },
      { name: L("закат.png", "sunset.png"), type: "image", art: "sunset", size: 52904, age: 8 },
      { name: L("карта льдины.png", "floe map.png"), type: "image", art: "map", size: 18004, age: 60 },
    ], 8),
    d(L("Музыка", "Music"), [
      { name: L("модем в ре миноре.ogg", "modem in d minor.ogg"), type: "audio", art: "modem", size: 182044, age: 90 },
      { name: L("треск льда.ogg", "cracking ice.ogg"), type: "audio", art: "whoosh", size: 40110, age: 71 },
      { name: L("колокол маяка.ogg", "lighthouse bell.ogg"), type: "audio", art: "chime", size: 61250, age: 64 },
    ], 64),
    d(L("Загрузки", "Downloads"), [], 1),
    d("public_html", [
      { name: "index.html", type: "link", url: "penguin.ice/", age: 15 },
      { name: "links.html", type: "link", url: "wiki.ice/tree", age: 15 },
      t("TODO", L("1. Добавить счётчик\n2. Починить гостевую книгу\n3. Убрать <blink>? Нет, оставить.\n", "1. Add a counter\n2. Fix the guestbook\n3. Remove <blink>? No, keep it.\n"), 15),
    ], 15),
    d(".kde", [d("share", [d("config", [t("konquerorrc", "[FMSettings]\nHomeURL=~\nShowDeleteCommand=false\n\n[HTML Settings]\nAutoLoadImages=true\nUnderlineLinks=true\n\n[Java/JavaScript Settings]\nEnableJavaScript=true\n", 4)])])], 4),
    t(".bashrc", "alias ll='ls -l'\nexport EDITOR=kwrite\nexport PS1='\\u@\\h:\\w> '\n", 120),
  ], 1);
}

const rootDir = (home: FNode): FNode => d("", [
  d("bin", ["bash", "cat", "date", "echo", "ls", "mkdir", "ping", "rm"].map((n): FNode => ({ name: n, type: "bin", age: 200, root: true, size: 20000 + n.length * 9173 })), 200, true),
  d("etc", [
    t("fstab", "/dev/hda1  /             ext3     defaults        1 1\n/dev/hda2  swap          swap     defaults        0 0\n/dev/cdrom /media/cdrom  iso9660  ro,noauto,user  0 0\n/dev/fd0   /media/floppy auto     noauto,user     0 0\n", 200, true),
    t("hostname", "floe\n", 200, true),
    t("motd", "Welcome to the floe. Mind the cracks.\n", 200, true),
    t("resolv.conf", "search ice\nnameserver 192.168.7.1\n", 90, true),
  ], 90, true),
  d("home", [home], 1, true),
  d("media", [d("cdrom", [t("README", "KDE 3.5 live CD\n", 220, true)], 220, true), d("floppy", [], 300, true)], 220, true),
  d("tmp", [], 0),
  d("usr", [
    d("bin", ["kcalc", "kfmclient", "konqueror", "konsole", "kwrite", "man"].map((n): FNode => ({ name: n, type: "bin", age: 190, root: true, size: 48000 + n.length * 7919 })), 190, true),
    d("share", [d("wallpapers", [{ name: "kde35.png", type: "image", art: "sunset", size: 220144, age: 190, root: true }], 190, true), d("doc", [], 190, true)], 190, true),
  ], 190, true),
  d("var", [d("log", [t("messages", "floe kernel: eth0: link up, 100Mbps, full-duplex\nfloe kdm[2301]: session opened for user penguin\nfloe kernel: cdrom: open failed\n", 0, true)], 0, true)], 0, true),
], 200, true);

export interface Trashed { node: FNode; from: string }

/** One disk per simulation, shared by the desktop and the skin. */
export class KdeFs {
  root = $state<FNode>(d(""));
  trash = $state<Trashed[]>([]);
  clip = $state<{ path: string; cut: boolean } | null>(null);
  private sim: Sim;
  constructor(sim: Sim) {
    this.sim = sim;
    const L = (ru: string, en: string) => sim.t(ru, en);
    const saved = sim.getState<{ lang: string; home: FNode; trash: Trashed[] } | null>("disk", null);
    const ok = saved && saved.lang === sim.lang;
    this.root = rootDir(ok ? saved.home : homeDir(L));
    this.trash = ok ? saved.trash : [];
  }
  save() {
    const home = this.get(HOME);
    if (home) this.sim.setState("disk", { lang: this.sim.lang, home: $state.snapshot(home), trash: $state.snapshot(this.trash) });
  }
  norm(path: string, cwd = HOME): string {
    let p = path.trim().replace(/^file:\/*/i, "/");
    if (p === "~" || p.startsWith("~/")) p = HOME + p.slice(1);
    if (!p.startsWith("/")) p = cwd.replace(/\/$/, "") + "/" + p;
    const out: string[] = [];
    for (const s of p.split("/")) { if (!s || s === ".") continue; if (s === "..") out.pop(); else out.push(s); }
    return "/" + out.join("/");
  }
  /** Finds a node; names match without case, as addresses in the simulation are lower-cased. */
  get(path: string): FNode | null {
    let n: FNode = this.root;
    for (const s of this.norm(path, "/").split("/").filter(Boolean)) {
      const k: FNode | undefined = n.kids?.find((x) => x.name === s) ?? n.kids?.find((x) => x.name.toLowerCase() === s.toLowerCase());
      if (!k) return null;
      n = k;
    }
    return n;
  }
  /** The path as the disk spells it. */
  real(path: string): string {
    let n: FNode = this.root;
    const out: string[] = [];
    for (const s of this.norm(path, "/").split("/").filter(Boolean)) {
      const k: FNode | undefined = n.kids?.find((x) => x.name === s) ?? n.kids?.find((x) => x.name.toLowerCase() === s.toLowerCase());
      out.push(k?.name ?? s);
      if (k) n = k;
    }
    return "/" + out.join("/");
  }
  parent(path: string) { const p = this.norm(path, "/"); return p.slice(0, p.lastIndexOf("/")) || "/"; }
  join(dir: string, name: string) { return (dir === "/" ? "" : dir) + "/" + name; }
  list(path: string, hidden = false): FNode[] {
    const n = this.get(path);
    return [...(n?.kids ?? [])].filter((k) => hidden || !k.name.startsWith(".")).sort((a, b) => +(b.type === "dir") - +(a.type === "dir") || a.name.localeCompare(b.name));
  }
  writable(path: string) { const n = this.get(path); return !!n && !n.root; }
  free(dir: FNode, name: string) {
    if (!dir.kids!.some((k) => k.name === name)) return name;
    const dot = name.lastIndexOf("."), a = dot > 0 ? name.slice(0, dot) : name, e = dot > 0 ? name.slice(dot) : "";
    for (let i = 2; ; i++) if (!dir.kids!.some((k) => k.name === `${a} ${i}${e}`)) return `${a} ${i}${e}`;
  }
  add(dirPath: string, node: FNode): string | null {
    const dir = this.get(dirPath);
    if (!dir || dir.type !== "dir" || dir.root) return null;
    dir.kids ??= [];
    node.name = this.free(dir, node.name.replace(/\//g, "_"));
    dir.kids.push(node);
    dir.age = 0;
    this.save();
    return node.name;
  }
  mkdir(dirPath: string, name: string) { return this.add(dirPath, { name, type: "dir", kids: [], age: 0 }); }
  write(path: string, text: string): boolean {
    const n = this.get(path);
    if (n) { if (n.root || n.type !== "text") return false; n.text = text; n.age = 0; this.save(); return true; }
    return !!this.add(this.parent(path), { name: path.split("/").pop()!, type: "text", text, age: 0 });
  }
  rename(path: string, name: string): boolean {
    const n = this.get(path);
    if (!n || n.root || !name.trim()) return false;
    n.name = name.trim().replace(/\//g, "_");
    n.age = 0;
    this.save();
    return true;
  }
  remove(path: string): boolean {
    const n = this.get(path), dir = this.get(this.parent(path));
    if (!n || n.root || !dir || path === HOME) return false;
    dir.kids = dir.kids!.filter((k) => k !== n);
    this.trash = [...this.trash, { node: n, from: this.parent(path) }];
    this.save();
    return true;
  }
  restore(i: number) {
    const x = this.trash[i];
    if (!x) return;
    this.trash = this.trash.filter((_, k) => k !== i);
    if (!this.add(x.from, x.node)) this.add(HOME, x.node);
    this.save();
  }
  empty() { this.trash = []; this.save(); }
  paste(dirPath: string): boolean {
    const c = this.clip, src = c && this.get(c.path);
    if (!c || !src || !this.writable(dirPath)) return false;
    if (c.cut && (dirPath + "/").startsWith(c.path + "/")) return false;
    const copy = JSON.parse(JSON.stringify($state.snapshot(src))) as FNode;
    const strip = (n: FNode) => { n.root = false; n.kids?.forEach(strip); };
    strip(copy);
    if (c.cut && !src.root) { const p = this.get(this.parent(c.path))!; p.kids = p.kids!.filter((k) => k !== src); this.clip = null; }
    return !!this.add(dirPath, copy);
  }
}

const byLang = new WeakMap<Sim, KdeFs>();
/** The disk of this simulation. Split views run their own Sim, so they pass the main one. */
export function diskOf(sim: Sim): KdeFs {
  let f = byLang.get(sim);
  if (!f) byLang.set(sim, (f = new KdeFs(sim)));
  return f;
}

export const sizeOf = (n: FNode) => n.size ?? (n.type === "dir" ? 4096 : new TextEncoder().encode(n.text ?? "").length || (n.type === "link" ? 214 : 0));
export function humanSize(n: number, L: (ru: string, en: string) => string) {
  if (n < 1024) return `${n} ${L("Б", "B")}`;
  return `${(n / 1024).toFixed(1).replace(".", L(",", "."))} ${L("КБ", "KB")}`;
}
export function dateOf(n: FNode, year: number) {
  const x = new Date();
  const dd = new Date(year, x.getMonth(), x.getDate() - n.age, 9 + (n.name.length % 11), (n.name.length * 7) % 60);
  const p = (v: number) => String(v).padStart(2, "0");
  return `${dd.getFullYear()}-${p(dd.getMonth() + 1)}-${p(dd.getDate())} ${p(dd.getHours())}:${p(dd.getMinutes())}`;
}
export const iconOf = (n: FNode, path = "") => n.type === "dir" ? (path === HOME ? "folder-home" : /^(desktop)$/i.test(n.name) ? "desktop" : n.name === "Картинки" || n.name === "Pictures" ? "folder-image" : n.name === "Музыка" || n.name === "Music" ? "folder-sound" : n.root ? "folder-red" : "folder")
  : n.type === "link" ? "html" : n.type === "bin" ? "exec" : n.type;
export const perms = (n: FNode) => n.type === "dir" ? "rwxr-xr-x" : n.type === "bin" ? "rwxr-xr-x" : "rw-r--r--";
export function kindOf(n: FNode, L: (ru: string, en: string) => string) {
  return { dir: L("Папка", "Folder"), text: L("Простой текст", "Plain Text"), image: L("Изображение PNG", "PNG Image"), audio: L("Аудио Ogg Vorbis", "Ogg Vorbis Audio"), link: L("Страница HTML", "HTML File"), bin: L("Исполняемый файл", "Executable") }[n.type];
}

/** The drawings behind the picture files. */
export const ART: Record<string, string> = {
  berg: `<rect width="320" height="200" fill="#bfe3f4"/><rect y="118" width="320" height="82" fill="#1f5f8b"/><path d="M70 118L128 34l30 34 26-22 62 72z" fill="#fff"/><path d="M158 68l26-22 22 72h-40z" fill="#d3e9f4"/><path d="M70 118h176l-30 52-96 10z" fill="#7fbfdd" opacity=".75"/><path d="M0 134q40-8 80 0t80 0 80 0 80 0" stroke="#5fa3c8" fill="none" stroke-width="2"/>`,
  penguin: `<rect width="320" height="200" fill="#e8eef2"/><ellipse cx="160" cy="184" rx="90" ry="10" fill="#c9d6de"/><ellipse cx="160" cy="122" rx="48" ry="62" fill="#1a2029"/><ellipse cx="160" cy="134" rx="32" ry="46" fill="#fff"/><circle cx="160" cy="58" r="32" fill="#1a2029"/><circle cx="148" cy="52" r="8" fill="#fff"/><circle cx="172" cy="52" r="8" fill="#fff"/><circle cx="150" cy="53" r="3.4"/><circle cx="170" cy="53" r="3.4"/><path d="M149 66h22l-11 13z" fill="#f29a1f"/><path d="M112 100q-22 30-12 56l16-24zM208 100q22 30 12 56l-16-24z" fill="#1a2029"/><ellipse cx="140" cy="184" rx="17" ry="7" fill="#f29a1f"/><ellipse cx="180" cy="184" rx="17" ry="7" fill="#f29a1f"/>`,
  sunset: `<rect width="320" height="200" fill="#3b2a5c"/><rect y="40" width="320" height="50" fill="#8a3f6b"/><rect y="78" width="320" height="30" fill="#e0724f"/><rect y="100" width="320" height="22" fill="#f6b45e"/><circle cx="214" cy="112" r="24" fill="#ffe9a8"/><rect y="120" width="320" height="80" fill="#26304f"/><path d="M186 132h56M194 142h40M200 152h28M206 162h16" stroke="#f6b45e" stroke-width="4"/><path d="M30 120l34-30 22 14 18-20 40 36z" fill="#54618c"/>`,
  map: `<rect width="320" height="200" fill="#eaf4f9"/><path d="M50 96q10-60 90-58t128 34q20 60-60 88T70 152q-26-20-20-56z" fill="#fff" stroke="#3f7ea3" stroke-width="3"/><path d="M92 122q40-30 70-10t74-18" fill="none" stroke="#c0392b" stroke-width="3" stroke-dasharray="7 6"/><circle cx="92" cy="122" r="6" fill="#2d6d9a"/><path d="M230 88l12 12M242 88l-12 12" stroke="#c0392b" stroke-width="4"/><path d="M130 72l10-16 10 16z" fill="#9cc7dd" stroke="#3f7ea3"/><g transform="translate(284 34)" stroke="#3f7ea3" fill="none" stroke-width="2"><circle r="15"/><path d="M0-20V20M-20 0H20"/></g>`,
};

/** man: pages, written for this site. */
export const MAN: Record<string, { ru: [string, string][]; en: [string, string][]; brief: [string, string] }> = {
  ls: {
    brief: ["вывести содержимое каталога", "list directory contents"],
    ru: [["ИМЯ", "ls: вывести содержимое каталога"], ["СИНТАКСИС", "ls [-l] [КАТАЛОГ]"], ["ОПИСАНИЕ", "Печатает имена файлов каталога (по умолчанию текущего) по алфавиту. Скрытые файлы, имена которых начинаются с точки, не показываются."], ["ПАРАМЕТРЫ", "-l   подробный вид: права, размер, дата\n-a   показать и скрытые файлы"], ["ПОСМОТРИТЕ ТАКЖЕ", "cat(1), konqueror(1)"]],
    en: [["NAME", "ls: list directory contents"], ["SYNOPSIS", "ls [-l] [DIRECTORY]"], ["DESCRIPTION", "Lists the names of files in a directory (the current one by default) in alphabetical order. Files whose names start with a dot are hidden."], ["OPTIONS", "-l   long format: permissions, size, date\n-a   show hidden files too"], ["SEE ALSO", "cat(1), konqueror(1)"]],
  },
  cat: {
    brief: ["показать файл", "print a file"],
    ru: [["ИМЯ", "cat: вывести файл на экран"], ["СИНТАКСИС", "cat ФАЙЛ"], ["ОПИСАНИЕ", "Печатает текст файла в терминал. К котам отношения не имеет."], ["ПОСМОТРИТЕ ТАКЖЕ", "ls(1)"]],
    en: [["NAME", "cat: print a file on the screen"], ["SYNOPSIS", "cat FILE"], ["DESCRIPTION", "Writes the text of a file to the terminal. Not related to cats."], ["SEE ALSO", "ls(1)"]],
  },
  konqueror: {
    brief: ["браузер и файловый менеджер KDE", "KDE web browser and file manager"],
    ru: [["ИМЯ", "konqueror: веб-браузер, файловый менеджер и просмотрщик"], ["СИНТАКСИС", "konqueror [АДРЕС]"], ["ОПИСАНИЕ", "Открывает адреса разных видов:\n\nhttp://home.ice/   страницы сети\nfile:/home         папки и файлы\nman:ls             справочные страницы\ntrash:/            корзина\nmedia:/            диски\nsettings:/         модули настройки\nfish://floe        файлы другого компьютера по SSH"], ["КЛАВИШИ", "Ctrl+T вкладка, Ctrl+L адрес, F5 обновить, Alt+Up на уровень выше, F9 боковая панель"]],
    en: [["NAME", "konqueror: web browser, file manager and viewer"], ["SYNOPSIS", "konqueror [URL]"], ["DESCRIPTION", "Opens many kinds of locations:\n\nhttp://home.ice/   web pages\nfile:/home         folders and files\nman:ls             manual pages\ntrash:/            the trash\nmedia:/            disks\nsettings:/         configuration modules\nfish://floe        files on another computer over SSH"], ["KEYS", "Ctrl+T tab, Ctrl+L location, F5 reload, Alt+Up one level up, F9 navigation panel"]],
  },
  man: {
    brief: ["показать справочную страницу", "show a manual page"],
    ru: [["ИМЯ", "man: показать справочную страницу"], ["СИНТАКСИС", "man ИМЯ"], ["ОПИСАНИЕ", "В Konqueror то же самое открывает адрес man:имя."], ["ПОСМОТРИТЕ ТАКЖЕ", "konqueror(1)"]],
    en: [["NAME", "man: show a manual page"], ["SYNOPSIS", "man NAME"], ["DESCRIPTION", "In Konqueror the address man:name opens the same page."], ["SEE ALSO", "konqueror(1)"]],
  },
};
