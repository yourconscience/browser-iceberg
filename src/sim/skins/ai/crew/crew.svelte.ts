// Agents that work in tabs of their own: Aside's tasks, ego lite's Spaces and BrowserOS neo's tab
// groups. Every lane is a separate set of tabs (its own Sim, drawn by LaneView) driven by the
// shared agent, so it keeps working while the person browses elsewhere. The lane agent adds what
// these browsers are about: a signed-in shop (market.ice), approvals before a post or a payment,
// a vault that fills secrets the agent never reads, and hand-offs when only a person can go on.
import { tick } from "svelte";
import { Sim, display } from "$lib/sim.svelte";
import type { Browser } from "$lib/catalog";
import { MARKET_ITEMS } from "$lib/web/market.js";
import { Agent, Run, Fail, type AgentHooks } from "../shared/agent.svelte";

export type LaneState = "run" | "need" | "ask" | "you" | "done" | "stop" | "fail" | "idle";
export type ActKind = "open" | "click" | "type" | "submit" | "read" | "need" | "ask" | "vault";
/** One finished step: what was done, on which page, and the page as it looked (for replays). */
export interface Frame { at: number; kind: ActKind; text: string; url: string; title: string; html: string; x: number; y: number; sy: number; ref: number; typed: string }
export interface Ask { kind: "post" | "card" | "login"; title: string; text: string; site: string; resolve: (ok: boolean) => void }
export interface CrewOpts {
  /** Saved secrets the browser may fill for the agent (Aside Vault). */
  vault?: { login: (site: string) => { user: string; pass: string } | null; card: () => { number: string; exp: string } | null };
  /** Must the person approve this kind of action first? No handler: the agent goes on. */
  asks?: (lane: Lane, kind: Ask["kind"]) => boolean;
  /** Something was filled from the vault (for its activity log). */
  filled?: (lane: Lane, what: string, site: string) => void;
  /** Called when a lane starts to wait for the person. */
  needs?: (lane: Lane) => void;
}

let laneId = 1;
const now = () => Date.now();
// One ticking clock for the elapsed times of running tasks, alive while any crew is on screen.
const clock = $state({ now: Date.now() });
let ticking = 0, timer: ReturnType<typeof setInterval> | undefined;
function startClock() {
  if (!ticking++) timer = setInterval(() => (clock.now = Date.now()), 1000);
  return () => { if (!--ticking) clearInterval(timer); };
}

export class Lane {
  id = laneId++;
  name = $state("");
  /** Who drives it: "aside", "claude", "codex", "cursor"... or "you" for a person's own Space. */
  who: string;
  sim: Sim;
  agent!: LaneAgent;
  runs = $state<Run[]>([]);
  goals = $state<string[]>([]);
  frames = $state<Frame[]>([]);
  /** The person has the controls (taken over while the agent waits). */
  you = $state(false);
  /** What the agent is waiting for the person to do. */
  need = $state("");
  ask = $state<Ask | null>(null);
  /** Kinds the person allowed for the rest of the task ("Don't ask again"). */
  allow = $state<Record<string, boolean>>({});
  /** A note the person left when handing control back (neo). */
  note = $state("");
  started = now();
  ended = $state(0);
  seen = $state(false);
  root = $state<HTMLElement | null>(null);
  back = false;
  constructor(sim: Sim, who: string, name: string) { this.sim = sim; this.who = who; this.name = name; }
  get run(): Run | null { return this.runs[this.runs.length - 1] ?? null; }
  get busy() { return this.run?.state === "run"; }
  get state(): LaneState {
    const r = this.run;
    if (!r) return "idle";
    if (r.state === "run") return this.ask ? "ask" : this.need ? (this.you ? "you" : "need") : this.you ? "you" : "run";
    return r.state === "ok" ? "done" : r.state;
  }
  get url() { const t = this.sim.tab; return t ? t.h[t.i] ?? "" : ""; }
  get host() { return this.url.split(/[/?]/)[0]; }
  get title() { return this.sim.tab?.title || display(this.url, true) || this.name; }
  /** Seconds since the task started, or how long it took. */
  get secs() { return Math.max(0, Math.round(((this.ended || clock.now) - this.started) / 1000)); }
  takeOver() { this.you = true; this.agent.paused = true; }
  handBack(note = "") { this.you = false; this.note = note; this.back = true; this.agent.paused = false; }
  stop() { this.agent.stop(); this.you = false; }
  answer(ok: boolean, always = false) {
    const a = this.ask;
    if (!a) return;
    if (ok && always) this.allow = { ...this.allow, [a.kind]: true };
    this.ask = null;
    a.resolve(ok);
  }
}

