<!-- The panel of Opera 12: bookmarks, mail, notes, downloads, history, the links of the page and page information. -->
<script lang="ts">
  import type { Op, PanelId } from "../opera.svelte";
  import { display, normalize } from "$lib/sim.svelte";
  import { letters, newLetter, parts, type Letter } from "../mail";
  import { OP_ICONS } from "../icons-op";
  import { os } from "../os.svelte";
  import { savePage } from "$sim/parts/menus";

  let { op, onopen }: { op: Op; onopen: (url: string, tab?: boolean) => void } = $props();
  const sim = $derived(op.sim);
  const t = (ru: string, en: string) => op.sim.t(ru, en);
  const PANELS = $derived<[PanelId, string][]>([["bookmarks", t("Закладки", "Bookmarks")], ["mail", t("Почта", "Mail")], ["notes", t("Заметки", "Notes")], ["downloads", t("Загрузки", "Downloads")], ["history", t("История", "History")], ["links", t("Ссылки", "Links")], ["info", t("Сведения", "Info")]]);
  const name = $derived(PANELS.find(([p]) => p === op.panel)?.[1] ?? "");
  let q = $state("");
  const hit = (s: string) => s.toLowerCase().includes(q.trim().toLowerCase());
  let sel = $state("");
  let note = $state(0);
  const cur = $derived(op.notes.find((n) => n.id === note) ?? op.notes[0]);
  const links = $derived.by(() => {
    if (op.panel !== "links" || !sim.page) return [];
    const d = document.createElement("template"); d.innerHTML = sim.page.html;
    const m = new Map<string, string>();
    d.content.querySelectorAll("a[href]").forEach((a) => { const h = a.getAttribute("href")!; if (!m.has(h)) m.set(h, a.textContent?.trim() || h); });
    return [...m];
  });
  // svelte-ignore state_referenced_locally
  let box = $state<Letter[]>(op.sim.getState("m2", null) ?? letters(op.sim.lang, op.sim.year));
  let mid = $state("");
  let mailMsg = $state("");
  const letter = $derived(box.find((l) => l.id === mid));
  const saveBox = () => op.sim.setState("m2", $state.snapshot(box));
  function read(l: Letter) { mid = mid === l.id ? "" : l.id; if (!l.read) { l.read = true; saveBox(); } }
  function check() { if (box.some((l) => l.id === "gazette")) { mailMsg = t("Новых писем нет.", "No new messages."); return; } box = [newLetter(op.sim.lang, op.sim.year), ...box]; mailMsg = t("Новых писем: 1", "New messages: 1"); saveBox(); }
  const kb = (n: number) => `${n} ${t("КБ", "KB")}`;
  const host = $derived(sim.url.split("/")[0]);
  const count = (tag: string) => (sim.page?.html.match(new RegExp(`<${tag}[ >]`, "g")) ?? []).length;
</script>

