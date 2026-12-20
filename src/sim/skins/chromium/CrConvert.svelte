<!--
  The file toolbox (QQ Browser, 360): turns an open or recent page into a file. Text, Markdown, HTML
  and table exports are real files; PDF goes to the downloads list like "Save as PDF".
-->
<script lang="ts">
  import Icon from "$lib/Icon.svelte";
  import { load } from "$lib/web/web.js";
  import type { Cr } from "./kit.svelte";
  import CrFav from "./CrFav.svelte";

  let { cr }: { cr: Cr } = $props();
  const sim = $derived(cr.sim);
  const t = (ru: string, en: string) => cr.t(ru, en);
  const TOOLS = $derived([
    { id: "pdf", icon: "file", c: "#e5484d", n: t("Страница в PDF", "Page to PDF"), d: t("Как на бумаге A4", "As on A4 paper") },
    { id: "doc", icon: "file-text", c: "#2b6cf6", n: t("Страница в Word", "Page to Word"), d: t("Документ с заголовками", "A document with headings") },
    { id: "csv", icon: "squares-four", c: "#1a9e57", n: t("Таблицы в Excel", "Tables to Excel"), d: t("Все таблицы страницы, CSV", "Every table of the page, CSV") },
    { id: "md", icon: "code-simple", c: "#7c4dff", n: t("Страница в Markdown", "Page to Markdown"), d: t("Чистый текст со ссылками", "Plain text with links") },
    { id: "txt", icon: "text-aa", c: "#f08c00", n: t("Извлечь текст", "Extract text"), d: t("Только слова, без вёрстки", "Just the words, no layout") },
  ]);
  const pages = $derived.by(() => {
    const open = sim.tabs.map((x) => ({ url: x.h[x.i] ?? "", title: x.title })).concat([...sim.visits].reverse());
    const seen = new Set<string>();
    const out = open.filter((p) => p.url && p.url !== "newtab" && !/^(about|view-source):/.test(p.url) && !seen.has(p.url) && seen.add(p.url));
    return out.length ? out.slice(0, 6) : [{ url: "home.ice/", title: t("Льдина", "The Floe") }, { url: "wiki.ice/" + sim.b.id, title: cr.cfg.product }];
  });
  let tool = $state("pdf");
  let src = $state("");
  const page = $derived(pages.find((p) => p.url === src) ?? pages[0]);
  let pct = $state(-1);
  let done = $state<{ name: string; size: string } | null>(null);
  let timer: ReturnType<typeof setInterval> | undefined;
  $effect(() => () => clearInterval(timer));

  const get = (url: string) => load(url, { b: sim.b, lang: sim.pageLang ?? sim.lang, caps: sim.caps, sim: sim.b.sim }) as { title: string; html: string };
  const clean = (s: string | null) => (s ?? "").replace(/\s+/g, " ").trim();
  function make(): { body: string; type: string; ext: string } {
    const p = get(page.url), d = new DOMParser().parseFromString(p.html, "text/html").body;
    if (tool === "csv") {
      const rows = [...d.querySelectorAll("tr")].map((r) => [...r.children].map((c) => `"${clean(c.textContent).replace(/"/g, '""')}"`).join(","));
      return { body: "\ufeff" + (rows.length ? rows.join("\n") : `"${p.title}"`), type: "text/csv", ext: "csv" };
    }
    const blocks = [...d.querySelectorAll("h1,h2,h3,p,li,dt,dd,tr")].filter((e) => !e.querySelector("p,li,tr"));
    const line = (e: Element) => (tool === "md" ? [...e.childNodes].map((n) => (n instanceof HTMLAnchorElement ? `[${clean(n.textContent)}](http://${n.getAttribute("href")})` : n.textContent ?? "")).join("").replace(/\s+/g, " ").trim() : clean(e.textContent));
    if (tool === "md" || tool === "txt") return { body: blocks.map((e) => (tool === "md" ? ({ H1: "# ", H2: "## ", H3: "### ", LI: "- " } as Record<string, string>)[e.tagName] ?? "" : "") + line(e)).filter((s) => s.trim()).join("\n\n"), type: "text/plain", ext: tool };
    return { body: `<html><meta charset="utf-8"><title>${p.title}</title><body>${p.html.replace(/<img[^>]*>/g, "")}</body></html>`, type: "application/msword", ext: "doc" };
  }
  function run() {
    clearInterval(timer);
    done = null;
    pct = 0;
    timer = setInterval(() => {
      pct = Math.min(100, pct + 9 + Math.random() * 14);
      if (pct < 100) return;
      clearInterval(timer);
      const base = (page.title || page.url).replace(/[\\/:*?"<>|]+/g, " ").trim().slice(0, 50);
      const out = tool === "pdf" ? null : make();
      const name = `${base}.${out?.ext ?? "pdf"}`;
      const bytes = out ? new Blob([out.body]).size : Math.round(get(page.url).html.length * 3.1);
      const size = `${Math.max(0.1, bytes / 1024).toFixed(1)} KB`;
      if (out) {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(new Blob([out.body], { type: out.type }));
        a.download = name;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      }
      cr.addDownload({ name, url: page.url, size, kind: out ? "html" : "pdf" });
      done = { name, size };
      pct = -1;
    }, 110);
  }
</script>

<div class="cv">
  <div class="in">
    <h1>{t("Инструменты для файлов", "File toolbox")}</h1>
    <div class="tools">{#each TOOLS as x (x.id)}<button class:on={tool === x.id} onclick={() => { tool = x.id; done = null; }} aria-pressed={tool === x.id}><i style:background={x.c}><Icon name={x.icon} size="22px" /></i><span><b>{x.n}</b><small>{x.d}</small></span></button>{/each}</div>
    <h2>{t("Какую страницу", "Which page")}</h2>
    <div class="src">{#each pages as p (p.url)}<label class:on={page.url === p.url}><input type="radio" name="cvsrc" checked={page.url === p.url} onchange={() => { src = p.url; done = null; }} /><CrFav {cr} url={p.url} size={20} /><span><b>{p.title || p.url}</b><small>{p.url}</small></span></label>{/each}</div>
    <div class="go">
      {#if pct >= 0}<div class="bar" role="progressbar" aria-valuenow={Math.round(pct)}><i style:width="{pct}%"></i></div><b>{Math.round(pct)}%</b>
      {:else}<button class="pri" onclick={run}>{t("Преобразовать", "Convert")}</button>{/if}
      {#if done}<div class="ok" role="status"><Icon name="check-circle" size="22px" /><span><b>{done.name}</b><small>{done.size}</small></span><button onclick={() => cr.open("downloads")}>{t("Показать в загрузках", "Show in downloads")}</button></div>{/if}
    </div>
  </div>
</div>

<style>
  .cv { position: absolute; inset: 0; overflow: auto; background: var(--ip-bg, #f5f7fb); color: var(--ip-ink, #1f2329); font: 14px/1.4 var(--cr-font, system-ui); container-type: inline-size; }
  .in { width: min(920px, 100%); margin: 0 auto; padding: 32px 24px 60px; box-sizing: border-box; }
  h1 { margin: 0 0 20px; font: 600 24px/1.2 var(--cr-font, system-ui); } h2 { margin: 26px 0 10px; font: 600 15px/1.2 var(--cr-font, system-ui); }
  .tools { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; }
  .tools button { display: flex; align-items: center; gap: 14px; padding: 14px 16px; border: 0; border-radius: 14px; background: var(--ip-card, #fff); color: inherit; font: inherit; text-align: left; box-shadow: var(--ip-shadow, 0 1px 3px rgba(0, 0, 0, .1)); cursor: default; } .tools .on { box-shadow: 0 0 0 2px var(--ip-accent, #1e6fff); } .tools button:hover { background: color-mix(in srgb, var(--ip-accent, #1e6fff) 6%, var(--ip-card, #fff)); }
  .tools i { width: 42px; height: 42px; border-radius: 12px; display: grid; place-items: center; color: #fff; flex: none; } span { display: grid; min-width: 0; } b { font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } small { color: var(--ip-muted, #777); overflow: hidden; text-overflow: ellipsis; }
  .src { border-radius: 14px; background: var(--ip-card, #fff); box-shadow: var(--ip-shadow, 0 1px 3px rgba(0, 0, 0, .1)); overflow: hidden; } .src label { display: flex; align-items: center; gap: 14px; min-height: 52px; padding: 4px 18px; border-top: 1px solid var(--ip-line, #eee); } .src label:first-child { border: 0; } .src .on { background: color-mix(in srgb, var(--ip-accent, #1e6fff) 8%, transparent); } .src input { accent-color: var(--ip-accent, #1e6fff); margin: 0; }
  .go { display: flex; align-items: center; gap: 16px; margin-top: 20px; min-height: 44px; flex-wrap: wrap; } .pri { height: 42px; padding: 0 28px; border: 0; border-radius: 12px; background: var(--ip-accent, #1e6fff); color: var(--ip-on-accent, #fff); font: 600 15px/1 var(--cr-font, system-ui); cursor: default; }
  .bar { flex: 1; height: 10px; border-radius: 5px; background: var(--ip-line, #e5e8ef); overflow: hidden; } .bar i { display: block; height: 100%; border-radius: 5px; background: var(--ip-accent, #1e6fff); transition: width .1s linear; }
  .ok { display: flex; align-items: center; gap: 12px; color: #1a9e57; } .ok span { color: var(--ip-ink, #1f2329); } .ok button { min-height: 32px; padding: 0 12px; border: 0; border-radius: 9px; background: transparent; color: var(--ip-accent, #1e6fff); font: inherit; cursor: default; } .ok button:hover { background: color-mix(in srgb, var(--ip-accent, #1e6fff) 10%, transparent); }
  @container (max-width: 700px) { .tools { grid-template-columns: 1fr; } .in { padding: 20px 14px 40px; } }
</style>
