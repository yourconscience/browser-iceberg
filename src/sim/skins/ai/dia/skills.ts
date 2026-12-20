// Dia's skills: saved prompts run with "/name". The built-in ones read the page in a fixed way,
// the user's own are questions answered from the tabs they are pointed at.
import type { Op } from "../shared/brain";
import type { Skill } from "../shared/AiComposer.svelte";

export interface DiaSkill extends Skill { ops?: Op[]; scope: "tab" | "all"; own?: boolean }
type T = (ru: string, en: string) => string;

export const builtin = (t: T): DiaSkill[] => [
  { id: "sum", name: "summarize", icon: "article", scope: "tab", ops: ["summary"], text: t("Коротко о странице: первая фраза каждого раздела", "The page in short: the first sentence of each section") },
  { id: "out", name: "outline", icon: "list-dashes", scope: "tab", ops: ["outline"], text: t("Все заголовки страницы по порядку", "Every heading of the page, in order") },
  { id: "lnk", name: "links", icon: "link-simple", scope: "tab", ops: ["links"], text: t("Куда ведёт эта страница", "Where this page leads") },
  { id: "fct", name: "facts", icon: "list-checks", scope: "tab", ops: ["facts"], text: t("Строки таблиц: годы, движок, создатель", "Rows of the tables: years, engine, maker") },
  { id: "cmp", name: "compare", icon: "columns", scope: "all", ops: ["compare"], text: t("Таблица по всем открытым вкладкам", "A table across all open tabs") },
  { id: "dig", name: "digest", icon: "newspaper", scope: "all", ops: ["summary"], text: t("Короткая сводка по каждой вкладке", "A short summary of every tab") },
];

/** The window tints of Dia: name, two colours of the frame in light, the accent. */
export const TINTS: { id: string; ru: string; en: string; a: string; b: string; acc: string; h: number }[] = [
  { id: "rose", ru: "Роза", en: "Rose", a: "#f7d3da", b: "#fbeaea", acc: "#b8506a", h: 345 },
  { id: "mint", ru: "Мята", en: "Mint", a: "#c3ecd7", b: "#dcf3ec", acc: "#23825a", h: 155 },
  { id: "sky", ru: "Небо", en: "Sky", a: "#cfdff6", b: "#e6edf8", acc: "#2f6fc1", h: 214 },
  { id: "peach", ru: "Персик", en: "Peach", a: "#f9d2c2", b: "#fbe9df", acc: "#bd5b34", h: 17 },
  { id: "lilac", ru: "Сирень", en: "Lilac", a: "#dfd3f5", b: "#efe9fa", acc: "#7650bd", h: 262 },
  { id: "stone", ru: "Камень", en: "Stone", a: "#e0dfdb", b: "#efeeeb", acc: "#57534a", h: 45 },
];