<div class="pb w7">
  <div class="selb" role="tablist" aria-label={t("Панели", "Panels")}>{#each PANELS as [p, l] (p)}<button role="tab" aria-selected={op.panel === p} class:on={op.panel === p} title={l} aria-label={l} onclick={() => { op.panel = op.panel === p ? "" : p; q = ""; }}>{@html OP_ICONS[p]}{#if p === "mail" && box.some((l) => !l.read)}<i>{box.filter((l) => !l.read).length}</i>{/if}</button>{/each}</div>
  {#if op.panel}
    <section class="pn" aria-label={name}>
      <header><b>{name}</b><button aria-label={t("Закрыть панель", "Close panel")} onclick={() => (op.panel = "")}>{@html OP_ICONS.stop}</button></header>
      {#if op.panel !== "info" && op.panel !== "notes"}<div class="tb"><input class="w7-field" placeholder={t("Быстрый поиск", "Quick find")} aria-label={t("Быстрый поиск", "Quick find")} bind:value={q} />
        {#if op.panel === "bookmarks"}<button class="w7-btn" disabled={!sim.url || sim.url === "newtab" || sim.isBookmarked()} onclick={() => sim.toggleBookmark()}>{t("Добавить", "Add")}</button>{:else if op.panel === "mail"}<button class="w7-btn" onclick={check}>{t("Проверить", "Check")}</button>{:else if op.panel === "downloads"}<button class="w7-btn" disabled={!op.downloads.length} onclick={() => (op.downloads = [])}>{t("Очистить", "Clear")}</button>{:else if op.panel === "history"}<button class="w7-btn" disabled={!sim.visits.length} onclick={() => (sim.visits = [])}>{t("Очистить", "Clear")}</button>{/if}</div>{/if}
      <div class="ls">
        {#if op.panel === "bookmarks"}
          {#each sim.bookmarks.filter((b) => hit(b.title + b.url)) as b (b.url)}<div class="r" class:sel={sel === b.url}><button title={display(b.url, true)} onclick={() => { sel = b.url; onopen(b.url); }}>{@html OP_ICONS.bookmarks}<span>{b.title}</span></button><button class="rm" aria-label="{t('Удалить', 'Delete')}: {b.title}" onclick={() => sim.toggleBookmark(b.url)}>{@html OP_ICONS.stop}</button></div>{:else}<p>{t("Закладок нет. Откройте страницу и нажмите «Добавить».", "No bookmarks. Open a page and press Add.")}</p>{/each}
        {:else if op.panel === "mail"}
          {#if mailMsg}<p>{mailMsg}</p>{/if}
          {#each box.filter((l) => hit(l.from + l.subject + l.body)) as l (l.id)}<div class="r" class:sel={mid === l.id}><button class:un={!l.read} aria-expanded={mid === l.id} onclick={() => read(l)}>{@html OP_ICONS.mail}<span>{l.from}<br /><small>{l.subject}</small></span></button></div>{#if letter && letter.id === l.id}<div class="letter"><small>{l.addr}, {l.date}</small>{#each parts(l.body) as p, k (k)}{#if p.url}<button class="lnk" onclick={() => onopen(p.url!, true)}>{p.t}</button>{:else}{p.t}{/if}{/each}<button class="w7-btn" onclick={() => { const id = op.addNote(`Re: ${l.subject}\n\n`, undefined); note = id; op.panel = "notes"; }}>{t("Черновик ответа в заметки", "Draft a reply in Notes")}</button></div>{/if}{/each}
        {:else if op.panel === "notes"}
          <div class="tb"><button class="w7-btn" onclick={() => (note = op.addNote(""))}>{t("Новая", "New")}</button><button class="w7-btn" disabled={sim.url === "newtab"} onclick={() => (note = op.addNote(`${sim.tab?.title}\n${display(sim.url, true)}`, sim.url))}>{t("О странице", "From page")}</button><button class="w7-btn" disabled={!cur} onclick={() => { op.notes = op.notes.filter((n) => n !== cur); op.saveNotes(); }}>{t("Удалить", "Delete")}</button></div>
          <div class="nl">{#each op.notes as n (n.id)}<div class="r" class:sel={cur === n}><button onclick={() => (note = n.id)}>{@html OP_ICONS.notes}<span>{n.text.split("\n")[0] || t("Новая заметка", "New note")}</span></button></div>{:else}<p>{t("Заметок нет.", "No notes.")}</p>{/each}</div>
          {#if cur}<textarea class="w7-field" bind:value={cur.text} oninput={() => op.saveNotes()} aria-label={t("Текст заметки", "Note text")}></textarea>{#if cur.url}<button class="lnk" onclick={() => onopen(cur!.url!)}>{display(cur.url, true)}</button>{/if}{/if}
        {:else if op.panel === "downloads"}
          {#each op.downloads.filter((d) => hit(d.name)) as d, i (i + d.name)}<div class="r"><button title={display(d.url, true)} onclick={() => onopen(d.url)}>{@html OP_ICONS.downloads}<span>{d.name}<br /><small>{kb(d.kb)}, {t("загружено", "finished")}</small></span></button></div>{:else}<p>{t("Здесь появятся сохранённые страницы.", "Saved pages will appear here.")}</p>{/each}
          <button class="w7-btn wide" disabled={sim.url === "newtab"} onclick={() => op.save()}>{t("Сохранить эту страницу", "Save this page")}</button>
        {:else if op.panel === "history"}
          {#each [...sim.visits].reverse().filter((v) => hit(v.title + v.url)) as v (v.url)}<div class="r" class:sel={v.url === sim.url}><button title={display(v.url, true)} onclick={() => onopen(v.url)}>{@html OP_ICONS.web}<span>{v.title || v.url}</span></button><small>{new Date(v.at).toLocaleTimeString(sim.lang === "ru" ? "ru-RU" : "en-GB", { hour: "2-digit", minute: "2-digit" })}</small></div>{:else}<p>{t("История пуста.", "History is empty.")}</p>{/each}
        {:else if op.panel === "links"}
          {#each links.filter(([h, l]) => hit(l + h)) as [h, l] (h)}<div class="r"><button title={h} onclick={() => (/^https?:/.test(h) ? window.open(h, "_blank", "noopener") : onopen(h))}>{@html OP_ICONS.links}<span>{l}</span></button></div>{:else}<p>{t("На этой странице нет ссылок.", "There are no links on this page.")}</p>{/each}
        {:else}
          {#if sim.url === "newtab"}<p>{t("Откройте страницу, чтобы увидеть сведения о ней.", "Open a page to see information about it.")}</p>{:else}
          <dl><dt>{t("Название", "Title")}</dt><dd>{sim.tab?.title}</dd><dt>{t("Адрес", "Address")}</dt><dd>{display(normalize(sim.url) ?? sim.url, false)}</dd><dt>{t("Сервер", "Server")}</dt><dd>{host}</dd><dt>{t("Размер", "Size")}</dt><dd>{(sim.page?.html.length ?? 0).toLocaleString()} {t("байт", "bytes")}</dd><dt>{t("Рисунков", "Images")}</dt><dd>{count("img")}</dd><dt>{t("Ссылок", "Links")}</dt><dd>{count("a")}</dd><dt>{t("Форм", "Forms")}</dt><dd>{count("form")}</dd><dt>{t("Кодировка", "Encoding")}</dt><dd>utf-8</dd><dt>{t("Безопасность", "Security")}</dt><dd>{t("Соединение не защищено", "Not secure")}</dd></dl>
          <button class="w7-btn wide" onclick={() => { savePage(sim); os.files.push({ title: (sim.tab?.title ?? "page") + ".html", url: sim.url }); op.say(t("Страница сохранена", "Page saved")); }}>{t("Сохранить страницу", "Save page")}</button>{/if}
        {/if}
      </div>
    </section>
  {/if}
</div>

<style>
  .pb { display: flex; height: 100%; flex: none; background: #dfe6ef; border-right: 1px solid #a3b1c2; } .selb { width: 34px; display: flex; flex-direction: column; gap: 2px; padding: 5px 3px; background: linear-gradient(90deg, #eef2f7, #d7dfe9); border-right: 1px solid #c0cad7; } .selb button { position: relative; width: 28px; height: 30px; display: grid; place-items: center; padding: 0; border: 1px solid transparent; border-radius: 3px; background: none; color: #4b5563; cursor: default; } .selb button:hover { border-color: #aebccd; background: #f6f9fc; } .selb .on { border-color: #8fa3bb; background: #fff; color: #b5121f; } .selb i { position: absolute; right: 0; top: 0; min-width: 12px; border-radius: 6px; background: #cf2030; color: #fff; font: 700 9px/12px sans-serif; text-align: center; }
  .pn { width: 226px; display: flex; flex-direction: column; min-height: 0; } header { display: flex; align-items: center; justify-content: space-between; padding: 6px 8px; } header button, .rm { width: 22px; height: 22px; padding: 4px; border: 0; border-radius: 3px; background: none; color: #667; cursor: default; } header button:hover, .rm:hover { background: #cf2030; color: #fff; } header :global(svg), .rm :global(svg) { width: 100%; height: 100%; display: block; } .tb { display: flex; gap: 4px; padding: 0 7px 6px; flex-wrap: wrap; } .tb input { flex: 1; min-width: 60px; } .tb button { min-width: 0; }
  .ls { flex: 1; min-height: 0; overflow: auto; background: #fff; border-top: 1px solid #b7c3d2; padding: 4px 2px; display: flex; flex-direction: column; } .ls > .tb { padding: 4px; } .nl { flex: 0 1 40%; overflow: auto; } .ls textarea { flex: 1; min-height: 110px; margin: 4px; resize: none; } .r { display: flex; align-items: center; } .r > button:first-child { flex: 1; min-width: 0; display: flex; align-items: center; gap: 6px; border: 0; background: none; font: inherit; color: #1b1b1b; text-align: left; padding: 4px 6px; cursor: pointer; } .r > small { padding-right: 6px; color: #778; } .r span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .r :global(svg) { flex: none; color: #6b7a8c; width: 16px; } .r:hover { background: #eaf2fc; } .r.sel { background: #d5e7fb; } .un { font-weight: 700 !important; } .rm { opacity: 0; } .r:hover .rm, .rm:focus-visible { opacity: 1; }
  p { margin: 8px; color: #667; } .letter { white-space: pre-wrap; padding: 6px 10px 10px; background: #f6f9fc; border-block: 1px solid #d5dfee; } .letter small { display: block; color: #667; margin-bottom: 6px; } .letter .w7-btn { display: block; margin-top: 8px; } .lnk { border: 0; background: none; padding: 0; font: inherit; color: #1a5fb4; text-decoration: underline; cursor: pointer; text-align: left; } .ls > .lnk { padding: 2px 6px; } .wide { margin: 8px 6px; align-self: stretch; } dl { display: grid; gap: 2px; margin: 8px; } dt { color: #667; font-size: 11px; margin-top: 5px; } dd { margin: 0; overflow-wrap: anywhere; }
  :global(.compact) .pn { width: auto; flex: 1; } :global(.compact) .selb { width: 46px; } :global(.compact) .selb button { width: 40px; height: 42px; } :global(.compact) .r > button:first-child { min-height: 42px; } :global(.compact) .rm { opacity: 1; width: 40px; height: 40px; padding: 12px; } :global(.compact) header button { width: 40px; height: 40px; padding: 11px; }
</style>
