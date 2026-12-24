// The real web, when the site runs inside the desktop app (electron/). On the website there is no
// bridge, LIVE is false and nothing here runs. See docs/LIVE-WEB.md.
//
// Real addresses keep the shape every skin already knows from the .ice web: "host/path", without a
// scheme. The schemes are remembered here instead.

import { SvelteMap } from "svelte/reactivity";

/** The guest of a tab is there, went somewhere, asked for a new tab, or got a key that belongs to the browser. */
export type GuestEvent =
  | { type: "attached"; tab: number }
  | { type: "moved"; tab: number; url: string; index: number; n: number }
  | { type: "open"; tab: number; url: string }
  | { type: "key"; tab: number; key: string; code: string; ctrlKey: boolean; altKey: boolean; shiftKey: boolean; metaKey: boolean };
/** `cut`: the document was longer than the main process reads. */
export type Fetched = { url: string; status: number; type: string; body: string; cut: boolean; error?: undefined } | { error: string };
export interface Bridge {
  /** Running under tools/live-check.mjs. */
  test: boolean;
  /** Major version of the Chromium inside the app; empty on the private web version (server/), which has no engine to lend. */
  chromium: string;
  fetch(profile: string, url: string): Promise<Fetched>;
  /** Where to load a picture of a period page from, when not from its own address. */
  picture?(url: string): string;
  /** Load `url`, or step to it when it is entry `index` of the guest's history. "moved" then carries `n`. */
  go(to: { tab: number; url: string; index: number | null; n: number }): Promise<void>;
  stop(tab: number): Promise<void>;
  forget(tab: number): Promise<void>;
  theme(t: "system" | "light" | "dark"): Promise<void>;
  on(fn: (e: GuestEvent) => void): void;
}
export const bridge = (globalThis as any).iceberg as Bridge | undefined;
export const LIVE = !!bridge;

type Scheme = "http:" | "https:";
/** A tab's history: h as the skins know it, and in sc the full address of each entry. One tab may have
    been at http://x/a and at https://x/a, which read the same in h. */
interface Trail { h: string[]; i: number; sc?: string[] }
/** For an address without a scheme: the one its host was last typed with or answered to. */
const hosts = new SvelteMap<string, Scheme>();
/** For places that know an address but no tab (status bars, lists): how it last came. */
const came = new SvelteMap<string, Scheme>();
/** Addresses a page linked with https. The skins hand links over without it, so it is kept here: such a link never opens over http. */
const secure = new Set<string>();
/** More than one document of the size the main process reads can hold: a page never pushes out its own links. */
const LINKS = 500_000;
const keep = <T extends Map<string, unknown> | Set<string>>(m: T, max: number) => { if (m.size > max) m.delete(m.keys().next().value!); };

