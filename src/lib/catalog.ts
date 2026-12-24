// The catalogue of v2: engines and the browsers built on them.
// Texts of the first 29 browsers come from legacy-data.js; the later ones come from
// research (src/data/added.json), and popularity brackets from src/data/popularity.json.
import * as V1 from "./legacy-data.js";
import addedRaw from "../data/added.json";
import popularity from "../data/popularity.json";
import mobileRaw from "../data/mobile.json";

export type Lang = "ru" | "en";
export type Kind = "engine" | "code" | "fork" | "successor" | "people" | "idea";
export type EngineId =
  | "text" | "mosaic" | "netscape" | "trident" | "edgehtml" | "presto" | "proxy" | "gecko" | "goanna"
  | "khtml" | "webkit" | "blink" | "netsurf" | "libweb" | "servo" | "flow" | "icab"
  | "wap" | "netfront" | "own-mobile";
export type Desk =
  | "nextstep" | "x11" | "mwm" | "win95" | "winxp" | "win7" | "win11" | "kde3" | "riscos" | "terminal"
  | "macos" | "linux" | "android" | "j2me" | "aqua"
  | "ios" | "ios7" | "iphone1" | "androidg1" | "symbian" | "blackberry" | "pocketpc" | "wapphone" | "featurephone" | "winphone" | "kaios";
/** The two versions of the site: each has its own iceberg. */
export type Form = "desktop" | "mobile";

export interface Engine {
  id: EngineId;
  name: string;
  nameRu: string;
  from: number;
  to: number | null;
  color: string;
  /** The line this one branches from, and when. */
  parent?: { id: EngineId; year: number };
  note?: { ru: string; en: string };
}

export interface Texts { h: string; s: string[]; f: string[] }

export interface SimSpec {
  /** Version shown in the shell, e.g. "Netscape Navigator 3.0". */
  ver: string;
  /** The year the simulation is set in. */
  year: number;
  /** Base page latency in ms. */
  lat: number;
  /** Capability preset of the mini-web renderer (see web.js CAPS). */
  caps: string;
  /** Skin component: src/sim/skins/<family>/<skin>.svelte */
  skin: string;
  /** Desktop around the window: src/sim/desktops/<Desk>.svelte */
  desk: Desk;
  /** Logical screen size for retro eras; null = the real viewport. */
  screen: [number, number] | null;
  /** Phones and PDAs: logical pixels of the device screen; the desk draws the device around it. */
  device?: [number, number];
}

export interface Browser {
  id: string;
  /** Which iceberg the browser is on. */
  form: Form;
  /** For the mobile edition of a desktop browser: the desktop one's id. */
  mobileOf?: string | null;
  name: string;
  nameEn?: string;
  /** Years for display. */
  born: number;
  died: number | null;
  status: "alive" | "dead" | "sunset";
  /** Engine lines in order; later entries are transfers (Opera 2013, Edge 2020). */
  engines: { id: EngineId; from: number }[];
  bracket: 1 | 2 | 3 | 4 | 5;
  evidence?: string;
  evidenceSource?: string;
  retro: boolean;
  sim: SimSpec;
  ru: Texts;
  en: Texts;
  sources?: string[];
  url?: string;
  // v1-compatible fields, read by the mini-web (web.js) and the info sheet
  y: number[];
  st: string;
  eng: string; engEn?: string;
  by: string; byEn?: string;
  os: string; osEn?: string;
  wiki?: string;
  mk: [string, string, string, string];
  ui: Record<string, string>;
  caps: string;
  skin: string;
}