export class Crew {
  lanes = $state<Lane[]>([]);
  constructor(public b: Browser, public opts: CrewOpts = {}) {
    $effect(() => startClock());
    $effect(() => () => { for (const l of this.lanes) { l.agent.stop(); l.sim.destroy(); } });
  }
  lane(id: number) { return this.lanes.find((l) => l.id === id); }
  get busy() { return this.lanes.filter((l) => l.busy); }
  get waiting() { return this.lanes.filter((l) => l.state === "need" || l.state === "ask"); }

  /** A new set of tabs, empty or for a person (ego lite's own Spaces). */
  async open(who: string, name: string, from = "about:blank"): Promise<Lane> {
    const sim = new Sim(this.b);
    sim.start = "newtab";
    const l = new Lane(sim, who, name);
    l.agent = new LaneAgent(sim, this.hooks(l), l, this);
    this.lanes = [...this.lanes, l];
    await tick();
    sim.boot(from);
    return l;
  }
  /** Hand a goal to an agent in a new lane; resolves when the run ends. */
  async start(goal: string, who: string, o: { name?: string; from?: string; lane?: Lane } = {}): Promise<Lane> {
    const l = o.lane ?? (await this.open(who, o.name ?? goal, o.from));
    void this.again(l, goal);
    return l;
  }
  /** Another goal in the same lane (a follow-up in Aside, the next turn of a terminal session). */
  async again(l: Lane, goal: string) {
    if (l.busy) return;
    await tick();
    l.goals = [...l.goals, goal];
    l.ended = 0;
    if (l.runs.length === 0) l.started = now();
    const p = l.agent.run(goal);
    l.runs = [...l.runs, l.agent.current!];
    await p;
    l.need = ""; l.you = false; l.ask = null;
    l.ended = now();
  }
  close(l: Lane) {
    if (l.busy) l.stop();
    l.sim.destroy();
    this.lanes = this.lanes.filter((x) => x !== l);
  }
  private hooks(l: Lane): AgentHooks {
    return {
      root: () => l.root,
      page: () => l.root?.querySelector<HTMLElement>(".lane-vp .pr") ?? null,
      omni: () => null,
    };
  }
}

// ---------- the agent of one lane ----------
const ITEM_WORDS: [RegExp, string][] = [
  [/футбол|t-?shirt|tee|mosaic|мозаик/i, "tee"],
  [/кружк|mug|чашк/i, "mug"],
  [/плюш|игрушк|plush|toy|penguin|пингвин/i, "plush"],
  [/netscape|navigator|нетскейп|коробк|box/i, "nn3"],
];
export const isShop = (g: string) => /market|shop|buy|order|purchase|checkout|магазин|рын|куп|закаж|заказ|оплат/i.test(g);

export class LaneAgent extends Agent {
  private kind: ActKind = "read";
  private ref = 0;
  private typed = "";
  constructor(sim: Sim, hooks: AgentHooks, private lane: Lane, private crew: Crew) { super(sim, hooks); }

  // Every finished step leaves a frame: the terminal, the activity cards and replays read them.
  protected async step<T>(r: Run, t: string, fn: () => Promise<T>): Promise<T> {
    this.kind = "read"; this.ref = 0; this.typed = "";
    const out = await super.step(r, t, fn);
    const s = this.sim, html = s.page?.html ?? "";
    const last = [...this.lane.frames].reverse().find((f) => f.html);
    this.lane.frames = [...this.lane.frames, { at: now(), kind: this.kind, text: t, url: s.url, title: s.tab?.title ?? "", html: html === last?.html ? "" : html, x: this.cur.x, y: this.cur.y, sy: this.lane.root?.querySelector(".vp")?.scrollTop ?? 0, ref: this.ref, typed: this.typed }].slice(-80);
    return out;
  }
  protected async press(el: Element) {
    if (this.kind === "read") this.kind = "click";
    const all = [...(this.hooks.page()?.querySelectorAll("a[href], input, button, select, textarea") ?? [])];
    this.ref = all.indexOf(el) + 1;
    await super.press(el);
  }
  protected async typeIn(el: HTMLInputElement, text: string) {
    await super.typeIn(el, text);
    this.kind = "type"; this.typed = text;
  }
  protected async submit(form: HTMLFormElement) { await super.submit(form); this.kind = "submit"; }

  protected async dispatch(goal: string, r: Run): Promise<string> {
    if (isShop(goal)) return this.shop(r, goal);
    return super.dispatch(goal, r);
  }

