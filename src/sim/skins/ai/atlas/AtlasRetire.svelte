<!-- The retirement notice of Atlas with exports that really save what this browser holds. -->
<script lang="ts">
  import Icon from "$lib/Icon.svelte";
  import type { Browser } from "$lib/catalog";
  import { plain } from "../shared/util";
  import { sentences } from "../shared/brain";
  import type { AiBase } from "../shared/base.svelte";
  import type { Memory } from "./AtlasMemories.svelte";
  let { base, b, mem }: { base: AiBase; b: Browser; mem: Memory[] } = $props();
  // svelte-ignore state_referenced_locally
  const t = base.t, sim = base.sim;
  let done = $state<Record<string, boolean>>({});
  const bm = () => `<!DOCTYPE NETSCAPE-Bookmark-file-1>\n<META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8">\n<TITLE>Bookmarks</TITLE>\n<H1>Bookmarks</H1>\n<DL><p>\n${sim.bookmarks.map((x) => `  <DT><A HREF="http://${x.url}">${x.title}</A>`).join("\n")}\n</DL><p>\n`;
  const chats = () => base.threads.filter((x) => x.msgs.length).map((x) => `# ${x.title}\n\n${x.msgs.map((m) => (m.who === "me" ? "> " + (m.text ?? "") : m.a ? plain(m.a) : m.text ?? "")).join("\n\n")}`).join("\n\n---\n\n");
  const items = $derived([
    { id: "bm", icon: "star", l: t("Закладки", "Bookmarks"), n: sim.bookmarks.length, f: "atlas-bookmarks.html", s: t("HTML, который открывает любой браузер", "HTML that any browser can import"), go: () => base.saveText("atlas-bookmarks.html", bm(), "home.ice/", t("Закладки", "Bookmarks"), "text/html") },
    { id: "hi", icon: "clock-counter-clockwise", l: t("История", "History"), n: sim.visits.length, f: "atlas-history.json", s: t("Адреса, названия и время", "Addresses, titles and times"), go: () => base.saveText("atlas-history.json", JSON.stringify(sim.visits, null, 1), "home.ice/", t("История", "History"), "application/json") },
    { id: "me", icon: "brain", l: t("Память браузера", "Browser memories"), n: mem.length, f: "atlas-memories.json", s: t("По одной фразе с каждой страницы", "One sentence from every page"), go: () => base.saveText("atlas-memories.json", JSON.stringify(mem, null, 1), "home.ice/", t("Память", "Memories"), "application/json") },
    { id: "ch", icon: "chat-circle", l: t("Чаты", "Chats"), n: base.threads.filter((x) => x.msgs.length).length, f: "atlas-chats.md", s: t("Вопросы и ответы с источниками", "Questions and answers with sources"), go: () => base.saveText("atlas-chats.md", chats(), "home.ice/", t("Чаты", "Chats")) },
  ]);
</script>

<div class="r"><div class="in">
  <span class="tag">{t("Уведомление", "Notice")}</span>
  <h1>{t("Atlas перестанет работать 9 августа 2026 года", "Atlas stops working on 9 August 2026")}</h1>
  <p class="l">{sentences(b[sim.lang].s[1])[0]}</p>
  <h2>{t("Заберите свои данные", "Take your data with you")}</h2>
  <div class="g">{#each items as x (x.id)}<div class="c" class:ok={done[x.id]}><span class="i"><Icon name={done[x.id] ? "check" : x.icon} size="19px" /></span><div><b>{x.l} · {x.n}</b><small>{x.s}</small></div><button disabled={!x.n} onclick={() => { x.go(); done[x.id] = true; }}>{done[x.id] ? t("Ещё раз", "Again") : t("Экспорт", "Export")}</button></div>{/each}</div>
  <h2>{t("Куда всё переехало", "Where it went")}</h2>
  <div class="two"><div><Icon name="desktop" size="22px" /><b>{t("Приложение ChatGPT", "The ChatGPT desktop app")}</b><p>{t("Чат рядом со страницей и режим агента.", "Chat next to a page and agent mode.")}</p></div><div><Icon name="puzzle-piece" size="22px" /><b>{t("Расширение для Chrome", "A Chrome extension")}</b><p>{t("Вопросы об открытой вкладке в обычном браузере.", "Questions about the open tab in an ordinary browser.")}</p></div></div>
  <div class="f"><button onclick={() => sim.newTab("wiki.ice/atlas")}>{t("Статья об Atlas", "The article on Atlas")}</button><button onclick={() => sim.info()}>{t("Atlas на айсберге", "Atlas on the iceberg")}</button></div>
</div></div>

<style>
  .r { height: 100%; overflow: auto; background: var(--ai-page); color: var(--ai-ink); container-type: inline-size; } .in { max-width: 680px; margin: 0 auto; padding: 46px 24px 70px; } .tag { padding: 4px 11px; border-radius: 999px; background: var(--ai-user-bg); font-size: 12.5px; font-weight: 600; }
  h1 { margin: 14px 0 10px; font-size: 34px; line-height: 1.12; font-weight: 600; letter-spacing: -.025em; } .l { margin: 0; color: var(--ai-muted); font-size: 15.5px; line-height: 1.55; } h2 { margin: 32px 0 10px; font-size: 16px; }
  .g { display: grid; gap: 8px; } .c { display: flex; align-items: center; gap: 14px; padding: 13px 16px; border-radius: 18px; background: var(--ai-card); } .c.ok { background: var(--ai-user-bg); } .c div { flex: 1; min-width: 0; display: grid; gap: 2px; } .i { width: 38px; height: 38px; display: grid; place-items: center; border-radius: 50%; background: var(--ai-pop); box-shadow: 0 0 0 1px var(--ai-line); } small { color: var(--ai-muted); }
  button { min-height: 38px; padding: 0 17px; border: 0; border-radius: 999px; background: var(--ai-ink); color: var(--ai-page); font: inherit; font-weight: 550; cursor: pointer; } button:disabled { opacity: .3; cursor: default; }
  .two { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; } .two div { display: grid; gap: 6px; align-content: start; padding: 18px; border: 1px solid var(--ai-line); border-radius: 18px; } .two p { margin: 0; color: var(--ai-muted); line-height: 1.45; } .f { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 26px; } .f button { background: var(--ai-chip); color: var(--ai-ink); }
  @container (max-width: 520px) { .two { grid-template-columns: 1fr; } h1 { font-size: 27px; } }
</style>
