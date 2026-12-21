// The social web of Flock 2 (2008), made up for the .ice network: Pals (friends and walls), Chirp
// (short updates), Snaps (photos), Reel (videos) and Floeblog (blogs). Flock's own state lives here
// too: which accounts are connected, your status, messages and shares, the Web Clipboard, blog
// posts and drafts, feed subscriptions. Pages of these sites are built here and served by Flock.svelte.
import type { Sim } from "$lib/sim.svelte";

export type Service = "pals" | "chirp" | "snaps" | "reel";
export const SERVICES: { id: Service; host: string; name: string; color: string; ru: string; en: string }[] = [
  { id: "pals", host: "pals.ice", name: "Pals", color: "#2a7f9e", ru: "социальная сеть", en: "social network" },
  { id: "chirp", host: "chirp.ice", name: "Chirp", color: "#2fa9de", ru: "короткие заметки", en: "short updates" },
  { id: "snaps", host: "snaps.ice", name: "Snaps", color: "#e8762c", ru: "фотографии", en: "photo sharing" },
  { id: "reel", host: "reel.ice", name: "Reel", color: "#c8372d", ru: "видео", en: "videos" },
];
export const BLOG_HOST = "floeblog.ice";
export const SOCIAL_HOSTS = [...SERVICES.map((s) => s.host), BLOG_HOST];

export interface Friend { id: string; ru: string; en: string; color: string; on: Service[]; status: [string, string]; ago: number }
export const FRIENDS: Friend[] = [
  { id: "penguin", ru: "Пингвин", en: "Penguin", color: "#1b2230", on: ["pals", "chirp"], status: ["снова чинит гостевую книгу", "is fixing the guestbook again"], ago: 4 },
  { id: "seal", ru: "Тюлень", en: "Seal", color: "#6d7f8c", on: ["pals"], status: ["лежит на льдине и читает Ледовые ведомости", "is lying on a floe reading the Ice Gazette"], ago: 12 },
  { id: "puffin", ru: "Тупик", en: "Puffin", color: "#e0692a", on: ["chirp", "snaps"], status: ["выложила 3 фото заката над айсбергом", "posted 3 photos of a sunset over the iceberg"], ago: 25 },
  { id: "narwhal", ru: "Нарвал", en: "Narwhal", color: "#4a6fa5", on: ["snaps", "reel"], status: ["снял видео: как я точу бивень", "uploaded a video: sharpening my tusk"], ago: 47 },
  { id: "bear", ru: "Белый медведь", en: "Polar Bear", color: "#c9c2b0", on: ["pals"], status: ["ищет, с кем пойти на рыбалку в субботу", "is looking for someone to go fishing with on Saturday"], ago: 80 },
  { id: "fox", ru: "Песец", en: "Arctic Fox", color: "#b8c4cc", on: ["chirp"], status: ["Flock показывает друзей сбоку. Удобно!", "Flock shows my friends on the side. Handy!"], ago: 130 },
];