  /** Wait until the person answers; the agent stays where it is. Stopping ends the wait. */
  private async gate(kind: Ask["kind"], title: string, text: string): Promise<boolean> {
    if (!this.crew.opts.asks?.(this.lane, kind) || this.lane.allow[kind]) return true;
    const t = this.t.bind(this);
    return this.step(this.current!, t(`Жду вашего решения: ${title}`, `Waiting for your decision: ${title}`), async () => {
      this.kind = "ask";
      const got = { v: null as boolean | null };
      this.lane.ask = { kind, title, text, site: this.sim.url.split("/")[0], resolve: (ok) => (got.v = ok) };
      this.crew.opts.needs?.(this.lane);
      try { while (got.v === null) await this.sleep(150); } finally { this.lane.ask = null; }
      return got.v;
    });
  }
  /** Stop and let the person do a step only a person can do, then check it was done. */
  private async handoff(reason: string, done: () => boolean) {
    const t = this.t.bind(this);
    await this.step(this.current!, t(`Передаю управление вам: ${reason}`, `Handing over to you: ${reason}`), async () => {
      this.kind = "need";
      for (let tries = 0; ; tries++) {
        this.lane.need = reason;
        this.lane.back = false;
        this.crew.opts.needs?.(this.lane);
        try { while (!this.lane.back) await this.sleep(150); } finally { this.lane.need = ""; }
        await this.waitLoad();
        if (done()) return;
        if (tries > 4) throw new Fail(t("Шаг так и не был сделан, задача остановлена.", "The step was never done, so the task stopped."));
        reason = t("шаг ещё не сделан, попробуйте снова", "the step is not done yet, please try again");
      }
    });
  }
  private has(sel: string) { return !!this.hooks.page()?.querySelector(sel); }