export const hostOf = (u: string) => u.split(/[/?#]/)[0].toLowerCase();
const bare = (u: string) => u.split(/[?#]/)[0];
const isLocal = (host: string) => /^(localhost|127\.|\[::1\])/.test(host);

/** An address outside the fictional web: neither *.ice nor a page the browser draws itself. */
export function isReal(u: string): boolean {
  if (!LIVE || !u || /^(about:|newtab$|view-source:)/.test(u)) return false;
  const host = hostOf(u).replace(/:\d+$/, "");
  return !host.endsWith(".ice") && (host === "localhost" || /^\[[0-9a-f:.]+\]$/.test(host) || /^[^\s:@]+\.[^\s:@.]+$/.test(host));
}
/** The scheme for a new visit. */
const plan = (u: string): Scheme => (secure.has(bare(u)) ? "https:" : hosts.get(hostOf(u)) ?? (isLocal(hostOf(u)) ? "http:" : "https:"));
/** The scheme of the entry a tab stands on. Skins rewrite h by themselves: an entry that no longer fits has none. */
export function schemeAt(t: Trail): Scheme | undefined {
  const m = /^(https?:)\/\/(.*)$/.exec(t.sc?.[t.i] ?? "");
  return m && m[2] === t.h[t.i]?.replace(/^view-source:/, "") ? (m[1] as Scheme) : undefined;
}
/** The scheme a page came with: in the tab that has it as its own, or wherever it was last seen. */
export const schemeOf = (u: string, own?: Scheme): Scheme => own ?? came.get(u) ?? plan(u);
/** The full address to load; null when it is not one. */
export function toReal(u: string, own?: Scheme): string | null {
  try { return new URL(`${own ?? plan(u)}//${u}`).href; } catch { return null; }
}
/** The entry this tab stands on is `u`, with the scheme it came with, was typed with, or else the planned one. */
export function aim(t: Trail, u: string, scheme: Scheme = plan(u)) {
  const sc = [...(t.sc ?? [])];
  sc[t.i] = `${scheme}//${u}`;
  t.sc = sc;
}
/** A document came from `href`; `hash` is kept when the network did not return it. Gives the address in the skins' shape and its scheme. */
export function arrived(href: string, hash = ""): [string, Scheme | undefined] {
  const m = /^(https?:)\/\/(.*)$/i.exec(href);
  if (!m) return [href, undefined];
  const scheme = m[1].toLowerCase() as Scheme, u = m[2] + (m[2].includes("#") ? "" : hash);
  hosts.set(hostOf(u), scheme);
  came.set(u, scheme);
  keep(came, 500);
  return [u, scheme];
}
/** The tab on show decides how its address is drawn where only the address is known. */
export function onShow(u: string, own?: Scheme) {
  if (own && came.has(u)) came.set(u, own);
}
/** The visitor named the scheme: keep to it. */
export function typedScheme(input: string): Scheme | undefined {
  const m = /^\s*(https?:)\/\/([^/?#\s]+)/i.exec(input);
  if (!m) return undefined;
  const scheme = m[1].toLowerCase() as Scheme;
  hosts.set(m[2].toLowerCase(), scheme);
  return scheme;
}
/** An address on a page in the skins' shape, "host/path". */
export function fromLink(href: string): string {
  const u = href.replace(/^https?:\/\//i, "");
  // Only a host with a dot loses its scheme: "https://javascript:1/x" must not become "javascript:1/x".
  if (!isReal(u)) return href;
  if (/^https:/i.test(href)) { secure.delete(bare(u)); secure.add(bare(u)); keep(secure, LINKS); }
  return u;
}
/** https was only a guess and did not work: try http, once. Never after https worked, was typed or was linked. */
export function tryPlain(t: Trail, u: string, error: string): boolean {
  if (hosts.has(hostOf(u)) || secure.has(bare(u)) || isLocal(hostOf(u)) || !/ERR_(CONNECTION_|SSL_|CERT_|TIMED_OUT|ADDRESS_)/.test(error)) return false;
  hosts.set(hostOf(u), "http:");
  aim(t, u, "http:");
  return true;
}

/** Search from any address bar or start page goes to the web. Old browsers get the version without scripts. */
export function realSearch(u: string, plain: boolean): string {
  const m = /^search\.ice\/?\?(?:.*&)?q=([^&]+)/.exec(u);
  return !LIVE || !m ? u : (plain ? "html.duckduckgo.com/html/?q=" : "duckduckgo.com/?q=") + m[1];
}

type Who = { id: string; form: string };
/** Every browser keeps its own cookies, as separate programs do. Tor Browser forgets them on exit, like the real one. */
export const profileOf = (b: Who) => `${b.id === "tor" ? "" : "persist:"}${b.form}.${b.id}`;

// Skins draw thumbnails, second panes and previews with load() from web.js: they get the last copy
// this browser has seen. Never another browser's: the page may be one the visitor signed in to there.
const seen = new Map<string, { title: string; html: string }>();
const key = (b: Who, u: string) => `${profileOf(b)} ${u}`;
export function remember(b: Who, u: string, page: { title: string; html: string }) {
  seen.delete(key(b, u));
  seen.set(key(b, u), { title: page.title, html: page.html });
  keep(seen, 40);
}
export const recall = (b: Who, u: string) => seen.get(key(b, u));
