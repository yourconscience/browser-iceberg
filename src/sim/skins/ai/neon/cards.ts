// Neon Cards: reusable prompts. A card reads pages in a set way; a website agent drives them.
import type { Op } from "../shared/brain";
import type { Skill } from "../shared/AiComposer.svelte";

export type CardCat = "read" | "compare" | "agent" | "make";
export interface Card extends Skill { cat: CardCat; ops?: Op[]; all?: boolean; own?: boolean; hue: number }
type T = (ru: string, en: string) => string;
export const store = (t: T): Card[] => [
  { id: "key", name: "key-points", icon: "lightbulb", cat: "read", ops: ["summary"], hue: 262, text: t("Главное на странице: по одной фразе из каждого раздела", "The gist of a page: one sentence from each section") },
  { id: "fact", name: "fact-sheet", icon: "list-checks", cat: "read", ops: ["facts"], hue: 205, text: t("Годы, движок, создатель и платформы списком", "Years, engine, maker and platforms as a list") },
  { id: "map", name: "page-map", icon: "tree-structure", cat: "read", ops: ["outline"], hue: 168, text: t("Оглавление страницы, каждый пункт ведёт к месту", "A page's contents, each item jumps to its place") },
  { id: "link", name: "link-hunter", icon: "link", cat: "read", ops: ["links"], hue: 28, text: t("Все выходы со страницы: внутри сети и наружу", "Every way out of a page: inside the web and beyond") },
  { id: "vs", name: "versus", icon: "columns", cat: "compare", ops: ["compare"], all: true, hue: 332, text: t("Таблица по всем страницам задачи", "A table across every page of the task") },
  { id: "dig", name: "task-digest", icon: "stack", cat: "compare", ops: ["summary"], all: true, hue: 290, text: t("Сводка по каждой странице задачи", "A digest of every page in the task") },
  { id: "book", name: "guestbook-agent", icon: "pencil-simple", cat: "agent", hue: 225, text: t("Распишись в гостевой книге Пингвина", "Sign Penguin's guestbook") },
  { id: "news", name: "gazette-agent", icon: "newspaper", cat: "agent", hue: 14, text: t("Что писали в новостях в 2008 году?", "What was in the news in 2008?") },
  { id: "coll", name: "collector", icon: "browsers", cat: "agent", hue: 186, text: t("Открой во вкладках всё про Opera", "Open everything about Opera in tabs") },
  { id: "quiz", name: "quiz-maker", icon: "graduation-cap", cat: "make", hue: 48, text: t("Викторина про Netscape, Firefox, Opera и Chrome", "A quiz about Netscape, Firefox, Opera and Chrome") },
  { id: "time", name: "timeline-maker", icon: "rows", cat: "make", hue: 152, text: t("Хронология Netscape, Firefox, Opera, Safari и Chrome", "A timeline of Netscape, Firefox, Opera, Safari and Chrome") },
];
export const hueOf = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7);
