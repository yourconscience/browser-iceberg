// The Gecko family's shared brain: per-browser brand settings, about:config prefs that really
// change the simulation, windows (normal and private), tab groups, downloads, panels, blockers,
// Tor circuits and security levels. Skins in this folder draw it; the engine is the shared Sim.
import { untrack } from "svelte";
import type { Sim, Tab } from "$lib/sim.svelte";
import { display } from "$lib/sim.svelte";
import type { Page } from "$lib/sim.svelte";
import { load } from "$lib/web/web.js";
import { isReal, schemeOf } from "$lib/web/real";
import { loadsItself } from "$lib/live";
import type { Browser } from "$lib/catalog";
import { BROWSERS, nameOf } from "$lib/catalog";
import { prefs as sitePrefs } from "$lib/prefs.svelte";

export type Kind = "firefox" | "librewolf" | "waterfox" | "mullvad" | "tor" | "zen" | "floorp" | "palemoon" | "basilisk" | "seamonkey";
export type PV = boolean | number | string;

export interface Brand {
  kind: Kind;
  /** Product name as the UI writes it. */
  name: string;
  os: "win" | "linux" | "mac";
  /** Firefox View button and page. */
  view?: boolean;
  /** Firefox account button in the toolbar. */
  account?: boolean;
  /** Sync category in settings. */
  sync?: boolean;
  /** Sponsored shortcuts and stories on the new tab page. */
  sponsored?: boolean;
  /** Security level shield (Tor Browser, Mullvad Browser). */
  security?: boolean;
  /** Every window is private; no history is kept. */
  alwaysPrivate?: boolean;
  /** Waterfox: a status bar and private tabs inside normal windows. */
  statusbar?: boolean;
  privateTabs?: boolean;
  /** Waterfox's built-in ad and tracker blocker. */
  blocker?: boolean;
  /** Data collection section in Privacy settings. */
  telemetry?: boolean;
  /** Firefox Translations. */
  translations?: boolean;
  /** Extensions that ship with the browser, enabled. */
  bundled: string[];
  /** The page new tabs and the home button open. */
  home: string;
}

export const BRANDS: Record<Kind, Brand> = {
  firefox: { kind: "firefox", name: "Firefox", os: "win", view: true, account: true, sync: true, sponsored: true, telemetry: true, translations: true, bundled: [], home: "newtab" },
  librewolf: { kind: "librewolf", name: "LibreWolf", os: "linux", translations: true, bundled: ["ublock"], home: "newtab" },
  waterfox: { kind: "waterfox", name: "Waterfox", os: "win", account: true, sync: true, statusbar: true, privateTabs: true, blocker: true, translations: true, bundled: [], home: "newtab" },
  mullvad: { kind: "mullvad", name: "Mullvad Browser", os: "win", security: true, alwaysPrivate: true, bundled: ["ublock", "noscript"], home: "newtab" },
  tor: { kind: "tor", name: "Tor Browser", os: "linux", security: true, alwaysPrivate: true, bundled: ["noscript"], home: "about:tor" },
  zen: { kind: "zen", name: "Zen", os: "mac", sync: true, translations: true, bundled: [], home: "newtab" },
  floorp: { kind: "floorp", name: "Floorp", os: "win", account: true, sync: true, translations: true, bundled: [], home: "newtab" },
  palemoon: { kind: "palemoon", name: "Pale Moon", os: "win", bundled: [], home: "about:logopage" },
  basilisk: { kind: "basilisk", name: "Basilisk", os: "win", sync: true, bundled: [], home: "newtab" },
  seamonkey: { kind: "seamonkey", name: "SeaMonkey", os: "win", bundled: [], home: "home.ice/" },
};

// ---------- about:config ----------
/** Prefs shown in about:config. The ones with an effect are wired below (applyCaps, readers of gk.pref). */
export function prefDefaults(k: Kind): Record<string, PV> {
  const classic = k === "palemoon" || k === "basilisk" || k === "seamonkey";
  const tb = k === "tor" || k === "mullvad";
  const p: Record<string, PV> = {
    "browser.startup.homepage": k === "tor" ? "about:tor" : classic ? (k === "basilisk" ? "about:home" : "home.ice/") : "about:home",
    "browser.startup.page": 1,
    "browser.newtabpage.enabled": true,
    "browser.tabs.closeWindowWithLastTab": true,
    "browser.tabs.warnOnClose": false,
    "browser.urlbar.trimURLs": k !== "palemoon" && k !== "seamonkey",
    "browser.search.suggest.enabled": !tb,
    "permissions.default.image": 1,
    "javascript.enabled": true,
    "browser.display.use_document_fonts": 1,
    "places.history.enabled": !tb,
    "browser.privatebrowsing.autostart": tb,
    "general.smoothScroll": true,
    "ui.key.menuAccessKeyFocuses": true,
  };
  if (classic) {
    p["browser.tabs.onTop"] = k === "basilisk";
    if (k === "palemoon") p["browser.newtab.url"] = "about:logopage";
    if (k === "seamonkey") { p["browser.newtab.url"] = "about:blank"; p["browser.tabs.autoHide"] = true; }
    return p;
  }
  Object.assign(p, {
    "browser.newtabpage.activity-stream.showSearch": true,
    "browser.newtabpage.activity-stream.feeds.topsites": true,
    "browser.toolbars.bookmarks.visibility": k === "zen" ? "never" : "newtab",
    "browser.uidensity": 0,
    "browser.compactmode.show": false,
    "browser.tabs.groups.enabled": true,
    "browser.tabs.hoverPreview.enabled": true,
    "browser.ctrlTab.sortByRecentlyUsed": false,
    "browser.download.autohideButton": true,
    "browser.urlbar.suggest.history": true,
    "browser.urlbar.suggest.bookmark": true,
    "browser.urlbar.suggest.openpage": true,
    "reader.parse-on-load.enabled": true,
    "layout.css.prefers-color-scheme.content-override": 2,
    "privacy.resistFingerprinting": k === "librewolf" || tb,
    "privacy.resistFingerprinting.letterboxing": tb,
    "dom.security.https_only_mode": k === "librewolf" || tb,
    "extensions.activeThemeID": "default-theme@mozilla.org",
  });
  if (k !== "zen") {
    p["sidebar.revamp"] = true;
    p["sidebar.verticalTabs"] = false;
  }
  if (k === "firefox") {
    p["browser.newtabpage.activity-stream.showSponsoredTopSites"] = true;
    p["browser.newtabpage.activity-stream.feeds.section.topstories"] = true;
  }
  if (BRANDS[k].translations) p["browser.translations.enable"] = true;
  if (k === "librewolf") { p["webgl.disabled"] = true; p["identity.fxaccounts.enabled"] = false; }
  if (tb) p["browser.security_level.security_slider"] = 4;
  if (k === "tor") p["torbrowser.settings.quickstart.enabled"] = false;
  if (k === "zen") { p["zen.glance.enabled"] = true; p["zen.view.compact.hide-tabbar"] = true; p["zen.view.compact.hide-toolbar"] = true; }
  return p;
}

