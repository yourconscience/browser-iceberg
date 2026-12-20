// Skills every assistant of the family has (Alice, Marusya): open a site, weather, time, a coin, sums,
// a random browser. Everything else goes to the open page and the index.
import { BROWSERS, nameOf } from "$lib/catalog";
import type { Cr } from "./kit.svelte";
import type { AskSkill } from "./CrAsk.svelte";

export function baseSkill(cr: Cr, q: string): AskSkill | null {
  const sim = cr.sim;
  const t = (ru: string, en: string) => cr.t(ru, en);
  const s = q.toLowerCase().replace(/[?!.]+$/, "");
  const open: [RegExp, string, string, string][] = [
    [/новост|ведомост|news|gazette/, "news.ice/", "Открываю «Ледовые ведомости».", "Opening The Ice Gazette."], [/энциклопед|encyclop|wiki/, "wiki.ice/", "Открываю энциклопедию.", "Opening the encyclopedia."],
    [/пингвин|penguin/, "penguin.ice/", "Открываю страничку Пингвина.", "Opening Penguin's page."], [/тест|rendering test/, "test.ice/", "Открываю тест рендеринга.", "Opening the rendering test."], [/древо|tree/, "wiki.ice/tree", "Открываю древо браузеров.", "Opening the family tree."],
  ];
  if (/^(открой|зайди|покажи|включи|open|go to|show)/.test(s)) for (const [re, u, ru, en] of open) if (re.test(s)) return { text: t(ru, en), run: () => sim.go(u) };
  if (/погод|weather/.test(s)) return { text: t("Сейчас на льдине минус двенадцать, облачно. К вечеру похолодает до минус семнадцати, завтра выглянет солнце.", "It is twelve below on the floe, cloudy. Seventeen below by evening, and the sun comes out tomorrow."), chips: [t("Открой новости", "Open the news")] };
  if (/который час|сколько времени|time is it|what time/.test(s)) return { text: new Date().toLocaleTimeString(cr.ru ? "ru-RU" : "en-GB", { hour: "2-digit", minute: "2-digit" }) };
  if (/монет|flip a coin|heads or tails/.test(s)) return { text: Math.random() < 0.5 ? t("Орёл!", "Heads!") : t("Решка!", "Tails!"), chips: [t("Подбрось монетку", "Flip a coin")] };
  const sum = s.replace(/сколько будет|посчитай|how much is|what is|calculate|=/g, "").replace(/,/g, ".").replace(/[×x*]/g, "*").replace(/[:÷]/g, "/").trim();
  const m = sum.match(/^(-?\d+(?:\.\d+)?)\s*([-+*/])\s*(-?\d+(?:\.\d+)?)$/);
  if (m) { const a = +m[1], c = +m[3], v = m[2] === "+" ? a + c : m[2] === "-" ? a - c : m[2] === "*" ? a * c : a / c; return { text: Number.isFinite(v) ? String(Math.round(v * 1e6) / 1e6) : t("На ноль делить не буду.", "I won't divide by zero.") }; }
  if (/сюрприз|случайн|посоветуй|surprise|random/.test(s)) { const x = BROWSERS[Math.floor(Math.random() * BROWSERS.length)]; return { text: t(`Почитайте про ${nameOf(x, "ru")}: ${x.ru.h}`, `Read about ${nameOf(x, "en")}: ${x.en.h}`), run: () => sim.go("wiki.ice/" + x.id) }; }
  return null;
}
