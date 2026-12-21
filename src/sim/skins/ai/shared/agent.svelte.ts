// The browsing agent of Comet, Atlas and Opera Neon, done for real but without a model: a goal is
// matched to one of a few plans, and the plan drives the simulated browser step by step with a
// visible cursor. It types into the real address bar and page forms, clicks real links, waits for
// real page loads and reports what it found on the pages.
import { tick } from "svelte";
import type { Sim } from "$lib/sim.svelte";
import { display } from "$lib/sim.svelte";
import { prefs } from "$lib/prefs.svelte";
import { nameOf, type Browser } from "$lib/catalog";
import { namesIn, respond, docsOfTabs, type Answer } from "./brain";

export interface Step { t: string; s: "run" | "ok" | "fail" }
export interface AgentHooks {
  /** The window element; the cursor is positioned relative to it. */
  root: () => HTMLElement | null;
  /** The rendered page (.pr) of the active tab. */
  page: () => HTMLElement | null;
  /** The address field to type into (an input), or an element to point at. */
  omni?: () => HTMLElement | null;
  /** The tab element of a tab id, to point at when closing tabs. */
  tabEl?: (id: number) => HTMLElement | null;
  /** Open a new tab (skins with spaces or tasks bind it there). */
  newTab?: (url: string) => void;
  /** May the agent open this address? (sites blocked in the settings) */
  allow?: (url: string) => boolean;
  /** Tabs the agent may close or collect (Neon: those of its own task). */
  mine?: (id: number) => boolean;
}

export class Run {
  goal: string;
  steps = $state<Step[]>([]);
  state = $state<"run" | "ok" | "fail" | "stop">("run");
  result = $state("");
  answer = $state<Answer | null>(null);
  constructor(goal: string) { this.goal = goal; }
}

export class Stopped extends Error {}
export class Fail extends Error {}

export class Agent {
  current = $state<Run | null>(null);
  cur = $state({ x: -60, y: -60, on: false, press: 0, say: "" });
  private stopped = false;
  /** The user took over: the plan waits where it is until it gets control back. */
  paused = $state(false);
  /** The tab the agent works in. It never acts on another one: it waits until the user comes back. */
  own = $state(0);
  get away() { return this.busy && !!this.sim.tab && this.sim.tab.id !== this.own; }
  comeBack() { const i = this.sim.tabs.findIndex((x) => x.id === this.own); if (i >= 0) this.sim.switchTab(i); }
  constructor(protected sim: Sim, protected hooks: AgentHooks) {}

  get busy() { return this.current?.state === "run"; }
  protected t(ru: string, en: string) { return this.sim.t(ru, en); }

  /** Example goals this agent can carry out, for suggestion chips. */
  examples(): string[] {
    const t = this.t.bind(this);
    return [
      t("Найди статью про Netscape", "Find the encyclopedia article on Netscape"),
      t("Распишись в гостевой книге Пингвина", "Sign Penguin's guestbook"),
      t("Что писали в новостях в 1995 году?", "What was in the news in 1995?"),
      t("Сравни Firefox и Chrome", "Compare Firefox and Chrome"),
      t("Открой во вкладках всё про Opera", "Open everything about Opera in tabs"),
    ];
  }

  stop() {
    if (!this.busy) return;
    this.stopped = true;
    this.paused = false;
  }

  async run(goal: string): Promise<Run> {
    const r = new Run(goal);
    if (this.busy) return r;
    this.current = r;
    this.stopped = false;
    this.paused = false;
    this.own = this.sim.tab?.id ?? 0;
    this.cur = { ...this.cur, on: true, say: "" };
    try {
      r.result = await this.dispatch(goal, r);
      r.state = "ok";
    } catch (e) {
      if (e instanceof Stopped) { r.state = "stop"; r.result = this.t("Остановлено. Управление снова у вас.", "Stopped. You have control again."); }
      else { r.state = "fail"; r.result = e instanceof Fail ? e.message : this.t("Не получилось: страница не ответила.", "That did not work: the page did not respond."); }
      const last = r.steps[r.steps.length - 1];
      if (last && last.s === "run") last.s = "fail";
    } finally {
      this.cur = { ...this.cur, on: false, say: "" };
      this.hooks.page()?.querySelectorAll("input").forEach((i) => i.blur());
    }
    return r;
  }