export const ENGINES: Engine[] = [
  { id: "text", name: "CERN libwww & text mode", nameRu: "CERN libwww и текстовые", from: 1990, to: null, color: "#8a94a6" },
  { id: "mosaic", name: "Mosaic", nameRu: "Mosaic", from: 1993, to: 1997, color: "#9b5de5", parent: { id: "text", year: 1993 } },
  { id: "netscape", name: "Netscape (classic)", nameRu: "Netscape (классический)", from: 1994, to: 1998, color: "#00a6a6", parent: { id: "mosaic", year: 1994 } },
  { id: "trident", name: "Trident", nameRu: "Trident", from: 1995, to: 2022, color: "#1e6ff1", parent: { id: "mosaic", year: 1995 } },
  { id: "edgehtml", name: "EdgeHTML", nameRu: "EdgeHTML", from: 2015, to: 2020, color: "#3fa7f5", parent: { id: "trident", year: 2015 } },
  { id: "presto", name: "Opera: Elektra and Presto", nameRu: "Opera: Elektra и Presto", from: 1995, to: 2013, color: "#e63946" },
  { id: "proxy", name: "Server-side rendering", nameRu: "Рендеринг на сервере", from: 2004, to: null, color: "#f4a261" },
  { id: "gecko", name: "Gecko", nameRu: "Gecko", from: 1998, to: null, color: "#ff7a1a", parent: { id: "netscape", year: 1998 } },
  { id: "goanna", name: "Goanna", nameRu: "Goanna", from: 2016, to: null, color: "#e9c46a", parent: { id: "gecko", year: 2016 } },
  { id: "khtml", name: "KHTML", nameRu: "KHTML", from: 1998, to: null, color: "#43aa8b" },
  { id: "webkit", name: "WebKit", nameRu: "WebKit", from: 2001, to: null, color: "#4cc9f0", parent: { id: "khtml", year: 2001 } },
  {
    id: "blink", name: "Blink (Chromium)", nameRu: "Blink (Chromium)", from: 2008, to: null, color: "#2ec27e", parent: { id: "webkit", year: 2008 },
    note: { ru: "Chrome вышел на WebKit; в 2013 году Google отделила свой движок Blink.", en: "Chrome shipped on WebKit; in 2013 Google split off its own engine, Blink." },
  },
  { id: "netsurf", name: "NetSurf", nameRu: "NetSurf", from: 2002, to: null, color: "#b5179e" },
  { id: "libweb", name: "LibWeb (Ladybird)", nameRu: "LibWeb (Ladybird)", from: 2018, to: null, color: "#ff4d8d" },
  { id: "servo", name: "Servo", nameRu: "Servo", from: 2012, to: null, color: "#8338ec" },
  { id: "flow", name: "Flow", nameRu: "Flow", from: 2018, to: null, color: "#06d6a0" },
  { id: "icab", name: "iCab", nameRu: "iCab", from: 1999, to: 2008, color: "#e9b80c" },
  // Only on the mobile iceberg. Years and names are corrected by research (mobile.json "engines") below.
  { id: "wap", name: "WAP (WML)", nameRu: "WAP (WML)", from: 1997, to: null, color: "#a3b18a" },
  { id: "netfront", name: "NetFront", nameRu: "NetFront", from: 1995, to: null, color: "#3d8bfd" },
  { id: "own-mobile", name: "BlackBerry", nameRu: "BlackBerry", from: 2002, to: null, color: "#b0b7c3" },
];
for (const r of (mobileRaw as any).engines as Partial<Engine>[]) {
  const e = ENGINES.find((x) => x.id === r.id);
  if (e && ["wap", "netfront", "own-mobile"].includes(e.id)) Object.assign(e, { name: r.name, nameRu: r.nameRu, from: r.from, to: r.to ?? null, parent: r.parent ?? undefined });
}
export const engineById = Object.fromEntries(ENGINES.map((e) => [e.id, e])) as Record<EngineId, Engine>;

