// What the chat browsers (Dia, Comet, Atlas, Opera Neon) share below the surface: chat threads
// that live at about:chat/<id>, the pages of the browser itself at about:<name>, saved pages, tab
// groups, the agent wired to the window, menus, toasts and shortcuts. Skins only draw it.
import { untrack } from "svelte";
import type { Sim, Tab } from "$lib/sim.svelte";
import { display, normalize } from "$lib/sim.svelte";
import { prefs } from "$lib/prefs.svelte";
import { savePage } from "$sim/parts/menus";
import { MacWin } from "$sim/skins/webkit/wk.svelte";
import type { AItem } from "../arc/ArcMenu.svelte";
import { Agent, type Run } from "./agent.svelte";
import { answerIndex, respond, docsOfTabs, searchIx, namesIn, intents, type Op, type Answer, type Doc, type Cite } from "./brain";
import { msg, copyText, pageEl, showCite, download, plain, type Msg } from "./util";

export const urlOf = (t: Tab | undefined) => t?.h[t.i] ?? "";
export const isSite = (u: string) => !!u && u !== "newtab" && !u.startsWith("about:") && !u.startsWith("view-source:");
export const hostOf = (u: string) => u.replace(/^view-source:/, "").split(/[/?]/)[0];
/** about:chat/12 -> "chat", about:settings -> "settings", a page -> "". */
export const inner = (u: string) => (u.startsWith("about:") ? u.slice(6).split("/")[0] : "");
const CHAT = "about:chat/";

export class Thread {
  id: string;
  title = $state("");
  at = $state(0);
  msgs = $state<Msg[]>([]);
  busy = $state(false);
  constructor(id: string, title: string, at = Date.now(), msgs: Msg[] = []) { this.id = id; this.title = title; this.at = at; this.msgs = msgs; }
  get url() { return CHAT + this.id; }
}
export interface AskOpts {
  docs?: Doc[]; ops?: Op[]; skill?: string; deep?: boolean;
  /** Shown in the bubble instead of the question (a skill run has no typed text). */
  show?: string;
  /** Names of the tabs the question was sent with. */
  ctx?: string[];
}
export interface Saved { url: string; title: string; at: number; file: string }
export interface Group { id: string; name: string; color: string; fold: boolean }
export interface Row { group?: string; icon?: string; url?: string; title: string; sub?: string; hint?: string; run: () => void }
export interface Ext { id: string; icon: string; name: string; text: string; on: boolean }

export const GROUP_COLORS = ["#4b7bec", "#e0567a", "#e08a2e", "#2f9e6e", "#8a63d2", "#7a8190"];
const pause = (ms: number) => new Promise((r) => setTimeout(r, prefs.reducedMotion ? 0 : ms));

/** Does this message ask to do something in the browser rather than to answer? */
export const isGoal = (q: string) => /^\s*(please |пожалуйста,? )?(take control|open|go to|find( me)? the|sign|close (all|other|the other)|collect|click|fill|do it|возьми управление|открой|перейди|зайди|найди|распиш|закрой|собери|нажми|заполни)/i.test(q);

export class AiBase {
  win = new MacWin();
  agent: Agent;
  threads = $state<Thread[]>([]);
  saved = $state<Saved[]>([]);
  groups = $state<Group[]>([]);
  inGroup = $state<Record<number, string>>({});
  toast = $state("");
  finding = $state(false);
  menu = $state<{ x: number; y: number; items: AItem[] } | null>(null);
  root = $state<HTMLElement>();
  exts = $state<Record<string, boolean>>({});
  /** Hosts the assistant may not read or touch. */
  blocked = $state<string[]>([]);
  /** What the agent did, newest last. */
  log = $state<{ at: number; goal: string; steps: string[]; state: string }[]>([]);
  private toastT: ReturnType<typeof setTimeout> | undefined;

