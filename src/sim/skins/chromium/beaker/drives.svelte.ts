// Beaker's hyperdrives, kept on this computer: your own drives (you can edit them), other people's
// (you can visit, host and fork them) and the private system drive, hyper://private/. While Beaker
// runs, the .ice web serves them at hyper.ice/<key>/<path>; the address bar shows hyper://<key>/<path>.
// Peers are simulated: after you share a drive's URL, made-up peers connect to it.
import type { Sim } from "$lib/sim.svelte";

export interface Drive {
  key: string;
  title: string;
  desc: string;
  tags: string;
  files: Record<string, string>;
  own: boolean;
  /** Hosting someone else's drive (co-hosting): you keep a copy online. */
  hosting: boolean;
  peers: string[];
  forkOf?: string;
  label?: string;
  at: number;
}

/** What the drive dialog (BkCreate) is doing. */
export type Mode = { kind: "new" } | { kind: "fork"; d: Drive } | { kind: "props"; d: Drive };

export const HOST = "hyper.ice";
const hex = (n: number) => Array.from({ length: n }, () => "0123456789abcdef"[Math.floor(Math.random() * 16)]).join("");
/** Documentation addresses (RFC 5737), so no real computer is named. */
const addr = () => `203.0.113.${10 + Math.floor(Math.random() * 230)}:${49152 + Math.floor(Math.random() * 16000)} (utp)`;
export const short = (key: string) => (key.length > 12 ? key.slice(0, 6) + ".." + key.slice(-2) : key);

