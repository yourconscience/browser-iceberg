// What Neon Make builds: small pages made of catalogue facts, saved as data and as plain HTML.
import { BROWSERS, byId, nameOf, years, field, type Browser, type Lang } from "$lib/catalog";
import { namesIn, searchIx } from "../shared/brain";

export type MakeKind = "timeline" | "quiz" | "sheet";
export interface Made { id: string; kind: MakeKind; title: string; ids: string[]; at: number }
export interface Question { q: string; opts: string[]; ok: number; id: string }

export const kindOf = (q: string): MakeKind => (/quiz|викторин|тест|вопрос/i.test(q) ? "quiz" : /timeline|хронолог|лент|history of/i.test(q) ? "timeline" : "sheet");
/** The browsers a request is about: named ones, the pages of the task, or the best search hits. */
export function subjects(q: string, pages: string[], lang: Lang): Browser[] {
  const named = namesIn(q);
  const open = pages.map((u) => byId[u.replace(/^wiki\.ice\//, "")]).filter(Boolean);
  const out = [...new Set([...named, ...(named.length > 1 ? [] : open)])];
  if (out.length < 3) for (const d of searchIx(q.replace(/quiz|timeline|table|sheet|викторин\S*|хронолог\S*|таблиц\S*|about|про/gi, " ") || "Netscape Firefox Chrome", lang, 8)) if (d.b && !out.includes(d.b)) out.push(d.b);
  for (const id of ["netscape", "firefox", "opera", "safari", "chrome"]) if (out.length < 3 && byId[id] && !out.includes(byId[id])) out.push(byId[id]);
  return out.slice(0, 8);
}
const h = (s: string) => [...s].reduce((a, c) => Math.imul(a ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);
const mix = <T,>(a: T[], seed: string) => a.map((x, i) => ({ x, k: h(seed + i) })).sort((m, n) => m.k - n.k).map((m) => m.x);
export function questions(bs: Browser[], lang: Lang, seed: string): Question[] {
  const L = (ru: string, en: string) => (lang === "ru" ? ru : en);
  const pick = (b: Browser, get: (x: Browser) => string, q: string): Question | null => {
    const right = get(b);
    const wrong = [...new Set(mix([...bs, ...BROWSERS], seed + b.id + q).map(get))].filter((v) => v && v !== right).slice(0, 2);
    if (wrong.length < 2) return null;
    const opts = mix([right, ...wrong], seed + q);
    return { q, opts, ok: opts.indexOf(right), id: b.id };
  };
  return bs.flatMap((b, i) => [
    i % 2 ? pick(b, (x) => field(x, "by", lang), L(`Кто сделал ${nameOf(b, lang)}?`, `Who made ${nameOf(b, lang)}?`)) : pick(b, (x) => String(x.born), L(`В каком году появился ${nameOf(b, lang)}?`, `In which year did ${nameOf(b, lang)} appear?`)),
  ]).filter((x): x is Question => !!x);
}
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
/** The same thing as a page that opens anywhere. */
export function html(m: Made, lang: Lang): string {
  const bs = m.ids.map((i) => byId[i]);
  const body = m.kind === "quiz"
    ? questions(bs, lang, m.id).map((q) => `<h3>${esc(q.q)}</h3><ul>${q.opts.map((o) => `<li>${esc(o)}</li>`).join("")}</ul><details><summary>${lang === "ru" ? "Ответ" : "Answer"}</summary>${esc(q.opts[q.ok])}</details>`).join("\n")
    : `<table><tr><th>${lang === "ru" ? "Браузер" : "Browser"}</th><th>${lang === "ru" ? "Годы" : "Years"}</th><th>${lang === "ru" ? "Движок" : "Engine"}</th><th>${lang === "ru" ? "Создатель" : "Made by"}</th></tr>${[...bs].sort((a, b) => a.born - b.born).map((b) => `<tr><td>${esc(nameOf(b, lang))}</td><td>${years(b)}</td><td>${esc(field(b, "eng", lang))}</td><td>${esc(field(b, "by", lang))}</td></tr>`).join("\n")}</table>`;
  return `<!doctype html><html lang="${lang}"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(m.title)}</title><style>body{font:16px/1.5 system-ui;max-width:760px;margin:40px auto;padding:0 16px}table{border-collapse:collapse;width:100%}td,th{padding:8px;border-bottom:1px solid #ddd;text-align:left}</style><h1>${esc(m.title)}</h1>\n${body}\n</html>\n`;
}