// Browsers kept from v1: engine lines, desktop, skin and screen for the full-screen simulation.
type Keep = { engines: [EngineId, number][]; skin: string; desk: Desk; screen?: [number, number]; retro?: boolean };
const KEEP: Record<string, Keep> = {
  www: { engines: [["text", 1990]], skin: "NeXT", desk: "nextstep", screen: [1120, 832], retro: true },
  linemode: { engines: [["text", 1991]], skin: "LineMode", desk: "terminal", screen: [720, 400], retro: true },
  lynx: { engines: [["text", 1992]], skin: "Lynx", desk: "terminal", screen: [720, 400], retro: true },
  links: { engines: [["text", 1999]], skin: "Links", desk: "terminal", screen: [720, 400], retro: true },
  mosaic: { engines: [["mosaic", 1993]], skin: "Mosaic", desk: "x11", screen: [1024, 768], retro: true },
  netscape: { engines: [["netscape", 1994], ["gecko", 2000]], skin: "Netscape", desk: "win95", screen: [800, 600], retro: true },
  ie: { engines: [["trident", 1995]], skin: "IE", desk: "winxp", screen: [1024, 768], retro: true },
  presto: { engines: [["presto", 2003]], skin: "Opera12", desk: "win7", screen: [1366, 768], retro: true },
  konqueror: { engines: [["khtml", 2000]], skin: "Konqueror", desk: "kde3", screen: [1024, 768], retro: true },
  netsurf: { engines: [["netsurf", 2002]], skin: "NetSurf", desk: "riscos", screen: [1024, 768], retro: true },
  operamini: { engines: [["proxy", 2005]], skin: "J2ME", desk: "j2me", retro: true },
  ucbrowser: { engines: [["proxy", 2004]], skin: "J2ME", desk: "j2me", retro: true },
  amigo: { engines: [["blink", 2012]], skin: "Amigo", desk: "win7", screen: [1366, 768], retro: true },
  chrome: { engines: [["blink", 2008]], skin: "Chromium", desk: "win11" },
  safari: { engines: [["webkit", 2003]], skin: "Safari", desk: "macos" },
  firefox: { engines: [["gecko", 2004]], skin: "Firefox", desk: "win11" },
  edge: { engines: [["blink", 2020]], skin: "Edge", desk: "win11" },
  yandex: { engines: [["blink", 2012]], skin: "Yandex", desk: "win11" },
  opera: { engines: [["blink", 2013]], skin: "Opera", desk: "win11" },
  brave: { engines: [["blink", 2016]], skin: "Brave", desk: "win11" },
  tor: { engines: [["gecko", 2008]], skin: "Tor", desk: "linux" },
  samsung: { engines: [["webkit", 2012], ["blink", 2013]], skin: "Samsung", desk: "android" },
  vivaldi: { engines: [["blink", 2016]], skin: "Vivaldi", desk: "win11" },
  arc: { engines: [["blink", 2022]], skin: "Arc", desk: "macos" },
  dia: { engines: [["blink", 2025]], skin: "Dia", desk: "macos" },
  ladybird: { engines: [["libweb", 2024]], skin: "Ladybird", desk: "macos" },
  palemoon: { engines: [["gecko", 2009], ["goanna", 2016]], skin: "PaleMoon", desk: "win11" },
  zen: { engines: [["gecko", 2024]], skin: "Zen", desk: "macos" },
  qutebrowser: { engines: [["webkit", 2014], ["blink", 2017]], skin: "Qute", desk: "linux" },
};

// The v1 entries told the whole story, Opera's from 1995 and Edge's from 2015; on the iceberg they are the Chromium browsers.
const BORN: Record<string, number> = { opera: 2013, edge: 2020 };

type Pop = { bracket?: number; evidence?: string; source?: string };
const POP = popularity as Record<string, Pop>;
/** Mobile-only browsers from the first catalogue: they live on the mobile iceberg. */
const MOBILE_KEPT = new Set(["samsung", "operamini", "ucbrowser", "kiwi", "cromite", "focus"]);
const MOBILE_POP = (mobileRaw as any).existing as Record<string, Pop>;

/** Browsers with a known last day: from that day on they count as closed, without a new build. */
const LAST_DAY: Record<string, string> = { arc: "2026-12-22" };
const statusNow = (id: string, st: Browser["status"]): Browser["status"] => (LAST_DAY[id] && Date.now() >= Date.parse(LAST_DAY[id]) ? "dead" : st);

