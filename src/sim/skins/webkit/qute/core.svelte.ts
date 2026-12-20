// The heart of the qutebrowser skin: modes, key chains, commands, completion, hints, settings.
// Everything goes through run("command args"), exactly like the real thing: keys are bound to
// commands, the touch row presses keys. Qute.svelte and QutePages.svelte only draw it.
import { normalize, type Sim, type Tab } from "$lib/sim.svelte";
import { printPage, savePage } from "$sim/parts/menus";
import { copyText, hostOf, makeTab } from "../wk.svelte";
import { ALIAS, BINDS, CMDS, OPTS, optOf } from "./tables";

export type Mode = "normal" | "insert" | "command" | "hint" | "prompt" | "yesno" | "passthrough";
export interface Msg { id: number; lvl: "info" | "warning" | "error"; t: string; at: number }
export interface Row { cells: [string, string, string]; text: string; more?: boolean }
export interface Cat { t: string; rows: Row[] }
export interface Hint { code: string; el: HTMLElement; x: number; y: number }
interface Prompt { title: string; text: string; value: string; done: (v: string) => void }

const LEVELS = [25, 33, 50, 67, 75, 90, 100, 110, 125, 150, 175, 200, 250, 300];
const Q = "about:qute/";
const RU = "йцукенгшщзхъфывапролджэячсмитьбю", US = "qwertyuiop[]asdfghjkl;'zxcvbnm,.";

/** Hint strings the way qutebrowser scatters them: as short as possible, neighbours far apart. */
export function hintCodes(n: number, chars: string): string[] {
  const L = chars.length;
  if (!n) return [];
  if (n <= L) return [...chars].slice(0, n);
  const need = Math.ceil(Math.log(n) / Math.log(L) - 1e-9), short = Math.floor((L ** need - n) / (L - 1)), str = (x: number, w: number) => { let s = ""; for (let i = 0; i < w; i++) { s = chars[x % L] + s; x = Math.floor(x / L); } return s; };
  const out: string[] = [];
  for (let i = 0; i < short; i++) out.push(str(i, need - 1));
  for (let i = short * L; out.length < n; i++) out.push(str(i, need));
  return Array.from({ length: L }, (_, i) => out.filter((_, k) => k % L === i)).flat();
}

export class Qute {
  mode = $state<Mode>("normal");
  /** Keys typed so far of a longer chain, and the count before it. */
  keys = $state("");
  count = $state("");
  keyhint = $state(false);
  /** Command line as typed; sel is the highlighted completion row. */
  typed = $state("");
  sel = $state(-1);
  forced = $state(false);
  msgs = $state<Msg[]>([]);
  log = $state<Msg[]>([]);
  prompt = $state<Prompt | null>(null);
  hints = $state<Hint[]>([]);
  hintKeys = $state("");
  conf = $state<Record<string, string>>({});
  binds = $state<Record<string, string>>({});
  quick = $state<Record<string, string>>({});
  files = $state<{ name: string; kb: number }[]>([]);
  scroll = $state({ y: 0, max: 0 });
  full = $state(false);
  clock = $state(0);
  /** The page area and the window, set by the skin. */
  area: HTMLElement | null = null;
  winEv: (d: string) => void = () => {};
  private hintAct = "normal";
  private past: string[] = [];
  private pi = -1;
  private last = "";
  private lastQ = "";
  private rev = false;
  private clip = "";
  private timer: ReturnType<typeof setTimeout> | undefined;
  private escAt = 0;
  private id = 0;

  constructor(readonly sim: Sim) {
    this.conf = sim.getState("conf", {});
    this.quick = sim.getState("quick", { floe: "home.ice/", wiki: "wiki.ice/", news: "news.ice/" });
    this.binds = { ...BINDS, ...sim.getState<Record<string, string>>("binds", {}) };
    for (const k of Object.keys(this.binds)) if (!this.binds[k]) delete this.binds[k];
    sim.start = sim.homeUrl = this.resolve(this.get("url.start_pages"));
    sim.capsOverride = { ...(this.on("content.images") ? {} : { img: 0 }), ...(this.on("content.javascript.enabled") ? {} : { js: 0 }) };
    sim.zoom = this.num("zoom.default") / 100;
  }
  T(ru: string, en: string) { return this.sim.t(ru, en); }

  // ---------- settings ----------
  get(n: string) { return this.conf[n] ?? optOf(n)!.d; }
  on(n: string) { return this.get(n) === "true"; }
  num(n: string) { return parseFloat(this.get(n)); }
  set(n: string, raw: string, quiet = false): boolean {
    const o = optOf(n), v = raw.trim();
    if (!o) return this.err(this.T(`set: нет настройки '${n}'`, `set: No option '${n}'`));
    const bad = (m: string) => this.err(this.T(`set: недопустимое значение '${v}': `, `set: Invalid value '${v}' - `) + m);
    const x = parseFloat(v);
    if (o.t === "bool" && v !== "true" && v !== "false") return bad(this.T("нужно true или false", "must be a boolean!"));
    if (o.t === "enum" && !o.v!.includes(v)) return bad(this.T("можно: ", "valid values: ") + o.v!.join(", "));
    if ((o.t === "int" || o.t === "perc") && (!/^\d+%?$/.test(v) || x < o.min! || x > o.max!)) return bad(this.T(`нужно число от ${o.min} до ${o.max}`, `must be between ${o.min} and ${o.max}`));
    if (o.t === "str" && !v) return bad(this.T("значение не может быть пустым", "may not be empty!"));
    if (n === "hints.chars" && (new Set(v.toLowerCase()).size !== v.length || v.length < 2 || !/^[a-z0-9]+$/i.test(v))) return bad(this.T("нужны хотя бы две разные буквы", "needs at least two different characters"));
    if (n === "fonts.default_size" && (!/^\d+(pt|px)$/.test(v) || x < 7 || x > 20)) return bad(this.T("нужен размер от 7pt до 20pt", "must be a size from 7pt to 20pt"));
    this.conf = { ...this.conf, [n]: o.t === "perc" ? x + "%" : n === "hints.chars" ? v.toLowerCase() : v };
    if (this.conf[n] === o.d) delete this.conf[n];
    this.saved(n);
    if (!quiet) this.info(`${n} = ${this.get(n)}`);
    return true;
  }
  private saved(n: string) {
    this.sim.setState("conf", this.conf);
    if (n === "content.images") this.sim.setCap("img", this.on(n));
    if (n === "content.javascript.enabled") this.sim.setCap("js", this.on(n));
    if (n === "zoom.default") this.sim.setZoom(this.num(n) / 100);
    if (n === "url.start_pages") this.sim.start = this.sim.homeUrl = this.resolve(this.get(n));
  }
  unset(n: string) { const c = { ...this.conf }; delete c[n]; this.conf = c; this.saved(n); }

