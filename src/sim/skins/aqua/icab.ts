// iCab 3 (2006): the toolbar pictures (round grey Aqua buttons, drawn for this site) and the HTML
// checker behind the smiley. The checker really reads the page's HTML: unknown tags, tags and
// attributes outside the chosen HTML 4.01 flavour, end tags without a start tag, unclosed elements
// and bare ampersands, reported with line and column like iCab's Error Report.

const round = (glyph: string) =>
  `<svg viewBox="0 0 26 26" aria-hidden="true"><defs><linearGradient id="icg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fdfdfd"/><stop offset=".5" stop-color="#e4e4e4"/><stop offset=".52" stop-color="#d2d2d2"/><stop offset="1" stop-color="#f4f4f4"/></linearGradient></defs>` +
  `<circle cx="13" cy="13" r="11.5" fill="url(#icg)" stroke="#8a8a8a"/>${glyph}</svg>`;
export const IC = {
  back: round(`<path d="M15 8l-6 5 6 5z" fill="#333"/>`),
  fwd: round(`<path d="M11 8l6 5-6 5z" fill="#333"/>`),
  reload: round(`<path d="M17.5 12.5a4.5 4.5 0 1 1-1.4-3.3" fill="none" stroke="#333" stroke-width="1.8"/><path d="M15 6.6l2.8 2.7-3.7.8z" fill="#333"/>`),
  stop: round(`<path d="M9.5 9.5l7 7M16.5 9.5l-7 7" stroke="#333" stroke-width="2"/>`),
  source: round(`<path d="M9 7h6l2 2v10H9z" fill="#fff" stroke="#333"/><path d="M10.5 11h5M10.5 13h5M10.5 15h3.5" stroke="#333" stroke-width=".9"/>`),
  hotlist: round(`<path d="M9 8.5h1.5M9 12.5h1.5M9 16.5h1.5" stroke="#333" stroke-width="1.6"/><path d="M12 8.5h5M12 12.5h5M12 16.5h5" stroke="#333" stroke-width="1.4"/>`),
  print: round(`<path d="M9.5 7h7v4h-7z" fill="#fff" stroke="#333"/><path d="M7.5 11h11v5h-11z" fill="#bbb" stroke="#333"/><path d="M9.5 14h7v5h-7z" fill="#fff" stroke="#333"/>`),
  globe: `<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.5" fill="#6fa8f0" stroke="#2b5fb0"/><path d="M1.5 8h13M8 1.5c-3 3-3 10 0 13M8 1.5c3 3 3 10 0 13" fill="none" stroke="#fff" stroke-width=".9"/></svg>`,
  go: `<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="7" fill="#8a8a8a"/><path d="M4 8h6M8 5l3 3-3 3" fill="none" stroke="#fff" stroke-width="1.6"/></svg>`,
  phone: `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 2.5c1-.8 2-.6 2.6.3l1 1.6c.4.7.2 1.4-.4 1.8l-.7.5c.5 1.4 1.6 2.6 3 3.3l.6-.7c.5-.6 1.2-.7 1.8-.3l1.6 1c.9.6 1 1.7.2 2.6-2.6 2.8-11-5.6-9.1-10.1z" fill="#222"/></svg>`,
  rss: `<svg viewBox="0 0 22 12" aria-hidden="true"><rect width="22" height="12" rx="2" fill="#f08a1c"/><text x="11" y="9" text-anchor="middle" font-family="Verdana,sans-serif" font-size="7.5" font-weight="700" fill="#fff">RSS</text></svg>`,
  err: `<svg viewBox="0 0 14 14" aria-hidden="true"><path d="M7 1l6 11.5H1z" fill="#e8361f" stroke="#8a1406" stroke-width=".8"/><path d="M7 5v3.6" stroke="#fff" stroke-width="1.6"/><circle cx="7" cy="10.4" r=".9" fill="#fff"/></svg>`,
  warn: `<svg viewBox="0 0 14 14" aria-hidden="true"><path d="M3 6.5h2v6H3zM5.5 6.5l2.5-5c1.4 0 2 .8 1.7 2.2L9.3 5.8h2.4c.9 0 1.4.8 1.1 1.6l-1.5 4.4c-.2.5-.7.7-1.2.7H5.5z" fill="#f2b630" stroke="#8a5b00" stroke-width=".7"/></svg>`,
  key: `<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="5" cy="8" r="3.2" fill="none" stroke="#fff" stroke-width="1.6"/><path d="M8 8h7M12 8v3M14.5 8v2" stroke="#fff" stroke-width="1.6"/></svg>`,
};

