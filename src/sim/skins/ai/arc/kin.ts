// Arc and the browsers that carry it on. They share one skin (../Arc.svelte): the sidebar, spaces,
// the command bar, Peek. This file says what each of them does differently: names, layout, colours,
// what it can and cannot do. Taken from their own screenshots, READMEs and source, December 2026.
export type Pair = [string, string];
export interface KinSpace { id: string; name: Pair; icon: string; h1: number; h2: number; s: number; bg?: Pair }
export interface KinPin { id: string; url: string; title: Pair; space?: string; folder?: string }

export interface Kin {
  name: string;
  /** Address in the sidebar, like Arc, or in a bar over the page. */
  bar: "side" | "top";
  /** The user can move the address between the two. */
  barMoves?: boolean;
  /** Address in the middle of the bar. */
  mid?: boolean;
  favCols: number;
  /** Favorites as a row of small icons at the bottom instead of tiles. */
  favDock?: boolean;
  /** The order of buttons in the sidebar's head. */
  head: "arc" | "left" | "bare";
  /** The sidebar's foot: Arc's, or Crest's with the sidebar button on the left and the archive on the right. */
  foot: "arc" | "crest";
  /** Light letters on the sidebar in both themes. */
  darkSide?: boolean;
  newTabLast?: boolean;
  little: string | null;
  split: boolean;
  /** What two pages side by side are called, if not Split View. */
  splitName?: string;
  boosts: boolean;
  folders: boolean;
  /** Old tabs go away by themselves. */
  timer: boolean;
  blocker?: boolean;
  engines?: boolean;
  /** A chat about the page: its name. */
  ask?: string;
  work?: boolean;
  /** Agents connected from outside work in tabs of their own (Bark). */
  agents?: boolean;
  /** What a space is called: "пространство" or "профиль". */
  w: { one: Pair; gen: Pair; many: Pair; newOne: Pair; into: Pair; library: Pair; archive: Pair; archived: Pair; clear: Pair };
  field: Pair;
  empty: { h?: Pair; p: Pair };
  spaces: KinSpace[];
  favs: KinPin[];
  pins: KinPin[];
  folder?: { id: string; name: Pair; space: string };
}

const SPACE: Kin["w"] = {
  one: ["Пространство", "Space"], gen: ["пространства", "space"], many: ["Пространства", "Spaces"], newOne: ["Новое пространство", "New Space"], into: ["Перенести в пространство", "Move to Space"],
  library: ["Библиотека", "Library"], archive: ["Архив", "Archive"], archived: ["Вкладки «Сегодня» в архиве", "Today tabs archived"], clear: ["Очистить", "Clear"],
};
const FAVS: KinPin[] = [
  { id: "f1", url: "wiki.ice/", title: ["Энциклопедия", "Encyclopedia"] },
  { id: "f2", url: "news.ice/", title: ["Ледовые ведомости", "The Ice Gazette"] },
  { id: "f3", url: "search.ice/", title: ["Ледоруб", "Icepick"] },
  { id: "f4", url: "test.ice/", title: ["Тест рендеринга", "Rendering test"] },
];
const TREE: Pair = ["Древо браузеров", "Browser family tree"];
const PENGUIN: Pair = ["Страничка Пингвина", "Penguin's Home Page"];
const NOTHING: Pair = ["Здесь пока ничего не открыто.", "Nothing is open here yet."];
/** The browser's own article, then what it grew from, in a folder where folders exist. */
const pins = (id: string, name: string, folder = true): KinPin[] => [
  { id: "p1", url: "wiki.ice/" + id, title: [name, name], space: "s1" },
  { id: "p2", url: "wiki.ice/arc", title: ["Arc", "Arc"], space: "s1", folder: folder ? "d1" : undefined },
  { id: "p3", url: "wiki.ice/tree", title: TREE, space: "s1", folder: folder ? "d1" : undefined },
  { id: "p4", url: "penguin.ice/", title: PENGUIN, space: "s2" },
  { id: "p5", url: "w3.ice/", title: ["World Wide Web", "World Wide Web"], space: "s2" },
];
const ROOTS = { id: "d1", name: ["Корни", "Roots"] as Pair, space: "s1" };

const ARC: Kin = {
  name: "Arc", bar: "side", favCols: 4, head: "arc", foot: "arc", little: "Little Arc", split: true, boosts: true, folders: true, timer: true, w: SPACE,
  field: ["Поиск или адрес", "Search or Enter URL..."], empty: { p: ["В этом пространстве ничего не открыто.", "Nothing is open in this space."] },
  spaces: [
    { id: "s1", name: ["Льдина", "Floe"], icon: "planet", h1: 205, h2: 186, s: 1 },
    { id: "s2", name: ["Ретро", "Retro"], icon: "game-controller", h1: 26, h2: 344, s: 1 },
  ],
  favs: FAVS,
  pins: [
    { id: "p1", url: "wiki.ice/arc", title: ["Arc", "Arc"], space: "s1" },
    { id: "p2", url: "wiki.ice/tree", title: TREE, space: "s1" },
    { id: "p3", url: "penguin.ice/", title: PENGUIN, space: "s2" },
    { id: "p4", url: "w3.ice/", title: ["World Wide Web", "World Wide Web"], space: "s2" },
  ],
};