// ---------- pictures: drawn here, one scene per photo ----------
const SKY = [["#ffb36b", "#6a4fb3"], ["#8fd3ff", "#e8f7ff"], ["#13254a", "#3b7bbf"], ["#ffd7a1", "#ff7a59"], ["#cfe8f5", "#7fb6d9"], ["#1d1440", "#3d8f7a"]];
export function photo(n: number, w = 160, h = 110) {
  const [a, b] = SKY[n % SKY.length], aur = n % 6 === 5, night = n % 6 === 2 || aur;
  const body = `<defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="160" height="110" fill="url(#s)"/>` +
    (aur ? `<path d="M0 40C40 10 80 60 160 20" fill="none" stroke="#7dffb0" stroke-width="10" opacity=".5"/>` : "") +
    (night ? `<circle cx="${30 + (n * 17) % 100}" cy="22" r="7" fill="#fff8d6"/>` : `<circle cx="${120 - (n * 13) % 80}" cy="${28 + (n % 3) * 6}" r="11" fill="#fff6c2" opacity=".9"/>`) +
    `<path d="M${20 + (n * 7) % 30} 78L${55 + (n * 5) % 20} ${30 + (n * 3) % 15}L${75 + (n % 4) * 5} 52L${95 + (n % 3) * 6} 38L${130 - (n % 5) * 3} 78Z" fill="#f4fbff" stroke="#9cc9e2"/>` +
    `<rect y="76" width="160" height="34" fill="${night ? "#0c2a4d" : "#2a7fb8"}"/>` +
    (n % 2 ? `<ellipse cx="${40 + (n * 11) % 80}" cy="86" rx="7" ry="9" fill="#151a24"/><ellipse cx="${40 + (n * 11) % 80}" cy="88" rx="4" ry="6" fill="#fff"/>` : `<ellipse cx="${60 + (n * 9) % 60}" cy="90" rx="16" ry="5" fill="#6d7f8c"/>`);
  return "data:image/svg+xml," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 160 110">${body}</svg>`);
}
export interface Media { n: number; owner: string; kind: "photo" | "video"; ru: string; en: string }
const TITLES: [string, string][] = [["Закат над айсбергом", "Sunset over the iceberg"], ["Утро на льдине", "Morning on the floe"], ["Ночная полынья", "Night polynya"], ["Розовый лёд", "Pink ice"], ["Туман", "Fog"], ["Северное сияние", "Northern lights"], ["Соседи", "Neighbours"], ["Новый торос", "A new ridge"]];
export const MEDIA: Media[] = Array.from({ length: 16 }, (_, n) => {
  const owner = ["puffin", "narwhal", "puffin", "narwhal", "penguin", "puffin"][n % 6];
  const kind: Media["kind"] = n % 4 === 3 ? "video" : "photo";
  const [ru, en] = TITLES[n % TITLES.length];
  return { n, owner, kind, ru: kind === "video" ? `Видео: ${ru.toLowerCase()}` : ru, en: kind === "video" ? `Video: ${en.toLowerCase()}` : en };
});

/** My Pictures: the photos on the Walrus's computer that the Uploader can send to Snaps. */
export const MY_PICS = [100, 101, 102, 103, 104, 105];
const PIC_NAMES: [string, string][] = [["Я на льдине", "Me on the floe"], ["Обед", "Lunch"], ["Закат с берега", "Sunset from the shore"], ["Друзья", "Friends"], ["Новая полынья", "A new polynya"], ["Ночь", "Night"]];
export const mine = (n: number): Media => { const [ru, en] = PIC_NAMES[(n - 100) % PIC_NAMES.length]; return { n, owner: "walrus", kind: "photo", ru, en }; };

// ---------- Flock's state ----------
export interface Clip { id: number; kind: "link" | "text" | "image"; title: string; url: string; text?: string; img?: string; at: number }
export interface Post { id: number; title: string; html: string; tags: string; at: number }
export interface WallPost { to: string; from: string; text: string; url?: string; at: number }

