// User preferences shared by the iceberg and the simulator, kept in localStorage.
import type { Lang } from "./catalog";

const get = (k: string, d: string) => { try { return localStorage.getItem(k) ?? d; } catch { return d; } };
const put = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } };

export type Mode = "desktop" | "mobile";
/** "cursed" is the iceberg as a meme chart (src/berg/cursed.css); browsers inside it run in their dark theme. */
export type Theme = "auto" | "light" | "dark" | "cursed";

/** Phones and tablets get the mobile version by default. */
export function detectMobile(): boolean {
  const uad = (navigator as any).userAgentData;
  if (uad && typeof uad.mobile === "boolean" && uad.mobile) return true;
  const ua = navigator.userAgent;
  if (/Android|iPhone|iPad|iPod|Mobile|Opera Mini|IEMobile|KAIOS|Silk/i.test(ua)) return true;
  // iPadOS presents itself as a Mac
  return /Macintosh/.test(ua) && navigator.maxTouchPoints > 1;
}

class Prefs {
  /** A ?lang=en or ?lang=ru link picks the language for this visit without changing the saved choice. */
  lang = $state<Lang>(((new URLSearchParams(location.search).get("lang")?.match(/^(en|ru)$/)?.[0]) ?? get("lang", navigator.language?.toLowerCase().startsWith("ru") ? "ru" : "en")) as Lang);
  /** A ?cursed link shows the cursed look for this visit. */
  theme = $state<Theme>(new URLSearchParams(location.search).has("cursed") ? "cursed" : (get("theme", "auto") as Theme));
  /** Period sounds: off until the user turns them on. */
  sound = $state(get("sound", "0") === "1");
  /** Music for every depth: off until the user turns it on. */
  music = $state(get("music", "0") === "1");
  /** Which iceberg: desktop browsers or mobile browsers. The switch on the page remembers the choice. */
  mode = $state<Mode>((get("mode", "") as Mode) || (detectMobile() ? "mobile" : "desktop"));
  /** CRT look for screens before 2000. */
  crt = $state(get("crt", "1") === "1");
  systemDark = $state(matchMedia("(prefers-color-scheme: dark)").matches);
  reducedMotion = $state(matchMedia("(prefers-reduced-motion: reduce)").matches);

  constructor() {
    matchMedia("(prefers-color-scheme: dark)").addEventListener("change", (e) => (this.systemDark = e.matches));
    matchMedia("(prefers-reduced-motion: reduce)").addEventListener("change", (e) => (this.reducedMotion = e.matches));
  }
  get cursed() { return this.theme === "cursed"; }
  get dark() { return this.theme === "dark" || this.cursed || (this.theme === "auto" && this.systemDark); }
  setLang(v: Lang) { this.lang = v; put("lang", v); document.documentElement.lang = v; }
  setTheme(v: Theme) { this.theme = v; put("theme", v); }
  setSound(v: boolean) { this.sound = v; put("sound", v ? "1" : "0"); }
  setMusic(v: boolean) { this.music = v; put("music", v ? "1" : "0"); }
  /** Show the other version without remembering it: a link led to a browser that lives there. */
  showMode(v: Mode) { this.mode = v; document.documentElement.dataset.mode = v; }
  setMode(v: Mode) { this.mode = v; put("mode", v); document.documentElement.dataset.mode = v; }
  setCrt(v: boolean) { this.crt = v; put("crt", v ? "1" : "0"); }
}

export const prefs = new Prefs();
/** Pick the string for the current language. */
export const tr = (ru: string, en: string) => (prefs.lang === "ru" ? ru : en);