  // ---------- primitives ----------
  protected sleep(ms: number) {
    return new Promise<void>((ok, no) => {
      const done = () => { if (this.stopped || (this.away && !this.sim.tabs.some((x) => x.id === this.own))) no(new Stopped()); else if (this.paused || this.away) setTimeout(done, 120); else ok(); };
      setTimeout(done, prefs.reducedMotion ? Math.min(ms, 40) : ms);
    });
  }
  protected async step<T>(r: Run, t: string, fn: () => Promise<T>): Promise<T> {
    if (this.stopped) throw new Stopped();
    r.steps.push({ t, s: "run" });
    const st = r.steps[r.steps.length - 1];
    this.cur.say = t;
    const out = await fn();
    st.s = "ok";
    return out;
  }
  protected async point(el: Element) {
    const sc = el.closest(".vp, .aipv") as HTMLElement | null;
    if (sc) {
      const a = el.getBoundingClientRect(), s = sc.getBoundingClientRect();
      if (a.top < s.top + 40 || a.bottom > s.bottom - 40) {
        sc.scrollTo({ top: sc.scrollTop + (a.top - s.top) - s.height / 2 + a.height / 2, behavior: prefs.reducedMotion ? "auto" : "smooth" });
        await this.sleep(420);
      }
    }
    const root = this.hooks.root();
    if (!root) throw new Fail(this.t("Окно браузера пропало.", "The browser window is gone."));
    const a = el.getBoundingClientRect(), o = root.getBoundingClientRect();
    this.cur.x = a.left - o.left + Math.min(a.width / 2, 48);
    this.cur.y = a.top - o.top + a.height / 2;
    await this.sleep(640);
  }
  protected async press(el: Element) {
    await this.point(el);
    this.cur.press++;
    await this.sleep(200);
  }
  protected async typeIn(el: HTMLInputElement, text: string) {
    await this.press(el);
    el.focus({ preventScroll: true });
    el.value = "";
    el.dispatchEvent(new Event("input", { bubbles: true }));
    for (const ch of text) {
      el.value += ch;
      el.dispatchEvent(new Event("input", { bubbles: true }));
      await this.sleep(38 + Math.random() * 40);
    }
    await this.sleep(160);
  }
  protected async waitLoad() {
    const t0 = performance.now();
    await this.sleep(60);
    while (this.sim.tab?.busy) {
      await this.sleep(60);
      if (performance.now() - t0 > 12000) throw new Fail(this.t("Страница грузится слишком долго.", "The page takes too long to load."));
    }
    await tick();
    await this.sleep(220);
  }
  protected page(): HTMLElement {
    const p = this.hooks.page();
    if (!p) throw new Fail(this.t("Не вижу страницу: откройте обычную вкладку.", "I can't see a page: switch to a regular tab."));
    return p;
  }
  protected link(href: string): HTMLAnchorElement | null {
    return [...this.page().querySelectorAll<HTMLAnchorElement>("a[href]")].find((a) => a.getAttribute("href") === href) ?? null;
  }
  protected guard(url: string) {
    if (this.hooks.allow && !this.hooks.allow(url)) throw new Fail(this.t(`Сайт ${url.split("/")[0]} закрыт для ассистента в настройках.`, `${url.split("/")[0]} is off limits for the assistant in settings.`));
  }
  protected async open(r: Run, url: string) {
    this.guard(url);
    await this.step(r, this.t(`Открываю ${display(url, true)}`, `Opening ${display(url, true)}`), async () => {
      const o = this.hooks.omni?.();
      if (o) {
        if (o instanceof HTMLInputElement && o.offsetParent) await this.typeIn(o, display(url, true));
        else if (o.offsetParent) await this.press(o);
      }
      this.sim.go(url);
      o?.blur();
      await this.waitLoad();
    });
  }
  protected async home(r: Run) {
    if (this.sim.url !== "home.ice/") await this.open(r, "home.ice/");
  }
  protected async click(r: Run, href: string, label: string) {
    this.guard(href);
    await this.step(r, this.t(`Нажимаю «${label}»`, `Clicking “${label}”`), async () => {
      const a = this.link(href);
      if (!a) throw new Fail(this.t(`На странице нет ссылки «${label}».`, `There is no “${label}” link on the page.`));
      await this.press(a);
      a.click();
      await this.waitLoad();
    });
  }
  protected async submit(form: HTMLFormElement) {
    const btn = form.querySelector<HTMLElement>("[type=submit]");
    if (btn) await this.press(btn);
    form.requestSubmit();
    await this.waitLoad();
  }
  /** Search the Floe and return the result links. */
  protected async search(r: Run, q: string): Promise<HTMLAnchorElement[]> {
    await this.home(r);
    await this.step(r, this.t(`Ввожу «${q}» в поиск Льдины`, `Typing “${q}” into the Floe's search`), async () => {
      const i = this.page().querySelector<HTMLInputElement>("form input[name=q]");
      if (!i) throw new Fail(this.t("На стартовой странице нет поля поиска.", "The start page has no search field."));
      await this.typeIn(i, q);
    });
    await this.step(r, this.t("Отправляю форму", "Submitting the form"), async () => {
      const f = this.page().querySelector<HTMLFormElement>("form");
      if (!f) throw new Fail(this.t("Форма пропала.", "The form is gone."));
      await this.submit(f);
    });
    return this.step(r, this.t("Читаю результаты", "Reading the results"), async () => {
      const hits = [...this.page().querySelectorAll<HTMLAnchorElement>("ol.hits a[href]")];
      if (hits[0]) await this.point(hits[0]);
      return hits;
    });
  }
  protected async openFirst(r: Run, q: string, prefer?: Browser): Promise<string> {
    const hits = await this.search(r, q);
    if (!hits.length) throw new Fail(this.t(`Ледоруб ничего не нашёл по запросу «${q}».`, `Icepick found nothing for “${q}”.`));
    const a = (prefer && hits.find((h) => h.getAttribute("href") === "wiki.ice/" + prefer.id)) || hits[0];
    await this.click(r, a.getAttribute("href")!, a.textContent || "");
    return this.sim.tab?.title || a.textContent || "";
  }
  protected newTab(url: string) {
    if (this.hooks.newTab) this.hooks.newTab(url); else this.sim.newTab(url);
    this.own = this.sim.tab.id;
  }

