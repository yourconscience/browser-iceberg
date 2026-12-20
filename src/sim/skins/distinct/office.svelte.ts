// Local mail, calendar and notes for the browsers that have them built in or in the sidebar (Vivaldi,
// Opera). Everything is kept per browser with sim.setState; the people live on the Floe and answer.
import type { Sim } from "$lib/sim.svelte";
import { Persist } from "./store.svelte";
import { floeContacts } from "./kit";

/** Text in both languages, or whatever the visitor typed. */
export type Tx = string | [string, string];
export const tx = (sim: Sim, t: Tx) => (typeof t === "string" ? t : sim.t(t[0], t[1]));

export type Folder = "inbox" | "starred" | "drafts" | "sent" | "trash";
export interface Msg { id: number; who: string; subj: Tx; body: Tx; at: number; folder: Exclude<Folder, "starred">; read: boolean; star: boolean; link?: string }
export interface Ev { id: number; d: string; t: string; title: Tx; color: string }
export interface Note { id: number; text: string; at: number; url?: string }

const H = 3600e3, D = 24 * H;
const SEED: Omit<Msg, "id" | "at" | "folder">[] = [
  { who: "gull", subj: ["Свежий номер Ледовых ведомостей", "A fresh issue of the Ice Gazette"], body: ["Доброе утро!\n\nВышел новый номер: хроника браузеров с 1989 года, по годам. Советую начать с конца.\n\nЧайка, редакция", "Good morning!\n\nThe new issue is out: a browser chronicle since 1989, year by year. I suggest starting from the end.\n\nGull, the editors"], read: false, star: false, link: "news.ice/" },
  { who: "penguin", subj: ["МОЯ СТРАНИЧКА!!!", "MY HOME PAGE!!!"], body: ["ПРИВЕТ!!!\n\nЯ опять переделал страничку. Фон синий, музыка будет позже. Обязательно распишись в гостевой книге!\n\nПингвин", "HI!!!\n\nI redid my page again. The background is blue, music will come later. Make sure you sign the guestbook!\n\nPenguin"], read: false, star: true, link: "penguin.ice/" },
  { who: "seal", subj: ["Тест рендеринга", "The rendering test"], body: ["Привет,\n\nпрогнал тест в семи браузерах. Самое весёлое начинается до 1996 года, когда CSS ещё нет. Посмотри, что умеет твой.\n\nТюлень", "Hi,\n\nI ran the test in seven browsers. The fun starts before 1996, when there is no CSS yet. See what yours can do.\n\nSeal"], read: true, star: false, link: "test.ice/" },
  { who: "walrus", subj: ["Рыбалка в субботу", "Fishing on Saturday"], body: ["Собираемся у большой лунки в девять. Возьми термос и что-нибудь почитать: клюёт плохо, зато вид хороший.\n\nМорж", "We meet at the big ice hole at nine. Bring a thermos and something to read: the fish are slow but the view is good.\n\nWalrus"], read: true, star: false },
];
const LATER: typeof SEED = [
  { who: "seal", subj: ["Ещё про древо", "One more thing about the tree"], body: ["Оказывается, у половины браузеров один дедушка. Открой древо и поищи Konqueror.\n\nТюлень", "It turns out half of the browsers share a grandfather. Open the tree and look for Konqueror.\n\nSeal"], read: false, star: false, link: "wiki.ice/tree" },
  { who: "walrus", subj: ["Рыбалка: новое место", "Fishing: a new spot"], body: ["У большой лунки треснул лёд. Встречаемся у маленькой, она за торосами.\n\nМорж", "The ice cracked at the big hole. We meet at the small one, behind the hummocks.\n\nWalrus"], read: false, star: false },
  { who: "gull", subj: ["Поправка к номеру", "A correction"], body: ["В прошлом письме была опечатка: не «браузеры с 1898 года», а с 1989-го. Приношу извинения.\n\nЧайка", "There was a typo in my last letter: not “browsers since 1898” but since 1989. My apologies.\n\nGull"], read: false, star: false, link: "news.ice/" },
];