  constructor(public sim: Sim, o: { newTab?: (u: string) => void; mine?: (id: number) => boolean } = {}) {
    this.threads = sim.getState<{ id: string; title: string; at: number; msgs: Msg[] }[]>("threads", []).map((t) => new Thread(t.id, t.title, t.at, t.msgs.map((m) => msg(m))));
    this.saved = sim.getState("saved", []);
    this.exts = sim.getState("exts", {});
    this.blocked = sim.getState("blocked", []);
    this.log = sim.getState("alog", []);
    this.agent = new Agent(sim, {
      root: () => this.root ?? null,
      page: () => pageEl(this.root),
      omni: () => this.root?.querySelector<HTMLInputElement>(".aio input") ?? null,
      tabEl: (id) => this.root?.querySelector<HTMLElement>(`[data-tab="${id}"]`) ?? null,
      newTab: o.newTab,
      mine: o.mine,
      allow: (u) => !this.blocked.includes(hostOf(u)),
    });
    // A page that was still loading when another tab took over never finishes: load it again.
    $effect(() => {
      const t = sim.tab;
      if (!t) return;
      const id = t.id;
      const h = setTimeout(() => { if (sim.tab?.id === id && !sim.tab.page && sim.url) sim.load(); }, 900);
      return () => clearTimeout(h);
    });
    $effect(() => sim.setState("saved", $state.snapshot(this.saved)));
    $effect(() => sim.setState("exts", $state.snapshot(this.exts)));
    $effect(() => sim.setState("blocked", $state.snapshot(this.blocked)));
  }
  t = (ru: string, en: string) => this.sim.t(ru, en);

  say(s: string) {
    clearTimeout(this.toastT);
    const show = () => { this.toast = s; this.toastT = setTimeout(() => (this.toast = ""), 2000); };
    // The same message twice in a row blinks, so a repeated action still answers.
    if (this.toast === s) { this.toast = ""; this.toastT = setTimeout(show, 60); } else show();
  }

  // ---------- threads ----------
  thread(id: string) { return this.threads.find((t) => t.id === id); }
  get openThread() { const u = this.sim.url; return u.startsWith(CHAT) ? this.thread(u.slice(CHAT.length)) : undefined; }
  start(title: string): Thread {
    const n = Math.max(0, ...this.threads.map((t) => +t.id || 0)) + 1;
    this.threads = [...this.threads, new Thread(String(n), title)].slice(-30);
    return this.threads[this.threads.length - 1];
  }
  drop(th: Thread) {
    this.threads = this.threads.filter((t) => t !== th);
    this.keep();
    const i = this.sim.tabs.findIndex((t) => urlOf(t) === th.url);
    if (i >= 0) { if (i === this.sim.ti) this.sim.go("newtab"); else this.sim.closeTab(i); }
  }
  keep() {
    this.sim.setState("threads", this.threads.filter((t) => t.msgs.length).map((t) => ({ id: t.id, title: t.title, at: t.at, msgs: t.msgs.filter((m) => !m.wait).map((m) => {
      const { run, offer: _o, ...rest } = m;
      return $state.snapshot(run ? { ...rest, text: run.result, a: run.answer ?? undefined } : rest);
    }) })));
  }
  /** Answer from the given pages, or from the .ice index when there are none. */
  async ask(th: Thread, q: string, o: AskOpts = {}): Promise<Answer | null> {
    const sim = this.sim, docs = o.docs ?? [];
    if (!th.title) th.title = o.show || (o.skill ? "/" + o.skill : q);
    th.msgs.push(msg({ who: "me", text: o.show ?? q, ctx: o.ctx, skill: o.skill }));
    const ops = o.ops ?? intents(q);
    const fromIndex = !docs.length || (ops.includes("compare") && docs.length < 2 && namesIn(q).length > 1);
    const label = fromIndex ? this.t("Ищу в индексе .ice", "Searching the .ice index") : docs.length > 1 ? this.t(`Читаю вкладки: ${docs.length}`, `Reading ${docs.length} tabs`) : this.t(`Читаю «${docs[0].title}»`, `Reading “${docs[0].title}”`);
    th.msgs.push(msg({ who: "ai", wait: label }));
    const id = th.msgs[th.msgs.length - 1].id;
    th.at = Date.now();
    th.busy = true;
    await pause(520 + Math.min(700, 160 * docs.length));
    const m = th.msgs.find((x) => x.id === id);
    if (!m) return null;
    const a = fromIndex ? answerIndex(q, sim.lang, o.deep) : respond(q, docs, sim.lang, o.ops);
    m.wait = undefined;
    m.a = a;
    th.busy = false;
    this.keep();
    return a;
  }
  /** Let the agent carry out a goal, reporting into a thread. */
  async act(th: Thread, goal: string, o: { echo?: boolean } = {}): Promise<Run | null> {
    if (this.agent.busy) { this.say(this.t("Агент ещё занят", "The agent is still busy")); return null; }
    if (!th.title) th.title = goal;
    if (o.echo !== false) th.msgs.push(msg({ who: "me", text: goal }));
    th.at = Date.now();
    const p = this.agent.run(goal);
    const run = this.agent.current!;
    th.msgs.push(msg({ who: "ai", run }));
    await p;
    this.log = [...this.log, { at: Date.now(), goal, steps: run.steps.map((s) => s.t), state: run.state }].slice(-30);
    this.sim.setState("alog", $state.snapshot(this.log));
    this.keep();
    return run;
  }

