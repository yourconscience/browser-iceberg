// Text-mode rendering shared by the Line Mode Browser, Lynx and Links: the .ice page HTML becomes
// lines of character runs at a given terminal width (word wrap, lists, headings, forms, and tables
// laid out as text grids), and the screen is composed as a grid of character cells, so menus,
// dialogs and pop-ups can be drawn over the page the way curses programs draw them.

export type Mode = "line" | "lynx" | "links";
export interface Run { t: string; s?: string; l?: number }
export type Line = Run[];
export type ItemKind = "a" | "text" | "submit" | "select" | "check";
export interface Item {
  kind: ItemKind;
  href: string;
  text: string;
  form: number;
  name: string;
  size: number;
  value: string;
  options: string[];
  checked: boolean;
  /** First line and column where the item appears (filled after layout). */
  line: number;
  col: number;
}
export interface Form { action: string; items: number[] }
export interface Doc { lines: Line[]; items: Item[]; forms: Form[]; search: string | null }
export interface Opts {
  mode: Mode;
  cols: number;
  forms?: boolean;
  /** Lay tables out as grids (Links) or try to (Lynx); otherwise one cell after another. */
  tables?: boolean;
  /** Frame characters for bordered tables: box drawing or plain ASCII. */
  frames?: "box" | "ascii";
  /** "[12]" before every link (Lynx keypad mode, Links "Number links"). */
  numbered?: boolean;
  /** Cyrillic shown as Latin approximations (a 7-bit or Latin-1 display character set). */
  translit?: boolean;
  /** Current values of text fields, select fields and checkboxes, by item index. */
  values?: Record<number, string>;
  checks?: Record<number, boolean>;
  /** Left margin of body text. */
  margin?: number;
}

// ---------- transliteration (Lynx and Links 7-bit approximations) ----------
const TR: Record<string, string> = {
  а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ё: "yo", ж: "zh", з: "z", и: "i", й: "j", к: "k", л: "l", м: "m", н: "n",
  о: "o", п: "p", р: "r", с: "s", т: "t", у: "u", ф: "f", х: "kh", ц: "ts", ч: "ch", ш: "sh", щ: "shch", ъ: "\"", ы: "y",
  ь: "'", э: "e", ю: "yu", я: "ya", "«": "<<", "»": ">>", "№": "No.",
};
export function translit(s: string): string {
  return s.replace(/[а-яёА-ЯЁ«»№]/g, (c) => {
    const lo = c.toLowerCase();
    const r = TR[lo] ?? c;
    if (c === lo) return r;
    return r.charAt(0).toUpperCase() + r.slice(1);
  });
}

// ---------- layout ----------
interface Ctx { o: Required<Omit<Opts, "values" | "checks">> & Pick<Opts, "values" | "checks">; items: Item[]; forms: Form[]; form: number; search: string | null }
interface Fmt { indent: number; align: "l" | "c" | "r"; s: string; l?: number; pre: boolean; depth: number; ol: { n: number } | null; upper: boolean }

interface Piece { t: string; s: string; l?: number; sp: boolean }

class Out {
  lines: Line[] = [];
  pcs: Piece[] = [];
  pfmt: Fmt | null = null;
  prefix: Piece | null = null;
  constructor(public width: number, public ctx: Ctx) {}