  // ---------- addresses ----------
  resolve(u: string) { const s = u.trim(); return /^qute:/i.test(s) ? Q + (s.replace(/^qute:(\/\/)?/i, "").replace(/\/$/, "") || "help") : s; }
  inner(u = this.sim.url) { return u.startsWith(Q) ? u.slice(Q.length) : null; }
  show(u = this.sim.url) { return u.startsWith(Q) ? "qute://" + u.slice(Q.length) : u.startsWith("about:") ? u : u.startsWith("view-source:") ? "view-source:https://" + u.slice(12) : u ? "https://" + u : ""; }
  titleOf(t: Tab) {
    const u = t.h[t.i] ?? "", q = this.inner(u);
    if (q === null) return t.title || hostOf(u) || "about:blank";
    const p = q.split("#")[0];
    return { help: this.T("Справка qutebrowser", "qutebrowser help"), settings: this.T("Настройки", "settings"), history: this.T("История", "Browsing history"), bookmarks: this.T("Закладки", "Bookmarks"), version: this.T("Сведения о версии", "Version info"), log: this.T("Журнал", "log") }[p] ?? this.show(u);
  }
  open(u: string, where: "" | "tab" | "bg" = "", near = false) {
    const s = this.sim, url = this.resolve(u);
    if (!where) { s.go(url); return; }
    if (where === "bg") { const t = makeTab(normalize(url) ?? url); s.tabs.push(t); if (near) s.moveTab(s.tabs.length - 1, s.ti + 1); return; }
    const at = s.ti;
    s.newTab(url);
    if (near) s.moveTab(s.tabs.length - 1, at + 1);
  }
  /** Links opened in a new tab follow tabs.background. */
  openTab(u: string) { this.open(u, this.on("tabs.background") ? "bg" : "tab", true); if (this.on("tabs.background")) this.info(this.T("Открыто в фоне: ", "Opened in background: ") + this.show(this.resolve(u))); }
  focusTab(i: number) { const s = this.sim; this.leave(); s.switchTab(i); if (s.tab && !s.tab.page && s.tab.h.length) s.load(); }
  private step(d: number) {
    const s = this.sim, n = s.tabs.length;
    if (n < 2) { this.info(this.T("Вкладка одна. Новая: O или ga", "There is only one tab. Open another: O or ga")); return; }
    const i = s.ti + d;
    if (!this.on("tabs.wrap") && (i < 0 || i >= n)) { this.err(d > 0 ? this.T("Это последняя вкладка", "Last tab") : this.T("Это первая вкладка", "First tab")); return; }
    this.focusTab(((i % n) + n) % n);
  }
  closeTab(i = this.sim.ti) {
    const s = this.sim;
    if (s.tabs.length > 1) { const cur = i === s.ti; s.closeTab(i); if (cur) this.focusTab(s.ti); return; }
    const how = this.get("tabs.last_close");
    if (how === "close") { s.exit(); return; }
    if (how === "ignore") { this.info(this.T("Последняя вкладка остаётся открытой: tabs.last_close = ignore", "The last tab stays open: tabs.last_close = ignore")); return; }
    s.closed.push({ h: [...s.tab.h], i: s.tab.i });
    s.go(how === "blank" ? "about:blank" : this.resolve(this.get(how === "startpage" ? "url.start_pages" : "url.default_page")));
  }

  // ---------- messages ----------
  private say(lvl: Msg["lvl"], t: string) {
    const m = { id: ++this.id, lvl, t, at: Date.now() };
    this.msgs = [...this.msgs.filter((x) => x.t !== t), m].slice(-4);
    this.log = [...this.log, m].slice(-60);
    this.sim.later(() => (this.msgs = this.msgs.filter((x) => x.id !== m.id)), lvl === "error" ? 5000 : 3000);
  }
  info(t: string) { this.say("info", t); }
  warn(t: string) { this.say("warning", t); }
  err(t: string) { this.say("error", t); return false; }
  ask(title: string, text: string, value: string, done: (v: string) => void) { this.prompt = { title, text, value, done }; this.mode = "prompt"; }
  confirm(title: string, text: string, yes: () => void) { this.prompt = { title, text, value: "", done: yes }; this.mode = "yesno"; }
  answer(ok: boolean) { const p = this.prompt; this.leave(); if (ok && p) p.done(p.value.trim()); }

