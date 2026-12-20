// The assistants of phone browsers (AI Mode, Copilot, Alice, Aria, Leo) answer honestly: from the text
// of the open page, or from the encyclopedia of the .ice web, always with quotes and sources.
import { BROWSERS, nameOf, field, years, engineOf, parentsOf } from "$lib/catalog";
import { assist, type AskKind, type Reply } from "$sim/skins/distinct/kit";
import type { Mob } from "./mob.svelte";

const STOP = new Set("the a an and or of to in on for is are was were be it this that what who how why when where which with from about does did do can you me my i tell show give between vs versus browser browsers made make makes maker year years engine engines born who's какой какая какие какое что кто как зачем почему когда где это эта этот на в во и или о об про для из у ли же мне меня расскажи покажи найди браузер браузера браузеры браузере сделал создал создала год году лет движок движке появился вышел такое такой".split(" "));
const words = (q: string) => q.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 1 && !STOP.has(w));
const stem = (w: string) => w.slice(0, Math.max(3, Math.ceil(w.length * 0.75)));
const cut = (s: string) => s.split(/(?<=[.!?])\s+(?=[A-ZА-ЯЁ«“"])/);

/** Answer a question from the encyclopedia of wiki.ice. */
export function askWiki(m: Mob<any>, q: string): Reply {
  const lang = m.sim.lang, L = (ru: string, en: string) => m.t(ru, en);
  const ws = words(q), low = q.toLowerCase();
  if (!ws.length) return { text: L("Спросите про любой браузер айсберга: когда вышел, кто сделал, на каком движке.", "Ask about any browser on the iceberg: when it came out, who made it, which engine it runs on.") };
  const st = ws.map(stem);
  const scored = BROWSERS.map((b) => {
    const names = [b.id, nameOf(b, "ru"), nameOf(b, "en")].join(" ").toLowerCase();
    const body = [b[lang].h, ...b[lang].s, ...b[lang].f, field(b, "by", lang)].join(" ").toLowerCase();
    let n = 0;
    for (const w of st) n += (names.split(/[^\p{L}\p{N}]+/u).some((x) => x === w || x.startsWith(w)) ? 5 : 0) + (body.includes(w) ? 1 : 0);
    return { b, n: n - names.length / 500 };
  }).filter((x) => x.n > 0.5).sort((x, y) => y.n - x.n);
  if (!scored.length) return { text: L(`В энциклопедии ничего нет про «${ws.join(" ")}». Можно поискать по всей сети .ice.`, `The encyclopedia has nothing on “${ws.join(" ")}”. You can search the whole .ice network.`), act: { label: L("Искать в Ледорубе", "Search Icepick"), run: () => m.go("search.ice/?q=" + encodeURIComponent(q)) } };
  const b = scored[0].b, name = nameOf(b, lang);
  const links = scored.slice(0, 3).map((x) => ({ text: nameOf(x.b, lang), href: "wiki.ice/" + x.b.id }));
  const pool = [...b[lang].s, ...b[lang].f].flatMap(cut);
  if (/(когда|год|вышел|появил|when|year|born|release)/.test(low)) return { text: `${name}: ${years(b)}.`, quotes: pool.filter((s) => /\d{4}/.test(s)).slice(0, 2), links };
  if (/(кто|создал|сделал|автор|who|made|maker|creator)/.test(low)) return { text: L(`Создатель: ${field(b, "by", lang) || "в энциклопедии не указан"}.`, `Made by: ${field(b, "by", lang) || "the encyclopedia does not say"}.`), quotes: pool.slice(0, 1), links };
  if (/(движ|engine|основан|based)/.test(low)) { const ps = parentsOf(b.id); return { text: L(`Движок: ${field(b, "eng", lang) || engineOf(b).nameRu}.`, `Engine: ${field(b, "eng", lang) || engineOf(b).name}.`) + (ps.length ? " " + L("Родители: ", "Parents: ") + ps.map((p) => nameOf(p.b, lang)).join(", ") + "." : ""), links }; }
  const hit = pool.map((s) => ({ s, n: st.filter((w) => s.toLowerCase().includes(w)).length })).sort((x, y) => y.n - x.n).filter((x) => x.n).slice(0, 2).map((x) => x.s);
  return { text: L(`${name} (${years(b)}). ${b.ru.h}`, `${name} (${years(b)}). ${b.en.h}`), quotes: hit.length ? hit : pool.slice(0, 2), links };
}

/** The page first, the encyclopedia when the page does not know. */
export function answer(m: Mob<any>, q: string, kind: AskKind = "ask", usePage = true): Reply {
  // Facts about a browser (who, when, which engine) come from the encyclopedia, not from a passing mention.
  if (kind === "ask" && /(когда|кто|движ|when|who|engine)/i.test(q)) { const w = askWiki(m, q); if (w.links) return w; }
  if (usePage && m.page) {
    const r = assist(m.ui, kind, q);
    if (kind !== "ask" || r.quotes || r.bullets || (r.act && !/Ледоруб|Icepick/.test(r.act.label))) return r;
    const w = askWiki(m, q);
    return w.quotes ? { ...w, text: m.t("На странице этого нет, зато есть в энциклопедии. ", "The page does not say, but the encyclopedia does. ") + w.text } : r;
  }
  return askWiki(m, q);
}