  text(s: string, f: Fmt) {
    if (!s) return;
    if (this.ctx.o.translit) s = translit(s);
    if (f.upper) s = s.toUpperCase();
    if (!this.pfmt) this.pfmt = f;
    if (f.pre) {
      const parts = s.split("\n");
      parts.forEach((p, i) => {
        if (i) this.br(f);
        if (p) this.pcs.push({ t: p.replace(/\t/g, "    "), s: f.s, l: f.l, sp: false });
      });
      return;
    }
    s = s.replace(/[ \t\n\r\f]+/g, " ");
    for (const w of s.split(/( )/)) {
      if (!w) continue;
      if (w === " ") {
        const last = this.pcs[this.pcs.length - 1];
        if (!last || last.sp) continue;
        this.pcs.push({ t: " ", s: f.s, l: f.l, sp: true });
      } else this.pcs.push({ t: w.replace(/\u00a0/g, " "), s: f.s, l: f.l, sp: false });
    }
  }
  /** An unbreakable piece: a form field, a link number. */
  atom(t: string, s: string, l: number | undefined, f: Fmt) {
    if (!this.pfmt) this.pfmt = f;
    this.pcs.push({ t, s, l, sp: false });
  }
  br(f: Fmt) {
    if (!this.pfmt) this.pfmt = f;
    if (!this.pcs.length) { this.pcs.push({ t: "", s: "", sp: false }); }
    this.flush(true);
  }
  setPrefix(t: string, s: string, f: Fmt) { this.flush(); this.pfmt = f; this.prefix = { t, s, sp: false }; }
  flush(force = false) {
    const f = this.pfmt;
    while (this.pcs.length && this.pcs[this.pcs.length - 1].sp) this.pcs.pop();
    if (!f || (!this.pcs.length && !this.prefix && !force)) { this.pcs = []; this.pfmt = null; return; }
    const pre = this.prefix;
    this.prefix = null;
    const indent = Math.min(f.indent, Math.max(0, this.width - 8));
    const hang = pre ? pre.t.length : 0;
    const avail = Math.max(4, this.width - indent - hang);
    const words: { runs: Run[]; w: number; sp: Piece | null }[] = [];
    let cur: { runs: Run[]; w: number; sp: Piece | null } | null = null;
    let pendingSp: Piece | null = null;
    for (const p of this.pcs) {
      if (p.sp) { pendingSp = p; cur = null; continue; }
      if (!cur) { cur = { runs: [], w: 0, sp: pendingSp }; pendingSp = null; words.push(cur); }
      cur.runs.push({ t: p.t, s: p.s || undefined, l: p.l });
      cur.w += p.t.length;
    }
    const out: Line[] = [];
    let line: Run[] = [];
    let len = 0;
    const emit = () => { out.push(line); line = []; len = 0; };
    for (const w of words) {
      if (len && w.sp && len + w.sp.t.length + w.w <= avail) { line.push({ t: w.sp.t, s: w.sp.s || undefined, l: w.sp.l }); len += w.sp.t.length; }
      else if (len && w.sp) emit();
      else if (len && len + w.w > avail) emit();
      if (w.w <= avail - len) { line.push(...w.runs); len += w.w; continue; }
      // a word longer than the line: cut it
      for (const r of w.runs) {
        let t = r.t;
        while (t.length) {
          const room = avail - len;
          if (room <= 0) { emit(); continue; }
          line.push({ t: t.slice(0, room), s: r.s, l: r.l });
          len += Math.min(room, t.length);
          t = t.slice(room);
        }
      }
    }
    if (line.length || !out.length) out.push(line);
    out.forEach((ln, i) => {
      const w = ln.reduce((n, r) => n + r.t.length, 0);
      let pad = indent;
      if (f.align === "c") pad = indent + Math.max(0, Math.floor((avail + hang - w) / 2));
      else if (f.align === "r") pad = indent + Math.max(0, avail + hang - w);
      const head: Run[] = [];
      if (pad) head.push({ t: " ".repeat(pad) });
      if (pre) head.push(i === 0 ? { t: pre.t, s: pre.s || undefined } : { t: " ".repeat(hang) });
      this.lines.push([...head, ...ln.filter((r) => r.t)]);
    });
    this.pcs = [];
    this.pfmt = null;
  }
  /** Make sure there are n empty lines at the end (none at the very top). */
  gap(n: number) {
    this.flush();
    if (!this.lines.length) return;
    let have = 0;
    for (let i = this.lines.length - 1; i >= 0 && isBlank(this.lines[i]); i--) have++;
    for (; have < n; have++) this.lines.push([]);
  }
  raw(ln: Line) { this.flush(); this.lines.push(ln); }
}

const isBlank = (l: Line) => l.every((r) => !r.t.trim());
export const lineText = (l: Line) => l.map((r) => r.t).join("");
const BULLETS = ["*", "+", "o", "#", "@", "-"];

function block(nodes: Iterable<Node>, width: number, ctx: Ctx, f: Fmt): Line[] {
  const o = new Out(width, ctx);
  for (const n of nodes) walk(n, o, f);
  o.flush();
  while (o.lines.length && isBlank(o.lines[o.lines.length - 1])) o.lines.pop();
  while (o.lines.length && isBlank(o.lines[0])) o.lines.shift();
  return o.lines;
}