  // ---------- modes ----------
  leave() {
    if (this.mode === "insert" || this.mode === "command" || this.mode === "prompt") (document.activeElement as HTMLElement | null)?.blur?.();
    this.mode = "normal"; this.hints = []; this.hintKeys = ""; this.prompt = null; this.clear();
  }
  private clear() { this.keys = ""; this.count = ""; this.keyhint = false; clearTimeout(this.timer); }
  command(text: string) { this.leave(); this.typed = text; this.sel = -1; this.forced = false; this.pi = -1; this.mode = "command"; }
  type(v: string) {
    if (!v) { this.leave(); return; }
    this.typed = v; this.sel = -1; this.pi = -1;
    if (/^[/?]/.test(v) && this.on("search.incremental")) this.find(v.slice(1));
  }
  /** What the command line shows: the highlighted completion, or the typed text. */
  get line() { return this.sel >= 0 ? this.flat[this.sel]?.text ?? this.typed : this.typed; }
  accept() {
    const v = this.line;
    this.leave();
    if (/^[/?]/.test(v)) { const q = v.slice(1); if (!q) return; this.lastQ = q; this.rev = v[0] === "?"; this.find(q); this.missing(q); }
    else { const c = v.slice(1).trim(); if (c) { this.past = [v, ...this.past.filter((x) => x !== v)].slice(0, 30); this.run(c); } }
  }
  private older(d: 1 | -1) { const i = Math.max(-1, Math.min(this.past.length - 1, this.pi + d)); this.pi = i; this.sel = -1; this.typed = i < 0 ? ":" : this.past[i]; }
  next(d: 1 | -1) { this.forced = true; const n = this.flat.length; if (!n) return; this.sel = this.sel < 0 ? (d > 0 ? 0 : n - 1) : (this.sel + d + n) % n; }
  /** A tap on a completion row: fill it in, and run it when nothing more is expected. */
  pick(i: number) { const r = this.flat[i]; if (!r) return; if (r.more) { this.typed = r.text + " "; this.sel = -1; } else { this.sel = i; this.accept(); } }

  // ---------- completion ----------
  get cats(): Cat[] {
    const s = this.typed, show = this.get("completion.show");
    if (this.mode !== "command" || s[0] !== ":" || show === "never" || (show === "auto" && !this.forced)) return [];
    const parts = s.slice(1).split(/\s+/), name = ALIAS[parts[0]] ?? parts[0], def = CMDS.find((c) => c[0] === name);
    const keyOf = (c: string) => Object.entries(this.binds).filter(([, v]) => v === c || v.replace(/^cmd-set-text (-s )?:/, "") === c).map(([k]) => k).slice(0, 3).join(", ");
    const has = (w: string[], ...f: string[]) => { const t = f.join(" ").toLowerCase(); return w.every((x) => t.includes(x.toLowerCase())); };
    if (parts.length === 1) return [{ t: this.T("Команды", "Commands"), rows: CMDS.filter((c) => c[0].includes(parts[0])).sort((a, b) => Number(!a[0].startsWith(parts[0])) - Number(!b[0].startsWith(parts[0]))).map((c) => ({ cells: [c[0], this.T(c[1], c[2]), keyOf(c[0])], text: ":" + c[0], more: !!c[3] && !["help", "set"].includes(c[0]) || c[0] === "set" })) }];
    if (!def?.[3]) return [];
    const flags = parts.slice(1).filter((x) => /^-[tbr]$/.test(x)), words = parts.slice(1).filter((x) => x && !/^-[tbr]$/.test(x)), pre = ":" + [parts[0], ...flags].join(" ") + " ";
    const marks = (): Cat => ({ t: this.T("Быстрые закладки", "Quickmarks"), rows: Object.entries(this.quick).filter(([n, u]) => has(words, n, u)).map(([n, u]) => ({ cells: [this.show(u), n, ""], text: pre + (def[3] === "qm" ? n : this.show(u)) })) });
    const books = (): Cat => ({ t: this.T("Закладки", "Bookmarks"), rows: this.sim.bookmarks.filter((x) => has(words, x.url, x.title)).map((x) => ({ cells: [this.show(x.url), x.title, ""], text: pre + this.show(x.url) })) });
    const opts = (more: boolean): Cat => ({ t: this.T("Настройки", "Options"), rows: OPTS.filter((o) => has(words.slice(0, 1), o.n)).map((o) => ({ cells: [o.n, this.T(o.ru, o.en), this.get(o.n)], text: pre + o.n, more })) });
    const out: Cat[] = [];
    switch (def[3]) {
      case "url":
        out.push(marks(), books(), { t: this.T("История", "History"), rows: [...this.sim.visits].reverse().filter((v) => has(words, v.url, v.title)).slice(0, 40).map((v) => ({ cells: [this.show(v.url), v.title, this.stamp(v.at)], text: pre + this.show(v.url) })) });
        break;
      case "qm": out.push(marks()); break;
      case "bm": out.push(books()); break;
      case "tab": out.push({ t: this.T("Вкладки", "Tabs"), rows: this.sim.tabs.map((t, i) => ({ t, i })).filter(({ t, i }) => has(words, String(i + 1), t.h[t.i] ?? "", this.titleOf(t))).map(({ t, i }) => ({ cells: [String(i + 1), this.show(t.h[t.i]), this.titleOf(t)], text: pre + (i + 1) })) }); break;
      case "help": out.push({ t: this.T("Команды", "Commands"), rows: CMDS.filter((c) => has(words, ":" + c[0])).map((c) => ({ cells: [":" + c[0], this.T(c[1], c[2]), keyOf(c[0])], text: pre + ":" + c[0] })) }, opts(false)); break;
      case "opt": {
        const o = optOf(parts[1] ?? "");
        if (name !== "set" || !o || parts.length < 3) { out.push(opts(name === "set")); break; }
        const at = `:${parts[0]} ${o.n} `, cur = this.get(o.n), row = (v: string, d: string): Row => ({ cells: [v, d, ""], text: at + v });
        out.push({ t: this.T("Сейчас и по умолчанию", "Current/Default"), rows: [row(cur, this.T("Текущее значение", "Current value")), row(o.d, this.T("Исходное значение", "Default value"))] });
        const vals = o.t === "bool" ? ["true", "false"] : o.v ?? [];
        if (vals.length) out.push({ t: this.T("Варианты", "Completions"), rows: vals.filter((v) => v.startsWith(parts[2])).map((v) => row(v, v === cur ? this.T("включено", "in use") : "")) });
        break;
      }
      case "bind":
        if (name === "unbind" || parts.length < 3) { const cust = Object.keys(this.binds).filter((k) => has(words, k)).slice(0, 80); out.push({ t: this.T("Назначенные клавиши", "Keybindings"), rows: cust.map((k) => ({ cells: [k, this.binds[k], ""], text: pre + k, more: name === "bind" })) }); }
        else out.push({ t: this.T("Команды", "Commands"), rows: CMDS.filter((c) => c[0].includes(parts[2])).map((c) => ({ cells: [c[0], this.T(c[1], c[2]), keyOf(c[0])], text: `:bind ${parts[1]} ${c[0]}` })) });
        break;
      case "mode": out.push({ t: this.T("Режимы", "Modes"), rows: (["insert", "passthrough"] as const).filter((m) => has(words, m)).map((m) => ({ cells: [m, m === "insert" ? this.T("Печатать в полях страницы.", "Type into the page's fields.") : this.T("Отдать все клавиши странице, выход: Shift-Escape.", "Pass every key to the page, leave with Shift-Escape."), ""], text: pre + m })) }); break;
      case "dir": out.push({ t: this.T("Варианты", "Completions"), rows: (name === "navigate" ? ["up"] : ["up", "down", "left", "right"]).filter((m) => has(words, m)).map((m) => ({ cells: [m, "", ""], text: pre + m })) }); break;
    }
    return out.filter((c) => c.rows.length);
  }
  get flat(): Row[] { return this.cats.flatMap((c) => c.rows); }
  stamp(at: number) { const d = new Date(at), p = (n: number) => String(n).padStart(2, "0"); return `${this.sim.year}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`; }

