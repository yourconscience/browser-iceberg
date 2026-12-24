// A real document as a page of the simulated web: only markup, no scripts, no styles, links in the
// skins' "host/path" shape. The Viewport and the text-mode skins then draw it with the abilities of
// their year, like any .ice page. This is untrusted input: DOMPurify cleans it, and the app's
// Content-Security-Policy (electron/main.mjs) would stop a script that got through.
import DOMPurify from "dompurify";
import type { Page } from "../sim.svelte";
import { bridge, fromLink } from "./real";

const TAGS = ("a abbr acronym address article aside b big blockquote br button caption center cite code col colgroup dd del details dfn dir div dl dt em fieldset " +
  "figcaption figure font footer form h1 h2 h3 h4 h5 h6 header hr i img input ins kbd label legend li main mark marquee menu nav ol optgroup option p pre q s samp " +
  "section select small span strike strong sub summary sup table tbody td textarea tfoot th thead time tr tt u ul var").split(" ");
const ATTR = ("action align alt bgcolor border cellpadding cellspacing checked color cols colspan dir disabled face height hidden href id lang loading maxlength method " +
  "name noshade nowrap open placeholder rows rowspan selected size src start title type valign value width").split(" ");

export const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/** Before every id of a real page. */
export const ID = "real-";

const picture = (u: string) => bridge?.picture?.(u) ?? u;

export interface PeriodOpts {
  /** Address the document came from; relative links start here. */
  base: string;
  /** Leave the pictures out: a browser without them, or the hidden copy behind a guest. */
  images: boolean;
}

export function periodPage(html: string, { base, images }: PeriodOpts): Page {
  const doc = new DOMParser().parseFromString(html, "text/html");
  const root = doc.querySelector("base[href]")?.getAttribute("href");
  let from = base;
  try { if (root) from = new URL(root, base).href; } catch { /* a broken <base> */ }
  const abs = (v: string | null) => { try { const u = new URL((v ?? "").trim(), from); return /^https?:$/.test(u.protocol) ? u.href : null; } catch { return null; } };
  const title = doc.title.trim() || base.replace(/^https?:\/\//i, "");
  // The page's own names must not meet the names of the site around it.
  for (const e of doc.querySelectorAll("[id]")) e.id = ID + e.id;
  for (const a of doc.querySelectorAll("a[name]")) if (!a.id) a.id = ID + a.getAttribute("name");

  // Framesets came in 1996; a browser that has none lists the frames, as Lynx does.
  const frames = [...doc.querySelectorAll("frame[src], iframe[src]")];
  for (const f of frames) {
    const u = abs(f.getAttribute("src"));
    if (!u || (f.localName === "iframe" && !f.getAttribute("title"))) { if (f.localName === "iframe") f.remove(); continue; }
    const p = doc.createElement("p"), a = doc.createElement("a");
    a.setAttribute("href", u);
    a.textContent = `[${f.getAttribute("name") || f.getAttribute("title") || "frame"}]`;
    p.append(a);
    if (f.localName === "iframe") f.replaceWith(p);
    else { if (doc.body.localName === "frameset") doc.body.replaceWith(doc.createElement("body")); doc.body.append(p); }
  }
  // No scripts run here, so what the page says to browsers without them is the page.
  for (const n of doc.querySelectorAll("noscript")) n.replaceWith(...n.childNodes);

  const at = doc.body, paint: string[] = [];
  for (const [attr, css] of [["bgcolor", "background-color"], ["text", "color"]] as const) {
    const v = at?.getAttribute(attr);
    if (v && /^#?[a-z0-9]{3,20}$/i.test(v)) { const c = CSS.supports("color", v) ? v : "#" + v; if (CSS.supports("color", c)) paint.push(`${css}:${c}`); }
  }
  for (const a of doc.querySelectorAll("a[href]")) {
    const u = abs(a.getAttribute("href"));
    if (u) a.setAttribute("href", fromLink(u)); else a.removeAttribute("href");
  }
  for (const f of doc.querySelectorAll("form")) f.setAttribute("action", fromLink(abs(f.getAttribute("action")) ?? base));
  for (const i of doc.querySelectorAll("img")) {
    const u = images ? abs(i.getAttribute("src") || i.getAttribute("data-src")) : null;
    if (u) { i.setAttribute("src", picture(u)); i.setAttribute("loading", "lazy"); } else i.removeAttribute("src");
  }
  // The only addresses left are http(s) ones, with the scheme or as "host.name/path".
  const clean = DOMPurify.sanitize(doc.body?.innerHTML ?? "", {
    ALLOWED_TAGS: TAGS, ALLOWED_ATTR: ATTR, ALLOW_DATA_ATTR: false, ALLOW_ARIA_ATTR: false,
    // DOMPurify tests every other attribute against the pattern below: without this list "submit" and "100%" are bad addresses.
    ADD_URI_SAFE_ATTR: ATTR.filter((a) => !/^(action|href|src)$/.test(a)),
    ALLOWED_URI_REGEXP: /^(?:https?:\/\/|(?:localhost|[^\s:/?#]+\.[^\s:/?#]+)(?::\d+)?(?:[/?#]|$))/i,
  });
  return { title, html: `<div class="real"${paint.length ? ` style="${paint.join(";")}"` : ""}>${clean}</div>`, kind: "page" };
}

type T = (ru: string, en: string) => string;
export const cutNote = (r: { cut: boolean }, t: T) =>
  r.cut ? `<hr><p><em>${t("Страница больше 5 МБ, остальное не загружено.", "The page is larger than 5 MB; the rest was not loaded.")}</em></p>` : "";
/** Anything the network answered, as a page. */
export function answerPage(r: { url: string; type: string; body: string; cut: boolean }, images: boolean, t: T): Page {
  const more = cutNote(r, t);
  if (/html|xml$/.test(r.type)) { const p = periodPage(r.body, { base: r.url, images }); return { ...p, html: p.html + more }; }
  const name = r.url.split("/").pop() || r.url;
  if (r.type.startsWith("image/")) return { title: name, html: `<div class="real"><img src="${images ? esc(picture(r.url)) : ""}" alt="${esc(name)}"></div>`, kind: "page" };
  if (r.body) return { title: name, html: `<div class="real"><pre>${esc(r.body)}</pre></div>${more}`, kind: "page" };
  return { title: name, html: `<div class="real"><h1>${esc(name)}</h1><p>${t(`Этот браузер не умеет показывать ${esc(r.type)}.`, `This browser cannot show ${esc(r.type)}.`)}</p></div>`, kind: "page" };
}