function addItem(ctx: Ctx, it: Partial<Item> & { kind: ItemKind }): number {
  ctx.items.push({ href: "", text: "", form: ctx.form, name: "", size: 0, value: "", options: [], checked: false, line: -1, col: 0, ...it });
  if (ctx.form >= 0) ctx.forms[ctx.form].items.push(ctx.items.length - 1);
  return ctx.items.length - 1;
}

function walk(n: Node, o: Out, f: Fmt) {
  const ctx = o.ctx, mode = ctx.o.mode;
  if (n.nodeType === 3) { o.text(n.textContent || "", f); return; }
  if (n.nodeType !== 1) return;
  const el = n as HTMLElement;
  const tag = el.tagName.toLowerCase();
  const kids = (g: Fmt) => { for (const c of el.childNodes) walk(c, o, g); };
  const m = ctx.o.margin;
  switch (tag) {
    case "script": case "style": case "title": case "head": case "noscript": case "iframe": return;
    case "h1": case "h2": case "h3": case "h4": case "h5": case "h6": {
      const lvl = +tag[1];
      o.gap(1);
      const g: Fmt = { ...f, s: lvl === 1 ? "h1" : "h", align: lvl === 1 ? "c" : f.align, indent: lvl === 1 ? 0 : Math.max(0, f.indent - m), upper: mode === "line" };
      kids(g);
      o.flush();
      o.gap(1);
      return;
    }
    case "p": o.gap(1); kids(f); o.gap(1); return;
    case "br": o.br(f); return;
    case "center": o.flush(); kids({ ...f, align: "c" }); o.flush(); return;
    case "div": case "marquee": case "section": case "article": case "header": case "footer": case "nav": case "main": {
      o.flush();
      const al = el.getAttribute("align");
      kids(al === "center" ? { ...f, align: "c" } : al === "right" ? { ...f, align: "r" } : f);
      o.flush();
      return;
    }
    case "blockquote": o.gap(1); kids({ ...f, indent: f.indent + 4 }); o.gap(1); return;
    case "pre": o.gap(el.classList.contains("tight") ? 0 : 1); kids({ ...f, pre: true }); o.flush(); o.gap(el.classList.contains("tight") ? 0 : 1); return;
    case "hr": {
      o.gap(mode === "line" ? 1 : 0);
      const w = Math.max(4, o.width - (mode === "lynx" ? m + 2 : m) * 2);
      const ch = mode === "links" ? (ctx.o.frames === "box" ? "─" : "-") : mode === "lynx" ? "_" : "-";
      o.raw([{ t: " ".repeat(Math.max(0, Math.floor((o.width - w) / 2))) }, { t: ch.repeat(w), s: "hr" }]);
      o.gap(mode === "line" ? 1 : 0);
      return;
    }
    case "ul": case "ol": case "menu": {
      o.gap(f.depth ? 0 : 1);
      const g: Fmt = { ...f, indent: f.indent + (mode === "line" ? 2 : 2), depth: f.depth + 1, ol: tag === "ol" ? { n: 0 } : null, s: mode === "lynx" ? "li" : f.s };
      kids(g);
      o.gap(f.depth ? 0 : 1);
      return;
    }
    case "li": {
      const bullet = f.ol ? `${++f.ol.n}. `.padStart(4) : `${BULLETS[Math.max(0, f.depth - 1) % BULLETS.length]} `;
      o.setPrefix(bullet, mode === "lynx" ? "bul" : "", f);
      kids(f);
      o.flush();
      return;
    }
    case "dl": {
      o.gap(1);
      if (mode === "line") { compactDl(el, o, f); o.gap(1); return; }
      kids(f);
      o.gap(1);
      return;
    }
    case "dt": o.flush(); kids(f); o.flush(); return;
    case "dd": o.flush(); kids({ ...f, indent: f.indent + (mode === "lynx" ? 6 : 4) }); o.flush(); return;
    case "table": table(el, o, f); return;
    case "tr": case "tbody": case "thead": case "tfoot": case "td": case "th": o.flush(); kids(f); o.flush(); return;
    case "form": {
      o.flush();
      const prev = ctx.form;
      if (ctx.o.forms) {
        ctx.forms.push({ action: el.getAttribute("action") || "", items: [] });
        ctx.form = ctx.forms.length - 1;
      } else if (el.querySelector("input[name=q]")) ctx.search ??= el.getAttribute("action") || "search.ice/";
      kids(f);
      ctx.form = prev;
      o.flush();
      return;
    }
    case "a": {
      const href = el.getAttribute("href");
      if (!href) { kids(f); return; }
      const text = (el.textContent || "").replace(/\s+/g, " ").trim();
      const i = addItem(ctx, { kind: "a", href, text: ctx.o.translit ? translit(text) : text });
      if (mode === "line") {
        kids({ ...f, l: i, s: f.s });
        o.atom(`[${i + 1}]`, "ref", i, f);
        return;
      }
      if (ctx.o.numbered) o.atom(`[${i + 1}]`, "num", undefined, f);
      kids({ ...f, l: i, s: "a" });
      return;
    }
    case "img": {
      const alt = el.getAttribute("alt");
      const t = alt == null ? (mode === "lynx" ? "[INLINE]" : "[IMG]") : alt;
      if (t) o.atom(ctx.o.translit ? translit(t) : t, f.l != null ? f.s : "img", f.l, f);
      return;
    }
    case "input": {
      if (!ctx.o.forms) return;
      const type = (el.getAttribute("type") || "text").toLowerCase();
      const name = el.getAttribute("name") || "";
      const value = el.getAttribute("value") || "";
      if (type === "hidden") return;
      if (type === "submit" || type === "button" || type === "reset") {
        const label = value || "Submit";
        const i = addItem(ctx, { kind: "submit", text: label, name, value });
        o.atom(mode === "links" ? `[ ${label} ]` : label, "btn", i, f);
        return;
      }
      if (type === "checkbox" || type === "radio") {
        const i = addItem(ctx, { kind: "check", name, value: value || "on", checked: el.hasAttribute("checked") });
        const on = ctx.o.checks?.[i] ?? ctx.items[i].checked;
        o.atom(type === "radio" ? (on ? "(*)" : "( )") : on ? "[X]" : "[ ]", "btn", i, f);
        return;
      }
      const size = Math.max(4, Math.min(+(el.getAttribute("size") || 20), o.width - f.indent - 2));
      const i = addItem(ctx, { kind: "text", name, value, size });
      const v = ctx.o.values?.[i] ?? value;
      const shown = v.length > size ? v.slice(v.length - size) : v;
      o.atom(shown + "_".repeat(Math.max(0, size - shown.length)), "field", i, f);
      return;
    }
    case "select": {
      if (!ctx.o.forms) return;
      const opts = [...el.querySelectorAll("option")];
      const values = opts.map((x) => (x.textContent || "").trim());
      const selIx = Math.max(0, opts.findIndex((x) => x.hasAttribute("selected")));
      const i = addItem(ctx, { kind: "select", name: el.getAttribute("name") || "", options: values, value: values[selIx] ?? "" });
      const v = ctx.o.values?.[i] ?? values[selIx] ?? "";
      const wide = Math.max(...values.map((x) => x.length), 1);
      o.atom(mode === "links" ? `[${v.padEnd(wide, " ")}]` : `[${v.padEnd(wide, "_")}]`, "field", i, f);
      return;
    }
    case "b": case "strong": kids(f.l != null ? f : { ...f, s: mode === "line" ? f.s : tag === "strong" ? "strong" : "b" }); return;
    case "i": case "em": case "cite": case "var": kids(f.l != null ? f : { ...f, s: mode === "line" ? f.s : "em" }); return;
    case "code": case "tt": case "kbd": case "samp": kids(f.l != null ? f : { ...f, s: mode === "line" ? f.s : "code" }); return;
    default: kids(f);
  }
}

