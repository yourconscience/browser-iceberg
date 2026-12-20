// The tables behind the qutebrowser skin: options, commands and default key bindings, with the
// browser's own names. Every option listed here really changes the simulation.

export interface Opt {
  n: string;
  t: "bool" | "enum" | "int" | "perc" | "str";
  d: string;
  v?: string[];
  min?: number;
  max?: number;
  ru: string;
  en: string;
}

export const OPTS: Opt[] = [
  { n: "colors.webpage.darkmode.enabled", t: "bool", d: "false", ru: "Затемнять все страницы, даже те, у которых нет тёмной темы.", en: "Render all web contents using a dark theme." },
  { n: "colors.webpage.preferred_color_scheme", t: "enum", d: "auto", v: ["auto", "light", "dark"], ru: "Какую тему просить у сайтов. auto: как в системе.", en: "Which colour scheme to ask sites for. auto follows the system." },
  { n: "completion.height", t: "perc", d: "50%", min: 15, max: 90, ru: "Высота списка подсказок, в процентах окна.", en: "Height of the completion, as a percentage of the window." },
  { n: "completion.show", t: "enum", d: "always", v: ["always", "auto", "never"], ru: "Когда показывать подсказки. auto: только по клавише Tab.", en: "When to show the completion. auto: only when Tab is pressed." },
  { n: "content.images", t: "bool", d: "true", ru: "Загружать картинки.", en: "Load images automatically in web pages." },
  { n: "content.javascript.enabled", t: "bool", d: "true", ru: "Включить JavaScript.", en: "Enable JavaScript." },
  { n: "downloads.position", t: "enum", d: "top", v: ["top", "bottom"], ru: "Где показывать полосу загрузок.", en: "Where to show the downloaded files." },
  { n: "fonts.default_size", t: "str", d: "10pt", ru: "Размер шрифта интерфейса, от 7pt до 20pt.", en: "Default font size of the interface, 7pt to 20pt." },
  { n: "hints.chars", t: "str", d: "asdfghjkl", ru: "Буквы для меток на ссылках.", en: "Characters used for hint strings." },
  { n: "hints.uppercase", t: "bool", d: "false", ru: "Показывать метки заглавными буквами.", en: "Make characters in hint strings uppercase." },
  { n: "scrolling.bar", t: "enum", d: "overlay", v: ["always", "never", "when-searching", "overlay"], ru: "Когда показывать полосу прокрутки.", en: "When to show the scrollbar." },
  { n: "scrolling.smooth", t: "bool", d: "false", ru: "Плавная прокрутка.", en: "Enable smooth scrolling for web pages." },
  { n: "search.incremental", t: "bool", d: "true", ru: "Искать по мере ввода.", en: "Find text on a page incrementally, renewing the search for each typed character." },
  { n: "statusbar.position", t: "enum", d: "bottom", v: ["top", "bottom"], ru: "Где находится строка состояния.", en: "Position of the status bar." },
  { n: "statusbar.show", t: "enum", d: "always", v: ["always", "never", "in-mode"], ru: "Когда показывать строку состояния. in-mode: только вне обычного режима.", en: "When to show the statusbar. in-mode: only outside of normal mode." },
  { n: "statusbar.widgets", t: "str", d: "keypress, search_match, url, scroll, history, tabs, progress", ru: "Что показывать в строке состояния и в каком порядке.", en: "List of widgets displayed in the statusbar, in order." },
  { n: "tabs.background", t: "bool", d: "false", ru: "Открывать новые вкладки из ссылок в фоне.", en: "Open new tabs (middle click or hints) in the background." },
  { n: "tabs.favicons.show", t: "enum", d: "always", v: ["always", "never", "pinned"], ru: "Когда показывать значки сайтов на вкладках.", en: "When to show favicons in the tab bar." },
  { n: "tabs.indicator.width", t: "int", d: "3", min: 0, max: 20, ru: "Ширина цветной полоски загрузки на вкладке, в пикселях.", en: "Width (in pixels) of the progress indicator (0 to disable)." },
  { n: "tabs.last_close", t: "enum", d: "ignore", v: ["ignore", "blank", "startpage", "default-page", "close"], ru: "Что делать, когда закрывают последнюю вкладку.", en: "How to behave when the last tab is closed." },
  { n: "tabs.position", t: "enum", d: "top", v: ["top", "bottom", "left", "right"], ru: "Сторона окна, где живут вкладки.", en: "Position of the tab bar." },
  { n: "tabs.show", t: "enum", d: "always", v: ["always", "never", "multiple"], ru: "Когда показывать вкладки. multiple: если их больше одной.", en: "When to show the tab bar. multiple: when there is more than one tab." },
  { n: "tabs.title.format", t: "str", d: "{audio}{index}: {current_title}", ru: "Шаблон заголовка вкладки. Поля: {audio} {index} {current_title} {host}.", en: "Format to use for the tab title. Fields: {audio} {index} {current_title} {host}." },
  { n: "tabs.width", t: "perc", d: "15%", min: 5, max: 50, ru: "Ширина вкладок, если они слева или справа.", en: "Width of the tab bar if it is vertical." },
  { n: "tabs.wrap", t: "bool", d: "true", ru: "После последней вкладки переходить к первой.", en: "Wrap when changing tabs." },
  { n: "url.default_page", t: "str", d: "search.ice", ru: "Страница для open без адреса и для новой вкладки.", en: "Page to open if :open -t/-b is used without URL." },
  { n: "url.start_pages", t: "str", d: "home.ice", ru: "Страница, с которой начинается работа.", en: "Page to open at the start." },
  { n: "window.hide_decoration", t: "bool", d: "false", ru: "Убрать заголовок окна.", en: "Hide the window decoration." },
  { n: "zoom.default", t: "perc", d: "100%", min: 30, max: 300, ru: "Масштаб страниц по умолчанию.", en: "Default zoom level." },
];
export const optOf = (n: string) => OPTS.find((o) => o.n === n);