  // ---------- search ----------
  find(q: string) { this.sim.findIn(q); }
  private missing(q: string) { this.sim.later(() => { const f = this.sim.find; if (f && f.q === q && !f.count) this.warn(this.T(`Текст '${q}' на странице не найден`, `Text '${q}' not found on page!`)); }, 60); }
  private again(d: 1 | -1) {
    if (!this.lastQ) { this.err(this.T("Поиска ещё не было. Начните с /", "No search done yet. Start with /")); return; }
    if (!this.sim.find) { this.find(this.lastQ); this.missing(this.lastQ); return; }
    if (!this.sim.find.count) { this.missing(this.lastQ); return; }
    this.sim.findStep(this.rev ? (-d as 1 | -1) : d);
  }

  // ---------- scrolling ----------
  get pane() { return this.area?.querySelector<HTMLElement>(".vp, .qp") ?? null; }
  measure = () => { const p = this.pane; this.scroll = p ? { y: p.scrollTop, max: p.scrollHeight - p.clientHeight } : { y: 0, max: 0 }; this.clock++; };
  get perc() { const { y, max } = this.scroll; return max <= 1 || y <= 0 ? "[top]" : y >= max - 1 ? "[bot]" : `[${String(Math.round((y / max) * 100)).padStart(2, "0")}%]`; }
  private by(x: number, y: number) {
    const p = this.pane, y0 = p?.scrollTop ?? 0, x0 = p?.scrollLeft ?? 0;
    if (!p) return;
    const max = p.scrollHeight - p.clientHeight;
    if (max <= 1 && !x) { this.info(this.T("Страница помещается целиком", "The whole page fits on the screen")); return; }
    p.scrollTo({ left: x0 + x, top: y0 + y, behavior: this.on("scrolling.smooth") ? "smooth" : "auto" });
  }

