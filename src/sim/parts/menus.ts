// Standard menus with working items, for skins that have a menu bar. Every item does something:
// navigates, opens a dialog with real content, toggles a state, copies, saves or finds.
// Skins compose these and add their own items; labels follow the browser's UI language.
import type { Sim } from "$lib/sim.svelte";
import { display } from "$lib/sim.svelte";

export interface MenuItem {
  label: string;
  /** Shortcut shown on the right, e.g. "Ctrl+N". Display only. */
  key?: string;
  act?: () => void;
  checked?: boolean;
  disabled?: boolean;
  sep?: boolean;
  items?: MenuItem[];
}
export interface Menu { label: string; items: MenuItem[] }

export const SEP: MenuItem = { label: "", sep: true };

/** ru: the browser's own interface is Russian (IE in Russia, Konqueror, Yandex, Amigo). */
const L = (sim: Sim, ru: string, en: string, uiRu?: boolean) => ((uiRu ?? sim.lang === "ru") ? ru : en);

export function copySelection() {
  const text = getSelection()?.toString() ?? "";
  if (!text) return;
  navigator.clipboard?.writeText(text).catch(() => document.execCommand("copy"));
}

/** Download the current page's HTML as a file: Save As does save something. */
export function savePage(sim: Sim) {
  const html = `<!doctype html><meta charset="utf-8"><title>${sim.tab?.title ?? ""}</title>\n${sim.page?.html ?? ""}`;
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([html], { type: "text/html" }));
  a.download = (sim.url.replace(/[^a-z0-9.]+/gi, "_").replace(/_+$/, "") || "page") + ".html";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

/** A print job that runs: progress dialog, then done. */
export function printPage(sim: Sim, ru?: boolean) {
  const title = sim.tab?.title || sim.url;
  sim.alert(L(sim, `Печать «${title}»...\nСтраница 1 из 1 отправлена на принтер.`, `Printing "${title}"...\nPage 1 of 1 sent to the printer.`, ru), {
    title: L(sim, "Печать", "Print", ru), icon: "info",
  });
}

export function findDialog(sim: Sim, ru?: boolean) {
  sim.prompt(L(sim, "Найти:", "Find what:", ru), sim.find?.q ?? "", (q) => sim.findIn(q), { title: L(sim, "Найти", "Find", ru) });
}

export function fileMenu(sim: Sim, o: { ru?: boolean; label?: string; newWindow?: boolean } = {}): Menu {
  const ru = o.ru;
  return {
    label: o.label ?? L(sim, "Файл", "File", ru),
    items: [
      { label: L(sim, o.newWindow === false ? "Новая вкладка" : "Новое окно", o.newWindow === false ? "New Tab" : "New Window", ru), key: "Ctrl+N", act: () => sim.newTab() },
      { label: L(sim, "Открыть адрес...", "Open Location...", ru), key: "Ctrl+L", act: () => sim.openLocation() },
      SEP,
      { label: L(sim, "Сохранить как...", "Save As...", ru), key: "Ctrl+S", act: () => savePage(sim) },
      { label: L(sim, "Печать...", "Print...", ru), key: "Ctrl+P", act: () => printPage(sim, ru) },
      SEP,
      { label: L(sim, "Закрыть", "Close", ru), key: "Ctrl+W", act: () => sim.exit() },
    ],
  };
}

export function editMenu(sim: Sim, o: { ru?: boolean } = {}): Menu {
  const ru = o.ru;
  return {
    label: L(sim, "Правка", "Edit", ru),
    items: [
      { label: L(sim, "Копировать", "Copy", ru), key: "Ctrl+C", act: copySelection },
      { label: L(sim, "Выделить всё", "Select All", ru), key: "Ctrl+A", act: () => sim.selectAll() },
      SEP,
      { label: L(sim, "Найти...", "Find...", ru), key: "Ctrl+F", act: () => findDialog(sim, ru) },
      { label: L(sim, "Найти далее", "Find Again", ru), key: "F3", act: () => sim.findStep(1), disabled: !sim.find?.count },
    ],
  };
}