/** The smiley: green and smiling for valid HTML, red and sad when the page has errors. */
export function smiley(ok: boolean) {
  const [a, b, line] = ok ? ["#b6f58e", "#3aa51c", "#1e5c0b"] : ["#ffb0a0", "#e0321c", "#7a1305"];
  const mouth = ok ? "M7.5 13.2c1.6 2 5.4 2 7 0" : "M7.5 15.6c1.6-2 5.4-2 7 0";
  return `<svg viewBox="0 0 22 22" aria-hidden="true"><defs><radialGradient id="sm${ok ? 1 : 0}" cx=".4" cy=".3" r=".8"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></radialGradient></defs><circle cx="11" cy="11" r="9.6" fill="url(#sm${ok ? 1 : 0})" stroke="${line}"/><circle cx="8" cy="8.6" r="1.3" fill="${line}"/><circle cx="14" cy="8.6" r="1.3" fill="${line}"/><path d="${mouth}" fill="none" stroke="${line}" stroke-width="1.5" stroke-linecap="round"/></svg>`;
}

// ---------- the checker ----------
export type Flavour = "transitional" | "strict";
export interface Problem { line: number; col: number; kind: "error" | "warning"; ru: string; en: string }

const BOTH = "a abbr acronym address area b base bdo big blockquote body br button caption cite code col colgroup dd del dfn div dl dt em fieldset form h1 h2 h3 h4 h5 h6 head hr html i img input ins kbd label legend li link map meta noscript object ol optgroup option p param pre q samp script select small span strong style sub sup table tbody td textarea tfoot th thead title tr tt ul var".split(" ");
/** In Transitional, not in Strict. */
const LOOSE = "applet basefont center dir font iframe isindex menu noframes s strike u".split(" ");
const VOID = new Set("area base basefont br col frame hr img input isindex link meta param".split(" "));
const OPTIONAL_END = new Set("p li dt dd tr td th thead tbody tfoot option colgroup html head body".split(" "));
const CORE = "id class style title lang dir onclick ondblclick onmousedown onmouseup onmouseover onmousemove onmouseout onkeypress onkeydown onkeyup".split(" ");
const ATTRS: Record<string, string[]> = {
  a: ["href", "name", "rel", "rev", "charset", "type", "hreflang", "accesskey", "tabindex", "shape", "coords", "onfocus", "onblur"],
  img: ["src", "alt", "width", "height", "usemap", "ismap", "longdesc", "name"],
  form: ["action", "method", "enctype", "accept", "name", "onsubmit", "onreset", "accept-charset"],
  input: ["type", "name", "value", "size", "maxlength", "checked", "disabled", "readonly", "src", "alt", "accept", "tabindex", "accesskey", "onfocus", "onblur", "onchange", "onselect", "usemap"],
  table: ["summary", "width", "border", "frame", "rules", "cellspacing", "cellpadding"],
  td: ["rowspan", "colspan", "headers", "abbr", "scope", "axis", "align", "valign", "char", "charoff"],
  th: ["rowspan", "colspan", "headers", "abbr", "scope", "axis", "align", "valign", "char", "charoff"],
  tr: ["align", "valign", "char", "charoff"],
  ol: [], ul: [], li: [], p: [], div: [], span: [], dl: [], dt: [], dd: [], h1: [], h2: [], h3: [], h4: [], h5: [], h6: [], b: [], i: [], small: [], em: [], strong: [], pre: [], hr: [], br: [],
  textarea: ["name", "rows", "cols", "disabled", "readonly", "tabindex", "accesskey", "onfocus", "onblur", "onselect", "onchange"],
  font: ["size", "color", "face"], center: [], u: [], s: [], strike: [],
};
/** Allowed in Transitional only. */
const LOOSE_ATTRS: Record<string, string[]> = {
  "*": ["align", "bgcolor", "background", "text", "link", "vlink", "alink"],
  a: ["target"], form: ["target"], img: ["border", "hspace", "vspace", "align"], table: ["align", "bgcolor"], td: ["nowrap", "bgcolor", "width", "height"], th: ["nowrap", "bgcolor", "width", "height"], tr: ["bgcolor"],
  ol: ["type", "start", "compact"], ul: ["type", "compact"], li: ["type", "value"], hr: ["noshade", "size", "width"], br: ["clear"], dl: ["compact"], pre: ["width"],
};
/** Elements whose content must be block level in Strict (form, body, blockquote). */
const BLOCK = new Set("address blockquote center dir div dl fieldset form h1 h2 h3 h4 h5 h6 hr isindex menu noframes noscript ol p pre table ul script".split(" "));