export class Social {
  sim: Sim;
  accounts = $state<Record<Service, boolean>>({ pals: true, chirp: true, snaps: true, reel: false });
  my = $state<[string, number]>(["", 0]);
  wall = $state<WallPost[]>([]);
  clips = $state<Clip[]>([]);
  posts = $state<Post[]>([]);
  draft = $state<{ title: string; html: string; tags: string }>({ title: "", html: "", tags: "" });
  feeds = $state<string[]>(["news.ice/"]);
  read = $state<string[]>([]);
  /** Photos sent to Snaps with the Uploader: numbers of pictures from My Pictures. */
  uploads = $state<number[]>([]);
  private nid = 1;
  constructor(sim: Sim) {
    this.sim = sim;
    const g = <T>(k: string, d: T) => sim.getState(k, d);
    this.accounts = g("accounts", this.accounts);
    this.my = g("my", this.my);
    this.wall = g("wall", []);
    this.clips = g("clips", []);
    this.posts = g("posts", []);
    this.draft = g("draft", this.draft);
    this.feeds = g("feeds", this.feeds);
    this.read = g("read", []);
    this.uploads = g("uploads", []);
    this.nid = Math.max(1, ...this.clips.map((c) => c.id + 1), ...this.posts.map((p) => p.id + 1));
  }
  save() {
    const s = (k: string, v: unknown) => this.sim.setState(k, $state.snapshot(v));
    s("accounts", this.accounts); s("my", this.my); s("wall", this.wall); s("clips", this.clips); s("posts", this.posts); s("draft", this.draft); s("feeds", this.feeds); s("read", this.read); s("uploads", this.uploads);
  }
  t(ru: string, en: string) { return this.sim.t(ru, en); }
  name(f: Friend | string) { const x = typeof f === "string" ? FRIENDS.find((y) => y.id === f) : f; return x ? this.t(x.ru, x.en) : this.t("Морж", "Walrus"); }
  get friends() { return FRIENDS.filter((f) => f.on.some((s) => this.accounts[s])); }
  setStatus(text: string) { this.my = [text, Date.now()]; this.save(); }
  send(to: string, text: string, url?: string) { this.wall = [...this.wall, { to, from: "walrus", text, url, at: Date.now() }]; this.save(); }
  clip(c: Omit<Clip, "id" | "at">) { this.clips = [{ ...c, id: this.nid++, at: Date.now() }, ...this.clips].slice(0, 40); this.save(); }
  unclip(id: number) { this.clips = this.clips.filter((c) => c.id !== id); this.save(); }
  publish(title: string, html: string, tags: string) { const p = { id: this.nid++, title: title || this.t("Без названия", "Untitled"), html, tags, at: Date.now() }; this.posts = [p, ...this.posts]; this.draft = { title: "", html: "", tags: "" }; this.save(); return p; }
  upload(ns: number[]) { this.uploads = [...ns.filter((n) => !this.uploads.includes(n)), ...this.uploads]; this.save(); }
  /** The stream of one service: uploads first on Snaps. */
  media(svc: Service): Media[] { return svc === "reel" ? MEDIA.filter((m) => m.kind === "video") : [...this.uploads.map(mine), ...MEDIA.filter((m) => m.kind === "photo")]; }
  ago(min: number) { return min < 60 ? this.t(`${min} мин назад`, `${min} min ago`) : this.t(`${Math.round(min / 60)} ч назад`, `${Math.round(min / 60)} h ago`); }

