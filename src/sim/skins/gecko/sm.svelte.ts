// SeaMonkey is a suite: one program with a browser, mail, a page editor, an address book and IRC
// chat. This is what its windows share: which are open and in front, the mail folders, the address
// cards, the draft page, the chat. The component bar in the corner of every window switches them.
import { display } from "$lib/sim.svelte";
import { BROWSERS, EVENTS, field, nameOf, years } from "$lib/catalog";
import type { Gk } from "./gecko.svelte";
import { isWeb } from "./gecko.svelte";
import { letters, newLetter } from "../retro/mail";

export type Kind = "mail" | "compose" | "editor" | "book" | "chat";
export interface SWin { kind: Kind; x: number; y: number; w: number; h: number; z: number; max: boolean; min: boolean }
export interface Attach { title: string; url: string }
export interface Msg { id: string; from: string; addr: string; to?: string; subject: string; date: string; body: string; read?: boolean; star?: boolean; files?: Attach[] }
export type Folder = "inbox" | "drafts" | "sent" | "junk" | "trash" | "feed";
export interface Card { name: string; mail: string; book: "personal" | "collected" }
export interface Draft { to: string; subject: string; body: string; files: Attach[] }
export interface Line { who: string; text: string; kind?: "me" | "info" | "act" }
export interface Room { name: string; topic: string; users: string[]; lines: Line[] }

const SIZE: Record<Kind, [number, number, number, number]> = { mail: [70, 34, 980, 640], compose: [170, 70, 700, 560], editor: [110, 52, 860, 620], book: [220, 110, 660, 420], chat: [150, 88, 780, 500] };

export class Suite {
  readonly gk: Gk;
  wins = $state<SWin[]>([]);
  /** Stacking order of the browser window among the others. */
  navZ = $state(1);
  private top = 1;

  mail = $state<Record<Folder, Msg[]>>({ inbox: [], drafts: [], sent: [], junk: [], trash: [], feed: [] });
  draft = $state<Draft>({ to: "", subject: "", body: "", files: [] });
  cards = $state<Card[]>([]);
  page = $state("");
  nick = $state("guest");
  rooms = $state<Room[]>([]);
  room = $state(0);

  constructor(gk: Gk) {
    this.gk = gk;
    const sim = gk.sim, T = gk.t.bind(gk), year = sim.year;
    const feed = (EVENTS as [number, string, string][]).slice(-7).reverse().map(([y, ru, en], i): Msg => ({
      id: "f" + i, from: T("Ледовые ведомости", "The Ice Gazette"), addr: "editor@news.ice", subject: T(ru, en), date: String(y), read: i > 2,
      body: `${y}\n\n${T(ru, en)}\n\n${T("Кто от кого произошёл:", "Who descends from whom:")} http://wiki.ice/tree\n${T("Свежий номер:", "The fresh issue:")} http://news.ice/`,
    }));
    this.mail = sim.getState("sm.mail", null) ?? { inbox: letters(sim.lang, year), drafts: [], sent: [], junk: [], trash: [], feed };
    this.cards = sim.getState("sm.cards", null) ?? [
      { name: T("Пингвин", "Penguin"), mail: "penguin@penguin.ice", book: "personal" }, { name: T("Морж", "Walrus"), mail: "walrus@floe7.ice", book: "personal" },
      { name: T("Ледовые ведомости", "The Ice Gazette"), mail: "editor@news.ice", book: "collected" },
    ];
    this.page = sim.getState("sm.page", `<h1>${T("Моя страница", "My page")}</h1><p>${T("Добро пожаловать на мою льдину!", "Welcome to my floe!")}</p>`);
    this.nick = sim.getState("sm.nick", "guest");
  }

  // ---------- windows ----------
  win(kind: Kind) { return this.wins.find((w) => w.kind === kind); }
  open(kind: Kind) {
    const w = this.win(kind);
    if (w) { w.min = false; this.raise(w); } else {
      const [x, y, ww, h] = SIZE[kind];
      this.wins.push({ kind, x, y, w: ww, h, z: ++this.top, max: false, min: false });
    }
    if (kind === "chat" && !this.rooms.length) this.connect();
    this.gk.menu = null; this.gk.panel = null;
  }
  raise(w: SWin) { if (w.z !== this.top) w.z = ++this.top; }
  navigator() { if (this.navZ !== this.top) this.navZ = ++this.top; this.gk.menu = null; this.gk.panel = null; }
  close(kind: Kind) { this.wins = this.wins.filter((w) => w.kind !== kind); }
  front(kind: Kind) { const w = this.win(kind); return !!w && !w.min && w.z === Math.max(this.navZ, ...this.wins.filter((x) => !x.min).map((x) => x.z)); }
  /** A link from a letter, a page or the chat opens in the browser window. */
  visit(url: string) { this.navigator(); this.gk.sim.go(url); }