  protected async guestbook(r: Run, goal: string): Promise<string> {
    const t = this.t.bind(this);
    const who = goal.match(/(?:\bas|\bкак|от имени)\s+([\p{L}\d_-]{2,24})/iu)?.[1] ?? (this.lane.who === "aside" ? "Aside" : t("Агент", "Agent"));
    const msg = goal.match(/[«"“]([^»"”]{1,200})[»"”]/)?.[1] ?? goal.split(/:\s*/).slice(1).join(": ").trim();
    const text = msg || t("Привет с соседней льдины! Здесь был браузерный агент.", "Hello from the next floe! A browser agent was here.");
    await this.home(r);
    await this.click(r, "penguin.ice/", t("Страничка Пингвина", "Penguin's Home Page"));
    const form = () => this.page().querySelector<HTMLFormElement>("form[action^='penguin.ice']");
    await this.step(r, t(`Пишу имя: ${who}`, `Typing the name: ${who}`), async () => {
      const i = form()?.querySelector<HTMLInputElement>("input[name=n]");
      if (!i) throw new Fail(t("Гостевая книга не принимает записи в этом браузере.", "The guestbook form is not there in this browser."));
      await this.typeIn(i, who);
    });
    await this.step(r, t("Пишу сообщение", "Typing the message"), async () => { await this.typeIn(form()!.querySelector<HTMLInputElement>("input[name=m]")!, text); });
    if (!(await this.gate("post", t("запись в гостевой книге", "a guestbook post"), `${who}: ${text}`))) throw new Fail(t("Не отправлено: вы не разрешили. Запись осталась в форме.", "Not posted: you said no. The text stays in the form."));
    await this.step(r, t("Нажимаю «Записаться»", "Clicking “Sign”"), async () => { await this.submit(form()!); });
    return this.step(r, t("Проверяю запись", "Checking the entry"), async () => {
      const dt = this.page().querySelector(".book dt");
      if (!dt || !dt.textContent?.includes(who)) throw new Fail(t("Запись не появилась в книге.", "The entry did not show up in the book."));
      await this.point(dt);
      return t(`Готово: запись «${who}: ${text}» теперь первая в гостевой книге.`, `Done: “${who}: ${text}” is now the first entry in the guestbook.`);
    });
  }

  private async shop(r: Run, goal: string): Promise<string> {
    const t = this.t.bind(this), lang = this.sim.lang;
    const id = ITEM_WORDS.find(([re]) => re.test(goal))?.[1] ?? "nn3";
    const item = MARKET_ITEMS.find((x) => x.id === id)!;
    const name = lang === "ru" ? item.ru : item.en;
    await this.open(r, "market.ice/");
    await this.click(r, "market.ice/cart?add=" + id, t(`В корзину: ${name}`, `Add to cart: ${name}`));
    await this.click(r, "market.ice/checkout", t("Оформить заказ", "Check out"));
    if (this.link("market.ice/login?next=checkout")) {
      await this.click(r, "market.ice/login?next=checkout", t("Войти", "Sign in"));
      const v = this.crew.opts.vault?.login("market.ice");
      if (!v) await this.handoff(t("войдите на market.ice: пароль и проверка на робота за вами", "sign in to market.ice: the password and the robot check are yours"), () => this.has(".mkt-user"));
      else {
        if (!(await this.gate("login", t("вход на market.ice", "signing in to market.ice"), v.user))) throw new Fail(t("Вход не разрешён, задача остановлена.", "Sign-in not allowed, so the task stopped."));
        await this.step(r, t("Хранилище вписывает логин и пароль (агент их не видит)", "The vault fills the login and password (the agent does not see them)"), async () => {
          this.kind = "vault";
          const f = this.page().querySelector<HTMLFormElement>("form.mkt-login");
          const e = f?.querySelector<HTMLInputElement>("input[name=e]"), p = f?.querySelector<HTMLInputElement>("input[data-field=password]");
          if (!f || !e || !p) throw new Fail(t("На странице нет формы входа.", "There is no sign-in form on the page."));
          await this.point(p);
          e.value = v.user; p.value = v.pass;
          this.crew.opts.filled?.(this.lane, t("логин", "login"), "market.ice");
          await this.sleep(300);
          await this.submit(f);
        });
      }
      if (this.has("form[data-check=human]")) await this.handoff(t("сайт проверяет, что вы не робот", "the site wants to know you are not a robot"), () => this.has(".mkt-user"));
      if (this.link("market.ice/checkout")) await this.click(r, "market.ice/checkout", t("Продолжить оформление", "Continue to checkout"));
    }
    const pay = () => this.page().querySelector<HTMLFormElement>("form.mkt-pay");
    if (!pay()) throw new Fail(t("Страница оплаты не открылась.", "The payment page did not open."));
    const total = pay()!.querySelector<HTMLInputElement>("[type=submit]")?.value.match(/\$[\d.]+/)?.[0] ?? "";
    const card = this.crew.opts.vault?.card();
    if (card) {
      if (!(await this.gate("card", t(`оплата ${total} на market.ice`, `paying ${total} on market.ice`), `•••• ${card.number.slice(-4)}`))) throw new Fail(t("Оплата отклонена вами. Деньги не списаны, товар в корзине.", "You declined the payment. Nothing was charged; the item is still in the cart."));
      await this.step(r, t(`Хранилище вписывает карту •••• ${card.number.slice(-4)}`, `The vault fills card •••• ${card.number.slice(-4)}`), async () => {
        this.kind = "vault";
        const n = pay()!.querySelector<HTMLInputElement>("input[data-field=card]")!, x = pay()!.querySelector<HTMLInputElement>("input[data-field=exp]")!;
        await this.point(n);
        n.value = card.number; x.value = card.exp;
        this.crew.opts.filled?.(this.lane, t("карта", "card"), "market.ice");
        await this.sleep(300);
      });
      await this.step(r, t(`Нажимаю «Оплатить ${total}»`, `Clicking “Pay ${total}”`), async () => { await this.submit(pay()!); });
    } else {
      await this.handoff(t(`введите карту и оплатите ${total} сами`, `enter your card and pay ${total} yourself`), () => this.has(".mkt-ok"));
    }
    return this.step(r, t("Проверяю заказ", "Checking the order"), async () => {
      const ok = this.page().querySelector<HTMLElement>(".mkt-ok");
      if (!ok) throw new Fail(t("Подтверждения заказа нет.", "There is no order confirmation."));
      await this.point(ok);
      return t(`Готово: ${name}, заказ №${ok.dataset.order} оплачен (${total}).`, `Done: ${name}, order no. ${ok.dataset.order} is paid (${total}).`);
    });
  }
}

// ---------- what an outside agent reads: the page as a short list of labelled elements ----------
export function snapshot(root: HTMLElement | null | undefined, max = 8): string[] {
  if (!root) return [];
  const out: string[] = [];
  const all = [...root.querySelectorAll<HTMLElement>("a[href], input, button, select, textarea")];
  for (const el of root.querySelectorAll<HTMLElement>("h1, h2, a[href], input:not([type=hidden]), button")) {
    if (out.length >= max) break;
    const tag = el.tagName.toLowerCase();
    const txt = (el.textContent || (el as HTMLInputElement).value || (el as HTMLInputElement).placeholder || "").trim().replace(/\s+/g, " ").slice(0, 48);
    const n = all.indexOf(el) + 1;
    if (/^h\d$/.test(tag)) out.push(`[heading] "${txt}"`);
    else if (tag === "a") out.push(`@${n} [link] "${txt}"`);
    else if (tag === "input") out.push(`@${n} [input type="${(el as HTMLInputElement).type}"]${(el as HTMLInputElement).name ? ` name="${(el as HTMLInputElement).name}"` : ""}`);
    else out.push(`@${n} [button] "${txt}"`);
  }
  return out;
}