  // ---------- hints ----------
  startHints(group: "all" | "links" | "inputs", act: string, first = false) {
    const a = this.area;
    this.leave();
    if (!a) return;
    const o = a.getBoundingClientRect(), k = o.width / a.offsetWidth || 1;
    const sel = { all: "a[href], button, input, select, textarea, summary, [role=button]", links: "a[href]", inputs: "input:not([type=submit], [type=checkbox]), textarea" }[group];
    const found = [...a.querySelectorAll<HTMLElement>(sel)].flatMap((el) => {
      if ((el as HTMLInputElement).disabled || (el as HTMLInputElement).type === "hidden" || el.closest(".qh, .noh")) return [];
      const r = [...el.getClientRects()].find((q) => q.width > 1 && q.height > 1);
      return r && r.bottom > o.top + 2 && r.top < o.bottom - 2 && r.right > o.left && r.left < o.right ? [{ el, x: (r.left - o.left) / k, y: (r.top - o.top) / k }] : [];
    });
    if (!found.length) { this.err(this.T("Нечего подписывать: ссылок не видно.", "No elements found.")); return; }
    if (first) { this.focus(found[0].el); return; }
    const codes = hintCodes(found.length, this.get("hints.chars"));
    this.hints = found.map((h, i) => ({ ...h, x: Math.max(0, h.x), y: Math.max(0, h.y), code: codes[i] }));
    this.hintAct = act; this.hintKeys = ""; this.mode = "hint";
  }
  private focus(el: HTMLElement) { el.focus(); (el as HTMLInputElement).select?.(); this.mode = "insert"; }
  follow(h: Hint) {
    const act = this.hintAct, el = h.el, href = el.getAttribute("href");
    this.leave();
    if (act === "yank" && href) { const u = /^https?:|^qute:/.test(href) ? href : this.show(href); copyText(u); this.clip = u; this.info(this.T("Скопировано в буфер: ", "Yanked hint to clipboard: ") + u); return; }
    if (act === "fill" && href) { this.command(":open " + (/^https?:|^qute:/.test(href) ? href : this.show(href))); return; }
    if (href && !/^https?:/.test(href) && (act === "tab" || act === "tab-bg")) { if (act === "tab-bg") { this.open(href, "bg", true); this.info(this.T("Открыто в фоне: ", "Opened in background: ") + this.show(this.resolve(href))); } else this.openTab(href); return; }
    if (el.matches("input:not([type=submit], [type=checkbox], [type=button]), textarea, select")) { this.focus(el); return; }
    el.click();
  }
  private hintKey(k: string) {
    if (k === "<Backspace>") { this.hintKeys = this.hintKeys.slice(0, -1); return; }
    const t = this.hintKeys + k.toLowerCase(), m = this.hints.filter((h) => h.code.startsWith(t));
    if (!m.length) return;
    this.hintKeys = t;
    if (m.length === 1 && m[0].code === t) this.follow(m[0]);
  }

  // ---------- keys ----------
  /** Name of a key press as qutebrowser writes it; Cyrillic layouts map to the same physical keys. */
  nameOf(e: KeyboardEvent): string {
    let k = e.key;
    const i = k.length === 1 ? RU.indexOf(k.toLowerCase()) : -1;
    if (i >= 0) k = k === k.toLowerCase() ? US[i] : ({ ";": ":", "'": '"', "[": "{", "]": "}", ",": "<", ".": ">" })[US[i]] ?? US[i].toUpperCase();
    else if (e.code === "Slash" && (k === "." || k === ",")) k = e.shiftKey ? "?" : "/";
    const mod = (e.ctrlKey ? "Ctrl-" : "") + (e.altKey ? "Alt-" : "");
    if (e.altKey && /^Digit\d$/.test(e.code)) k = e.code.slice(5);
    else if (e.altKey && /^Key[A-Z]$/.test(e.code)) k = e.code.slice(3).toLowerCase();
    if (k.length === 1 && k !== " ") return mod ? `<${mod}${e.ctrlKey && e.shiftKey ? "Shift-" + k.toUpperCase() : k}>` : k;
    return `<${mod}${e.shiftKey && k !== " " ? "Shift-" : ""}${k === "Enter" ? "Return" : k === " " ? "Space" : k}>`;
  }
  onkey(e: KeyboardEvent): boolean {
    if (["Shift", "Control", "Alt", "Meta", "CapsLock", "Dead", "Process"].includes(e.key) || e.metaKey) return false;
    const t = e.target as HTMLElement | null, k = this.nameOf(e);
    if ((k === "<Return>" || k === "<Space>") && this.mode === "normal" && t?.closest?.("button, a, summary")) return false;
    if (k === "<Space>" && this.mode === "normal") { this.by(0, (this.pane?.clientHeight ?? 400) * 0.9); return true; }
    if (/^<(Shift-)?(Tab|Arrow|Page|Home|End)/.test(k) && this.mode === "normal") return false;
    return this.press(k);
  }
  /** One key, from the keyboard or from the touch row. Returns true when it was used. */
  press(k: string): boolean {
    const esc = k === "<Escape>";
    switch (this.mode) {
      case "passthrough": if (k === "<Shift-Escape>") this.leave(); return esc || k === "<Shift-Escape>";
      case "insert": if (esc) { this.leave(); return true; } return false;
      case "command": {
        if (esc) { if (/^[/?]/.test(this.typed)) this.sim.find = null; this.leave(); }
        else if (k === "<Return>") this.accept();
        else if (k === "<Tab>") this.next(1);
        else if (k === "<Shift-Tab>") this.next(-1);
        else if (k === "<ArrowUp>" || k === "<Ctrl-p>") this.older(1);
        else if (k === "<ArrowDown>" || k === "<Ctrl-n>") this.older(-1);
        else return false;
        return true;
      }
      case "prompt": if (esc || k === "<Return>") { this.answer(!esc); return true; } return false;
      case "yesno": if (esc || k === "n" || k === "y" || k === "<Return>") this.answer(k === "y"); return true;
      case "hint": if (esc) this.leave(); else this.hintKey(k); return true;
    }
    if (esc) return this.escape();
    this.escAt = 0;
    if (!this.keys && (/^[1-9]$/.test(k) || (this.count && k === "0"))) { this.count += k; return true; }
    const chain = this.keys + k, cmd = this.binds[chain];
    const longer = Object.keys(this.binds).some((b) => b.length > chain.length && b.startsWith(chain) && !b.startsWith("<"));
    if (cmd) { const n = this.count ? +this.count : undefined; this.clear(); this.run(cmd, n); return true; }
    if (longer) {
      this.keys = chain;
      clearTimeout(this.timer);
      this.timer = this.sim.later(() => { if (this.keys) this.keyhint = true; }, 450);
      return true;
    }
    const used = !!this.keys || k.length === 1;
    this.clear();
    if (used) this.warn(this.T(`На ${chain} ничего не назначено. Все клавиши: `, `Nothing is bound to ${chain}. All keys: `) + ":help");
    return used;
  }
  private escape() {
    if (this.keys || this.count) { this.clear(); return true; }
    if (this.sim.find) { this.sim.find = null; return true; }
    if (this.full) { this.run("fullscreen"); return true; }
    // A quick double tap is a Vim habit, not a wish to leave.
    const gap = Date.now() - this.escAt;
    if (gap > 450 && gap < 3000) return false;
    this.escAt = Date.now();
    this.info(this.T("Это обычный режим. Ещё раз Escape: вернуться к айсбергу.", "This is normal mode. Escape once more: back to the iceberg."));
    return true;
  }
  get pending() { return Object.entries(this.binds).filter(([k]) => this.keys && k.startsWith(this.keys)).map(([k, c]) => ({ rest: k.slice(this.keys.length), cmd: c })); }

