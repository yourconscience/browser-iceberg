// Arc Boosts: per-site restyling that really applies to the page. Colours retint the page's own
// palette variables, fonts swap the type, Zap hides chosen elements, Code adds the user's CSS.
export interface Boost {
  on: boolean;
  /** Page colour hue, or null to keep the site's colours. */
  hue: number | null;
  tone: "light" | "dark";
  /** 0..100: how strongly the colour tints the page. */
  vivid: number;
  font: string;
  size: number;
  /** Zapped elements per page address: selector paths from the page root. */
  zaps: Record<string, string[]>;
  css: string;
}
export const newBoost = (): Boost => ({ on: true, hue: null, tone: "light", vivid: 55, font: "", size: 100, zaps: {}, css: "" });

export const FONTS: { id: string; ru: string; en: string; stack: string }[] = [
  { id: "", ru: "Как на сайте", en: "Site default", stack: "" },
  { id: "sans", ru: "Гротеск", en: "Sans", stack: `-apple-system, "SF Pro Text", "Helvetica Neue", Arial, sans-serif` },
  { id: "serif", ru: "Антиква", en: "Serif", stack: `"New York", Georgia, "Times New Roman", serif` },
  { id: "mono", ru: "Моно", en: "Mono", stack: `"JetBrains Mono", "SF Mono", Menlo, monospace` },
  { id: "round", ru: "Круглый", en: "Rounded", stack: `ui-rounded, "SF Pro Rounded", "Arial Rounded MT Bold", system-ui, sans-serif` },
  { id: "display", ru: "Дисплей", en: "Display", stack: `"Unbounded", system-ui, sans-serif` },
];

export const hostOf = (url: string) => url.replace(/^view-source:/, "").split(/[/?#]/)[0];
export const pageKey = (url: string) => url.split("?")[0];

/** CSS for every boosted host; panes carry data-host and data-page so rules land only on their site and page. */
export function boostCss(boosts: Record<string, Boost>): string {
  let s = "";
  for (const [host, b] of Object.entries(boosts)) {
    if (!b.on) continue;
    const sc = `[data-host="${host.replace(/"/g, "")}"] .pr`;
    if (b.hue !== null) {
      const h = Math.round(b.hue), v = b.vivid / 100;
      const L = b.tone === "light";
      const sat = (x: number) => Math.round(x * (0.25 + v * 0.75));
      const vars = L
        ? { bg: `hsl(${h} ${sat(70)}% ${Math.round(96 - v * 8)}%)`, card: `hsl(${h} ${sat(80)}% ${Math.round(99 - v * 4)}%)`, ink: `hsl(${h} 45% 12%)`, acc: `hsl(${h} ${sat(85)}% 38%)`, link: `hsl(${h} ${sat(90)}% 33%)`, line: `hsl(${h} ${sat(45)}% 82%)`, muted: `hsl(${h} 20% 38%)` }
        : { bg: `hsl(${h} ${sat(35)}% ${Math.round(7 + v * 4)}%)`, card: `hsl(${h} ${sat(32)}% ${Math.round(11 + v * 5)}%)`, ink: `hsl(${h} 30% 92%)`, acc: `hsl(${h} ${sat(85)}% 70%)`, link: `hsl(${h} ${sat(90)}% 75%)`, line: `hsl(${h} ${sat(30)}% 24%)`, muted: `hsl(${h} 15% 68%)` };
      s += `${sc}{--pg-bg:${vars.bg}!important;--pg-card:${vars.card}!important;--pg-ink:${vars.ink}!important;--pg-acc:${vars.acc}!important;--pg-link:${vars.link}!important;--pg-line:${vars.line}!important;--pg-muted:${vars.muted}!important;background:${vars.bg}!important;color:${vars.ink}!important}`;
      s += `${sc} .gc{background:${vars.bg}!important;color:${vars.ink}!important}${sc} a{color:${vars.link}!important}${sc} h1,${sc} h2{color:${vars.acc}!important}`;
    }
    const f = FONTS.find((x) => x.id === b.font);
    if (f?.stack) s += `${sc},${sc} .site,${sc} h1,${sc} h2,${sc} h3,${sc} .site:not(.gc){font-family:${f.stack}!important}`;
    if (b.size !== 100) s += `${sc} .site{font-size:${(16 * b.size) / 100}px!important}`;
    for (const [key, paths] of Object.entries(b.zaps)) for (const p of paths) s += `[data-page="${key.replace(/"/g, "")}"] .pr > ${p}{display:none!important}`;
    if (b.css.trim()) s += `${sc}{${b.css}}`;
  }
  return s;
}

/** The selector path of an element from the page root, stable for the same page. */
export function pathOf(el: Element, root: Element): string | null {
  const parts: string[] = [];
  for (let e: Element | null = el; e && e !== root; e = e.parentElement) {
    const p = e.parentElement;
    if (!p) return null;
    parts.unshift(`${e.tagName.toLowerCase()}:nth-child(${[...p.children].indexOf(e) + 1})`);
  }
  return parts.length ? parts.join(" > ") : null;
}
