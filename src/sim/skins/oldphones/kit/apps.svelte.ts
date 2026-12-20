// The phone around the browser: messages from the inhabitants of the floe (their links open in the
// browser), contacts you can call, and a calendar of the simulated year. One state for all devices.
import type { Sim } from "$lib/sim.svelte";
import type { Handset } from "./handset.svelte";

export type AppId = "messages" | "contacts" | "calendar" | "call";
export interface Sms { from: string; text: string; url: string; at: string }

export class PhoneApps {
  app = $state<AppId | null>(null);
  sel = $state(0);
  /** An open message. */
  msg = $state(false);
  /** Number typed on the idle screen. */
  dial = $state("");
  callee = $state("");
  callState = $state<"ring" | "talk" | "busy">("ring");
  secs = $state(0);
  day = $state(1);
  month = $state(0);
  read = $state<number[]>([]);
  private timer: ReturnType<typeof setInterval> | undefined;
  readonly sim: Sim;
  readonly hs: Handset;

  constructor(sim: Sim, hs: Handset) {
    this.sim = sim;
    this.hs = hs;
    const d = new Date();
    this.day = d.getDate();
    this.month = d.getMonth();
    this.read = sim.getState<number[]>("sms-read", []);
  }
  get messages(): Sms[] {
    const t = (ru: string, en: string) => this.sim.t(ru, en);
    return [
      { from: t("Пингвин", "Penguin"), at: "14:02", text: t("Обновил страничку! Распишись в гостевой книге.", "My page is updated! Please sign the guestbook."), url: "penguin.ice/" },
      { from: t("Морж", "Walrus"), at: "11:47", text: t("Свежий номер «Ледовых ведомостей» уже в сети.", "The new issue of The Ice Gazette is online."), url: "news.ice/" },
      { from: t("Тюлень", "Seal"), at: "09:30", text: t("Нашёл древо всех браузеров. Наш там тоже есть!", "Found a family tree of all browsers. Ours is there too!"), url: "wiki.ice/tree" },
      { from: t("Льдина", "The Floe"), at: "08:00", text: t("Настройки интернета сохранены. Добро пожаловать в сеть .ice.", "Internet settings are saved. Welcome to the .ice network."), url: "home.ice/" },
    ];
  }
  get unread() { return this.messages.filter((_, i) => !this.read.includes(i)).length; }
  get contacts(): { name: string; num: string }[] {
    const t = (ru: string, en: string) => this.sim.t(ru, en);
    return [
      { name: t("Морж", "Walrus"), num: "07-07" }, { name: t("Пингвин", "Penguin"), num: "19-97" },
      { name: t("Справка Льдины", "Floe inquiries"), num: "09" }, { name: t("Точное время", "Speaking clock"), num: "100" }, { name: t("Тюлень", "Seal"), num: "28-02" },
    ];
  }
  get title() {
    const t = (ru: string, en: string) => this.sim.t(ru, en);
    if (this.app === "messages") return this.msg ? this.messages[this.sel].from : t("Сообщения", "Messages");
    if (this.app === "contacts") return t("Контакты", "Contacts");
    if (this.app === "calendar") return t("Календарь", "Calendar");
    return this.callee;
  }
  get left() {
    const t = (ru: string, en: string) => this.sim.t(ru, en);
    if (this.app === "messages") return this.msg ? t("В браузер", "Go to") : t("Открыть", "Open");
    if (this.app === "contacts") return t("Вызов", "Call");
    if (this.app === "calendar") return t("Сегодня", "Today");
    return "";
  }
  get right() { return this.app === "call" ? this.sim.t("Отбой", "End") : this.sim.t("Назад", "Back"); }

  open(a: AppId) { this.sel = 0; this.msg = false; this.app = a; }
  close() { this.hang(); this.app = null; this.msg = false; }
  openMsg(i: number) {
    this.sel = i;
    this.msg = true;
    if (!this.read.includes(i)) { this.read = [...this.read, i]; this.sim.setState("sms-read", this.read); }
  }
  link(url: string) { this.close(); this.hs.toApp(); this.sim.go(url); }