export class Mail {
  sim: Sim;
  box: Persist<Msg[]>;
  #came: Persist<number>;
  checking = $state(false);
  note = $state("");
  constructor(sim: Sim) {
    this.sim = sim;
    const now = Date.now();
    this.box = new Persist<Msg[]>(sim, "mail", SEED.map((m, i) => ({ ...m, id: i + 1, at: now - [2 * H, 9 * H, 2 * D, 3 * D][i], folder: "inbox" as const })));
    this.#came = new Persist<number>(sim, "mail.came", 0);
  }
  get people() { return floeContacts(this.sim); }
  person(id: string) { return this.people.find((p) => p.id === id) ?? this.people[0]; }
  get unread() { return this.box.v.filter((m) => m.folder === "inbox" && !m.read).length; }
  list(f: Folder) { return this.box.v.filter((m) => (f === "starred" ? m.star && m.folder !== "trash" : m.folder === f)).sort((a, b) => b.at - a.at); }
  patch(id: number, p: Partial<Msg>) { this.box.v = this.box.v.map((m) => (m.id === id ? { ...m, ...p } : m)); }
  remove(id: number) {
    const m = this.box.v.find((x) => x.id === id);
    if (m?.folder === "trash") this.box.v = this.box.v.filter((x) => x.id !== id);
    else this.patch(id, { folder: "trash" });
  }
  #add(m: Omit<Msg, "id" | "at">) { const id = Math.max(0, ...this.box.v.map((x) => x.id)) + 1; this.box.v = [...this.box.v, { ...m, id, at: Date.now() }]; return id; }
  draft(who: string, subj: string, body: string) { return this.#add({ who, subj, body, folder: "drafts", read: true, star: false }); }
  send(who: string, subj: string, body: string) {
    const L = this.sim.t.bind(this.sim);
    const id = this.#add({ who, subj: subj || L("Без темы", "No subject"), body, folder: "sent", read: true, star: false });
    const p = this.person(who), k = this.box.v.filter((m) => m.who === who && m.folder === "sent").length;
    // The answer comes by itself a few seconds later, from this person's own lines.
    this.sim.later(() => {
      this.#add({ who, subj: "Re: " + (subj || L("Без темы", "No subject")), body: p.replies[k % p.replies.length] + "\n\n" + p.name, folder: "inbox", read: false, star: false });
      this.sim.sound("done");
    }, 4500);
    return id;
  }
  check() {
    if (this.checking) return;
    this.checking = true;
    this.sim.later(() => {
      const m = LATER[this.#came.v];
      if (m) { this.#came.v++; this.#add({ ...m, folder: "inbox" }); this.note = this.sim.t("Пришло письмо: 1", "1 new message"); this.sim.sound("done"); }
      else this.note = this.sim.t("Новых писем нет", "No new messages");
      this.checking = false;
      this.sim.later(() => (this.note = ""), 3000);
    }, 900);
  }
}

export const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export class Cal {
  ev: Persist<Ev[]>;
  constructor(sim: Sim) {
    const at = (days: number) => iso(new Date(Date.now() + days * D));
    this.ev = new Persist<Ev[]>(sim, "calendar", [
      { id: 1, d: at(0), t: "18:30", title: ["Чай у Моржа", "Tea at Walrus's"], color: "#3f8fbf" },
      { id: 2, d: at(1), t: "09:00", title: ["Рыбалка у большой лунки", "Fishing at the big ice hole"], color: "#2e9e6b" },
      { id: 3, d: at(4), t: "", title: ["Выходит номер Ледовых ведомостей", "The Ice Gazette comes out"], color: "#c0392b" },
      { id: 4, d: at(9), t: "20:00", title: ["Полярное сияние, смотреть на север", "Northern lights, look north"], color: "#7b5cff" },
    ]);
  }
  on(d: string) { return this.ev.v.filter((e) => e.d === d).sort((a, b) => a.t.localeCompare(b.t)); }
  add(e: Omit<Ev, "id">) { this.ev.v = [...this.ev.v, { ...e, id: Math.max(0, ...this.ev.v.map((x) => x.id)) + 1 }]; }
  remove(id: number) { this.ev.v = this.ev.v.filter((e) => e.id !== id); }
}

export class Notes {
  list: Persist<Note[]>;
  cur = $state<number | null>(null);
  constructor(sim: Sim) {
    this.list = new Persist<Note[]>(sim, "notes", [
      { id: 2, at: Date.now() - 2 * H, text: sim.t("# Что посмотреть\n- Древо браузеров\n- Гостевая книга Пингвина\n- **Тест рендеринга** в старом браузере", "# To look at\n- The browser family tree\n- Penguin's guestbook\n- The **rendering test** in an old browser") },
      { id: 1, at: Date.now() - D, text: sim.t("Термос\nМорж ждёт в субботу в девять, у большой лунки.", "Thermos\nWalrus is waiting on Saturday at nine, at the big ice hole.") },
    ]);
  }
  get note() { return this.list.v.find((n) => n.id === this.cur) ?? null; }
  add(text = "", url?: string) { const id = Math.max(0, ...this.list.v.map((n) => n.id)) + 1; this.list.v = [{ id, text, at: Date.now(), url }, ...this.list.v]; this.cur = id; return id; }
  edit(id: number, text: string) { this.list.v = this.list.v.map((n) => (n.id === id ? { ...n, text, at: Date.now() } : n)); }
  remove(id: number) { this.list.v = this.list.v.filter((n) => n.id !== id); if (this.cur === id) this.cur = null; }
}