  // ---------- mail ----------
  save() { this.gk.sim.setState("sm.mail", $state.snapshot(this.mail)); }
  get unread() { return this.mail.inbox.filter((m) => !m.read).length; }
  today() { const d = new Date(); d.setFullYear(this.gk.sim.year); return d.toLocaleDateString(this.gk.lang === "ru" ? "ru-RU" : "en-US", { day: "numeric", month: "numeric", year: "numeric" }); }
  /** "Get Msgs": the second issue of the Gazette comes once; after that the server is empty. */
  getMail(): number {
    if (Object.values(this.mail).some((f) => f.some((m) => m.id === "gazette"))) return 0;
    this.mail.inbox.unshift(newLetter(this.gk.lang, this.gk.sim.year));
    this.save();
    return 1;
  }
  move(from: Folder, id: string, to: Folder) {
    const i = this.mail[from].findIndex((m) => m.id === id);
    if (i < 0) return;
    const [m] = this.mail[from].splice(i, 1);
    if (!(from === "trash" && to === "trash")) this.mail[to].unshift(m);
    this.save();
  }
  compose(d: Partial<Draft> = {}) { this.draft = { to: "", subject: "", body: "", files: [], ...d }; this.open("compose"); }
  attachPage() {
    const sim = this.gk.sim;
    if (isWeb(sim.url) && !this.draft.files.some((f) => f.url === sim.url)) this.draft.files.push({ title: sim.tab.title || sim.url, url: sim.url });
  }
  private outgoing(id: string): Msg {
    const d = $state.snapshot(this.draft);
    return { id: id + Date.now(), from: this.gk.t("Вы", "You"), addr: "you@floe.ice", to: d.to.trim(), subject: d.subject || this.gk.t("(без темы)", "(no subject)"), date: this.today(), body: d.body, files: d.files, read: true };
  }
  saveDraft() { this.mail.drafts.unshift(this.outgoing("d")); this.save(); }
  send() {
    const m = this.outgoing("s"), to = m.to!;
    this.mail.sent.unshift(m); this.save();
    this.close("compose");
    if (!this.cards.some((c) => c.mail === to)) { this.cards.push({ name: to.split("@")[0], mail: to, book: "collected" }); this.saveCards(); }
    const friend = this.cards.find((c) => c.mail === to && (to.startsWith("penguin@") || to.startsWith("walrus@")));
    if (!friend) return;
    this.gk.sim.later(() => {
      this.mail.inbox.unshift({ id: "r" + Date.now(), from: friend.name, addr: to, subject: "Re: " + m.subject, date: this.today(),
        body: `${m.body.split("\n").map((l) => "> " + l).join("\n")}\n\n${this.gk.t("Получил! Отвечу как следует, когда лёд снова встанет.", "Got it! A proper answer follows when the ice settles.")}\n\n-- \n${friend.name}` });
      this.save();
      this.gk.say(this.gk.t(`Новое письмо: ${friend.name}`, `New message from ${friend.name}`));
    }, 5000);
  }
  saveCards() { this.gk.sim.setState("sm.cards", $state.snapshot(this.cards)); }
  savePage() { this.gk.sim.setState("sm.page", this.page); }
  editPage() { const p = this.gk.sim.page; if (p) { this.page = clean(p.html); this.savePage(); } this.open("editor"); }