export function check(html: string, flavour: Flavour): Problem[] {
  const out: Problem[] = [];
  const known = new Set(flavour === "strict" ? BOTH : [...BOTH, ...LOOSE]);
  const lineStarts = [0];
  for (let i = 0; i < html.length; i++) if (html[i] === "\n") lineStarts.push(i + 1);
  const pos = (i: number) => { let lo = 0, hi = lineStarts.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (lineStarts[m] <= i) lo = m; else hi = m - 1; } return { line: lo + 1, col: i - lineStarts[lo] + 1 }; };
  const add = (i: number, kind: Problem["kind"], ru: string, en: string) => out.push({ ...pos(i), kind, ru, en });
  const stack: { tag: string; at: number }[] = [];
  const re = /<!--[\s\S]*?-->|<(\/?)([a-zA-Z][\w-]*)((?:\s+[^\s=>]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?)*)\s*\/?>|&(?![a-zA-Z][a-zA-Z0-9]*;|#\d+;|#x[0-9a-fA-F]+;)/g;
  for (let m = re.exec(html); m; m = re.exec(html)) {
    if (m[0].startsWith("<!--")) continue;
    if (m[0] === "&") { add(m.index, "error", "Символ «&» нужно писать как &amp;.", "& must be written as &amp;."); continue; }
    const end = !!m[1], tag = m[2].toLowerCase(), U = tag.toUpperCase();
    if (!known.has(tag)) {
      if (!end) add(m.index, "error", `Тега <${U}> нет в объявленном стандарте HTML.`, `The tag <${U}> is not part of the HTML standard which was declared for this document.`);
      continue;
    }
    if (end) {
      const k = stack.map((s) => s.tag).lastIndexOf(tag);
      if (k < 0) { add(m.index, "error", `Нет открывающего тега для </${U}>.`, `Can't find start tag for end tag </${U}>.`); continue; }
      for (const s of stack.slice(k + 1)) if (!OPTIONAL_END.has(s.tag)) add(m.index, "error", `Тег <${s.tag.toUpperCase()}> не закрыт до </${U}>.`, `The tag <${s.tag.toUpperCase()}> was not closed before </${U}>.`);
      stack.length = k;
      continue;
    }
    if (LOOSE.includes(tag)) add(m.index, "warning", `Тег <${U}> устарел; лучше использовать стили.`, `The tag <${U}> is deprecated and should be replaced by style sheets.`);
    if (flavour === "strict" && stack.length && stack[stack.length - 1].tag === "form" && !BLOCK.has(tag)) add(m.index, "error", `Тег <${U}> здесь не разрешён.`, `The tag <${U}> is not allowed here.`);
    const attrs = [...(m[3] ?? "").matchAll(/([^\s=>]+)(?:\s*=\s*("[^"]*"|'[^']*'|[^\s>]+))?/g)];
    for (const a of attrs) {
      const n = a[1].toLowerCase(), N = n.toUpperCase();
      const ok = CORE.includes(n) || (ATTRS[tag] ?? []).includes(n);
      const loose = LOOSE_ATTRS["*"].includes(n) || (LOOSE_ATTRS[tag] ?? []).includes(n);
      if (ok) continue;
      if (loose) {
        if (flavour === "strict") add(m.index, "error", `Атрибут ${N} не разрешён в теге <${U}>.`, `The attribute ${N} is not allowed in tag <${U}>.`);
        else add(m.index, "warning", `Атрибут ${N} в теге <${U}> устарел.`, `The attribute ${N} is deprecated in tag <${U}>.`);
        continue;
      }
      add(m.index, "error", `Атрибут ${N} не разрешён в теге <${U}>.`, `The attribute ${N} is not allowed in tag <${U}>.`);
    }
    if (tag === "img" && !attrs.some((a) => a[1].toLowerCase() === "alt")) add(m.index, "error", "У тега <IMG> обязателен атрибут ALT.", "The attribute ALT is required in tag <IMG>.");
    if (!VOID.has(tag)) {
      if (OPTIONAL_END.has(tag) && stack.length && stack[stack.length - 1].tag === tag && tag !== "html") stack.pop();
      stack.push({ tag, at: m.index });
    }
  }
  for (const s of stack) if (!OPTIONAL_END.has(s.tag)) add(s.at, "error", `Нет закрывающего тега для <${s.tag.toUpperCase()}>.`, `The end tag for <${s.tag.toUpperCase()}> is missing.`);
  return out;
}
