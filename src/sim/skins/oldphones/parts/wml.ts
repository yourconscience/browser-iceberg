// A page of the .ice web as a WAP gateway would send it to a phone: a deck of small cards. Every
// heading becomes a card, lists of links become numbered menus, forms become input cards.
export interface Field { name: string; label: string; value: string }
export type Row =
  | { k: "text"; t: string; b?: boolean }
  | { k: "link"; t: string; href: string }
  | { k: "card"; t: string; to: number }
  | { k: "form"; t: string; action: string; fields: Field[] };
export interface Card { title: string; rows: Row[] }

const clean = (s: string) => s.replace(/\s+/g, " ").trim();
const BLOCK = /^(P|LI|DT|DD|DIV|CENTER|H4|MARQUEE|PRE)$/;

export function toDeck(html: string, title: string, L: (ru: string, en: string) => string): Card[] {
  const doc = new DOMParser().parseFromString(html, "text/html");
  const secs: Card[] = [{ title: "", rows: [] }];
  const cur = () => secs[secs.length - 1];
  const text = (s: string, b = false) => { const t = clean(s); if (t && !/^[[\]|.,:·()<>]+$/.test(t)) cur().rows.push({ k: "text", t, b }); };
  const links = (el: Element) => { for (const a of el.querySelectorAll("a[href]")) { const t = clean(a.textContent ?? ""); if (t) cur().rows.push({ k: "link", t, href: a.getAttribute("href")! }); } };
  const label = (i: Element) => clean(i.getAttribute("aria-label") || i.closest("td")?.previousElementSibling?.textContent || "").replace(/:$/, "");

  function walk(el: Element) {
    for (const c of el.childNodes) {
      if (c.nodeType === Node.TEXT_NODE) { text(c.textContent ?? ""); continue; }
      if (!(c instanceof Element)) continue;
      const tag = c.tagName;
      if (/^(SCRIPT|STYLE|HR|BR)$/.test(tag)) continue;
      if (tag === "IMG") continue;
      if (/^H[1-3]$/.test(tag)) { const t = clean(c.textContent ?? ""); if (tag === "H1" && !secs[0].title) secs[0].title = t; else secs.push({ title: t, rows: [] }); continue; }
      if (tag === "FORM") {
        const fields = [...c.querySelectorAll("input")].filter((i) => !/submit|hidden/.test(i.type)).map((i) => ({ name: i.name, label: label(i), value: i.getAttribute("value") ?? "" }));
        cur().rows.push({ k: "form", t: c.querySelector<HTMLInputElement>("input[type=submit]")?.value ?? "OK", action: c.getAttribute("action") ?? "", fields });
        continue;
      }
      if (tag === "A") { const t = clean(c.textContent ?? ""); if (t) cur().rows.push({ k: "link", t, href: c.getAttribute("href") ?? "" }); continue; }
      if (tag === "TR") {
        const cells = [...c.querySelectorAll(":scope > td, :scope > th")].map((x) => clean(x.textContent ?? ""));
        const a = c.querySelector("a[href]");
        if (a && clean(a.textContent ?? "") === cells[0]) { links(c); continue; }
        if (c.querySelector("table")) { text(`${cells[0]}: ${cells[cells.length - 1]}`); continue; }
        text(cells.length > 2 ? `${cells[0]}: ${cells[cells.length - 1]}` : cells.join(": "));
        continue;
      }
      const inner = c.querySelector(":scope > ul, :scope > ol, :scope > p, :scope > div, :scope > table, :scope > form, :scope > h1, :scope > h2, :scope > marquee, :scope > dl");
      if (BLOCK.test(tag) && !inner) {
        const whole = clean(c.textContent ?? ""), as = [...c.querySelectorAll("a[href]")];
        const rest = clean(as.reduce((s, a) => s.replace(clean(a.textContent ?? ""), ""), whole));
        // A list item that is one link and a year is a menu line; a sentence with links keeps its text.
        if (as.length && (rest.length < 16 || (as.length > 1 && rest.length < 40))) links(c);
        else { text(whole); if (as.length) links(c); }
        continue;
      }
      if (tag === "LI" && inner) {
        const a = c.querySelector(":scope > a[href]");
        if (a) cur().rows.push({ k: "link", t: clean(a.textContent ?? ""), href: a.getAttribute("href")! });
        for (const u of c.querySelectorAll(":scope > ul, :scope > ol")) walk(u);
        continue;
      }
      walk(c);
    }
  }
  walk(doc.body);

  const head = secs[0], rest = secs.slice(1).filter((s) => s.rows.length);
  head.title ||= title;
  const menu = [...head.rows.filter((r) => r.k === "link"), ...head.rows.filter((r) => r.k === "form")], prose = head.rows.filter((r) => r.k === "text");
  const deck: Card[] = [{ title: head.title, rows: [] }];
  if (!rest.length && (menu.length < 4 || !prose.length)) { deck[0].rows = head.rows; return deck; }
  // The main card is a menu: links first, then one line per section, the running text on a card of its own.
  deck[0].rows = [...menu];
  if (prose.length) { deck.push({ title: head.title, rows: prose }); deck[0].rows[rest.length && menu.length < 3 ? "unshift" : "push"]({ k: "card", t: L("О странице", "About"), to: 1 }); }
  for (const s of rest) { deck.push(s); deck[0].rows.push({ k: "card", t: s.title, to: deck.length - 1 }); }
  return deck;
}
/** Bytes of a deck on the air: its text in UTF-8 plus one token byte for each element, like compiled WML. */
export const deckBytes = (d: Card[]) => d.reduce((n, c) => n + 4 + new TextEncoder().encode(c.title).length + c.rows.reduce((m, r) => m + 3 + new TextEncoder().encode(r.t).length + ("href" in r ? r.href.length : 0), 0), 0);