const v1 = V1.BROWSERS as any[];
const kept: Browser[] = v1
  .filter((b) => KEEP[b.id])
  .map((b) => {
    const k = KEEP[b.id];
    const p = (MOBILE_POP[b.id] as Pop) || POP[b.id] || {};
    return {
      ...b,
      form: MOBILE_KEPT.has(b.id) ? "mobile" : "desktop",
      born: BORN[b.id] ?? b.y[0],
      died: b.y[1] ?? null,
      status: statusNow(b.id, b.st),
      engines: k.engines.map(([id, from]) => ({ id, from })),
      bracket: (p.bracket ?? 2) as Browser["bracket"],
      evidence: p.evidence,
      evidenceSource: p.source,
      retro: !!k.retro,
      sim: { ver: b.sim.ver, year: b.sim.year, lat: b.sim.lat ?? 160, caps: b.caps, skin: k.skin, desk: k.desk, screen: k.screen ?? null },
    } as Browser;
  });

// Research entries (see research/catalog.json); the build step copies the reviewed list here.
interface Added {
  id: string; name: string; nameRu?: string; born: string; died: string | null; status: Browser["status"];
  engine: EngineId; engineName: string; parents: { id: string; kind: Kind }[];
  maker: string; makerRu?: string; os: string; osRu?: string; url?: string;
  bracket: number; evidence?: string; evidenceSource?: string;
  ru: Texts; en: Texts; sources?: string[];
  sim: { skin: string; desk: Desk; caps?: string; ver?: string; year?: number; lat?: number; screen?: [number, number]; device?: [number, number] };
  mobileOf?: string | null;
  /** Engine history when the browser changed engines, e.g. GNOME Web: Gecko, then WebKit. */
  engines?: [EngineId, number][];
  mk: [string, string, string, string];
  wiki?: string;
}
const year = (d: string | null) => (d ? +d.slice(0, 4) : null);
const ADDED = [...(addedRaw as unknown as Added[]), ...((mobileRaw as any).added as Added[])];
const MOBILE_IDS = new Set(((mobileRaw as any).added as Added[]).map((a) => a.id));
const added: Browser[] = ADDED.map((a) => ({
  id: a.id,
  form: MOBILE_IDS.has(a.id) || MOBILE_KEPT.has(a.id) ? "mobile" : "desktop",
  mobileOf: a.mobileOf ?? null,
  name: a.nameRu || a.name,
  nameEn: a.nameRu ? a.name : undefined,
  born: year(a.born)!,
  died: year(a.died),
  status: a.status,
  engines: a.engines ? a.engines.map(([id, from]) => ({ id, from })) : [{ id: a.engine, from: year(a.born)! }],
  bracket: Math.min(5, Math.max(1, a.bracket)) as Browser["bracket"],
  evidence: a.evidence,
  evidenceSource: a.evidenceSource,
  retro: false,
  sim: { ver: a.sim.ver || a.name, year: a.sim.year ?? 2026, lat: a.sim.lat ?? 140, caps: a.sim.caps || "modern", skin: a.sim.skin, desk: a.sim.desk, screen: a.sim.screen ?? null, device: a.sim.device },
  ru: a.ru, en: a.en, sources: a.sources, url: a.url,
  y: a.died ? [year(a.born)!, year(a.died)!] : [year(a.born)!],
  st: a.status,
  eng: a.engineName, by: a.makerRu || a.maker, byEn: a.maker, os: a.osRu || a.os, osEn: a.os,
  wiki: a.wiki || a.name,
  mk: a.mk,
  ui: { v: a.id },
  caps: a.sim.caps || "modern",
  skin: "modern",
}));

