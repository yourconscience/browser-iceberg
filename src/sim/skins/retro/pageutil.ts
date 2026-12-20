// Helpers for the retro skins: static copies of pages for background windows, the classes the
// viewport gives a page, and text encodings (a Russian page read as Latin-1 or KOI8-R turns into
// the gibberish everyone saw in the nineties).
import type { Sim } from "$lib/sim.svelte";

/** The class list the viewport gives a page, for drawing a still copy of it in a background window. */
export function pageClasses(sim: Sim, ua: string) {
  const c = sim.caps;
  return ["pr", "ua-" + ua, ...Object.keys(c).filter((k) => c[k]).map((k) => "f-" + k)].join(" ");
}

const CP1251_HI = "АБВГДЕЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯабвгдежзийклмнопрстуфхцчшщъыьэюя";
// KOI8-R bytes 0xC0..0xFF
const KOI8_HI = "юабцдефгхийклмнопярстужвьызшэщчъЮАБЦДЕФГХИЙКЛМНОПЯРСТУЖВЬЫЗШЭЩЧЪ";
// Latin-1 bytes 0xC0..0xFF
const LATIN1_HI = Array.from({ length: 64 }, (_, i) => String.fromCharCode(0xc0 + i)).join("");

export type Enc = "auto" | "cp1251" | "koi8" | "latin1";

/** Text written in Windows-1251 and read in another encoding. */
export function misread(s: string, as: Enc) {
  if (as === "auto" || as === "cp1251") return s;
  const table = as === "koi8" ? KOI8_HI : LATIN1_HI;
  let out = "";
  for (const ch of s) {
    const i = CP1251_HI.indexOf(ch);
    if (i >= 0) out += table[i];
    else if (ch === "Ё") out += as === "koi8" ? "Ё" : "\u00a8";
    else if (ch === "ё") out += as === "koi8" ? "ё" : "\u00b8";
    else out += ch;
  }
  return out;
}

/** The page's text nodes misread in another encoding; markup is kept. */
export function recodeHtml(html: string, as: Enc) {
  if (as === "auto" || as === "cp1251" || !/[А-яЁё]/.test(html)) return html;
  const t = document.createElement("template");
  t.innerHTML = html;
  const w = document.createTreeWalker(t.content, NodeFilter.SHOW_TEXT);
  for (let n = w.nextNode(); n; n = w.nextNode()) n.textContent = misread(n.textContent ?? "", as);
  t.content.querySelectorAll("input[value]").forEach((i) => i.setAttribute("value", misread(i.getAttribute("value") ?? "", as)));
  return t.innerHTML;
}

export const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/** A date in the simulated year, e.g. 14.02.1996 or Feb 14, 1996. */
export function simDate(year: number, lang: string, d = new Date()) {
  const x = new Date(year, d.getMonth(), d.getDate(), d.getHours(), d.getMinutes());
  return lang === "ru"
    ? `${String(x.getDate()).padStart(2, "0")}.${String(x.getMonth() + 1).padStart(2, "0")}.${year} ${x.getHours()}:${String(x.getMinutes()).padStart(2, "0")}`
    : x.toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });
}