  // ---------- tabs as context ----------
  canRead(u: string) { return isSite(u) && !this.blocked.includes(hostOf(u)); }
  docs(ids: number[]): Doc[] { return docsOfTabs(this.sim.tabs.filter((t) => ids.includes(t.id) && this.canRead(urlOf(t)))); }
  titles(ids: number[]) { return this.sim.tabs.filter((t) => ids.includes(t.id)).map((t) => this.title(t)); }
  /** Names of the browser's own pages, filled in by the skin. */
  names: Record<string, [string, string, string?]> = {};
  /** Titles of inner pages that have their own (things made by Neon Make). */
  named: (u: string) => string | null = () => null;
  title(t: Tab | undefined): string {
    const u = urlOf(t);
    if (!t || !u || u === "newtab") return this.t("Новая вкладка", "New Tab");
    if (u.startsWith(CHAT)) return this.thread(u.slice(CHAT.length))?.title || this.t("Чат", "Chat");
    const own = this.named(u);
    if (own) return own;
    const n = this.names[inner(u)];
    if (n) return this.t(n[0], n[1]);
    return t.title || display(u, true);
  }
  /** What the page area shows: the new tab, one of our own pages, a page, or nothing while one loads. */
  get view(): "newtab" | "inner" | "page" | "blank" {
    const s = this.sim, u = s.url, p = s.page;
    if (!u || u === "newtab") return "newtab";
    if (u.startsWith(CHAT) || this.names[inner(u)]) return "inner";
    return s.tab.busy && (!p || p.kind === "newtab" || p.title === "about:") ? "blank" : "page";
  }
  icon(u: string): string | null {
    if (u.startsWith(CHAT)) return this.names.chat?.[2] ?? "chat-teardrop-text";
    return this.names[inner(u)]?.[2] ?? null;
  }
  /** Open one of the browser's own pages, reusing its tab. */
  openInner(name: string, newTab = this.sim.url !== "newtab") {
    const u = "about:" + name, i = this.sim.tabs.findIndex((t) => urlOf(t) === u);
    if (i >= 0) this.sim.switchTab(i);
    else if (newTab) this.sim.newTab(u);
    else this.sim.go(u);
  }
  cite = (c: Cite) => showCite(this.sim, c, (u) => (inner(this.sim.url) ? this.sim.newTab(u) : this.sim.go(u)));
  link = (href: string) => { if (inner(this.sim.url) || this.sim.url === "newtab") this.sim.newTab(href); else this.sim.go(href); };