export const BROWSERS: Browser[] = [...kept, ...added].sort((a, b) => a.born - b.born || a.name.localeCompare(b.name));
/** The browsers and the engine lines of one version of the site. BROWSERS is everything. */
export const browsersOf = (form: Form) => BROWSERS.filter((b) => b.form === form);
export const enginesOf = (form: Form) => ENGINES.filter((e) => BROWSERS.some((b) => b.form === form && b.engines.some((x) => x.id === e.id)));
export const byId: Record<string, Browser> = Object.fromEntries(BROWSERS.map((b) => [b.id, b]));

// Lineage: child -> [[parent, kind]]. v1 links between kept browsers, plus research parents.
export const LINEAGE: Record<string, [string, Kind][]> = {};
for (const [child, ps] of Object.entries(V1.LINEAGE as unknown as Record<string, [string, Kind][]>)) {
  if (!byId[child]) continue;
  const keep = ps.filter(([p]) => byId[p]);
  if (keep.length) LINEAGE[child] = keep;
}
for (const a of ADDED) {
  const keep = (a.parents || []).filter((p) => byId[p.id]).map((p) => [p.id, p.kind] as [string, Kind]);
  if (keep.length) LINEAGE[a.id] = keep;
}

export const KINDS = V1.KINDS as Record<Kind, { ru: string; en: string }>;
export const EVENTS = V1.EVENTS as [number, string, string][];
const addedNames = new Set(BROWSERS.map((b) => (b.nameEn || b.name).toLowerCase()));
export const EXTERNAL: Record<string, string[]> = Object.fromEntries(
  Object.entries(V1.EXTERNAL as Record<string, string[]>)
    .filter(([id]) => byId[id])
    .map(([id, list]) => [id, list.filter((n) => !addedNames.has(n.toLowerCase()))])
    .filter(([, list]) => list.length),
);

export const nameOf = (b: Browser, lang: Lang) => (lang === "en" && b.nameEn) || b.name;
export const field = (b: Browser, k: "eng" | "by" | "os", lang: Lang): string =>
  (lang === "en" && (b as any)[k + "En"]) || (b as any)[k];
export const years = (b: Browser) => (b.died ? `${b.born}-${b.died}` : `${b.born}`);
export const engineOf = (b: Browser) => engineById[b.engines[b.engines.length - 1].id];
/** Platform facts told on the cards of the browsers they concern. */
export const NOTES = (mobileRaw as any).notes as { ru: string; en: string; source: string; for: string[] }[];
/** The same browser on the other iceberg: the desktop Safari for the iPhone's and back (the earliest one when there are several). */
export const editionsOf = (b: Browser) => (b.mobileOf ? [byId[b.mobileOf]].filter(Boolean) : BROWSERS.filter((x) => x.mobileOf === b.id));
export const parentsOf = (id: string) => (LINEAGE[id] || []).map(([p, kind]) => ({ b: byId[p], kind }));
export const childrenOf = (id: string) =>
  BROWSERS.filter((b) => (LINEAGE[b.id] || []).some(([p]) => p === id)).map((b) => ({
    b, kind: LINEAGE[b.id].find(([p]) => p === id)![1],
  }));
export function descendants(id: string, seen = new Set<string>()): Set<string> {
  for (const { b } of childrenOf(id)) if (!seen.has(b.id)) { seen.add(b.id); descendants(b.id, seen); }
  return seen;
}
/** The chain of first parents from the root down to this browser. Each entry's kind is how the next
 *  entry descends from it; the last entry (the browser itself) has kind null. */
export function mainLine(id: string): { b: Browser; kind: Kind | null }[] {
  const out: { b: Browser; kind: Kind | null }[] = [];
  let cur: string | undefined = id, kind: Kind | null = null;
  const seen = new Set<string>();
  while (cur && !seen.has(cur)) {
    seen.add(cur);
    out.unshift({ b: byId[cur], kind });
    const p: [string, Kind] | undefined = (LINEAGE[cur] || [])[0];
    kind = p ? p[1] : null;
    cur = p?.[0];
  }
  return out;
}