/** name, ru, en, what its argument completes to ("req" = needs an argument, no completion). */
export type Arg = "url" | "opt" | "tab" | "help" | "qm" | "bm" | "bind" | "req" | "mode" | "dir";
export const CMDS: [string, string, string, Arg?][] = [
  ["back", "Назад по истории вкладки.", "Go back in the history of the current tab."],
  ["bind", "Назначить команду на клавишу.", "Bind a key to a command.", "bind"],
  ["bookmark-add", "Добавить страницу в закладки.", "Save the current page as a bookmark."],
  ["bookmark-del", "Удалить закладку.", "Delete a bookmark.", "bm"],
  ["bookmark-list", "Показать все закладки.", "Show all bookmarks/quickmarks."],
  ["bookmark-load", "Открыть закладку.", "Load a bookmark.", "bm"],
  ["clear-messages", "Убрать сообщения с экрана.", "Clear all message notifications."],
  ["close", "Закрыть окно.", "Close the current window."],
  ["config-clear", "Вернуть все настройки к исходным.", "Set all settings back to their default."],
  ["config-cycle", "Переключить настройку на следующее значение.", "Cycle an option between multiple values.", "opt"],
  ["config-unset", "Вернуть настройку к исходной.", "Unset an option.", "opt"],
  ["download", "Сохранить страницу на диск.", "Download the current page."],
  ["download-clear", "Убрать завершённые загрузки.", "Remove all finished downloads from the list."],
  ["forward", "Вперёд по истории вкладки.", "Go forward in the history of the current tab."],
  ["fullscreen", "Полный экран и обратно.", "Toggle fullscreen mode."],
  ["help", "Справка: клавиши, команды, настройки.", "Show help about a command or setting.", "help"],
  ["hint", "Подписать ссылки буквами.", "Start hinting."],
  ["history", "Показать историю.", "Show browsing history."],
  ["history-clear", "Очистить историю.", "Clear all browsing history."],
  ["home", "Открыть стартовую страницу.", "Open main startpage in current tab."],
  ["message-info", "Показать сообщение в окне.", "Show an info message in the statusbar.", "req"],
  ["messages", "Показать журнал сообщений.", "Show a log of past messages."],
  ["mode-enter", "Перейти в режим: insert или passthrough.", "Enter a key mode: insert or passthrough.", "mode"],
  ["navigate", "Перейти на уровень выше: navigate up.", "Open the parent address: navigate up.", "dir"],
  ["open", "Открыть адрес. -t: в новой вкладке, -b: в фоне.", "Open a URL. -t: in a new tab, -b: in a background tab.", "url"],
  ["print", "Напечатать страницу.", "Print the current page."],
  ["quickmark-del", "Удалить быструю закладку.", "Delete a quickmark.", "qm"],
  ["quickmark-load", "Открыть быструю закладку.", "Load a quickmark.", "qm"],
  ["quickmark-save", "Сохранить страницу как быструю закладку.", "Save the current page as a quickmark."],
  ["quit", "Выйти из браузера.", "Quit qutebrowser."],
  ["reload", "Обновить страницу.", "Reload the current tab."],
  ["repeat-command", "Повторить последнюю команду.", "Repeat the last executed command."],
  ["restart", "Перезапустить браузер.", "Restart qutebrowser."],
  ["scroll", "Прокрутить: up, down, left, right.", "Scroll the current tab: up, down, left, right.", "dir"],
  ["scroll-page", "Прокрутить на долю экрана.", "Scroll the frame page-wise.", "req"],
  ["scroll-to-perc", "Прокрутить к проценту страницы.", "Scroll to a specific percentage of the page."],
  ["search", "Искать текст на странице.", "Search for a text on the current page.", "req"],
  ["search-next", "К следующему совпадению.", "Continue the search to the next term."],
  ["search-prev", "К предыдущему совпадению.", "Continue the search to the previous term."],
  ["set", "Изменить настройку.", "Set an option.", "opt"],
  ["stop", "Остановить загрузку.", "Stop loading the current tab."],
  ["tab-clone", "Дублировать вкладку.", "Duplicate the current tab."],
  ["tab-close", "Закрыть вкладку.", "Close the current tab."],
  ["tab-focus", "Перейти к вкладке по номеру.", "Select the tab given as argument.", "tab"],
  ["tab-move", "Передвинуть вкладку: +, - или номер.", "Move the current tab: +, - or an index."],
  ["tab-mute", "Выключить или включить звук вкладки.", "Mute or unmute the current tab."],
  ["tab-next", "К следующей вкладке.", "Switch to the next tab."],
  ["tab-only", "Закрыть все вкладки, кроме этой.", "Close all tabs except for the current one."],
  ["tab-pin", "Закрепить или открепить вкладку.", "Pin or unpin the current tab."],
  ["tab-prev", "К предыдущей вкладке.", "Switch to the previous tab."],
  ["tab-select", "Выбрать вкладку по номеру или заголовку.", "Select tab by index or url/title best match.", "tab"],
  ["unbind", "Снять команду с клавиши.", "Unbind a keychain.", "bind"],
  ["undo", "Вернуть закрытую вкладку.", "Re-open the last closed tab."],
  ["version", "Показать сведения о браузере.", "Show version information."],
  ["view-source", "Показать исходный код страницы.", "Show the source of the current page."],
  ["yank", "Скопировать адрес, title или domain.", "Yank (copy) the URL, title or domain to the clipboard."],
  ["zoom", "Установить масштаб в процентах.", "Set the zoom level for the current tab."],
  ["zoom-in", "Увеличить.", "Increase the zoom level for the current tab."],
  ["zoom-out", "Уменьшить.", "Decrease the zoom level for the current tab."],
];
export const ALIAS: Record<string, string> = { q: "close", qa: "quit", wq: "quit", wqa: "quit", o: "open" };