  // ---------- page actions ----------
  save() {
    const s = this.sim;
    if (!isSite(s.url)) return;
    savePage(s);
    this.saved = [...this.saved, { url: s.url, title: s.tab.title, at: Date.now(), file: (s.url.replace(/[^a-z0-9.]+/gi, "_").replace(/_+$/, "") || "page") + ".html" }].slice(-40);
    this.say(this.t("Страница сохранена в «Загрузки»", "Page saved to Downloads"));
  }
  saveText(name: string, text: string, url: string, title: string, type = "text/markdown") {
    download(name, text, type);
    this.saved = [...this.saved, { url, title, at: Date.now(), file: name }].slice(-40);
    this.say(this.t(`Сохранено: ${name}`, `Saved: ${name}`));
  }
  copyUrl(u = this.sim.url) { copyText(display(u, false)); this.say(this.t("Ссылка скопирована", "Link copied")); }
  copyAnswer(a: Answer) { copyText(plain(a)); this.say(this.t("Ответ скопирован", "Answer copied")); }
  bookmark() {
    const s = this.sim;
    if (!isSite(s.url)) return;
    s.toggleBookmark();
    this.say(s.isBookmarked() ? this.t("Добавлено в закладки", "Bookmarked") : this.t("Закладка убрана", "Bookmark removed"));
  }
  find(on = true) {
    if (on && !isSite(this.sim.url) && !this.sim.url.startsWith("view-source:")) { this.say(this.t("Откройте страницу, чтобы искать в ней", "Open a page to search it")); return; }
    this.finding = on;
    if (!on) this.sim.find = null;
  }

  // ---------- groups ----------
  groupTab(id: number, g: Group) {
    this.inGroup = { ...this.inGroup, [id]: g.id };
    const s = this.sim, from = s.tabs.findIndex((t) => t.id === id);
    const last = s.tabs.reduce((n, t, i) => (t.id !== id && this.inGroup[t.id] === g.id ? i : n), -1);
    if (last >= 0) s.moveTab(from, from < last ? last : last + 1);
  }
  newGroup(id: number, name: string, color = GROUP_COLORS[this.groups.length % GROUP_COLORS.length]) {
    const g: Group = { id: "g" + Date.now().toString(36) + this.groups.length, name, color, fold: false };
    this.groups = [...this.groups, g];
    this.groupTab(id, this.groups[this.groups.length - 1]);
    return g;
  }
  ungroup(id: number) { const { [id]: _, ...rest } = this.inGroup; this.inGroup = rest; }
  groupOf = (t: Tab) => this.groups.find((g) => g.id === this.inGroup[t.id]);
  /** Put tabs of the same site together, the way Dia and Atlas tidy a window. */
  groupBySite() {
    const by = new Map<string, Tab[]>();
    for (const t of this.sim.tabs) { const u = urlOf(t); if (isSite(u)) by.set(hostOf(u), [...(by.get(hostOf(u)) ?? []), t]); }
    let n = 0;
    for (const [h, ts] of by) if (ts.length > 1) {
      const g = this.newGroup(ts[0].id, h);
      for (const t of ts.slice(1)) this.groupTab(t.id, g);
      n++;
    }
    this.say(n ? this.t(`Групп создано: ${n}`, `Groups made: ${n}`) : this.t("Нет двух вкладок с одного сайта", "No two tabs share a site"));
  }
  groupItems(t: Tab): AItem[] {
    const g = this.groupOf(t);
    return [
      { label: this.t("Новая группа", "New group"), icon: "plus", act: () => this.sim.prompt(this.t("Название группы", "Group name"), hostOf(urlOf(t)) || "", (v) => this.newGroup(t.id, v.trim() || this.t("Группа", "Group")), { title: this.t("Новая группа", "New group") }) },
      ...this.groups.filter((x) => x !== g).map((x) => ({ label: x.name, icon: "circle", act: () => this.groupTab(t.id, x) })),
      ...(g ? [{ sep: true }, { label: this.t("Убрать из группы", "Remove from group"), icon: "x", act: () => this.ungroup(t.id) }] : []),
    ];
  }

