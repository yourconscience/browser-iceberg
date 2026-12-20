// Comet's shortcuts: prompts run with "/name". Some read pages, some send the assistant to work.
import type { Op } from "../shared/brain";
import type { Skill } from "../shared/AiComposer.svelte";

export interface Shortcut extends Skill { ops?: Op[]; mode: "read" | "all" | "do"; own?: boolean }
type T = (ru: string, en: string) => string;
export const builtin = (t: T): Shortcut[] => [
  { id: "tldr", name: "tldr", icon: "article", mode: "read", ops: ["summary"], text: t("Кратко изложи эту страницу", "Summarize this page") },
  { id: "compare", name: "compare-tabs", icon: "columns", mode: "all", ops: ["compare"], text: t("Сравни все открытые вкладки в таблице", "Compare all my open tabs in a table") },
  { id: "book", name: "guestbook", icon: "cursor-click", mode: "do", text: t("Распишись в гостевой книге Пингвина", "Sign Penguin's guestbook") },
  { id: "y95", name: "news-1995", icon: "newspaper", mode: "do", text: t("Что писали в новостях в 1995 году?", "What was in the news in 1995?") },
  { id: "facts", name: "facts", icon: "list-checks", mode: "read", ops: ["facts"], text: t("Выпиши факты из таблиц страницы", "List the facts from this page's tables") },
  { id: "links", name: "links", icon: "link-simple", mode: "read", ops: ["links"], text: t("Собери все ссылки страницы", "Collect every link on this page") },
];