/** The first web page's look: <dl compact> with the term on the left and its text in a column. */
function compactDl(el: HTMLElement, o: Out, f: Fmt) {
  const col = Math.min(24, Math.floor(o.width / 3));
  const kids = [...el.children];
  for (let k = 0; k < kids.length; k++) {
    const dt = kids[k];
    if (dt.tagName.toLowerCase() !== "dt") { walk(dt, o, f); continue; }
    const dd = kids[k + 1]?.tagName.toLowerCase() === "dd" ? kids[++k] : null;
    const left = block(dt.childNodes, col - 2, o.ctx, { ...f, indent: 0 });
    const right = dd ? block(dd.childNodes, o.width - col, o.ctx, { ...f, indent: 0 }) : [];
    o.flush();
    const fits = left.length <= 1;
    if (fits) {
      const n = Math.max(left.length, right.length);
      for (let i = 0; i < n; i++) {
        const l = left[i] || [];
        const w = l.reduce((a, r) => a + r.t.length, 0);
        o.raw([...l, { t: " ".repeat(Math.max(1, col - w)) }, ...(right[i] || [])]);
      }
    } else {
      left.forEach((l) => o.raw(l));
      right.forEach((l) => o.raw([{ t: " ".repeat(col) }, ...l]));
    }
  }
}