const KIN: Record<string, Kin> = {
  arc: ARC,
  cra: {
    ...ARC, name: "Cra", bar: "top", barMoves: true, mid: true, head: "bare", little: "Little Window", folder: ROOTS, pins: pins("cra", "Cra"),
    favs: [...FAVS, { id: "f5", url: "penguin.ice/", title: PENGUIN }, { id: "f6", url: "wiki.ice/tree", title: TREE }, { id: "f7", url: "w3.ice/", title: ["World Wide Web", "World Wide Web"] }, { id: "f8", url: "home.ice/", title: ["Льдина", "The Floe"] }],
    spaces: [
      { id: "s1", name: ["Студия", "Studio"], icon: "palette", h1: 250, h2: 350, s: .8, bg: ["linear-gradient(175deg, #dcd9f6, #ece3f6 45%, #fbe6e6)", "linear-gradient(175deg, #2a2742, #2d2436 50%, #35232a)"] },
      { id: "s2", name: ["Сад", "Garden"], icon: "leaf", h1: 152, h2: 178, s: .9 },
    ],
  },
  ardia: {
    ...ARC, name: "Ardia", bar: "top", barMoves: true, favCols: 3, head: "bare", newTabLast: true, little: "Little Ardia", boosts: false, blocker: true, folder: ROOTS, pins: pins("ardia", "Ardia"), favs: FAVS.slice(0, 3),
    w: { one: ["Профиль", "Profile"], gen: ["профиля", "profile"], many: ["Профили", "Profiles"], newOne: ["Новый профиль", "New Profile"], into: ["Перенести в профиль", "Move to Profile"], library: ["Библиотека", "Library"], archive: ["Недавно убранные", "Recently Cleaned"], archived: ["Вкладки убраны", "Tabs cleaned up"], clear: ["Прибраться", "Tidy Up"] },
    field: ["Поиск или адрес", "Search or type a URL"], empty: { h: ["Touch grass.", "Touch grass."], p: NOTHING },
    spaces: [
      { id: "s1", name: ["Личное", "Personal"], icon: "leaf", h1: 350, h2: 352, s: .5, bg: ["linear-gradient(180deg, #e5cdd2, #ecdcdf 60%, #efe3e4)", "linear-gradient(180deg, #3a2a2e, #2b2123 60%, #241c1e)"] },
      { id: "s2", name: ["Работа", "Work"], icon: "briefcase", h1: 205, h2: 186, s: .7 },
    ],
  },
  crest: {
    ...ARC, name: "Crest", head: "bare", foot: "crest", darkSide: true, little: "Quick Window", boosts: false, engines: true, folder: ROOTS, pins: pins("crest", "Crest"),
    w: { ...SPACE, library: ["История и архив", "History and Archive"], archived: ["Вкладки убраны в архив", "Tabs archived"], clear: ["Убрать", "Clean Up"] },
    field: ["Поиск или адрес", "Search or enter address"], empty: { p: ["У этого пространства свои куки, история и пароли.", "This space has its own cookies, history and passwords."] },
    spaces: [
      { id: "s1", name: ["Работа", "Work"], icon: "shield", h1: 214, h2: 208, s: 1, bg: ["linear-gradient(180deg, #111c30, #1c3049 55%, #315374)", "linear-gradient(180deg, #0c1524, #15253a 55%, #24405c)"] },
      { id: "s2", name: ["Дом", "Home"], icon: "house-simple", h1: 18, h2: 344, s: .9 },
    ],
  },
  nook: {
    ...ARC, name: "Nook", head: "left", little: null, boosts: false, timer: false, ask: "Nook", folder: ROOTS, pins: pins("nook", "Nook"),
    field: ["Поиск или адрес", "Search or enter URL"], empty: { p: NOTHING },
    spaces: [
      { id: "s1", name: ["Личное", "Personal"], icon: "dot-outline", h1: 232, h2: 240, s: .4, bg: ["linear-gradient(180deg, #eaeefc, #f3f4fc 60%, #f7f6fb)", "linear-gradient(180deg, #1d2030, #1a1b24 60%, #17171d)"] },
      { id: "s2", name: ["Работа", "Work"], icon: "briefcase", h1: 152, h2: 178, s: .5 },
      { id: "s3", name: ["Мастерская", "Workshop"], icon: "wrench", h1: 44, h2: 30, s: .6 },
    ],
  },
  ora: {
    ...ARC, name: "Ora", bar: "top", barMoves: true, mid: true, favCols: 3, head: "bare", little: null, split: false, boosts: false, folders: false, pins: pins("ora", "Ora", false), favs: FAVS.slice(0, 3),
    field: ["Искать в сети или ввести адрес...", "Search the web or enter url..."], empty: { h: ["Less noise, more browsing.", "Less noise, more browsing."], p: ["", ""] },
    spaces: [
      { id: "s1", name: ["Главное", "Main"], icon: "planet", h1: 30, h2: 28, s: .6, bg: ["linear-gradient(180deg, #fbf5ee, #f7ece0)", "linear-gradient(180deg, #1c1a19, #141414)"] },
      { id: "s2", name: ["Чтение", "Reading"], icon: "book-open-text", h1: 205, h2: 186, s: .5 },
    ],
  },
  dew: {
    ...ARC, name: "Dew", bar: "top", mid: true, favCols: 3, head: "bare", darkSide: true, little: "Mini-window", splitName: "Side Page", boosts: false, timer: false, blocker: true, ask: "Dew", folder: ROOTS, pins: pins("dew", "Dew"),
    favs: [...FAVS, { id: "f5", url: "penguin.ice/", title: PENGUIN }, { id: "f6", url: "wiki.ice/tree", title: TREE }],
    w: { one: ["Рабочее пространство", "Workspace"], gen: ["рабочего пространства", "workspace"], many: ["Рабочие пространства", "Workspaces"], newOne: ["Новое рабочее пространство", "New Workspace"], into: ["Перенести в рабочее пространство", "Move to Workspace"], library: ["Библиотека", "Library"], archive: ["Готово", "Done"], archived: ["Страницы отмечены как готовые", "Pages marked done"], clear: ["Очистить", "Clear"] },
    field: ["Найти страницу, команду или сайт", "Find a page, command or site"], empty: { h: ["Добро пожаловать в Dew", "Welcome to Dew"], p: ["Спокойный дом для интернета.", "A calm home for the internet."] },
    spaces: [
      { id: "s1", name: ["Дом", "Home"], icon: "house-simple", h1: 38, h2: 210, s: .45, bg: ["linear-gradient(180deg, #4d525a, #5d5a52 55%, #6c6250)", "linear-gradient(180deg, #24262b, #2d2b27 55%, #352f27)"] },
      { id: "s2", name: ["Студия", "Studio"], icon: "palette", h1: 28, h2: 350, s: .6 },
    ],
  },
  bark: {
    ...ARC, name: "Bark", little: null, darkSide: true, blocker: true, engines: true, agents: true, folder: ROOTS, pins: pins("bark", "Bark"),
    empty: { p: NOTHING },
    spaces: [
      { id: "s1", name: ["Личное", "Personal"], icon: "house", h1: 22, h2: 16, s: .35, bg: ["linear-gradient(180deg, #4a3428, #3b2a21 60%, #30231c)", "linear-gradient(180deg, #33251d, #2a1f19 60%, #231a15)"] },
      { id: "s2", name: ["Работа", "Work"], icon: "briefcase", h1: 262, h2: 230, s: .4, bg: ["linear-gradient(180deg, #2f2c46, #28253b 60%, #221f32)", "linear-gradient(180deg, #23212f, #1d1b27 60%, #181620)"] },
    ],
  },
  yab: {
    ...ARC, name: "Yab", little: null, blocker: true, engines: true, ask: "Yab", timer: false, folder: ROOTS, pins: pins("yab", "Yab"),
    field: ["Адрес или поиск", "Search or enter address"], empty: { p: NOTHING },
    spaces: [
      { id: "s1", name: ["Работа", "Work"], icon: "briefcase", h1: 232, h2: 218, s: .55, bg: ["linear-gradient(180deg, #d9ddfb, #e4e6fb 60%, #eceefb)", "linear-gradient(180deg, #1f2233, #1b1d2a 60%, #181a24)"] },
      { id: "s2", name: ["Личное", "Personal"], icon: "house-simple", h1: 18, h2: 344, s: .7 },
    ],
  },
  zephium: {
    ...ARC, name: "Zephium", head: "left", favDock: true, newTabLast: true, little: null, boosts: false, folders: false, timer: false, blocker: true, ask: "Zephium", work: true, pins: pins("zephium", "Zephium", false),
    field: ["Введите адрес", "Enter an address"], empty: { p: ["", ""] },
    spaces: [
      { id: "s1", name: ["Дом", "Home"], icon: "cloud", h1: 208, h2: 206, s: 1, bg: ["linear-gradient(180deg, #8ec3f3, #b9d9f5 32%, #e3eefa 62%, #f6f8fb)", "linear-gradient(180deg, #16294a, #1b2f4c 40%, #232e40 70%, #1c2230)"] },
      { id: "s2", name: ["Учёба", "Study"], icon: "graduation-cap", h1: 262, h2: 312, s: .7 },
    ],
  },
};

export const kinOf = (id: string): Kin => KIN[id] ?? ARC;