  // ---------- menus ----------
  popAt(e: MouseEvent, items: AItem[]) {
    e.preventDefault();
    const o = this.root!.getBoundingClientRect();
    this.menu = { x: e.clientX - o.left, y: e.clientY - o.top, items };
  }
  /** Drop a menu from a button; right = align to its right edge. */
  popFrom(e: MouseEvent, items: AItem[], right = false) {
    const o = this.root!.getBoundingClientRect(), r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const below = o.bottom - r.bottom > 180;
    this.menu = { x: (right ? r.right - 226 : r.left) - o.left, y: below ? r.bottom - o.top + 5 : r.top - o.top - 34 * items.length, items };
  }
  tabItems(i: number, more: AItem[] = []): AItem[] {
    const s = this.sim, x = s.tabs[i], t = this.t, u = urlOf(x);
    return [
      { label: t("Новая вкладка", "New Tab"), icon: "plus", act: () => s.newTab() },
      { label: t("Дублировать", "Duplicate"), icon: "copy", act: () => s.duplicateTab(i) },
      { label: x.pinned ? t("Открепить", "Unpin Tab") : t("Закрепить", "Pin Tab"), icon: "push-pin", act: () => this.pin(i) },
      ...more,
      { sep: true },
      { label: t("Скопировать ссылку", "Copy Link"), icon: "link", disabled: !isSite(u), act: () => this.copyUrl(u) },
      { label: t("Закрыть другие вкладки", "Close Other Tabs"), icon: "x-square", disabled: s.tabs.length < 2, act: () => { for (const y of s.tabs.filter((y) => y !== s.tabs[i] && y.id !== x.id)) s.closeTab(s.tabs.findIndex((z) => z.id === y.id)); } },
      { label: t("Закрыть вкладку", "Close Tab"), icon: "x", act: () => s.closeTab(s.tabs.findIndex((z) => z.id === x.id)) },
    ];
  }
  pin(i: number) {
    const s = this.sim, x = s.tabs[i];
    x.pinned = !x.pinned;
    if (x.pinned) this.ungroup(x.id);
    s.moveTab(i, s.tabs.filter((y) => y.pinned && y !== x).length);
  }

  // ---------- address suggestions ----------
  rows(q: string, o: { ask: (q: string) => void; askLabel: string; askIcon?: string; go: (u: string) => void; askFirst?: boolean; sw?: (i: number) => void }): Row[] {
    const s = this.sim, t = this.t, lq = q.trim().toLowerCase();
    const out: Row[] = [];
    const has = (a: string) => a.toLowerCase().includes(lq);
    if (lq) {
      const n = normalize(q);
      const search: Row = { icon: "magnifying-glass", title: q, sub: t("Поиск в Ледорубе", "Search Icepick"), hint: "search.ice", run: () => o.go("search.ice/?q=" + encodeURIComponent(q)) };
      const ask: Row = { icon: o.askIcon ?? "chat-teardrop-text", title: q, sub: o.askLabel, hint: "↵", run: () => o.ask(q) };
      if (n && !n.startsWith("search.ice/?q=")) out.push({ url: n, title: display(n, true) || n, sub: t("Открыть адрес", "Open address"), hint: "↵", run: () => o.go(n) }, ask);
      else out.push(...(o.askFirst === false ? [search, ask] : [ask, search]));
    }
    const tabs = s.tabs.map((x, i) => ({ x, i })).filter(({ x, i }) => i !== s.ti && isSite(urlOf(x)) && (!lq || has(x.title) || has(urlOf(x))));
    for (const { x, i } of tabs.slice(0, 3)) out.push({ group: t("Вкладки", "Tabs"), url: urlOf(x), title: this.title(x), sub: display(urlOf(x), true), hint: t("Перейти", "Switch"), run: () => (o.sw ? o.sw(i) : s.switchTab(i)) });
    if (lq) for (const d of searchIx(q, s.lang, 4)) out.push({ group: t("Страницы", "Pages"), url: d.url, title: d.title, sub: display(d.url, true), run: () => o.go(d.url) });
    const seen = new Set(out.map((r) => r.url));
    for (const v of [...s.bookmarks.map((b) => ({ ...b, bm: true })), ...[...s.visits].reverse().map((b) => ({ ...b, bm: false }))]) {
      if (out.length >= 9 || seen.has(v.url) || (lq && !has(v.title) && !has(v.url))) continue;
      seen.add(v.url);
      out.push({ group: v.bm ? t("Закладки", "Bookmarks") : t("История", "History"), url: v.url, title: v.title || v.url, sub: display(v.url, true), run: () => o.go(v.url) });
    }
    return out;
  }