function table(el: HTMLElement, o: Out, f: Fmt) {
  const ctx = o.ctx;
  const rows = [...el.querySelectorAll(":scope > tbody > tr, :scope > thead > tr, :scope > tfoot > tr, :scope > tr")];
  const cells = rows.map((tr) => [...tr.children].filter((c) => /^(td|th)$/i.test(c.tagName)) as HTMLElement[]);
  // Without table support a row is a line of text with its cells one after another.
  const stacked = () => {
    o.gap(0);
    for (const r of cells) {
      o.flush();
      r.forEach((c, k) => {
        if (k && o.pcs.length && !o.pcs[o.pcs.length - 1].sp) o.pcs.push({ t: "  ", s: "", sp: true });
        for (const n of c.childNodes) walk(n, o, c.tagName === "TH" && f.l == null ? { ...f, s: ctx.o.mode === "line" ? f.s : "b" } : f);
      });
      o.flush();
    }
    o.gap(0);
  };
  if (!ctx.o.tables || !cells.length) { stacked(); return; }
  const ncol = Math.max(...cells.map((r) => r.length));
  const border = ctx.o.mode === "links" && +(el.getAttribute("border") || 0) > 0;
  const pad = border ? 1 : 0;
  const sepw = border ? 1 : ctx.o.mode === "lynx" ? 2 : 1;
  const extra = border ? ncol + 1 + 2 * pad * ncol : (ncol - 1) * sepw;
  const avail = o.width - f.indent;
  // measure without registering links twice
  const dry = (): Ctx => ({ ...ctx, items: [...ctx.items], forms: ctx.forms.map((x) => ({ ...x, items: [...x.items] })) });
  const fmtOf = (c: HTMLElement): Fmt => ({ ...f, indent: 0, align: c.tagName === "TH" ? "c" : "l", s: c.tagName === "TH" && f.l == null ? "b" : f.s, depth: 0, ol: null });
  const maxW = new Array(ncol).fill(1), minW = new Array(ncol).fill(1);
  const d = dry();
  for (const r of cells) r.forEach((c, k) => {
    const ls = block(c.childNodes, 400, d, fmtOf(c));
    const w = Math.max(0, ...ls.map((l) => lineText(l).trimEnd().length));
    const word = Math.max(0, ...ls.flatMap((l) => lineText(l).split(/\s+/).map((x) => x.length)));
    maxW[k] = Math.max(maxW[k], w);
    minW[k] = Math.max(minW[k], Math.min(word, 24));
  });
  const sumMax = maxW.reduce((a, b) => a + b, 0), sumMin = minW.reduce((a, b) => a + b, 0);
  let widths: number[];
  if (sumMax + extra <= avail) widths = maxW;
  else if (ctx.o.mode === "lynx" || sumMin + extra > avail) { stacked(); return; }
  else {
    const room = avail - extra - sumMin, flex = sumMax - sumMin || 1;
    widths = minW.map((m, k) => m + Math.floor((room * (maxW[k] - minW[k])) / flex));
  }
  const box = ctx.o.frames === "box";
  const ch = box ? { h: "─", v: "│", tl: "┌", tm: "┬", tr: "┐", ml: "├", mm: "┼", mr: "┤", bl: "└", bm: "┴", br: "┘" } : { h: "-", v: "|", tl: "+", tm: "+", tr: "+", ml: "+", mm: "+", mr: "+", bl: "+", bm: "+", br: "+" };
  const ind: Run[] = f.indent ? [{ t: " ".repeat(f.indent) }] : [];
  const rule = (a: string, m: string, z: string): Line => [...ind, { t: a + widths.map((w) => ch.h.repeat(w + 2 * pad)).join(m) + z, s: "frame" }];
  o.gap(ctx.o.mode === "links" ? 0 : 1);
  if (border) o.raw(rule(ch.tl, ch.tm, ch.tr));
  cells.forEach((r, ri) => {
    const rendered = widths.map((w, k) => (r[k] ? block(r[k].childNodes, w, ctx, fmtOf(r[k])) : []));
    const hgt = Math.max(1, ...rendered.map((x) => x.length));
    for (let y = 0; y < hgt; y++) {
      const ln: Line = [...ind];
      if (border) ln.push({ t: ch.v, s: "frame" });
      widths.forEach((w, k) => {
        const cell = rendered[k][y] || [];
        const used = cell.reduce((a, x) => a + x.t.length, 0);
        if (pad) ln.push({ t: " " });
        ln.push(...cell, { t: " ".repeat(Math.max(0, w - used)) });
        if (pad) ln.push({ t: " " });
        if (border) ln.push({ t: ch.v, s: "frame" });
        else if (k < ncol - 1) ln.push({ t: " ".repeat(sepw) });
      });
      o.raw(ln);
    }
    if (border && ri < cells.length - 1) o.raw(rule(ch.ml, ch.mm, ch.mr));
  });
  if (border) o.raw(rule(ch.bl, ch.bm, ch.br));
  o.gap(ctx.o.mode === "links" ? 0 : 1);
}