// ---------- the fictional trackers and ads of the .ice web ----------
export type TrackerKind = "ad" | "analytics" | "social" | "fingerprint";
export const TRACKERS: Record<string, [string, TrackerKind][]> = {
  "news.ice": [["ads.ice", "ad"], ["banners.ice", "ad"], ["pixel.ice", "analytics"], ["share.ice", "social"]],
  "search.ice": [["ads.ice", "ad"], ["metrics.ice", "analytics"]],
  "penguin.ice": [["counter.ice", "analytics"], ["ads.ice", "ad"], ["ring.ice", "social"]],
  "home.ice": [["metrics.ice", "analytics"]],
  "test.ice": [["pixel.ice", "analytics"], ["fp.ice", "fingerprint"]],
};
export const hostOf = (url: string) => url.replace(/^view-source:/, "").split(/[/?#]/)[0];
/** The 1997 home page has no HTTPS; everything else on the .ice web does. Real sites as they are. */
export const isHttp = (url: string) => hostOf(url) === "penguin.ice" || (isReal(url) && schemeOf(url) === "http:");
export const isWeb = (url: string) => !!url && url !== "newtab" && !url.startsWith("about:") && !url.startsWith("view-source:");

/** An ad the page shows when nothing blocks it. Fictional, like the rest of the .ice web. */
export function adFor(url: string, lang: "ru" | "en"): string | null {
  const L = (ru: string, en: string) => (lang === "ru" ? ru : en);
  const h = hostOf(url);
  if (h === "news.ice") return `<b>${L("Коньки для всей семьи", "Ice skates for the whole family")}</b><span>${L("Скидка 40% до конца зимы", "40% off until the end of winter")}</span><i>skates.ice</i>`;
  if (h === "search.ice") return `<b>${L("Тёплые варежки с доставкой на льдину", "Warm mittens delivered to your floe")}</b><span>${L("Реклама", "Sponsored")}</span><i>mittens.ice</i>`;
  if (h === "penguin.ice") return `<b>${L("ВЫ 1 000 000-Й ПОСЕТИТЕЛЬ!!!", "YOU ARE VISITOR 1,000,000!!!")}</b><span>${L("Нажмите, чтобы получить приз", "Click here to claim your prize")}</span><i>ads.ice</i>`;
  if (h === "test.ice") return `<b>${L("Проверьте свой браузер на скорость", "Is your browser fast enough?")}</b><span>${L("Бесплатный тест", "Free test")}</span><i>banners.ice</i>`;
  return null;
}

// ---------- Tor circuits ----------
export interface Hop { cc: string; ru: string; en: string; ip: string; guard?: boolean; bridge?: string }
const COUNTRIES: [string, string, string][] = [
  ["DE", "Германия", "Germany"], ["NL", "Нидерланды", "Netherlands"], ["SE", "Швеция", "Sweden"], ["FI", "Финляндия", "Finland"],
  ["CH", "Швейцария", "Switzerland"], ["IS", "Исландия", "Iceland"], ["CA", "Канада", "Canada"], ["FR", "Франция", "France"],
  ["AT", "Австрия", "Austria"], ["NO", "Норвегия", "Norway"], ["RO", "Румыния", "Romania"], ["LU", "Люксембург", "Luxembourg"],
  ["CZ", "Чехия", "Czechia"], ["US", "США", "United States"], ["EE", "Эстония", "Estonia"], ["DK", "Дания", "Denmark"],
];
// Documentation address ranges (RFC 5737): never someone's real relay.
const NETS = ["192.0.2.", "198.51.100.", "203.0.113."];
const pick = <T>(a: T[]) => a[Math.floor(Math.random() * a.length)];
/** A relay in a country and address range the circuit does not use yet, as Tor picks them. */
export function relay(used: Hop[] = []): Hop {
  const [cc, ru, en] = pick(COUNTRIES.filter(([c]) => !used.some((h) => h.cc === c)));
  const nets = NETS.filter((n) => !used.some((h) => h.ip.startsWith(n)));
  return { cc, ru, en, ip: pick(nets.length ? nets : NETS) + (2 + Math.floor(Math.random() * 250)) };
}

/** A made-up onion address for a .ice site: always the same for the same site. */
export function onionOf(host: string) {
  const A = "abcdefghijklmnopqrstuvwxyz234567";
  let h = 2166136261, out = host.replace(/\W/g, "").slice(0, 7);
  while (out.length < 55) { h = Math.imul(h ^ (host.charCodeAt(out.length % host.length) + out.length), 16777619) >>> 0; out += A[(h >>> 11) % 32]; }
  return out + "d.onion";
}

// ---------- sites: favicons, titles ----------
export const SITE_FAV: Record<string, [string, string, string]> = {
  "home.ice": ["Л", "F", "#1d6f9f"], "wiki.ice": ["W", "W", "#54595d"], "news.ice": ["В", "G", "#1f1f1f"],
  "test.ice": ["T", "T", "#e8590c"], "penguin.ice": ["П", "P", "#5b3fd1"], "w3.ice": ["W3", "W3", "#0b5394"], "search.ice": ["Л", "I", "#0f8a5f"],
};

export interface Group { id: number; name: string; color: string; collapsed: boolean; tabs: number[] }
export const GROUP_COLORS: [string, string, string, string][] = [
  ["blue", "#0060df", "Синий", "Blue"], ["purple", "#9059ff", "Фиолетовый", "Purple"], ["cyan", "#00a6c4", "Бирюзовый", "Cyan"],
  ["orange", "#e66a00", "Оранжевый", "Orange"], ["yellow", "#ffb700", "Жёлтый", "Yellow"], ["pink", "#e31587", "Розовый", "Pink"],
  ["green", "#2ac3a2", "Зелёный", "Green"], ["gray", "#5b5b66", "Серый", "Gray"], ["red", "#d70022", "Красный", "Red"],
];
export const groupColor = (c: string) => GROUP_COLORS.find((g) => g[0] === c)?.[1] ?? "#5b5b66";

export interface Win { id: number; priv: boolean; tabs: Tab[]; ti: number; groups: Group[] }
/** Split view: tab ids side by side; w holds their shares of the width. */
export interface Split { id: number; ids: number[]; dir: "row" | "col" | "grid"; w: number[] }
export interface Dl { id: number; name: string; url: string; size: number; at: number; kind: "page" | "shot"; blob?: Blob; gone?: boolean }

/** A row of a menu, panel or context menu. */
export interface Item {
  label?: string;
  icon?: string;
  key?: string;
  act?: () => void;
  checked?: boolean;
  radio?: boolean;
  disabled?: boolean;
  sep?: boolean;
  sub?: Item[];
  header?: string;
  /** Secondary line or right-side text. */
  hint?: string;
  /** Leave the menu open after the click. */
  keep?: boolean;
  /** Special rows of the Firefox app menu. */
  zoom?: boolean;
  account?: boolean;
  color?: string;
}

export const EXT_INFO: Record<string, { name: string; ru: string; en: string; icon: string; color: string }> = {
  ublock: { name: "uBlock Origin", ru: "Эффективный блокировщик рекламы и трекеров.", en: "Finally, an efficient blocker. Easy on CPU and memory.", icon: "shield-check", color: "#800000" },
  noscript: { name: "NoScript", ru: "Разрешает JavaScript и другое содержимое только доверенным сайтам. Через него работают уровни безопасности.", en: "Allows JavaScript and other active content only for trusted sites. Security levels work through it.", icon: "prohibit", color: "#2a6fb3" },
  darkreader: { name: "Dark Reader", ru: "Тёмная тема для каждого сайта.", en: "Dark mode for every website.", icon: "moon", color: "#22272e" },
  // XUL add-ons of Pale Moon and Basilisk
  abl: { name: "Adblock Latitude", ru: "Блокирует рекламу и трекеры. Классическое XUL-расширение.", en: "Blocks ads and trackers. A classic XUL extension.", icon: "hand", color: "#c70d2c" },
  stylem: { name: "Stylem", ru: "Пользовательские стили: тёмное оформление для любых сайтов.", en: "User styles: a dark look for any site.", icon: "paint-brush", color: "#3b6ea5" },
};
/** The extensions each browser's add-ons page offers. */
export const EXT_FOR = (k: Kind): string[] => (k === "palemoon" || k === "basilisk" ? ["abl", "stylem"] : k === "seamonkey" ? ["ublock"] : k === "tor" || k === "mullvad" ? ["noscript", "ublock"] : ["ublock", "darkreader", "noscript"]);

let nextWin = 1;
let nextDl = 1;
let nextGroup = 1;
let nextSplit = 1;

/** The navigation toolbar of each browser before customising. "url" is the address bar, "spring" a flexible space. */
export const BAR: Partial<Record<Kind, string[]>> = {
  firefox: ["sidebar", "back", "fwd", "reload", "spring", "url", "spring", "downloads", "account"],
  librewolf: ["sidebar", "back", "fwd", "reload", "spring", "url", "spring", "downloads"],
  waterfox: ["sidebar", "back", "fwd", "reload", "home", "url", "downloads"],
  mullvad: ["back", "fwd", "reload", "url", "security", "identity", "downloads"],
  tor: ["back", "fwd", "reload", "url", "security", "identity", "downloads"],
  floorp: ["sidebar", "back", "fwd", "reload", "home", "url", "downloads", "account"],
  zen: ["back", "fwd", "reload", "spring", "url", "spring"],
  palemoon: ["back", "fwd", "reload", "stop", "home", "url", "search", "downloads", "bookmarks"],
  basilisk: ["back", "fwd", "url", "search", "bookmarks", "downloads", "home"],
};

export class Gk {
  readonly sim: Sim;
  readonly b: Browser;
  readonly brand: Brand;
  readonly defaults: Record<string, PV>;
  /** The skin's root element: panels are positioned against it. */
  root: HTMLElement | null = null;
  compact = $state(false);

  prefs = $state<Record<string, PV>>({});
  /** "auto" follows the site theme the way Firefox follows the OS. */
  theme = $state<"auto" | "light" | "dark" | "alpenglow">("auto");
  ext = $state<Record<string, boolean>>({});

  panel = $state<{ id: string; top: number; left: number; right: number; bottom: number; data?: unknown } | null>(null);
  menu = $state<{ x: number; y: number; items: Item[] } | null>(null);
  sidebar = $state<string | null>(null);
  launcher = $state(false);
  sideWide = $state(true);
  findOpen = $state(false);
  findFocus = $state(0);
  urlFocus = $state(0);
  reader = $state<{ id: number; url: string } | null>(null);
  translated = $state<{ id: number; url: string } | null>(null);
  fullscreen = $state(false);
  minimized = $state(false);
  maximized = $state(true);
  /** The desktop took the window out of full size; with several windows, whether the front one fills the screen. */
  private down = $state(false);
  private fill = $state(false);
  get isMax() { return this.wins.length ? this.fill : this.maximized && !this.down; }
  /** How far the front window is moved to show the ones behind it. */
  get cascade() { return this.fill ? 0 : this.wins.length; }
  menubar = $state(false);
  toast = $state<string | null>(null);
  shot = $state<null | "pick" | "done">(null);
  troubleshoot = $state(false);
  /** Address bar search mode set from menus (bookmarks, tabs, history, search). */
  urlMode = $state<string | null>(null);
  /** Which tab opened which (for tree tabs and placing background tabs). */
  opener = $state<Record<number, number>>({});
  /** View > Page Style > No Style. */
  noStyle = $state(false);
  /** uBlock Origin's element zapper: the next click on the page removes that element. */
  zapper = $state(false);

  wins = $state<Win[]>([]);
  winId = nextWin++;
  priv = $state(false);
  /** Waterfox private tabs (tab ids) inside a normal window. */
  privTabs = $state<number[]>([]);
  groups = $state<Group[]>([]);
  downloads = $state<Dl[]>([]);
  /** Per-host exceptions: tracking protection off, blocker off, HTTP allowed. */
  site = $state<Record<string, { etp?: boolean; block?: boolean; http?: boolean }>>({});
  etpMode = $state<"standard" | "strict" | "custom">("standard");
  blockerOn = $state(true);
  account = $state<string | null>(null);
  syncedAt = $state(0);
  /** Tor: connection, bridges, circuits. */
  connected = $state(true);
  connecting = $state<{ p: number; step: string } | null>(null);
  bridge = $state<string | null>(null);
  guard: Hop = relay();
  circuits = $state<Record<string, Hop[]>>({});
  /** Sites opened through their .onion address. */
  onion = $state<Record<string, boolean>>({});
  /** Home page customisation (new tab wallpaper etc.). */
  ntWall = $state("none");
  configWarn = $state(true);
  /** uBlock Origin's "blocked since install" counter. */
  uboTotal = $state(0);
  bmFolder = $state<Record<string, string>>({});
  /** Saved settings of one skin: Waterfox's status bar, Zen's workspaces and compact mode, Floorp's panels. */
  x = $state<Record<string, any>>({});
  /** Navigation toolbar items in order (Customize Toolbar). */
  bar = $state<string[]>([]);
  splits = $state<Split[]>([]);
  /** The tab under the pointer, for the preview card. */
  hover = $state<{ id: number; x: number; y: number } | null>(null);

  /** Called before the active tab closes (workspaces). */
  beforeClose: ((t: Tab) => void) | null = null;
  /** A skin's own "new tab": Zen opens its floating address bar instead of a page. */
  newTabHook: (() => void) | null = null;

  private pubVisits: Sim["visits"];
  private toastTimer: ReturnType<typeof setTimeout> | undefined;

  constructor(sim: Sim, b: Browser, brand: Brand) {
    this.sim = sim;
    this.b = b;
    this.brand = brand;
    this.defaults = prefDefaults(brand.kind);
    this.prefs = { ...this.defaults, ...sim.getState<Record<string, PV>>("gk.prefs", {}) };
    this.theme = sim.getState("gk.theme", "auto");
    this.ext = { ...Object.fromEntries(brand.bundled.map((e) => [e, true])), ...sim.getState<Record<string, boolean>>("gk.ext", {}) };
    this.site = sim.getState("gk.site", {});
    this.etpMode = sim.getState("gk.etp", "standard");
    this.blockerOn = sim.getState("gk.blocker", true);
    this.account = sim.getState<string | null>("gk.account", null);
    this.ntWall = sim.getState("gk.wall", "none");
    this.configWarn = sim.getState("gk.configWarn", true);
    this.uboTotal = sim.getState("gk.ubo", 0);
    this.bridge = sim.getState<string | null>("gk.bridge", null);
    this.x = sim.getState("gk.x", {});
    this.bar = sim.getState("gk.bar", BAR[brand.kind] ?? []);
    this.pubVisits = sim.visits;
    if (brand.kind === "tor") this.connected = false;
    if (brand.alwaysPrivate) this.priv = false;

    sim.start = this.startUrl;
    sim.homeUrl = this.homeUrl;

    // Capabilities follow prefs, the security level and the site (Safer blocks scripts on HTTP).
    $effect(() => {
      const want = this.wantCaps(this.sim.url);
      const cur = this.sim.capsOverride;
      const same = Object.keys(want).length === Object.keys(cur).length && Object.keys(want).every((k) => cur[k] === want[k]);
      if (!same) untrack(() => (this.sim.capsOverride = want));
    });
    // Private windows, private tabs and "never remember history" keep no history.
    $effect(() => {
      const v = this.sim.visits;
      const off = this.noHistory;
      untrack(() => {
        if (off) { if (v !== this.pubVisits) this.sim.visits = this.pubVisits; }
        else this.pubVisits = v;
      });
    });
    // Home and new tab follow the settings.
    $effect(() => { this.sim.homeUrl = this.homeUrl; this.sim.start = this.startUrl; });
    // The engine loads one tab at a time: a background tab whose load was cut short finishes here.
    $effect(() => {
      const cur = this.sim.tab;
      const stuck = this.sim.tabs.filter((t) => t !== cur && t.busy && !loadsItself(t));
      if (!stuck.length) return;
      const id = setTimeout(() => { for (const t of stuck) if (t.busy && t !== this.sim.tab) this.finish(t); }, 500);
      return () => clearTimeout(id);
    });
    // Reader view and translation belong to one page of one tab.
    $effect(() => {
      const t = this.sim.tab, u = this.sim.url;
      untrack(() => {
        if (this.reader && (this.reader.id !== t?.id || this.reader.url !== u)) this.reader = null;
      });
    });
  }

  setX(k: string, v: unknown) { this.x[k] = v; this.saveX(); }
  saveX() { this.sim.setState("gk.x", this.x); }
  setBar(v: string[]) { this.bar = v; this.sim.setState("gk.bar", v); }
  resetBar() { this.setBar([...(BAR[this.brand.kind] ?? [])]); }
  get customizing() { return this.sim.url === "about:customizing"; }

  t(ru: string, en: string) { return this.sim.t(ru, en); }
  get lang() { return this.sim.lang; }

  // ---------- prefs ----------
  pref<T extends PV>(k: string): T { return (this.prefs[k] ?? this.defaults[k]) as T; }
  setPref(k: string, v: PV) {
    this.prefs[k] = v;
    const diff: Record<string, PV> = {};
    for (const [key, val] of Object.entries(this.prefs)) if (this.defaults[key] !== val) diff[key] = val;
    this.sim.setState("gk.prefs", diff);
    if (k === "extensions.activeThemeID") {
      const map: Record<string, Gk["theme"]> = { "firefox-compact-light@mozilla.org": "light", "firefox-compact-dark@mozilla.org": "dark", "firefox-alpenglow@mozilla.org": "alpenglow" };
      this.theme = map[String(v)] ?? "auto";
      this.sim.setState("gk.theme", this.theme);
    }
    if (/^(permissions|javascript|browser\.display|privacy\.resist|layout\.css|browser\.security_level)/.test(k)) this.refreshPage();
  }
  resetPref(k: string) {
    if (k in this.defaults) { this.setPref(k, this.defaults[k]); return; }
    delete this.prefs[k];
    const diff: Record<string, PV> = {};
    for (const [key, val] of Object.entries(this.prefs)) if (this.defaults[key] !== val) diff[key] = val;
    this.sim.setState("gk.prefs", diff);
  }
  setTheme(v: Gk["theme"]) {
    this.theme = v;
    this.sim.setState("gk.theme", v);
    const id = { auto: "default-theme@mozilla.org", light: "firefox-compact-light@mozilla.org", dark: "firefox-compact-dark@mozilla.org", alpenglow: "firefox-alpenglow@mozilla.org" }[v];
    if (this.prefs["extensions.activeThemeID"] !== undefined) { this.prefs["extensions.activeThemeID"] = id; this.setPref("extensions.activeThemeID", id); }
  }
  private finish(t: Tab) {
    const u = t.h[t.i] ?? "", sim = this.sim;
    if (!u.startsWith("view-source:")) {
      t.page = load(u, { b: this.b, lang: sim.pageLang ?? sim.lang, caps: sim.caps, sim: this.b.sim }) as Page;
      t.title = t.page.title;
      if (isWeb(u)) sim.visits = [...sim.visits.filter((v) => v.url !== u), { url: u, title: t.title, at: Date.now() }];
    }
    t.busy = false;
    t.progress = 0;
  }
  /** Reload the current page if it is a web page, so a changed setting shows. */
  refreshPage() { if (isWeb(this.sim.url)) this.sim.reload(); }

  get dark(): boolean {
    if (this.troubleshoot) return this.sim.dark;
    if (this.theme === "dark") return true;
    if (this.theme === "light" || this.theme === "alpenglow") return false;
    return this.sim.dark;
  }
  get level(): 1 | 2 | 4 { return (this.brand.security ? this.pref<number>("browser.security_level.security_slider") : 4) as 1 | 2 | 4; }
  setLevel(v: 1 | 2 | 4) { this.setPref("browser.security_level.security_slider", v); this.refreshPage(); }
  get letterbox() { return !this.compact && !!this.pref("privacy.resistFingerprinting.letterboxing"); }
  /** Pale Moon, Basilisk and SeaMonkey: the XUL interface from before Proton. */
  get classic() { return ["palemoon", "basilisk", "seamonkey"].includes(this.brand.kind); }
  get groupsOn() { return !this.classic && this.pref("browser.tabs.groups.enabled") !== false; }
  get vertical() { return !!this.pref("sidebar.verticalTabs"); }
  get density() { return this.compact ? 0 : Number(this.pref("browser.uidensity") ?? 0); }
  get homeUrl() {
    const h = String(this.pref("browser.startup.homepage") || "about:home");
    return h === "about:home" && this.brand.kind !== "basilisk" ? this.brand.home : h;
  }
  get newTabUrl() {
    if (this.brand.kind === "palemoon") return String(this.pref("browser.newtab.url") || "about:logopage");
    if (this.brand.kind === "seamonkey") return String(this.pref("browser.newtab.url") || "about:blank");
    if (this.pref("browser.newtabpage.enabled") === false) return "about:blank";
    return this.brand.home;
  }
  /** What a window opens with. SeaMonkey starts with the home page, though its new tabs are blank. */
  get startUrl() { return this.brand.kind === "seamonkey" ? this.homeUrl : this.newTabUrl; }
  get noHistory() {
    return this.priv || this.privTabActive || !this.pref("places.history.enabled") || !!this.pref("browser.privatebrowsing.autostart");
  }
  get privTabActive() { return !!this.sim.tab && this.privTabs.includes(this.sim.tab.id); }
  /** Dark pages: the site theme, the website appearance setting, Dark Reader. */
  get forceDark() {
    if ((this.ext.darkreader || this.ext.stylem) && !this.troubleshoot) return true;
    return this.pref<number>("layout.css.prefers-color-scheme.content-override") === 0;
  }

  wantCaps(url: string): Record<string, number> {
    const o: Record<string, number> = {};
    if (this.noStyle) { o.css = 0; o.css3 = 0; }
    if (this.pref<number>("permissions.default.image") === 2) o.img = 0;
    if (this.pref("javascript.enabled") === false) o.js = 0;
    if (this.pref<number>("browser.display.use_document_fonts") === 0) o.webfont = 0;
    const scheme = this.pref<number>("layout.css.prefers-color-scheme.content-override");
    if (this.pref("privacy.resistFingerprinting") || scheme === 1) o.dark = 0;
    if (this.brand.security && this.ext.noscript !== false) {
      const lv = this.level;
      if (lv <= 2) { o.webfont = 0; o.emoji = 0; }
      if (lv === 2 && isHttp(url)) o.js = 0;
      if (lv === 1) { o.js = 0; o.img = 0; }
    }
    return o;
  }

  // ---------- panels, menus, toasts ----------
  openPanel(id: string, anchor: string | Element | null = id, data?: unknown) {
    if (this.panel?.id === id) { this.panel = null; return; }
    this.menu = null;
    const el = typeof anchor === "string" ? this.root?.querySelector(`[data-anchor="${anchor}"]`) : anchor;
    const rr = this.root?.getBoundingClientRect();
    const r = el?.getBoundingClientRect();
    if (!rr) return;
    const box = r && r.width ? r : { top: rr.top + 40, bottom: rr.top + 40, left: rr.right - 60, right: rr.right - 20 };
    const s = this.scale();
    this.panel = { id, top: (box.top - rr.top) / s, bottom: (box.bottom - rr.top) / s, left: (box.left - rr.left) / s, right: (rr.right - box.right) / s, data };
  }
  closePanel() { this.panel = null; }
  /** Screen.svelte scales retro screens; turn client pixels into the skin's own. */
  scale() {
    const r = this.root;
    if (!r || !r.offsetWidth) return 1;
    return r.getBoundingClientRect().width / r.offsetWidth || 1;
  }
  openMenu(e: MouseEvent | { clientX: number; clientY: number }, items: Item[]) {
    const rr = this.root?.getBoundingClientRect();
    if (!rr) return;
    if ("preventDefault" in e) e.preventDefault();
    this.panel = null;
    const s = this.scale();
    this.menu = { x: (e.clientX - rr.left) / s, y: (e.clientY - rr.top) / s, items };
  }
  say(msg: string, ms = 2600) {
    this.toast = msg;
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => (this.toast = null), ms);
  }
  /** Close the topmost transient thing; true when something closed (Escape). */
  dismiss(): boolean {
    if (this.menu) { this.menu = null; return true; }
    if (this.panel) { this.panel = null; return true; }
    if (this.shot) { this.shot = null; return true; }
    if (this.fullscreen) { this.setFull(false); return true; }
    if (this.findOpen) { this.findOpen = false; this.sim.find = null; return true; }
    if (this.reader && this.sim.tab && this.reader.id === this.sim.tab.id) { this.reader = null; return true; }
    return false;
  }

  // ---------- tabs and windows ----------
  /** The tab title as the browser shows it, with names for its own pages. */
  titleOf(tab: Tab | undefined): string {
    if (!tab) return "";
    const url = tab.h[tab.i] ?? "";
    const about = url.startsWith("about:") ? url.slice(6).split(/[#?]/)[0] : null;
    const T = (ru: string, en: string) => this.t(ru, en);
    const n = this.brand.name;
    if (url === "newtab" || about === "home" || about === "newtab") return T("Новая вкладка", "New Tab");
    if (about) {
      const names: Record<string, string> = {
        preferences: T("Настройки", "Settings"), settings: T("Настройки", "Settings"), config: T("Расширенные настройки", "Advanced Preferences"),
        addons: T("Управление дополнениями", "Add-ons Manager"), firefoxview: "Firefox View", downloads: T("Загрузки", "Downloads"),
        privatebrowsing: T("Новая вкладка", "New Tab"), robots: "Gort! Klaatu barada nikto!", support: T("Информация для решения проблем", "Troubleshooting Information"),
        processes: T("Диспетчер задач", "Task Manager"), logins: T("Пароли", "Passwords"), torconnect: T("Подключение к Tor", "Connect to Tor"),
        tor: T("О Tor Browser", "About Tor Browser"), logopage: n, blank: T("Новая вкладка", "New Tab"), hub: "Floorp Hub",
        customizing: T(`Настройка ${n}`, `Customize ${n}`),
        "httpsonly": T("Безопасный сайт недоступен", "Secure Site Not Available"),
      };
      if (names[about]) return names[about];
    }
    if (tab.busy && !tab.page) return T("Загрузка...", "Loading...");
    return tab.title || display(url, true);
  }
  isPrivateTab(tab: Tab | undefined) { return !!tab && (this.priv || this.privTabs.includes(tab.id)); }

  newTab(url?: string) {
    if (url === undefined && this.newTabHook && !this.compact) { this.newTabHook(); return; }
    const priv = this.privTabActive && this.brand.privateTabs;
    this.sim.newTab(url ?? (this.priv ? "about:privatebrowsing" : this.newTabUrl));
    if (priv) this.privTabs = [...this.privTabs, this.sim.tab.id];
  }
  newPrivateTab() {
    this.sim.newTab("about:privatebrowsing");
    this.privTabs = [...this.privTabs, this.sim.tab.id];
  }
  closeTab(i = this.sim.ti) {
    const sim = this.sim;
    const t = sim.tabs[i];
    if (!t) return;
    // workspaces choose the next tab themselves, or put a new one in its place
    if (i === sim.ti && this.beforeClose) { this.beforeClose(t); i = sim.tabs.indexOf(t); }
    if (sim.tabs.length === 1 && this.pref("browser.tabs.closeWindowWithLastTab") !== false) { this.closeWindow(); return; }
    this.groups = this.groups.map((g) => ({ ...g, tabs: g.tabs.filter((id) => id !== t.id) })).filter((g) => g.tabs.length);
    const wasPriv = this.privTabs.includes(t.id);
    const mate = i === sim.ti ? this.splitOf(t.id)?.ids.find((x) => x !== t.id) : undefined;
    this.unsplit(t.id);
    sim.closeTab(i);
    if (mate !== undefined) sim.switchTab(sim.tabs.findIndex((x) => x.id === mate));
    if (wasPriv) {
      this.privTabs = this.privTabs.filter((id) => id !== t.id);
      sim.closed = sim.closed.slice(0, -1);
      if (!this.privTabs.length) this.say(this.t("Последняя приватная вкладка закрыта: её данные удалены.", "Last private tab closed: its data is gone."));
    }
  }
  closeTabs(ids: number[]) {
    for (const id of ids) {
      const i = this.sim.tabs.findIndex((t) => t.id === id);
      if (i >= 0 && this.sim.tabs.length > 1) this.closeTab(i);
    }
  }
  /** Firefox opens its own pages in an existing tab when there is one. */
  openAbout(url: string) {
    const base = url.split("#")[0];
    const i = this.sim.tabs.findIndex((t) => (t.h[t.i] ?? "").split("#")[0] === base);
    this.panel = null; this.menu = null;
    if (i >= 0) {
      this.sim.switchTab(i);
      if (this.sim.url !== url) this.sim.go(url);
      return;
    }
    const cur = this.sim.url;
    if (cur === "newtab" || cur === "about:blank" || cur === "about:privatebrowsing" || cur === this.brand.home) this.sim.go(url);
    else this.sim.newTab(url);
  }

  private swapIn(w: Win) {
    this.winId = w.id;
    this.priv = w.priv;
    this.groups = w.groups;
    this.hover = null;
    this.sim.tabs = w.tabs;
    this.sim.ti = Math.min(w.ti, w.tabs.length - 1);
    this.reader = null;
    this.sim.find = null;
    this.findOpen = false;
    if (this.sim.tab && !this.sim.tab.page && !this.sim.tab.busy) this.sim.reload();
  }
  private current(): Win { return { id: this.winId, priv: this.priv, tabs: this.sim.tabs, ti: this.sim.ti, groups: this.groups }; }
  newWindow(priv = false) {
    const sim = this.sim;
    if (sim.tab?.busy) sim.stop();
    this.panel = null; this.menu = null;
    this.wins = [...this.wins, this.current()];
    this.fill = false;
    this.winId = nextWin++;
    this.priv = priv && !this.brand.alwaysPrivate;
    this.groups = [];
    this.reader = null;
    sim.find = null;
    this.findOpen = false;
    sim.tabs = [];
    sim.ti = 0;
    this.minimized = false;
    sim.boot(this.priv ? "about:privatebrowsing" : this.startUrl);
  }
  focusWindow(id: number) {
    const w = this.wins.find((x) => x.id === id);
    if (!w) return;
    if (this.sim.tab?.busy) this.sim.stop();
    this.wins = [...this.wins.filter((x) => x.id !== id), this.current()];
    this.fill = false;
    this.swapIn(w);
  }
  /** Close the active window; the last one quits the browser. */
  closeWindow(force = false) {
    const go = () => {
      if (!this.wins.length) { this.quit(); return; }
      const wasPriv = this.priv;
      const w = this.wins[this.wins.length - 1];
      this.wins = this.wins.slice(0, -1);
      this.fill = false;
      this.swapIn(w);
      if (wasPriv && !this.priv && !this.wins.some((x) => x.priv)) {
        this.say(this.t("Все приватные окна закрыты: история поиска и посещений удалена.", "All private windows closed: search and browsing history cleared."));
      }
    };
    if (!force && this.pref("browser.tabs.warnOnClose") && this.sim.tabs.length > 1) {
      this.sim.confirm(this.t(`Закрыть ${this.sim.tabs.length} вкладок?`, `Close ${this.sim.tabs.length} tabs?`), go, {
        title: this.t("Закрыть вкладки?", "Close tabs?"), icon: "question",
        buttons: [{ label: this.t("Закрыть вкладки", "Close tabs"), primary: true, act: go }, { label: this.t("Отмена", "Cancel") }],
      });
      return;
    }
    go();
  }
  quit() { this.sim.exit(); }
  /** Ask the desktop to move the window ("simwindow" events); true when some desktop reacted. */
  private async desk(what: string): Promise<boolean> {
    const chain: Element[] = [];
    for (let e = this.root?.parentElement; e && !e.classList.contains("scr"); e = e.parentElement) chain.push(e);
    const look = () => chain.map((e) => e.className + e.getAttribute("style")).join("|");
    const was = look();
    this.root?.dispatchEvent(new CustomEvent("simwindow", { detail: what, bubbles: true }));
    await new Promise((r) => setTimeout(r, 60));
    return look() !== was;
  }
  async toggleMax() {
    this.panel = null; this.menu = null;
    if (this.wins.length) this.fill = !this.fill;
    else if (await this.desk("maximize")) this.down = !this.down;
    else this.maximized = !this.maximized;
  }
  async setFull(on: boolean) {
    this.fullscreen = on;
    this.panel = null; this.menu = null;
    await this.desk(on ? "fullscreen" : "unfullscreen");
  }
  async minimize() {
    this.panel = null; this.menu = null;
    if (await this.desk("minimize")) return;
    this.minimized = true;
    const back = () => { this.minimized = false; document.removeEventListener("pointerdown", back, true); };
    setTimeout(() => document.addEventListener("pointerdown", back, true), 250);
  }

  // ---------- split view ----------
  get split(): Split | undefined { const id = this.sim.tab?.id; return this.splits.find((s) => s.ids.includes(id)); }
  splitOf(id: number) { return this.splits.find((s) => s.ids.includes(id)); }
  /** Put a tab next to the current one; a new split starts with the current tab. */
  splitWith(id: number, max = 4) {
    const cur = this.sim.tab;
    if (!cur) return;
    const mine = this.splitOf(cur.id);
    this.splits = this.splits.map((s) => (s.ids.includes(id) && s !== mine ? { ...s, ids: s.ids.filter((x) => x !== id), w: s.ids.slice(1).map(() => 1) } : s)).filter((s) => s.ids.length > 1);
    const s = this.splitOf(cur.id);
    if (s) {
      if (s.ids.includes(id) || s.ids.length >= max) return;
      s.ids = [...s.ids, id]; s.w = s.ids.map(() => 1);
      if (s.ids.length > 2 && max > 2) s.dir = "grid";
    } else if (id !== cur.id) this.splits = [...this.splits, { id: nextSplit++, ids: [cur.id, id], dir: "row", w: [1, 1] }];
    this.panel = null; this.menu = null;
  }
  /** Split with a new tab next to the current one. */
  splitNew(max = 4, url?: string) {
    const cur = this.sim.tab;
    if (!cur) return;
    this.sim.newTab(url ?? this.newTabUrl);
    const id = this.sim.tab.id;
    this.sim.switchTab(this.sim.tabs.findIndex((t) => t.id === cur.id));
    this.splitWith(id, max);
    this.sim.switchTab(this.sim.tabs.findIndex((t) => t.id === id));
  }
  /** Take one tab out of its split; two tabs left alone stop being a split. */
  unsplit(id: number) {
    this.splits = this.splits.map((s) => (s.ids.includes(id) ? { ...s, ids: s.ids.filter((x) => x !== id), w: s.ids.slice(1).map(() => 1), dir: s.ids.length <= 3 ? ("row" as const) : s.dir } : s)).filter((s) => s.ids.length > 1);
  }

  // ---------- tab groups ----------
  groupOf(id: number) { return this.groups.find((g) => g.tabs.includes(id)); }
  createGroup(ids: number[]) {
    const g: Group = { id: nextGroup++, name: "", color: GROUP_COLORS[this.groups.length % GROUP_COLORS.length][0], collapsed: false, tabs: [] };
    this.groups = [...this.groups.map((x) => ({ ...x, tabs: x.tabs.filter((t) => !ids.includes(t)) })).filter((x) => x.tabs.length), g];
    for (const id of ids) this.addToGroup(id, g.id);
    return g;
  }
  addToGroup(tabId: number, gid: number) {
    const sim = this.sim;
    this.groups = this.groups.map((x) => ({ ...x, tabs: x.tabs.filter((t) => t !== tabId) }));
    const g = this.groups.find((x) => x.id === gid);
    if (!g) return;
    const last = g.tabs.length ? Math.max(...g.tabs.map((id) => sim.tabs.findIndex((t) => t.id === id))) : -1;
    const from = sim.tabs.findIndex((t) => t.id === tabId);
    g.tabs.push(tabId);
    if (last >= 0) sim.moveTab(from, from > last ? last + 1 : last);
    this.groups = this.groups.filter((x) => x.tabs.length);
  }
  ungroup(tabId: number) {
    const sim = this.sim;
    const g = this.groupOf(tabId);
    if (!g) return;
    const ids = g.tabs.filter((t) => t !== tabId);
    const last = ids.length ? Math.max(...ids.map((id) => sim.tabs.findIndex((t) => t.id === id))) : -1;
    const from = sim.tabs.findIndex((t) => t.id === tabId);
    this.groups = this.groups.map((x) => (x.id === g.id ? { ...x, tabs: ids } : x)).filter((x) => x.tabs.length);
    if (last >= 0 && from < last) sim.moveTab(from, last);
  }
  /** Keep group members next to each other after drags. */
  normalizeGroups() {
    this.groups = this.groups.map((g) => ({ ...g, tabs: g.tabs.filter((id) => this.sim.tabs.some((t) => t.id === id)) })).filter((g) => g.tabs.length);
  }

  // ---------- downloads ----------
  saveFile(name: string, blob: Blob, url: string, kind: Dl["kind"] = "page") {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    this.downloads = [{ id: nextDl++, name, url, size: blob.size, at: Date.now(), kind, blob }, ...this.downloads];
  }
  savePage() {
    const sim = this.sim;
    const html = `<!doctype html><meta charset="utf-8"><title>${(sim.tab?.title ?? "").replace(/</g, "&lt;")}</title>\n${sim.page?.html ?? ""}`;
    const name = (sim.url.replace(/[^a-z0-9.]+/gi, "_").replace(/_+$/, "") || "page") + ".html";
    this.saveFile(name, new Blob([html], { type: "text/html" }), sim.url);
    queueMicrotask(() => this.openPanel("downloads", this.root?.querySelector('[data-anchor="downloads"]') ? "downloads" : "appmenu"));
  }
  redownload(d: Dl) {
    if (!d.blob) return;
    const a = document.createElement("a");
    a.href = URL.createObjectURL(d.blob);
    a.download = d.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }

  // ---------- blockers ----------
  /** Trackers on this page and which of them are blocked, by ETP, uBlock Origin or Waterfox's blocker. */
  blocking(url = this.sim.url) {
    const host = hostOf(url);
    const list = isWeb(url) ? TRACKERS[host] ?? [] : [];
    const ex = this.site[host] ?? {};
    const ubo = (!!this.ext.ublock || !!this.ext.abl) && !this.troubleshoot && !ex.block;
    const wfx = !!this.brand.blocker && this.blockerOn && !ex.block;
    const etpOn = !ex.etp;
    const strict = this.etpMode === "strict" || this.priv;
    const byEtp = (k: TrackerKind) => etpOn && (k === "social" || k === "fingerprint" || k === "analytics" || (strict && k === "ad"));
    const blocked = list.filter(([, k]) => ubo || wfx || byEtp(k));
    const etp = list.filter(([, k]) => byEtp(k));
    return { host, list, blocked, etp, ubo, wfx, etpOn, showAd: !list.every(([, k]) => k !== "ad") && !blocked.some(([, k]) => k === "ad") };
  }
  setSite(host: string, k: "etp" | "block" | "http", v: boolean) {
    const cur = { ...(this.site[host] ?? {}) };
    if (v) cur[k] = true; else delete cur[k];
    this.site = { ...this.site, [host]: cur };
    this.sim.setState("gk.site", this.site);
    this.refreshPage();
  }
  setExt(id: string, on: boolean) {
    this.ext = { ...this.ext, [id]: on };
    this.sim.setState("gk.ext", this.ext);
    this.refreshPage();
  }
  removeExt(id: string) {
    const e = { ...this.ext };
    delete e[id];
    this.ext = e;
    this.sim.setState("gk.ext", e);
    this.refreshPage();
  }

  // ---------- Tor ----------
  circuit(host: string): Hop[] {
    const c = this.circuits[host];
    if (c) return c;
    const hops = this.build(host);
    // reading a circuit while drawing must not write state, so it is stored right after
    queueMicrotask(() => { if (!this.circuits[host]) this.circuits = { ...this.circuits, [host]: hops }; });
    return hops;
  }
  /** Three relays to a site; an onion service adds three of its own, which stay unnamed. */
  private build(host: string): Hop[] {
    const own = [this.firstHop()];
    own.push(relay(own));
    own.push(relay(own));
    return this.onion[host] ? [...own, ...[1, 2, 3].map(() => ({ cc: "", ru: "Узел onion-сайта", en: "Onion site relay", ip: "" }))] : own;
  }
  /** Open the site through its onion service, or go back to the plain address. */
  setOnion(host: string, on: boolean) {
    this.onion = { ...this.onion, [host]: on };
    this.newCircuit(host);
  }
  hostLabel(host: string) { return this.onion[host] ? onionOf(host) : host; }
  firstHop(): Hop {
    if (this.bridge) return { ...this.guard, bridge: this.bridge };
    return { ...this.guard, guard: true };
  }
  newCircuit(host: string) {
    this.circuits = { ...this.circuits, [host]: this.build(host) };
    this.refreshPage();
  }
  setBridge(v: string | null) {
    this.bridge = v;
    this.sim.setState("gk.bridge", v);
    this.circuits = {};
  }
  connect(after?: string) {
    if (this.connecting) return;
    const steps: [number, string, string][] = [
      [0.1, "Подключение к ретранслятору", "Connecting to a relay"], [0.25, "Установление зашифрованного соединения", "Establishing an encrypted directory connection"],
      [0.45, "Загрузка сведений о ретрансляторах", "Loading relay information"], [0.7, "Подключение к сети Tor", "Connecting to the Tor network"],
      [0.9, "Создание цепочки Tor", "Establishing a Tor circuit"], [1, "Готово", "Done"],
    ];
    let i = 0;
    const run = ++this.connRun;
    const tick = () => {
      if (run !== this.connRun) return;
      const [p, ru, en] = steps[i];
      this.connecting = { p, step: this.t(ru, en) };
      i++;
      if (i < steps.length) this.sim.later(tick, sitePrefs.reducedMotion ? 60 : 380 + Math.random() * 380);
      else this.sim.later(() => {
        if (run !== this.connRun) return;
        this.connecting = null;
        this.connected = true;
        this.circuits = {};
        if (after && after === this.sim.url) this.sim.reload(); else this.sim.go(after ?? "about:tor");
      }, 300);
    };
    tick();
  }
  private connRun = 0;
  cancelConnect() { this.connRun++; this.connecting = null; }
  newIdentity() {
    const sim = this.sim, n = this.brand.name;
    const reset = () => {
      this.wins = []; this.groups = []; this.splits = []; this.circuits = {}; this.guard = relay();
      this.onion = {}; sim.closed = []; sim.visits = []; this.pubVisits = sim.visits; sim.tabs = []; sim.ti = 0;
      this.panel = null; this.reader = null; this.findOpen = false; sim.find = null;
      sim.boot(this.brand.home);
      this.say(this.brand.kind === "tor" ? this.t("Новая личность: все сеансы сброшены, построены новые цепочки.", "New identity: sessions reset, new circuits built.") : this.t("Новая личность: все вкладки закрыты, сеансы сброшены.", "New identity: all tabs closed, sessions reset."));
    };
    this.panel = null; this.menu = null;
    sim.confirm(
      this.t(`${n} закроет все окна и вкладки. Все сеансы на сайтах будут потеряны.\n\nПерезапустить ${n} сейчас, чтобы сбросить личность?`, `${n} will close all windows and tabs. All website sessions will be lost.\n\nRestart ${n} now to reset your identity?`),
      reset,
      { title: this.t("Сбросить личность?", "Reset your identity?"), icon: "warn", buttons: [{ label: this.t(`Перезапустить ${n}`, `Restart ${n}`), primary: true, act: reset }, { label: this.t("Отмена", "Cancel") }] },
    );
  }

  // ---------- sync (local only: the account lives in this browser) ----------
  signIn(email: string) {
    this.account = email;
    this.syncedAt = Date.now();
    this.sim.setState("gk.account", email);
  }
  signOut() { this.account = null; this.sim.setState("gk.account", null); }

  // ---------- address bar suggestions ----------
  suggest(q: string, mode: "all" | "bookmarks" | "tabs" | "history" = "all") {
    const sim = this.sim;
    const s = q.trim().toLowerCase();
    const out: { kind: "search" | "suggest" | "tab" | "bookmark" | "history" | "visit"; title: string; url: string; i?: number }[] = [];
    if (!s) return out;
    if (mode === "all") {
      out.push({ kind: "search", title: q.trim(), url: q.trim() });
      if (this.pref("browser.search.suggest.enabled") && !this.priv) {
        const names = BROWSERS.map((b) => nameOf(b, sim.lang)).filter((n) => n.toLowerCase().startsWith(s) && n.toLowerCase() !== s).slice(0, 4);
        for (const n of names) out.push({ kind: "suggest", title: n.toLowerCase(), url: n });
      }
      if (/^[\w-]+\.[\w.-]+|^(about|view-source|newtab|https?):|^newtab$/.test(s)) out.splice(0, 0, { kind: "visit", title: s, url: s });
    }
    const hit = (title: string, url: string) => title.toLowerCase().includes(s) || url.toLowerCase().includes(s);
    if ((mode === "all" && this.pref("browser.urlbar.suggest.openpage")) || mode === "tabs") {
      sim.tabs.forEach((t, i) => { const u = t.h[t.i] ?? ""; if (i !== sim.ti && isWeb(u) && hit(t.title, u)) out.push({ kind: "tab", title: t.title, url: u, i }); });
    }
    if ((mode === "all" && this.pref("browser.urlbar.suggest.bookmark")) || mode === "bookmarks") {
      for (const b of sim.bookmarks) if (hit(b.title, b.url) && !out.some((o) => o.url === b.url)) out.push({ kind: "bookmark", title: b.title, url: b.url });
    }
    if ((mode === "all" && this.pref("browser.urlbar.suggest.history")) || mode === "history") {
      for (const v of [...sim.visits].reverse()) if (hit(v.title, v.url) && !out.some((o) => o.url === v.url)) out.push({ kind: "history", title: v.title, url: v.url });
    }
    return out.slice(0, 10);
  }
}

// ---------- reader view ----------
export interface ReadBlock { tag: string; text: string }
export function readable(html: string): { title: string; blocks: ReadBlock[]; words: number } {
  const doc = new DOMParser().parseFromString(`<div>${html}</div>`, "text/html");
  doc.querySelectorAll("form, script, style, marquee, .small, input").forEach((n) => n.remove());
  const blocks: ReadBlock[] = [];
  let title = "";
  const walk = (el: Element) => {
    for (const c of Array.from(el.children)) {
      const tag = c.tagName.toLowerCase();
      const text = (c.textContent ?? "").replace(/\s+/g, " ").trim();
      if (/^h[1-3]$/.test(tag)) { if (!title && tag === "h1") title = text; else if (text) blocks.push({ tag: tag === "h1" ? "h2" : tag, text }); }
      else if (tag === "p" || tag === "dd" || tag === "blockquote") { if (text) blocks.push({ tag: "p", text }); }
      else if (tag === "dt") { if (text) blocks.push({ tag: "h3", text }); }
      else if (tag === "li") { if (text) blocks.push({ tag: "li", text }); }
      else if (tag === "tr") { const cells = Array.from(c.children).map((x) => (x.textContent ?? "").trim()).filter(Boolean); if (cells.length) blocks.push({ tag: "li", text: cells.join(": ") }); }
      else walk(c);
    }
  };
  walk(doc.body);
  const words = blocks.reduce((n, b) => n + b.text.split(/\s+/).length, 0) + title.split(/\s+/).length;
  return { title, blocks, words };
}
/** Pages worth a Reader View button: articles with enough text. */
export function readerable(sim: Sim) {
  const p = sim.page;
  if (!p || p.kind === "newtab" || p.kind === "error" || !isWeb(sim.url)) return false;
  const h = hostOf(sim.url);
  return h === "wiki.ice" || h === "news.ice" || h === "w3.ice" || h === "penguin.ice";
}