  call(who: string) {
    this.callee = who;
    this.dial = "";
    this.callState = "ring";
    this.secs = 0;
    this.app = "call";
    clearInterval(this.timer);
    let n = 0;
    this.timer = setInterval(() => {
      n++;
      if (n < 3) this.sim.sound("beep");
      if (this.callState === "ring" && n >= 4) { this.callState = /\d/.test(who[0]) && who.length > 5 ? "busy" : "talk"; if (this.callState === "busy") this.sim.sound("error"); }
      else if (this.callState === "talk") this.secs++;
    }, 1000);
  }
  hang() { clearInterval(this.timer); }
  get callText() {
    const t = (ru: string, en: string) => this.sim.t(ru, en);
    if (this.callState === "ring") return t("Вызов...", "Calling...");
    if (this.callState === "busy") return t("Номер занят", "Number busy");
    return `${String(Math.floor(this.secs / 60)).padStart(2, "0")}:${String(this.secs % 60).padStart(2, "0")}`;
  }
  get days(): number[] {
    const y = this.sim.year, first = (new Date(y, this.month, 1).getDay() + 6) % 7;
    return [...Array(first).fill(0), ...Array.from({ length: new Date(y, this.month + 1, 0).getDate() }, (_, i) => i + 1)];
  }
  get monthName() {
    return new Date(this.sim.year, this.month, 1).toLocaleDateString(this.sim.lang === "ru" ? "ru-RU" : "en-GB", { month: "long", year: "numeric" });
  }
  moveDay(d: number) {
    const n = new Date(this.sim.year, this.month, this.day + d);
    if (n.getFullYear() !== this.sim.year) return;
    this.day = n.getDate();
    this.month = n.getMonth();
  }
  ok(i = this.sel) {
    if (this.app === "messages") { if (this.msg) this.link(this.messages[this.sel].url); else this.openMsg(i); }
    else if (this.app === "contacts") this.call(this.contacts[i].name);
    else if (this.app === "calendar") { const d = new Date(); this.month = d.getMonth(); this.day = d.getDate(); }
  }
  back() { if (this.app === "messages" && this.msg) this.msg = false; else this.close(); }

  /** Keys while one of these is open; true when used. */
  key(k: string): boolean {
    if (!this.app) return false;
    if (k === "SoftRight" || k === "GoBack" || k === "Escape" || k === "Backspace") { this.back(); return true; }
    if (k === "EndCall") { this.close(); return true; }
    if (k === "Enter" || k === "SoftLeft") { this.ok(); return true; }
    if (this.app === "calendar") {
      const d = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[k];
      if (d) this.moveDay(d);
      return true;
    }
    const n = this.app === "messages" ? this.messages.length : this.contacts.length;
    if (!this.msg && k === "ArrowDown") this.sel = (this.sel + 1) % n;
    if (!this.msg && k === "ArrowUp") this.sel = (this.sel + n - 1) % n;
    if (k === "Call" && this.app === "contacts") this.ok();
    if (k === "Call" && this.app === "messages") this.call(this.messages[this.sel].from);
    return true;
  }
  /** Digits on the idle screen; true when used. */
  dialKey(k: string): boolean {
    if (/^[0-9*#]$/.test(k)) { this.dial = (this.dial + k).slice(0, 16); return true; }
    if (this.dial && (k === "Backspace" || k === "GoBack" || k === "SoftRight")) { this.dial = this.dial.slice(0, -1); return true; }
    if (this.dial && (k === "Call" || k === "Enter" || k === "SoftLeft")) { this.call(this.dial); return true; }
    if (k === "Call") { this.open("contacts"); return true; }
    if (this.dial && k === "EndCall") { this.dial = ""; return true; }
    return false;
  }
}

/** The time of day now, in the simulated year. */
export class Clock {
  now = $state(new Date());
  constructor(year: number) {
    const set = () => { const d = new Date(); d.setFullYear(year); this.now = d; };
    set();
    $effect(() => { const id = setInterval(set, 5000); return () => clearInterval(id); });
  }
  get hm() { return `${String(this.now.getHours()).padStart(2, "0")}:${String(this.now.getMinutes()).padStart(2, "0")}`; }
  /** 12-hour time for devices that showed it. */
  get h12() { const h = this.now.getHours(); return `${h % 12 || 12}:${String(this.now.getMinutes()).padStart(2, "0")}`; }
  get ap() { return this.now.getHours() < 12 ? "AM" : "PM"; }
  date(lang: string, o: Intl.DateTimeFormatOptions) { return this.now.toLocaleDateString(lang === "ru" ? "ru-RU" : "en-GB", o); }
}