/** Lay out an HTML page as text lines for a terminal of o.cols columns. */
export function layout(html: string, opts: Opts): Doc {
  const o = { forms: true, tables: false, frames: "box" as const, numbered: false, translit: false, margin: 0, ...opts };
  const tpl = document.createElement("template");
  tpl.innerHTML = html;
  const ctx: Ctx = { o, items: [], forms: [], form: -1, search: null };
  const f: Fmt = { indent: o.margin, align: "l", s: "", pre: false, depth: 0, ol: null, upper: false };
  const lines = block(tpl.content.childNodes, o.cols, ctx, f);
  // where each item first appears
  lines.forEach((ln, y) => {
    let x = 0;
    for (const r of ln) {
      if (r.l != null && ctx.items[r.l] && ctx.items[r.l].line < 0) { ctx.items[r.l].line = y; ctx.items[r.l].col = x; }
      x += r.t.length;
    }
  });
  return { lines, items: ctx.items, forms: ctx.forms, search: ctx.search };
}

/** Plain text lines (source views, help screens): wrapped hard at cols. */
export function plain(text: string, cols: number, s = ""): Line[] {
  const out: Line[] = [];
  for (const raw of text.replace(/\t/g, "    ").split("\n")) {
    if (!raw) { out.push([]); continue; }
    for (let i = 0; i < raw.length; i += cols) out.push([{ t: raw.slice(i, i + cols), s: s || undefined }]);
  }
  return out;
}

// ---------- the screen: a grid of character cells ----------
export interface Cell { ch: string; c: string; l?: number; a?: string }
export type Grid = Cell[][];