  // ---------- commands ----------
  run(line: string, count?: number) {
    for (const one of line.split(/\s*;;\s*/)) this.exec(one, count);
  }
  private exec(line: string, count?: number) {
    const s = this.sim, T = (a: string, b: string) => this.T(a, b);
    let [cmd, ...a] = line.trim().replace(/^:/, "").split(/\s+/);
    cmd = ALIAS[cmd] ?? cmd;
    const rest = a.join(" "), flag = (f: string) => a.includes(f), words = a.filter((x) => !/^-[a-z]$/.test(x) && x !== "--"), arg = words.join(" ");
    if (cmd !== "repeat-command" && cmd !== "cmd-set-text") this.last = line;
    const where = flag("-b") ? "bg" : flag("-t") ? "tab" : "";
    const times = (f: () => void) => { for (let i = 0; i < Math.min(count ?? 1, 20); i++) f(); };
    const need = (what: string) => this.err(`${cmd}: ` + T(`нужен аргумент: ${what}`, `The following arguments are required: ${what}`));
    switch (cmd) {
      case "cmd-set-text": { const t = rest.replace(/^-s\s+/, ""), sp = flag("-s") ? " " : ""; this.command(t.replace("{url}", this.show()) + sp); return; }
      case "open": {
        let u = arg;
        if (u.includes("{clipboard}")) { if (!this.clip) { this.err(T("Буфер пуст. Скопируйте адрес: yy", "Clipboard is empty. Yank an address first: yy")); return; } u = u.replace("{clipboard}", this.clip); }
        this.open(u || this.get("url.default_page"), where); if (where === "bg") this.info(T("Открыто в фоне: ", "Opened in background: ") + (u || this.get("url.default_page"))); return;
      }
      case "back": case "forward": {
        const ok = cmd === "back" ? s.canBack : s.canFwd;
        if (!ok) { this.err(cmd === "back" ? T("Это начало истории.", "At beginning of history.") : T("Это конец истории.", "At end of history.")); return; }
        if (where) s.duplicateTab();
        const d = (cmd === "back" ? -1 : 1) * (count ?? 1);
        s.tab.i = Math.max(0, Math.min(s.tab.h.length - 1, s.tab.i + d)); s.load(); return;
      }
      case "reload": s.reload(); return;
      case "stop": if (s.tab.busy) s.stop(); else this.info(T("Страница уже загружена", "The page has already loaded")); return;
      case "home": s.go(this.resolve(this.get("url.start_pages"))); return;
      case "navigate": {
        const u = s.url, i = u.replace(/[?#].*$/, "").replace(/\/$/, "").lastIndexOf("/");
        if (arg !== "up") { need("up"); return; }
        if (i < 0 || u.startsWith("about:")) { this.err(T("Выше ничего нет: это корень сайта.", "Can't go up any more: this is the root of the site.")); return; }
        this.open(u.slice(0, i + 1), where); return;
      }
      case "tab-next": times(() => this.step(1)); return;
      case "tab-prev": times(() => this.step(-1)); return;
      case "tab-close": times(() => this.closeTab()); return;
      case "tab-only": { const n = s.tabs.length - 1; if (!n) { this.info(T("Других вкладок нет", "There are no other tabs")); return; } for (let i = n; i >= 0; i--) if (i !== s.ti) s.closeTab(i); this.info(T(`Закрыто вкладок: ${n}. Вернуть: u`, `Closed tabs: ${n}. Bring one back: u`)); return; }
      case "tab-focus": case "tab-select": {
        const n = count ?? parseInt(arg);
        let i = Number.isNaN(n) ? s.tabs.findIndex((t) => arg && (this.titleOf(t) + " " + (t.h[t.i] ?? "")).toLowerCase().includes(arg.toLowerCase())) : n < 0 ? s.tabs.length + n : n - 1;
        if (arg === "last") i = s.tabs.length - 1;
        if (!s.tabs[i]) { this.err(T(`Нет такой вкладки: ${arg || count}`, `There's no tab with index ${arg || count}!`)); return; }
        if (i === s.ti) this.info(T(`Вы уже на вкладке ${i + 1}`, `Tab ${i + 1} is already focused`)); else this.focusTab(i); return;
      }
      case "tab-move": {
        const to = arg === "+" ? s.ti + 1 : arg === "-" ? s.ti - 1 : (count ?? (parseInt(arg) || 1)) - 1;
        if (to < 0 || to >= s.tabs.length || to === s.ti) { this.err(T("Передвинуть некуда", `Can't move tab to position ${to + 1}!`)); return; }
        s.moveTab(s.ti, to); return;
      }
      case "tab-clone": s.duplicateTab(); return;
      case "tab-pin": s.tab.pinned = !s.tab.pinned; this.info(s.tab.pinned ? T("Вкладка закреплена", "Tab is pinned") : T("Вкладка откреплена", "Tab is unpinned")); return;
      case "tab-mute": s.tab.muted = !s.tab.muted; this.info(s.tab.muted ? T("Звук вкладки выключен", "Muted tab") : T("Звук вкладки включён", "Unmuted tab")); return;
      case "undo": if (!s.closed.length) { this.err(T("Возвращать нечего", "Nothing to undo")); return; } times(() => s.reopenClosed()); return;
      case "hint": this.startHints(flag("links") ? "links" : flag("inputs") ? "inputs" : "all", words.find((x) => ["tab", "tab-bg", "yank", "fill"].includes(x)) ?? "normal", rest.includes("--first")); return;
      case "scroll": { const n = 60 * (count ?? 1), d = { up: [0, -n], down: [0, n], left: [-n, 0], right: [n, 0] }[arg]; if (!d) { need("direction"); return; } this.by(d[0], d[1]); return; }
      case "scroll-page": { const h = this.pane?.clientHeight ?? 0; this.by(0, h * (parseFloat(words[1] ?? "1") || 1) * (count ?? 1)); return; }
      case "scroll-to-perc": { const p = this.pane, v = count ?? (arg ? parseFloat(arg) : 100); if (p) { if (p.scrollHeight - p.clientHeight <= 1) this.by(0, 1); else this.by(0, ((p.scrollHeight - p.clientHeight) * Math.min(100, Math.max(0, v || 0))) / 100 - p.scrollTop); } return; }
      case "search": if (!arg) { s.find = null; return; } this.lastQ = arg; this.rev = false; this.find(arg); this.missing(arg); return;
      case "search-next": times(() => this.again(1)); return;
      case "search-prev": times(() => this.again(-1)); return;
      case "yank": {
        const what = arg.includes("title") ? "title" : arg.includes("domain") ? "domain" : "url", v = what === "title" ? this.titleOf(s.tab) : what === "domain" ? (this.inner() !== null ? "qute://" + this.inner()!.split("/")[0] : "https://" + hostOf(s.url)) : this.show();
        copyText(v); this.clip = v;
        this.info({ url: T("Адрес скопирован: ", "Yanked URL to clipboard: "), title: T("Заголовок скопирован: ", "Yanked title to clipboard: "), domain: T("Домен скопирован: ", "Yanked domain to clipboard: ") }[what] + v); return;
      }
      case "quickmark-save": {
        const u = s.url;
        this.ask(T("Быстрая закладка", "Add quickmark"), T(`Имя для ${this.show(u)}`, `Please enter a quickmark name for ${this.show(u)}`), (this.inner(u) ?? hostOf(u)).split(/[.#]/)[0], (n) => { if (!n) { this.err(T("Нужно имя", "Can't set mark with empty name!")); return; } this.marks({ ...this.quick, [n]: u }); this.info(T(`Быстрая закладка '${n}' сохранена. Открыть: b ${n}`, `Added quickmark '${n}'. Load it: b ${n}`)); });
        return;
      }
      case "quickmark-load": { const u = this.quick[arg]; if (!u) { arg ? this.err(T(`Быстрой закладки '${arg}' нет`, `Quickmark '${arg}' does not exist!`)) : need("name"); return; } this.open(u, where); return; }
      case "quickmark-del": { const n = arg || Object.keys(this.quick).find((k) => this.quick[k] === s.url) || ""; if (!this.quick[n]) { this.err(T(`Быстрой закладки '${n}' нет`, `Quickmark '${n}' not found!`)); return; } const q = { ...this.quick }; delete q[n]; this.marks(q); this.info(T(`Быстрая закладка '${n}' удалена`, `Deleted quickmark '${n}'`)); return; }
      case "bookmark-add": if (s.isBookmarked()) { this.err(T("Эта страница уже в закладках", "Bookmark already exists!")); return; } s.toggleBookmark(s.url, this.titleOf(s.tab)); this.info(T("Добавлено в закладки: ", "Bookmarked ") + this.show()); return;
      case "bookmark-load": { if (!arg) { need("url"); return; } this.open(arg, where); return; }
      case "bookmark-del": { const u = arg ? arg.replace(/^https?:\/\//, "") : s.url, m = s.bookmarks.find((x) => x.url === u || x.url === u + "/"); if (!m) { this.err(T("Такой закладки нет", `Bookmark '${u}' not found!`)); return; } s.toggleBookmark(m.url); this.info(T("Закладка удалена: ", "Deleted bookmark: ") + m.title); return; }
      case "bookmark-list": this.page("bookmarks"); return;
      case "history": this.page("history"); return;
      case "history-clear": this.confirm(T("Очистить всю историю?", "Clear all browsing history?"), T(`Записей: ${s.visits.length}`, `Entries: ${s.visits.length}`), () => { s.visits = []; this.info(T("История очищена", "Browsing history cleared")); }); return;
      case "version": this.page("version"); return;
      case "messages": this.page("log"); return;
      case "help": {
        const k = arg.replace(/^:/, "");
        if (k && !optOf(k) && !CMDS.some((c) => c[0] === k)) { this.err(T(`В справке нет темы '${arg}'`, `Invalid help topic ${arg}!`)); return; }
        this.page(optOf(k) ? "settings#" + k : k ? "help#" + k : "help"); return;
      }
      case "set": {
        const [n, ...v] = words;
        if (!n) { this.page("settings"); return; }
        const name = n.replace(/[?!]$/, "");
        if (n.endsWith("!")) { this.cycle(name); return; }
        if (!v.length) { if (optOf(name)) this.info(`${name} = ${this.get(name)}`); else this.set(name, ""); return; }
        this.set(name, v.join(" ")); return;
      }
      case "config-cycle": if (!arg) { need("option"); return; } this.cycle(words[0], words.slice(1)); return;
      case "config-unset": if (!optOf(arg)) { arg ? this.err(T(`Нет настройки '${arg}'`, `No option '${arg}'`)) : need("option"); return; } this.unset(arg); this.info(`${arg} = ${this.get(arg)}`); return;
      case "config-clear": { const had = Object.keys(this.conf); had.forEach((n) => this.unset(n)); this.info(T(`Настройки возвращены к исходным. Изменено: ${had.length}`, `All settings are back to their defaults. Changed: ${had.length}`)); return; }
      case "bind": {
        const [k, ...c] = a;
        if (!k) { this.page("help#keys"); return; }
        if (!c.length) { this.binds[k] ? this.info(`${k}: ${this.binds[k]}`) : this.err(T(`На ${k} ничего не назначено`, `No binding found for ${k}`)); return; }
        if (!CMDS.some((x) => x[0] === (ALIAS[c[0]] ?? c[0])) && c[0] !== "cmd-set-text") { this.err(T(`bind: нет команды '${c[0]}'`, `bind: ${c[0]}: no such command`)); return; }
        this.rebind(k, c.join(" ")); this.info(T(`Клавиша ${k} теперь: ${c.join(" ")}`, `Bound ${k} to ${c.join(" ")}`)); return;
      }
      case "unbind": if (!this.binds[arg]) { arg ? this.err(T(`На ${arg} ничего не назначено`, `Can't find binding '${arg}' in normal mode`)) : need("key"); return; } this.rebind(arg, ""); this.info(T(`Клавиша ${arg} свободна`, `Unbound ${arg}`)); return;
      case "mode-enter": if (arg !== "insert" && arg !== "passthrough") { need("mode"); return; } this.leave(); this.mode = arg; return;
      case "zoom": case "zoom-in": case "zoom-out": {
        const cur = Math.round(s.zoom * 100), z = cmd === "zoom" ? count ?? (parseInt(arg) || this.num("zoom.default")) : cmd === "zoom-in" ? LEVELS.find((x) => x > cur) ?? 300 : LEVELS.filter((x) => x < cur).pop() ?? 25;
        s.setZoom(z / 100); this.info(T("Масштаб: ", "Zoom level: ") + Math.round(s.zoom * 100) + "%"); return;
      }
      case "view-source": if (this.inner() !== null || s.url.startsWith("view-source:")) { this.err(T("У этой страницы нет отдельного исходного кода", "This page has no separate source")); return; } this.open("view-source:" + s.url, "tab", true); return;
      case "download": {
        if (this.inner() !== null || !s.page) { this.err(T("Внутренние страницы не сохраняются", "Internal pages can't be downloaded")); return; }
        savePage(s); const name = (this.titleOf(s.tab) || "page").replace(/[/:]/g, "-") + ".html"; this.files = [...this.files, { name, kb: new Blob([s.page.html]).size / 1024 }].slice(-5); this.info(T("Страница сохранена. Убрать полосу: cd", "Page saved. Clear the bar: cd")); return;
      }
      case "download-clear": if (!this.files.length) this.info(T("Загрузок нет. Сохранить страницу: gd", "There are no downloads. Save the page: gd")); this.files = []; return;
      case "print": printPage(s); return;
      case "fullscreen": this.full = !this.full; this.winEv(this.full ? "fullscreen" : "unfullscreen"); this.info(this.full ? T("Полный экран. Выйти: F11 или Escape", "Fullscreen. Leave with F11 or Escape") : T("Обычное окно", "Back to a window")); return;
      case "message-info": arg ? this.info(arg) : need("text"); return;
      case "clear-messages": this.msgs = []; return;
      case "repeat-command": if (!this.last) { this.err(T("Повторять пока нечего", "You didn't do anything yet.")); return; } this.exec(this.last, count); return;
      case "restart": s.tabs = []; s.ti = 0; s.boot(); this.info(T("qutebrowser перезапущен", "qutebrowser has restarted")); return;
      case "close": case "quit": s.exit(); return;
      default: this.err(T(`${cmd}: нет такой команды. Список: :help`, `${cmd}: no such command. See :help`));
    }
  }
  /** Internal pages open in a new tab, or in place when one is already open. */
  page(p: string) {
    const s = this.sim, u = Q + p, base = p.split("#")[0], i = s.tabs.findIndex((t) => this.inner(t.h[t.i] ?? "")?.split("#")[0] === base);
    if (i >= 0) { if (i !== s.ti) this.focusTab(i); if (s.url !== u) s.go(u); else { this.info(this.T(`Вы уже здесь: qute://${p}`, `Already here: qute://${p}`)); this.clock++; } return; }
    if (s.url === "about:blank") s.go(u); else s.newTab(u);
  }
  private cycle(n: string, vals: string[] = []) {
    const o = optOf(n), v = vals.length > 1 ? vals : o?.t === "bool" ? ["true", "false"] : o?.v;
    if (!o || !v) { this.err(o ? this.T(`${n}: перечислите значения`, `${n}: Need at least two values for a non-boolean setting.`) : this.T(`Нет настройки '${n}'`, `No option '${n}'`)); return; }
    this.set(n, v[(v.indexOf(this.get(n)) + 1) % v.length]);
  }
  private marks(q: Record<string, string>) { this.quick = q; this.sim.setState("quick", q); }
  rebind(k: string, c: string) {
    const own = { ...this.sim.getState<Record<string, string>>("binds", {}), [k]: c };
    if (BINDS[k] === c) delete own[k];
    this.sim.setState("binds", own);
    const b = { ...this.binds };
    if (c) b[k] = c; else delete b[k];
    this.binds = b;
  }
}