export function viewMenu(sim: Sim, o: { ru?: boolean; extra?: MenuItem[] } = {}): Menu {
  const ru = o.ru;
  return {
    label: L(sim, "Вид", "View", ru),
    items: [
      ...(o.extra?.length ? [...o.extra, SEP] : []),
      { label: L(sim, "Обновить", "Reload", ru), key: "F5", act: () => sim.reload() },
      { label: L(sim, "Остановить", "Stop", ru), key: "Esc", act: () => sim.stop(), disabled: !sim.tab?.busy },
      SEP,
      { label: L(sim, "Крупнее", "Zoom In", ru), key: "Ctrl++", act: () => sim.zoomIn() },
      { label: L(sim, "Мельче", "Zoom Out", ru), key: "Ctrl+-", act: () => sim.zoomOut() },
      { label: L(sim, "Обычный размер", "Actual Size", ru), key: "Ctrl+0", act: () => sim.setZoom(1), disabled: sim.zoom === 1 },
      SEP,
      { label: L(sim, "Исходный код страницы", "Page Source", ru), key: "Ctrl+U", act: () => sim.newTab("view-source:" + sim.url) },
    ],
  };
}

export function goMenu(sim: Sim, o: { ru?: boolean; label?: string } = {}): Menu {
  const ru = o.ru;
  const recent = [...sim.visits].reverse().slice(0, 8);
  return {
    label: o.label ?? L(sim, "Переход", "Go", ru),
    items: [
      { label: L(sim, "Назад", "Back", ru), key: "Alt+←", act: () => sim.back(), disabled: !sim.canBack },
      { label: L(sim, "Вперёд", "Forward", ru), key: "Alt+→", act: () => sim.fwd(), disabled: !sim.canFwd },
      { label: L(sim, "Домой", "Home", ru), act: () => sim.home() },
      ...(recent.length ? [SEP, ...recent.map((v) => ({ label: v.title || display(v.url, sim.modern), act: () => sim.go(v.url) }))] : []),
    ],
  };
}

export function bookmarksMenu(sim: Sim, o: { ru?: boolean; label?: string } = {}): Menu {
  const ru = o.ru;
  const on = sim.isBookmarked();
  return {
    label: o.label ?? L(sim, "Закладки", "Bookmarks", ru),
    items: [
      { label: on ? L(sim, "Убрать закладку", "Remove Bookmark", ru) : L(sim, "Добавить закладку", "Add Bookmark", ru), key: "Ctrl+D", act: () => sim.toggleBookmark() },
      SEP,
      ...sim.bookmarks.map((b) => ({ label: b.title, act: () => sim.go(b.url) })),
    ],
  };
}

export function historyMenu(sim: Sim, o: { ru?: boolean } = {}): Menu {
  const ru = o.ru;
  const all = [...sim.visits].reverse();
  return {
    label: L(sim, "Журнал", "History", ru),
    items: [
      { label: L(sim, "Назад", "Back", ru), act: () => sim.back(), disabled: !sim.canBack },
      { label: L(sim, "Вперёд", "Forward", ru), act: () => sim.fwd(), disabled: !sim.canFwd },
      { label: L(sim, "Восстановить закрытую вкладку", "Reopen Closed Tab", ru), act: () => sim.reopenClosed(), disabled: !sim.closed.length },
      ...(all.length ? [SEP, ...all.slice(0, 12).map((v) => ({ label: v.title || v.url, act: () => sim.go(v.url) }))] : []),
    ],
  };
}

export function helpMenu(sim: Sim, o: { ru?: boolean; about?: string } = {}): Menu {
  const ru = o.ru;
  return {
    label: L(sim, "Справка", "Help", ru),
    items: [
      { label: o.about ?? L(sim, `О программе ${sim.b.sim.ver}`, `About ${sim.b.sim.ver}`, ru), act: () => sim.go("about:") },
      { label: L(sim, "Статья в энциклопедии", "Encyclopedia article", ru), act: () => sim.go("wiki.ice/" + sim.b.id) },
      { label: L(sim, "Древо браузеров", "Browser family tree", ru), act: () => sim.go("wiki.ice/tree") },
      SEP,
      { label: L(sim, "Карточка на айсберге", "Card on the iceberg", ru), act: () => sim.info() },
    ],
  };
}

/** Options that period browsers had: toggling image loading for real. */
export function imagesItem(sim: Sim, ru?: boolean): MenuItem {
  const on = sim.caps.img === 1;
  return { label: L(sim, "Загружать изображения", "Auto Load Images", ru), checked: on, act: () => sim.setCap("img", !on) };
}