export function grid(rows: number, cols: number, c = ""): Grid {
  return Array.from({ length: Math.max(0, rows) }, () => Array.from({ length: Math.max(0, cols) }, () => ({ ch: " ", c })));
}
/** Write text at (r, x); returns the column after it. */
export function put(g: Grid, r: number, x: number, text: string, c = "", extra: { l?: number; a?: string } = {}): number {
  const row = g[r];
  if (!row) return x;
  for (const ch of text) {
    if (x >= 0 && x < row.length) row[x] = { ch, c, ...extra };
    x++;
  }
  return x;
}
export function fill(g: Grid, r: number, x: number, w: number, c = "", ch = " ", extra: { l?: number; a?: string } = {}) {
  put(g, r, x, ch.repeat(Math.max(0, w)), c, extra);
}
/** Recolour cells without changing the characters. */
export function paint(g: Grid, r: number, x: number, w: number, c: string) {
  const row = g[r];
  if (!row) return;
  for (let i = x; i < x + w && i < row.length; i++) if (i >= 0) row[i] = { ...row[i], c };
}
export function putLine(g: Grid, r: number, x: number, ln: Line, cls: (run: Run) => string) {
  for (const run of ln) x = put(g, r, x, run.t, cls(run), run.l != null ? { l: run.l } : {});
}
export type FrameKind = "single" | "double" | "ascii";
const FR = {
  single: ["┌", "─", "┐", "│", "└", "┘", "├", "┤"],
  double: ["╔", "═", "╗", "║", "╚", "╝", "╟", "╢"],
  ascii: ["+", "-", "+", "|", "+", "+", "+", "+"],
};
export function frame(g: Grid, r: number, x: number, h: number, w: number, kind: FrameKind, c = "") {
  const [tl, hz, tr, vt, bl, br] = FR[kind];
  put(g, r, x, tl + hz.repeat(Math.max(0, w - 2)) + tr, c);
  for (let y = 1; y < h - 1; y++) { put(g, r + y, x, vt, c); put(g, r + y, x + w - 1, vt, c); }
  put(g, r + h - 1, x, bl + hz.repeat(Math.max(0, w - 2)) + br, c);
}
export function separator(g: Grid, r: number, x: number, w: number, kind: FrameKind, c = "") {
  const f = FR[kind];
  const left = kind === "double" ? "╟" : f[6], right = kind === "double" ? "╢" : f[7], hz = kind === "double" ? "─" : f[1];
  put(g, r, x, left + hz.repeat(Math.max(0, w - 2)) + right, c);
}

/** Highlight whereis hits in a line (case-insensitive unless asked). */
export function markHits(ln: Line, q: string, cs: boolean, s = "hit"): Line {
  if (!q) return ln;
  const text = lineText(ln);
  const hay = cs ? text : text.toLowerCase(), needle = cs ? q : q.toLowerCase();
  const marks: [number, number][] = [];
  for (let i = hay.indexOf(needle); i >= 0; i = hay.indexOf(needle, i + needle.length)) marks.push([i, i + needle.length]);
  if (!marks.length) return ln;
  const out: Line = [];
  let x = 0;
  for (const r of ln) {
    let start = 0;
    const cuts = new Set<number>([0, r.t.length]);
    for (const [a, b] of marks) { if (a > x && a < x + r.t.length) cuts.add(a - x); if (b > x && b < x + r.t.length) cuts.add(b - x); }
    const pts = [...cuts].sort((a, b) => a - b);
    for (let k = 0; k < pts.length - 1; k++) {
      start = pts[k];
      const seg = r.t.slice(start, pts[k + 1]);
      const abs = x + start;
      const inHit = marks.some(([a, b]) => abs >= a && abs < b);
      out.push({ t: seg, s: inHit ? s : r.s, l: r.l });
    }
    x += r.t.length;
  }
  return out;
}

export function hitLines(doc: Line[], q: string, cs: boolean): number[] {
  if (!q) return [];
  const needle = cs ? q : q.toLowerCase();
  const out: number[] = [];
  doc.forEach((l, i) => { const t = lineText(l); if ((cs ? t : t.toLowerCase()).includes(needle)) out.push(i); });
  return out;
}

/** Group a row of cells into spans for rendering. */
export interface Span { t: string; c: string; l?: number; a?: string }
export function spans(row: Cell[]): Span[] {
  const out: Span[] = [];
  for (const cell of row) {
    const last = out[out.length - 1];
    if (last && last.c === cell.c && last.l === cell.l && last.a === cell.a) last.t += cell.ch;
    else out.push({ t: cell.ch, c: cell.c, l: cell.l, a: cell.a });
  }
  return out;
}

/** Fit text into w columns, cutting with a trailing marker. */
export const clip = (s: string, w: number) => (s.length <= w ? s : w > 1 ? s.slice(0, w - 1) + "~" : s.slice(0, Math.max(0, w)));