/** Key chain -> command, as in the default configuration. */
export const BINDS: Record<string, string> = {
  ":": "cmd-set-text :", "/": "cmd-set-text /", "?": "cmd-set-text ?",
  o: "cmd-set-text -s :open", O: "cmd-set-text -s :open -t", xo: "cmd-set-text -s :open -b", go: "cmd-set-text :open {url}", gO: "cmd-set-text :open -t {url}",
  f: "hint", F: "hint all tab", ";b": "hint all tab-bg", ";y": "hint links yank", ";o": "hint links fill", gi: "hint inputs --first",
  H: "back", L: "forward", th: "back -t", tl: "forward -t", r: "reload", gu: "navigate up", gU: "navigate up -t",
  J: "tab-next", K: "tab-prev", d: "tab-close", u: "undo", co: "tab-only", ga: "open -t", gC: "tab-clone", gm: "tab-move", gJ: "tab-move +", gK: "tab-move -", T: "cmd-set-text -s :tab-focus", gt: "cmd-set-text -s :tab-select", g0: "tab-focus 1", g$: "tab-focus -1",
  j: "scroll down", k: "scroll up", h: "scroll left", l: "scroll right", gg: "scroll-to-perc 0", G: "scroll-to-perc", "<Ctrl-d>": "scroll-page 0 0.5", "<Ctrl-u>": "scroll-page 0 -0.5", "<Ctrl-f>": "scroll-page 0 1", "<Ctrl-b>": "scroll-page 0 -1",
  n: "search-next", N: "search-prev",
  yy: "yank", yt: "yank title", yd: "yank domain", pp: "open {clipboard}", Pp: "open -t {clipboard}",
  m: "quickmark-save", b: "cmd-set-text -s :quickmark-load", B: "cmd-set-text -s :quickmark-load -t", M: "bookmark-add", gb: "cmd-set-text -s :bookmark-load", gB: "cmd-set-text -s :bookmark-load -t",
  i: "mode-enter insert", "<Ctrl-v>": "mode-enter passthrough",
  "+": "zoom-in", "-": "zoom-out", "=": "zoom",
  ss: "cmd-set-text -s :set", sk: "cmd-set-text -s :bind", Ss: "set", Sh: "history", Sb: "bookmark-list", Sq: "bookmark-list",
  gf: "view-source", gd: "download", cd: "download-clear", ".": "repeat-command",
  "<F5>": "reload", "<F11>": "fullscreen", "<Ctrl-t>": "open -t", "<Ctrl-w>": "tab-close", "<Ctrl-Shift-T>": "undo", "<Ctrl-p>": "tab-pin", "<Alt-m>": "tab-mute", "<Ctrl-h>": "home", "<Ctrl-s>": "stop", "<Ctrl-Alt-p>": "print", "<Ctrl-q>": "quit", ZZ: "quit", ZQ: "quit",
  ...Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8].map((n) => ["<Alt-" + n + ">", "tab-focus " + n])), "<Alt-9>": "tab-focus -1",
};

/** Groups of the key table on qute://help. */
export const KEYGROUPS: [string, string, string[]][] = [
  ["Открыть", "Open", ["o", "O", "go", "xo", ":", "pp"]],
  ["Ссылки", "Links", ["f", "F", ";b", ";y", ";o", "gi"]],
  ["История вкладки", "Tab history", ["H", "L", "r", "gu", "th"]],
  ["Вкладки", "Tabs", ["J", "K", "d", "u", "ga", "T", "gC", "co", "gJ", "<Alt-1>"]],
  ["Прокрутка", "Scrolling", ["j", "k", "gg", "G", "<Ctrl-d>", "<Ctrl-u>"]],
  ["Поиск", "Search", ["/", "?", "n", "N"]],
  ["Закладки и копирование", "Marks and yanking", ["m", "b", "M", "gb", "yy", "yt"]],
  ["Масштаб и режимы", "Zoom and modes", ["+", "-", "=", "i", "<Ctrl-v>", "<F11>"]],
  ["Страницы qute://", "qute:// pages", ["Ss", "Sh", "Sb", "ss", "sk", "gf"]],
];