/** hyper.ice/<key>/<path> -> hyper://<key>/<path>; anything else -> null. */
export function toHyper(url: string): string | null {
  if (!url.startsWith(HOST + "/")) return null;
  const rest = url.slice(HOST.length + 1);
  const i = rest.indexOf("/");
  return "hyper://" + (i < 0 ? rest + "/" : rest);
}
/** hyper://<key>/<path> -> hyper.ice/<key>/<path>. */
export function fromHyper(s: string): string | null {
  const m = s.trim().match(/^hyper:\/\/([^/?#\s]+)(\/[^\s]*)?$/i);
  return m ? `${HOST}/${m[1].toLowerCase()}${m[2] || "/"}` : null;
}
export function split(url: string): { key: string; path: string } | null {
  if (!url.startsWith(HOST + "/")) return null;
  const rest = url.slice(HOST.length + 1).split("?")[0];
  const i = rest.indexOf("/");
  return { key: i < 0 ? rest : rest.slice(0, i), path: i < 0 ? "/" : rest.slice(i) || "/" };
}

const PENGUIN = "9f3c1e7a52b04d68c9e1f0a7b3d25c4e8a61f9d07b2c35e4a8d1c6f0b9e7a234";
function seed(): Drive[] {
  return [
    {
      key: "private", title: "Private", desc: "", tags: "", own: true, hosting: false, peers: [], at: 0,
      files: {
        "/index.json": '{\n  "title": "Private"\n}\n',
        "/bookmarks/the-floe.goto": "home.ice/",
        "/bookmarks/encyclopedia.goto": "wiki.ice/beaker",
        "/bookmarks/penguins-hyperdrive.goto": `hyper://${PENGUIN}/`,
      },
    },
    {
      key: PENGUIN, title: "Penguin's Hyperdrive", desc: "Peer-to-peer copy of the Penguin's home page", tags: "", own: false, hosting: false, at: 1,
      peers: [addr(), addr(), addr()],
      files: {
        "/index.json": `{\n  "title": "Penguin's Hyperdrive",\n  "description": "Peer-to-peer copy of the Penguin's home page"\n}\n`,
        "/index.md": "# Penguin's Hyperdrive\n\nThis page has no server. You got it from the people who visited it before you, and now you share it too.\n\n- [Guestbook](guestbook.md)\n- [My old home page](http://penguin.ice/)\n\n*Made with Beaker.*\n",
        "/guestbook.md": "# Guestbook\n\n**Walrus:** found you over hyper://, no server needed!\n\n**Seal:** hosting this drive so it stays online.\n",
      },
    },
  ];
}

export class Drives {
  readonly sim: Sim;
  list = $state<Drive[]>([]);
  /** A file just created from a directory page: the skin opens it in the editor. */
  created = $state<{ key: string; path: string } | null>(null);
  constructor(sim: Sim) {
    this.sim = sim;
    this.list = sim.getState<Drive[] | null>("bk.drives", null) ?? seed();
  }
  save() { this.sim.setState("bk.drives", this.list); }
  get(key: string) { return this.list.find((d) => d.key === key); }
  url(d: Drive, path = "/") { return `${HOST}/${d.key}${path}`; }

  create(o: { title: string; desc: string; tags: string; files?: Record<string, string>; forkOf?: string; label?: string }): Drive {
    const d: Drive = {
      key: hex(64), title: o.title || "Untitled", desc: o.desc, tags: o.tags, own: true, hosting: false, peers: [], forkOf: o.forkOf, label: o.label, at: Date.now(),
      files: o.files ?? { "/index.json": JSON.stringify({ title: o.title || "Untitled", description: o.desc || undefined }, null, 2) + "\n" },
    };
    this.list = [...this.list, d];
    this.save();
    return d;
  }
  fork(src: Drive, label: string) { return this.create({ title: src.title, desc: src.desc, tags: src.tags, files: { ...src.files }, forkOf: src.key, label }); }
  write(key: string, path: string, text: string) { const d = this.get(key); if (!d) return; d.files = { ...d.files, [path]: text }; this.save(); }
  remove(key: string, path: string) { const d = this.get(key); if (!d) return; const f = { ...d.files }; for (const p of Object.keys(f)) if (p === path || p.startsWith(path.replace(/\/?$/, "/"))) delete f[p]; d.files = f; this.save(); }
  rename(key: string, from: string, to: string) { const d = this.get(key); if (!d || !(from in d.files) || to in d.files) return; const f = { ...d.files }; f[to] = f[from]; delete f[from]; d.files = f; this.save(); }
  drop(key: string) { this.list = this.list.filter((d) => d.key !== key); this.save(); }
  setHosting(d: Drive, on: boolean) { d.hosting = on; this.save(); }
  /** Someone opened the shared URL: a peer connects a little later. */
  sharePeers(d: Drive) {
    if (d.key === "private" || d.peers.length >= 3) return;
    for (const ms of [3500, 9000]) setTimeout(() => { const x = this.get(d.key); if (x && x.peers.length < 3) { x.peers = [...x.peers, addr()]; this.save(); } }, ms);
  }
  peerCount(d: Drive) { return d.peers.length + (d.hosting ? 1 : 0); }

  /** Files and folders directly inside a folder. */
  ls(d: Drive, dir: string): { name: string; dir: boolean; size: number }[] {
    const base = dir.endsWith("/") ? dir : dir + "/";
    const out = new Map<string, { name: string; dir: boolean; size: number }>();
    for (const [p, v] of Object.entries(d.files)) {
      if (!p.startsWith(base)) continue;
      const rest = p.slice(base.length), i = rest.indexOf("/");
      if (i < 0) out.set(rest, { name: rest, dir: false, size: new Blob([v]).size });
      else if (!out.has(rest.slice(0, i))) out.set(rest.slice(0, i), { name: rest.slice(0, i), dir: true, size: 0 });
    }
    return [...out.values()].sort((a, b) => Number(b.dir) - Number(a.dir) || a.name.localeCompare(b.name));
  }
  isDir(d: Drive, path: string) { const base = path.replace(/\/?$/, "/"); return path === "/" || Object.keys(d.files).some((p) => p.startsWith(base)); }
}

// ---------- rendering for the .ice web ----------
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/** A link inside a drive page, resolved to the address the simulation can follow. */
export function resolve(key: string, base: string, href: string): string {
  const h = href.trim();
  if (/^hyper:\/\//i.test(h)) return fromHyper(h) ?? h;
  // Links to the .ice web written with http:// stay inside the simulation.
  if (/^https?:\/\/[a-z]+\.ice(\/|$)/i.test(h)) return h.replace(/^https?:\/\//i, "");
  if (/^(https?:|mailto:|#|[a-z]+\.ice(\/|$))/i.test(h)) return h;
  if (/^[a-z]+:/i.test(h)) return "#";
  const dir = base.endsWith("/") ? base : base.slice(0, base.lastIndexOf("/") + 1);
  const parts = (h.startsWith("/") ? h : dir + h).split("/");
  const out: string[] = [];
  for (const p of parts) { if (p === "..") out.pop(); else if (p !== "." && p !== "") out.push(p); }
  return `${HOST}/${key}/${out.join("/")}${h.endsWith("/") && out.length ? "/" : ""}`;
}

/** A small Markdown renderer: headings, paragraphs, lists, quotes, code, links, images, bold, italic. */
export function markdown(src: string, link: (h: string) => string): string {
  const inline = (s: string) => esc(s)
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (_, a, u) => `<img alt="${a}" src="${/^(https?:|data:)/.test(u) ? u : ""}">`)
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, t, u) => `<a href="${esc(link(u.replace(/&amp;/g, "&")))}">${t}</a>`)
    .replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>").replace(/(^|[^*])\*([^*]+)\*/g, "$1<i>$2</i>");
  const out: string[] = [];
  const lines = src.replace(/\r/g, "").split("\n");
  let i = 0;
  while (i < lines.length) {
    const l = lines[i];
    if (/^```/.test(l)) { const buf: string[] = []; i++; while (i < lines.length && !/^```/.test(lines[i])) buf.push(lines[i++]); i++; out.push(`<pre><code>${esc(buf.join("\n"))}</code></pre>`); continue; }
    const h = l.match(/^(#{1,6})\s+(.*)$/);
    if (h) { out.push(`<h${h[1].length}>${inline(h[2])}</h${h[1].length}>`); i++; continue; }
    if (/^(-{3,}|\*{3,})\s*$/.test(l)) { out.push("<hr>"); i++; continue; }
    if (/^\s*[-*+]\s+/.test(l) || /^\s*\d+[.)]\s+/.test(l)) {
      const ol = /^\s*\d/.test(l), items: string[] = [];
      while (i < lines.length && (ol ? /^\s*\d+[.)]\s+/ : /^\s*[-*+]\s+/).test(lines[i])) items.push(`<li>${inline(lines[i++].replace(/^\s*([-*+]|\d+[.)])\s+/, ""))}</li>`);
      out.push(ol ? `<ol>${items.join("")}</ol>` : `<ul>${items.join("")}</ul>`);
      continue;
    }
    if (/^>\s?/.test(l)) { const buf: string[] = []; while (i < lines.length && /^>\s?/.test(lines[i])) buf.push(lines[i++].replace(/^>\s?/, "")); out.push(`<blockquote>${inline(buf.join(" "))}</blockquote>`); continue; }
    if (!l.trim()) { i++; continue; }
    const buf: string[] = [];
    while (i < lines.length && lines[i].trim() && !/^(#{1,6}\s|```|>\s?|\s*[-*+]\s+|\s*\d+[.)]\s+)/.test(lines[i])) buf.push(lines[i++]);
    out.push(`<p>${inline(buf.join(" "))}</p>`);
  }
  return out.join("\n");
}

/** Your own HTML, made safe to show inside the simulation: no scripts, no handlers, styles kept to the page. */
export function sanitize(html: string, link: (h: string) => string): string {
  const doc = new DOMParser().parseFromString(html, "text/html");
  const css = [...doc.querySelectorAll("style")].map((s) => s.textContent ?? "").join("\n");
  doc.querySelectorAll("script, style, link, meta, base, iframe, frame, object, embed, svg script").forEach((e) => e.remove());
  for (const el of doc.body.querySelectorAll("*")) {
    for (const a of [...el.attributes]) {
      const n = a.name.toLowerCase(), v = a.value.trim();
      if (n.startsWith("on") || ((n === "href" || n === "src" || n === "action" || n === "srcset") && /^\s*javascript:/i.test(v))) el.removeAttribute(a.name);
      else if (n === "style") el.setAttribute("style", v.replace(/position\s*:\s*(fixed|sticky)/gi, "position:relative"));
    }
    if (el.tagName === "A" && el.hasAttribute("href")) el.setAttribute("href", link(el.getAttribute("href")!));
    if (el.tagName === "FORM") el.removeAttribute("action");
  }
  // Scope the page's CSS to the page area so it cannot restyle the browser around it.
  const scoped = css.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|})\s*([^{}@]+)\{/g, (_m, a, sel) => a + sel.split(",").map((s: string) => ".bk-site " + s.trim().replace(/^(html|body)\b/, "")).join(",") + "{")
    .replace(/position\s*:\s*(fixed|sticky)/gi, "position:relative");
  return (scoped ? `<style>${scoped}</style>` : "") + doc.body.innerHTML;
}

export function page(drives: Drives, ctx: any, path: string, q: Record<string, string>): { title: string; html: string; kind: string } | null {
  const L = ctx.L as (ru: string, en: string) => string;
  const p = split(HOST + path);
  if (!p) return null;
  const d = drives.get(p.key);
  if (!d) return { title: L("Гипердрайв не найден", "Hyperdrive not found"), kind: "error", html: `<div class="site err"><h1>${L("Гипердрайв не найден", "Hyperdrive not found")}</h1><p><code>hyper://${esc(short(p.key))}/</code></p><p>${L("Не нашлось ни одного участника сети, у которого есть этот драйв.", "No peers were found for this drive.")}</p><p><a href="newtab">${L("На стартовую", "Go to the start page")}</a></p></div>` };
  const link = (h: string) => resolve(d.key, p.path, h);
  // "Create an index.md or index.html": the link creates the file, the skin opens it in the editor.
  if (q.new && d.own && /^index\.(md|html)$/.test(q.new)) {
    const f = (p.path.endsWith("/") ? p.path : p.path + "/") + q.new;
    if (!(f in d.files)) drives.write(d.key, f, q.new.endsWith(".md") ? `# ${d.title}\n\n${L("Мой первый сайт без сервера.", "My first site without a server.")}\n` : `<!doctype html>\n<html>\n<body>\n  <h1>${esc(d.title)}</h1>\n  <p>${L("Мой первый сайт без сервера.", "My first site without a server.")}</p>\n</body>\n</html>\n`);
    drives.created = { key: d.key, path: f };
    return page(drives, ctx, `/${d.key}${f}`, {});
  }
  const title = (() => { try { return JSON.parse(d.files["/index.json"] ?? "{}").title || d.title; } catch { return d.title; } })();
  const wrap = (body: string, t = title) => ({ title: t, kind: "page", html: `<div class="site bk-site">${body}</div>` });
  const file = p.path;
  if (drives.isDir(d, file) && !(file in d.files)) {
    const dir = file.endsWith("/") ? file : file + "/";
    if (dir + "index.html" in d.files) return wrap(sanitize(d.files[dir + "index.html"], (h) => resolve(d.key, dir, h)));
    if (dir + "index.md" in d.files) return wrap(markdown(d.files[dir + "index.md"], (h) => resolve(d.key, dir, h)));
    const items = drives.ls(d, dir);
    const kb = (n: number) => (n < 1024 ? n + "B" : (n / 1024).toFixed(1) + "kB");
    const up = dir !== "/" ? `<li><a href="${HOST}/${d.key}${dir.replace(/[^/]+\/$/, "")}">..</a></li>` : "";
    const rows = items.map((x) => `<li><a href="${HOST}/${d.key}${dir}${encodeURI(x.name)}${x.dir ? "/" : ""}">${x.dir ? "&#128193; " : "&#128196; "}${esc(x.name)}</a> <small>${x.dir ? "" : kb(x.size)}</small></li>`).join("");
    const make = d.own && dir === "/" ? `<p class="bk-make">${L("Создайте", "Create an")} <a href="${HOST}/${d.key}/?new=index.md">index.md</a> ${L("или", "or")} <a href="${HOST}/${d.key}/?new=index.html">index.html</a> ${L("в этой папке.", "in this directory.")}</p>` : "";
    return wrap(`<h1>${esc(title)}</h1><p>${esc(d.desc || L("Создано в Beaker", "Created with Beaker"))}</p><p><code>${esc(dir)}</code></p><ul class="bk-ls">${up}${rows}</ul><hr>${make}`);
  }
  if (!(file in d.files)) return { title: "404", kind: "error", html: `<div class="site err"><h1>404</h1><p>${L("Файл не найден", "File not found")}: <code>${esc(file)}</code></p><p><a href="${HOST}/${d.key}/">${esc(title)}</a></p></div>` };
  const text = d.files[file];
  const name = file.split("/").pop()!;
  if (name.endsWith(".md")) return wrap(markdown(text, link), name);
  if (/\.html?$/.test(name)) return wrap(sanitize(text, link), name);
  if (name.endsWith(".goto")) { const to = text.trim(); const go = /^hyper:/.test(to) ? fromHyper(to) ?? to : to; return wrap(`<h1>${esc(name.replace(/\.goto$/, ""))}</h1><p>${L("Ссылка на", "A link to")} <a href="${esc(go)}">${esc(to)}</a></p>`, name); }
  return wrap(`<pre>${esc(text)}</pre>`, name);
}