  /** A page of the social web. */
  page(url: string): { title: string; html: string } | null {
    const T = (ru: string, en: string) => this.t(ru, en);
    const [hostPath, qs] = url.split("?");
    const i = hostPath.indexOf("/");
    const host = i < 0 ? hostPath : hostPath.slice(0, i), path = i < 0 ? "/" : hostPath.slice(i);
    const q = Object.fromEntries(new URLSearchParams(qs || ""));
    const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
    const svc = SERVICES.find((s) => s.host === host);
    const head = (name: string, color: string, tag: string) => `<div class="fk-site" style="--c:${color}"><div class="fk-top"><b>${name}</b><span>${tag}</span></div>`;
    const who = (id: string) => `<span class="fk-ava" style="background:${FRIENDS.find((f) => f.id === id)?.color ?? "#8a5a3c"}">${esc(this.name(id).slice(0, 1))}</span>`;
    if (host === BLOG_HOST) {
      const posts = this.posts.map((p) => `<div class="fk-post"><h2>${esc(p.title)}</h2><p class="small">${new Date(p.at).toLocaleString(this.sim.lang === "ru" ? "ru-RU" : "en-US")}${p.tags ? " · " + esc(p.tags) : ""}</p>${p.html}</div>`).join("");
      return { title: T("Блог Моржа", "Walrus's blog") + " · Floeblog", html: `${head("Floeblog", "#5b6f2a", T("блоги на льдине", "blogs on the floe"))}<h1>${T("Блог Моржа", "Walrus's blog")}</h1>${posts || `<p>${T("Здесь пока пусто. Напишите что-нибудь в редакторе блога Flock.", "Nothing here yet. Write something in Flock's blog editor.")}</p>`}</div>` };
    }
    if (!svc) return null;
    if (!this.accounts[svc.id]) return { title: svc.name, html: `${head(svc.name, svc.color, T(svc.ru, svc.en))}<h1>${T("Войдите", "Please sign in")}</h1><p>${T("Подключите учётную запись в Flock: «Учётные записи и сервисы».", "Connect the account in Flock: Accounts and Services.")}</p></div>` };
    if (svc.id === "pals") {
      if (path === "/status" && q.s) { this.setStatus(q.s); }
      const id = path.startsWith("/u/") ? path.slice(3) : "";
      const f = FRIENDS.find((x) => x.id === id);
      if (f) {
        const wall = this.wall.filter((w) => w.to === f.id).reverse().map((w) => `<li>${who("walrus")} <b>${T("Морж", "Walrus")}</b>: ${esc(w.text)}${w.url ? ` <a href="${esc(w.url)}">${esc(w.url)}</a>` : ""}</li>`).join("");
        return { title: `${this.name(f)} · Pals`, html: `${head("Pals", svc.color, T(svc.ru, svc.en))}<div class="fk-prof">${who(f.id)}<div><h1>${esc(this.name(f))}</h1><p><i>${esc(this.t(...f.status))}</i></p></div></div><h2>${T("Стена", "Wall")}</h2><ul class="fk-wall">${wall || `<li>${T("Пока никто не писал.", "Nobody has written yet.")}</li>`}</ul><p><a href="pals.ice/">${T("Все друзья", "All friends")}</a></p></div>` };
      }
      const feed = this.friends.filter((x) => x.on.includes("pals")).map((x) => `<li>${who(x.id)} <a href="pals.ice/u/${x.id}">${esc(this.name(x))}</a> ${esc(this.t(...x.status))} <small>${this.ago(x.ago)}</small></li>`).join("");
      return { title: T("Pals: главная", "Pals: home"), html: `${head("Pals", svc.color, T(svc.ru, svc.en))}<form action="pals.ice/status" class="fk-form"><input name="s" size="40" value="${esc(this.my[0])}"> <input type="submit" value="${T("Обновить статус", "Update status")}"></form><h2>${T("Что нового у друзей", "News from friends")}</h2><ul class="fk-wall">${feed}</ul></div>` };
    }
    if (svc.id === "chirp") {
      const id = path.slice(1).replace(/\/$/, "");
      const list = this.friends.filter((x) => x.on.includes("chirp") && (!id || x.id === id));
      const mine = this.my[0] ? [`<li>${who("walrus")} <b>${T("Морж", "Walrus")}</b> ${esc(this.my[0])}</li>`] : [];
      return { title: id ? `${this.name(id)} · Chirp` : "Chirp", html: `${head("Chirp", svc.color, T(svc.ru, svc.en))}<h1>${id ? esc(this.name(id)) : T("Лента", "Timeline")}</h1><ul class="fk-wall">${[...(id ? [] : mine), ...list.map((x) => `<li>${who(x.id)} <a href="chirp.ice/${x.id}">${esc(this.name(x))}</a> ${esc(this.t(...x.status))} <small>${this.ago(x.ago)}</small></li>`)].join("")}</ul></div>` };
    }
    const list = this.media(svc.id);
    const one = path.match(/^\/(?:photo|v)\/(\d+)/);
    if (one) {
      const m = list.find((x) => x.n === +one[1]);
      if (!m) return null;
      const big = `<span class="fk-big${m.kind === "video" ? " fk-video" : ""}"><img src="${photo(m.n, 480, 330)}" width="480" height="330" alt="${esc(this.t(m.ru, m.en))}"></span>`;
      return { title: `${this.t(m.ru, m.en)} · ${svc.name}`, html: `${head(svc.name, svc.color, T(svc.ru, svc.en))}<h1>${esc(this.t(m.ru, m.en))}</h1>${big}<p>${T("Автор", "By")}: ${who(m.owner)} <a href="${svc.id === "reel" ? "reel.ice/" : "snaps.ice/"}">${esc(this.name(m.owner))}</a></p></div>` };
    }
    const grid = list.map((m) => `<a class="fk-th" href="${svc.host}/${svc.id === "reel" ? "v" : "photo"}/${m.n}"><img src="${photo(m.n)}" width="160" height="110" alt="${esc(this.t(m.ru, m.en))}"><span>${esc(this.t(m.ru, m.en))}</span></a>`).join("");
    return { title: svc.name, html: `${head(svc.name, svc.color, T(svc.ru, svc.en))}<h1>${svc.id === "reel" ? T("Популярное видео", "Popular videos") : T("Свежие фото", "Recent photos")}</h1><p class="small">${T("На этой странице есть медиапоток для медиабара Flock.", "This page has a media stream for Flock's media bar.")}</p><div class="fk-grid">${grid}</div></div>` };
  }
}