  // ---------- plans ----------
  protected async dispatch(goal: string, r: Run): Promise<string> {
    goal = goal.replace(/^\s*(please|пожалуйста)?,?\s*(take control( of (my|the) browser)?|возьми управление( браузером)?)\s*(,|and|и)?\s*/i, "");
    const g = goal.toLowerCase();
    const names = namesIn(goal);
    const t = this.t.bind(this);

    if (/guest ?book|гостев|sign |распиш/.test(g)) return this.guestbook(r, goal);
    if (names.length >= 2 && /compar|сравн|\bvs\.?\b|против|differ|разниц/.test(g)) return this.compare(r, names.slice(0, 2));
    const press = goal.match(/^\s*(?:click|press|нажми|щ[её]лкни)\s+(?:on |на )?(?:the |ссылку )?[«"“]?([^»"”]+?)[»"”]?(?: link)?\s*$/i)?.[1];
    if (press) return this.pressLink(r, press);
    if (/close (all|other|the other)|закр(ой|ыть) (все|остальн|другие)/.test(g)) return this.closeOthers(r);
    if (/news|новост|газет|gazette|chronicle|хроник/.test(g)) return this.news(r, g.match(/\b(19[89]\d|20[0-2]\d)\b/)?.[1]);
    if (/family tree|древо|\btree\b/.test(g) && !names.length) {
      await this.home(r);
      await this.click(r, "wiki.ice/tree", t("Древо браузеров", "The browser family tree"));
      return t("Готово: открыто древо браузеров.", "Done: the family tree is open.");
    }
    if (/(all|every|tabs|вкладк|все[мх]?\b|всё)/.test(g) && /(open|откр|collect|собер|tabs|вкладк)/.test(g)) {
      const q = this.topic(goal);
      if (!q) throw new Fail(t("Напишите, о чём собрать вкладки: например, «открой во вкладках всё про Opera».", "Say what to collect: for example “open everything about Opera in tabs”."));
      return this.collect(r, q);
    }
    for (const [re, href, ru, en] of [
      [/rendering test|тест рендер|\btest\b|тест/, "test.ice/", "Тест рендеринга", "Rendering test"],
      [/penguin|пингвин/, "penguin.ice/", "Страничка Пингвина", "Penguin's Home Page"],
      [/first (web)?site|w3|cern|церн|первый сайт/, "w3.ice/", "Проект W3", "The W3 project"],
    ] as [RegExp, string, string, string][]) {
      if (re.test(g) && !names.length) {
        await this.home(r);
        const a = this.link(href);
        await this.click(r, href, a?.textContent || t(ru, en));
        return t(`Готово: открыта страница «${this.sim.tab?.title}».`, `Done: “${this.sim.tab?.title}” is open.`);
      }
    }
    const q = names[0] ? nameOf(names[0], this.sim.lang) : this.topic(goal);
    if (!q) throw new Fail(t("Не понял задачу. Я умею искать статьи, расписываться в гостевой книге, читать новости года, сравнивать браузеры и открывать результаты во вкладках.", "I did not understand the task. I can find articles, sign the guestbook, read a year's news, compare browsers and open results in tabs."));
    const title = await this.openFirst(r, q, names[0]);
    const d = docsOfTabs([this.sim.tab])[0];
    const lead = d?.paras.find((p) => p.text.length > 40)?.text;
    return t(`Готово: открыта страница «${title}».`, `Done: “${title}” is open.`) + (lead ? "\n" + (lead.length > 200 ? lead.slice(0, 200).replace(/\s+\S*$/, "") + "..." : lead) : "");
  }

  /** Click a link of the current page by its text. */
  private async pressLink(r: Run, text: string): Promise<string> {
    const t = this.t.bind(this), q = text.toLowerCase();
    const as = [...this.page().querySelectorAll<HTMLAnchorElement>("a[href]")].filter((a) => !/^https?:/.test(a.getAttribute("href")!));
    const a = as.find((x) => x.textContent?.trim().toLowerCase() === q) ?? as.find((x) => x.textContent?.toLowerCase().includes(q));
    if (!a) throw new Fail(t(`На этой странице нет ссылки «${text}».`, `There is no “${text}” link on this page.`));
    await this.click(r, a.getAttribute("href")!, a.textContent?.trim() || text);
    return t(`Готово: открыта страница «${this.sim.tab?.title}».`, `Done: “${this.sim.tab?.title}” is open.`);
  }

  private topic(goal: string): string {
    const drop = /^(please|пожалуйста|find|open|search( for)?|look up|go to|show( me)?|read|get|collect|tell me about|about|the|an?|article|page|wiki|encyclopedia|everything|all|every|in|tabs?|on|for|найди|найти|открой|открыть|поищи|покажи|прочитай|собери|расскажи|про|о|об|статью|статья|страницу|всё|все|во|вкладках|вкладки|в|энциклопедии|энциклопедию)$/i;
    return goal.replace(/[?!.,:;«»"“”]/g, " ").split(/\s+/).filter((w) => w && !drop.test(w)).join(" ").trim();
  }

  protected async guestbook(r: Run, goal: string): Promise<string> {
    const t = this.t.bind(this);
    const who = goal.match(/(?:\bas|\bкак|от имени)\s+([\p{L}\d_-]{2,24})/iu)?.[1] ?? t("Агент", "Agent");
    const msg = goal.match(/[«"“]([^»"”]{1,200})[»"”]/)?.[1] ?? goal.split(/:\s*/).slice(1).join(": ").trim() ?? "";
    const text = msg || t("Привет с соседней льдины! Здесь был браузерный агент.", "Hello from the next floe! A browser agent was here.");
    await this.home(r);
    await this.click(r, "penguin.ice/", t("Страничка Пингвина", "Penguin's Home Page"));
    const form = () => this.page().querySelector<HTMLFormElement>("form[action^='penguin.ice']");
    await this.step(r, t(`Пишу имя: ${who}`, `Typing the name: ${who}`), async () => {
      const i = form()?.querySelector<HTMLInputElement>("input[name=n]");
      if (!i) throw new Fail(t("Гостевая книга не принимает записи в этом браузере.", "The guestbook form is not there in this browser."));
      await this.typeIn(i, who);
    });
    await this.step(r, t("Пишу сообщение", "Typing the message"), async () => {
      await this.typeIn(form()!.querySelector<HTMLInputElement>("input[name=m]")!, text);
    });
    await this.step(r, t("Нажимаю «Записаться»", "Clicking “Sign”"), async () => { await this.submit(form()!); });
    return this.step(r, t("Проверяю запись", "Checking the entry"), async () => {
      const dt = this.page().querySelector(".book dt");
      if (!dt || !dt.textContent?.includes(who)) throw new Fail(t("Запись не появилась в книге.", "The entry did not show up in the book."));
      await this.point(dt);
      return t(`Готово: запись «${who}: ${text}» теперь первая в гостевой книге.`, `Done: “${who}: ${text}” is now the first entry in the guestbook.`);
    });
  }

  private async news(r: Run, year?: string): Promise<string> {
    const t = this.t.bind(this);
    await this.home(r);
    await this.click(r, "news.ice/", t("Ледовые ведомости", "The Ice Gazette"));
    if (!year) {
      const h = this.page().querySelector(".gz-now h2");
      if (h) await this.point(h);
      return t(`Готово: открыты «Ледовые ведомости». ${h?.textContent ?? ""}`, `Done: the Gazette is open. ${h?.textContent ?? ""}`);
    }
    return this.step(r, t(`Ищу ${year} год в архиве`, `Finding ${year} in the archive`), async () => {
      const h = [...this.page().querySelectorAll("h3")].find((x) => x.textContent?.trim().startsWith(year));
      if (!h) throw new Fail(t(`В архиве нет ${year} года.`, `The archive has no ${year}.`));
      await this.point(h);
      const items = [...(h.nextElementSibling?.querySelectorAll("li") ?? [])].map((li) => "• " + (li.textContent ?? "").trim());
      return t(`В ${year} году (${items.length}):`, `${year} (${items.length} items):`) + "\n" + items.join("\n");
    });
  }

  private async compare(r: Run, bs: Browser[]): Promise<string> {
    const t = this.t.bind(this);
    const ids: number[] = [];
    for (const [k, b] of bs.entries()) {
      if (k > 0) await this.step(r, t("Открываю новую вкладку", "Opening a new tab"), async () => { this.newTab("home.ice/"); await this.waitLoad(); });
      await this.openFirst(r, nameOf(b, this.sim.lang), b);
      ids.push(this.sim.tab.id);
    }
    const tabs = this.sim.tabs.filter((x) => ids.includes(x.id));
    r.answer = respond("compare", docsOfTabs(tabs), this.sim.lang, ["compare"]);
    return t(`Готово: обе статьи открыты во вкладках. Сравнение по их инфобоксам:`, `Done: both articles are open in tabs. A comparison from their infoboxes:`);
  }

  private async collect(r: Run, q: string): Promise<string> {
    const t = this.t.bind(this);
    const hits = await this.search(r, q);
    if (!hits.length) throw new Fail(t(`Ледоруб ничего не нашёл по запросу «${q}».`, `Icepick found nothing for “${q}”.`));
    const list = hits.slice(0, 4).map((a) => ({ href: a.getAttribute("href")!, t: a.textContent ?? "" }));
    const from = this.sim.tab.id;
    for (const it of list) {
      await this.step(r, t(`Открываю во вкладке: ${it.t}`, `Opening in a tab: ${it.t}`), async () => {
        const a = this.link(it.href);
        if (a) await this.press(a);
        this.newTab(it.href);
        await this.waitLoad();
        this.sim.switchTab(this.sim.tabs.findIndex((x) => x.id === from));
        this.own = from;
        await this.sleep(150);
      });
    }
    return t(`Готово: открыто ${list.length} вкладк${list.length === 1 ? "а" : list.length < 5 ? "и" : ""}: ${list.map((x) => x.t).join(", ")}.`, `Done: opened ${list.length} tab${list.length === 1 ? "" : "s"}: ${list.map((x) => x.t).join(", ")}.`);
  }

  private async closeOthers(r: Run): Promise<string> {
    const t = this.t.bind(this);
    const keep = this.sim.tab.id;
    const others = this.sim.tabs.filter((x) => x.id !== keep && (this.hooks.mine?.(x.id) ?? true)).map((x) => ({ id: x.id, title: x.title }));
    if (!others.length) return t("Других вкладок нет.", "There are no other tabs.");
    for (const o of others) {
      await this.step(r, t(`Закрываю «${o.title}»`, `Closing “${o.title}”`), async () => {
        const el = this.hooks.tabEl?.(o.id);
        if (el) await this.press(el);
        const i = this.sim.tabs.findIndex((x) => x.id === o.id);
        if (i >= 0) this.sim.closeTab(i);
        await this.sleep(120);
      });
    }
    return t(`Готово: закрыто вкладок: ${others.length}.`, `Done: closed ${others.length} tab${others.length === 1 ? "" : "s"}.`);
  }
}