  // ---------- chat ----------
  private line(r: Room, l: Line) { r.lines.push(l); if (r.lines.length > 200) r.lines.shift(); }
  connect() {
    const T = this.gk.t.bind(this.gk);
    this.rooms = [{ name: "icenet", topic: "irc.ice", users: [], lines: [
      { who: "", text: T("Подключение к irc.ice...", "Connecting to irc.ice..."), kind: "info" },
      { who: "", text: T(`Добро пожаловать в сеть icenet, ${this.nick}.`, `Welcome to icenet, ${this.nick}.`), kind: "info" },
      { who: "", text: T("Команды: /help", "Commands: /help"), kind: "info" },
    ] }];
    this.join("#iceberg");
  }
  join(name: string) {
    const T = this.gk.t.bind(this.gk), n = name.startsWith("#") ? name.toLowerCase() : "#" + name.toLowerCase();
    const i = this.rooms.findIndex((r) => r.name === n);
    if (i >= 0) { this.room = i; return; }
    const main = n === "#iceberg";
    this.rooms.push({ name: n, topic: main ? T("Браузеры всех глубин. Назовите любой, icebot расскажет.", "Browsers of every depth. Name one and icebot will tell you about it.") : T("Тут пока тихо", "Nothing here yet"),
      users: main ? ["@icebot", "penguin", "seal", "walrus", this.nick] : ["@" + this.nick],
      lines: [{ who: "", text: T(`Вы вошли в ${n}`, `You have joined ${n}`), kind: "info" }, ...(main ? [
        { who: "seal", text: T("а я всё равно сижу в lynx", "I still use lynx though") },
        { who: "penguin", text: T("seal, а картинки?", "seal, what about pictures?") },
        { who: "seal", text: T("картинки это баловство", "pictures are a fad") },
      ] : [])] });
    this.room = this.rooms.length - 1;
  }
  say(text: string) {
    const T = this.gk.t.bind(this.gk), r = this.rooms[this.room], s = text.trim();
    if (!s || !r) return;
    const info = (t: string) => this.line(r, { who: "", text: t, kind: "info" });
    if (s.startsWith("/")) {
      const [cmd, ...rest] = s.slice(1).split(/\s+/), arg = rest.join(" ");
      if (cmd === "join" && arg) this.join(rest[0]);
      else if (cmd === "part" || cmd === "leave") this.part(this.room);
      else if (cmd === "nick" && arg) {
        const was = this.nick; this.nick = rest[0].replace(/[^\p{L}\p{N}_-]/gu, "").slice(0, 16) || was;
        for (const x of this.rooms) x.users = x.users.map((u) => (u === was ? this.nick : u === "@" + was ? "@" + this.nick : u));
        this.gk.sim.setState("sm.nick", this.nick); info(T(`Теперь вы ${this.nick}`, `You are now known as ${this.nick}`));
      } else if (cmd === "me" && arg) this.line(r, { who: this.nick, text: arg, kind: "act" });
      else if (cmd === "clear") r.lines = [];
      else if (cmd === "quit") { this.close("chat"); this.rooms = []; this.room = 0; }
      else info(T("/join #канал, /part, /nick имя, /me действие, /clear, /quit", "/join #channel, /part, /nick name, /me action, /clear, /quit"));
      return;
    }
    if (!r.name.startsWith("#")) { info(T("Это вкладка сервера. Зайдите в канал: /join #iceberg", "This is the server tab. Join a channel first: /join #iceberg")); return; }
    this.line(r, { who: this.nick, text: s, kind: "me" });
    if (r.name !== "#iceberg") return;
    const low = s.toLowerCase(), lang = this.gk.lang;
    const words = low.split(/[^\p{L}\p{N}]+/u);
    const b = BROWSERS.filter((x) => words.includes(x.id) || low.includes(nameOf(x, lang).toLowerCase()) || low.includes(nameOf(x, "en").toLowerCase())).sort((a, c) => nameOf(c, "en").length - nameOf(a, "en").length)[0];
    this.gk.sim.later(() => {
      if (b) this.line(r, { who: "icebot", text: `${nameOf(b, lang)}: ${years(b)}, ${field(b, "by", lang)}. ${b[lang].h} http://wiki.ice/${b.id}` });
      else this.line(r, { who: /\?\s*$/.test(s) ? "walrus" : "penguin", text: /\?\s*$/.test(s) ? T("спроси у icebot, он помнит все браузеры", "ask icebot, it remembers every browser") : T("о, новенький! какой у тебя был первый браузер?", "oh, someone new! what was your first browser?") });
    }, 900);
  }
  part(i: number) {
    if (i <= 0) return;
    this.rooms.splice(i, 1);
    this.room = Math.min(this.room, this.rooms.length - 1);
  }
}

// ---------- pages in Composer ----------
const TAGS = new Set("h1 h2 h3 h4 h5 h6 p br hr b strong i em u s a ul ol li dl dt dd table thead tbody tr td th img blockquote pre code font center div span small big sub sup address".split(" "));
const ATTRS = new Set("href src alt align bgcolor border color size face width height colspan rowspan".split(" "));
const DROP = new Set("script style iframe object embed svg math template noscript form input button select textarea title".split(" "));
/** Keeps plain formatting only: whatever the visitor pastes into the source tab, nothing in it can run. */
export function clean(html: string): string {
  const doc = new DOMParser().parseFromString(html, "text/html");
  const walk = (el: Element) => {
    for (const c of [...el.children]) {
      const tag = c.localName;
      if (DROP.has(tag)) { c.remove(); continue; }
      walk(c);
      if (!TAGS.has(tag)) { c.replaceWith(...c.childNodes); continue; }
      for (const a of [...c.attributes]) {
        const v = a.value.replace(/[\u0000-\u0020]/g, "").toLowerCase();
        const ok = ATTRS.has(a.name) && (a.name === "src" ? v.startsWith("data:image/") : a.name !== "href" || !/^[a-z][a-z0-9+.-]*:/.test(v) || /^(https?|mailto):/.test(v));
        if (!ok) c.removeAttribute(a.name);
      }
    }
  };
  walk(doc.body);
  return doc.body.innerHTML.trim();
}
/** The address a link in a letter or a page leads to, if it is on the .ice web. */
export const iceLink = (href: string) => { const u = href.replace(/^https?:\/\//i, ""); return /^[a-z0-9-]+\.ice(\/|$)/i.test(u) ? u : null; };
export const shown = (url: string) => display(url, false);