  // ---------- extensions with a real effect on pages (styles in ai.css) ----------
  get extList(): Ext[] {
    const t = this.t, on = (id: string) => !!this.exts[id];
    return [
      { id: "links", icon: "link-simple", name: t("Видимые ссылки", "Visible Links"), text: t("Подсвечивает каждую ссылку на странице.", "Highlights every link on a page."), on: on("links") },
      { id: "calm", icon: "leaf", name: t("Тишина", "Calm Pages"), text: t("Прячет бегущие строки, мигание и картинки «Страница строится».", "Hides marquees, blinking text and “under construction” pictures."), on: on("calm") },
      { id: "wide", icon: "text-aa", name: t("Крупный текст", "Roomy Text"), text: t("Увеличивает буквы и расстояние между строками.", "Bigger letters and more space between lines."), on: on("wide") },
    ];
  }
  toggleExt(id: string) { this.exts = { ...this.exts, [id]: !this.exts[id] }; }
  get extClass() { return Object.keys(this.exts).filter((k) => this.exts[k]).map((k) => "ext-" + k).join(" "); }

  // ---------- keys ----------
  /** Shared shortcuts; `esc` closes the topmost layer and says whether there was one. */
  keys(o: { esc: () => boolean; omni: () => void; extra?: (e: KeyboardEvent) => boolean; newTab?: () => void; close?: () => void }) {
    this.sim.onKey = (e) => {
      const s = this.sim;
      if (e.key === "Escape") {
        if (this.menu) { this.menu = null; return true; }
        if (s.dialog) return false;
        if (this.finding) { this.find(false); return true; }
        if (o.esc()) return true;
        if (this.agent.busy) { this.agent.stop(); return true; }
        if (this.win.full) { this.win.full = false; return true; }
        return false;
      }
      if (e.key === "F6") { o.omni(); return true; }
      if (!(e.metaKey || e.ctrlKey)) return false;
      if (o.extra?.(e)) return true;
      const c = e.code, sh = e.shiftKey;
      if (c === "KeyT") { if (sh) s.reopenClosed(); else (o.newTab ?? (() => s.newTab()))(); return true; }
      if (c === "KeyW") { (o.close ?? (() => s.closeTab()))(); return true; }
      if (c === "KeyL") { o.omni(); return true; }
      if (c === "KeyF") { this.find(); return true; }
      if (c === "KeyG") { s.findStep(sh ? -1 : 1); return true; }
      if (c === "KeyR") { s.reload(); return true; }
      if (c === "KeyD") { this.bookmark(); return true; }
      if (c === "KeyY") { this.openInner("history"); return true; }
      if (c === "Comma") { this.openInner("settings"); return true; }
      if (c === "BracketLeft") { s.back(); return true; }
      if (c === "BracketRight") { s.fwd(); return true; }
      if (c === "Equal") { s.zoomIn(); return true; }
      if (c === "Minus") { s.zoomOut(); return true; }
      if (c === "Digit0") { s.setZoom(1); return true; }
      if (/^Digit[1-9]$/.test(c)) { const n = +c.slice(5); s.switchTab(n === 9 ? s.tabs.length - 1 : n - 1); return true; }
      return false;
    };
  }
  untracked = untrack;
}
