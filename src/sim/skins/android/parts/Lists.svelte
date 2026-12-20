<!-- History, bookmarks, downloads, reading list and recent tabs as full-screen Android lists. -->
<script lang="ts">
  import Icon from "$lib/Icon.svelte";
  import { fmtDay, fmtTime, type Dl } from "$sim/skins/distinct/kit";
  import type { Mob } from "./mob.svelte";
  import Fav from "./Fav.svelte";
  interface Props { m: Mob<any>; kind: "history" | "bookmarks" | "downloads" | "reading" | "recent"; title?: string; onclear?: () => void; class?: string }
  let { m, kind, title, onclear, class: cls = "" }: Props = $props();
  const sim = $derived(m.sim);
  const T = { history: ["История", "History"], bookmarks: ["Закладки", "Bookmarks"], downloads: ["Скачанные файлы", "Downloads"], reading: ["Список для чтения", "Reading list"], recent: ["Недавние вкладки", "Recent tabs"] } as const;
  let q = $state("");
  let searching = $state(false);
  let more = $state<string | null>(null);
  let open = $state<Dl | null>(null);
  const has = (s: string) => s.toLowerCase().includes(q.trim().toLowerCase());
  const hist = $derived([...sim.visits].reverse().filter((v) => has(v.title + v.url)));
  const days = $derived.by(() => {
    const out: { day: string; list: typeof hist }[] = [];
    for (const v of hist) { const day = fmtDay(v.at, m.ru ? "ru" : "en"); const g = out[out.length - 1]; if (g?.day === day) g.list.push(v); else out.push({ day, list: [v] }); }
    return out;
  });
  const marks = $derived(sim.bookmarks.filter((b) => has(b.title + b.url)));
  const dls = $derived([...m.dls.v].reverse().filter((d) => has(d.title + d.file)));
  const rl = $derived(m.reading.v.filter((r) => has(r.title + r.url)));
  const empty = $derived({ history: !hist.length, bookmarks: !marks.length, downloads: !dls.length, reading: !rl.length, recent: !sim.closed.length }[kind]);
  const EMPTY = {
    history: ["clock-counter-clockwise", "История пуста", "No history", "Открытые страницы появятся здесь.", "Pages you visit will show up here."],
    bookmarks: ["star", "Закладок нет", "No bookmarks", "Сохраните страницу из меню браузера.", "Save a page from the browser menu."],
    downloads: ["download-simple", "Файлов нет", "No files yet", "Скачайте страницу из меню, и она появится здесь.", "Download a page from the menu and it will show up here."],
    reading: ["book-open", "Список пуст", "Nothing to read yet", "Добавляйте страницы долгим нажатием на ссылку.", "Add pages by long-pressing a link."],
    recent: ["tabs", "Закрытых вкладок нет", "No recently closed tabs", "Здесь появятся вкладки, которые вы закроете.", "Tabs you close will show up here."],
  } as const;
  function wipe() {
    if (onclear) { onclear(); return; }
    sim.confirm(m.t("Удалить всю историю посещений?", "Delete all browsing history?"), () => { sim.visits = []; m.say(m.t("История удалена", "History deleted")); }, { title: m.t("Удалить историю", "Delete history"), buttons: [{ label: m.t("Удалить", "Delete"), primary: true, act: () => { sim.visits = []; m.say(m.t("История удалена", "History deleted")); } }, { label: m.t("Отмена", "Cancel") }] });
  }
  function rename(url: string, old: string) {
    more = null;
    sim.prompt(m.t("Название", "Name"), old, (v) => { const b = sim.bookmarks.find((x) => x.url === url); if (b && v.trim()) { sim.toggleBookmark(url); sim.toggleBookmark(url, v.trim()); } }, { title: m.t("Изменить закладку", "Edit bookmark"), buttons: [{ label: m.t("Сохранить", "Save"), primary: true }, { label: m.t("Отмена", "Cancel") }] });
  }
</script>

<div class="view li {cls}">
  <header class="vh">
    <button class="ib" onclick={() => { if (open) open = null; else if (searching) { searching = false; q = ""; } else m.pop(); }} aria-label={m.t("Назад", "Back")}><Icon name="arrow-left" /></button>
    {#if searching}
      <!-- svelte-ignore a11y_autofocus -->
      <input class="sq" bind:value={q} autofocus placeholder={m.t("Поиск", "Search")} aria-label={m.t("Поиск в списке", "Search this list")} />
    {:else}
      <h1>{open ? open.title : title ?? m.t(T[kind][0], T[kind][1])}</h1>
      {#if !open && kind !== "recent" && (!empty || q)}<button class="ib" onclick={() => (searching = true)} aria-label={m.t("Поиск в списке", "Search this list")}><Icon name="magnifying-glass" /></button>{/if}
    {/if}
  </header>
  <div class="vb">
    {#if open}
      <div class="file"><span class="eic"><Icon name="file-text" /></span><b>{open.file}</b><small>{open.kb} KB · {m.addr(open.url)}</small>
        <button class="btn pri" onclick={() => m.go(open!.url)}>{m.t("Открыть страницу", "Open the page")}</button>
        <button class="btn" onclick={() => { const d = open!; m.dls.v = m.dls.v.filter((x) => x.at !== d.at); open = null; m.say(m.t("Файл удалён", "File deleted"), m.t("Вернуть", "Undo"), () => (m.dls.v = [...m.dls.v, d])); }}><Icon name="trash" />{m.t("Удалить", "Delete")}</button></div>
    {:else if empty}
      {@const e = EMPTY[kind]}
      <div class="empty"><span class="eic"><Icon name={q ? "magnifying-glass" : e[0]} /></span><b>{q ? m.t("Ничего не найдено", "No results") : m.t(e[1], e[2])}</b>{#if !q}<span>{m.t(e[3], e[4])}</span>{/if}</div>
    {:else if kind === "history"}
      <button class="row" onclick={wipe}><span class="ri"><Icon name="trash" /></span><span class="rt"><span class="lnk">{m.t("Удалить данные о работе в браузере", "Delete browsing data")}</span></span></button>
      {#each days as d (d.day)}
        <p class="cap">{d.day}</p>
        {#each d.list as v (v.url + v.at)}
          <div class="row press"><button class="bare" onclick={() => m.go(v.url)}><Fav {m} url={v.url} size={26} /><span class="rt"><span class="one">{v.title}</span><small class="one">{m.addr(v.url)} · {fmtTime(v.at, m.ru ? "ru" : "en")}</small></span></button>
            <button class="ib" onclick={() => (sim.visits = sim.visits.filter((x) => x !== v))} aria-label={m.t("Удалить из истории", "Remove from history")}><Icon name="x" /></button></div>
        {/each}
      {/each}
    {:else if kind === "bookmarks"}
      {#each marks as b (b.url)}
        <div class="row press"><button class="bare" onclick={() => m.go(b.url)}><Fav {m} url={b.url} size={26} /><span class="rt"><span class="one">{b.title}</span><small class="one">{m.addr(b.url)}</small></span></button>
          <button class="ib" aria-expanded={more === b.url} onclick={() => (more = more === b.url ? null : b.url)} aria-label={m.t("Действия с закладкой", "Bookmark options")}><Icon name="dots-three-vertical" /></button></div>
        {#if more === b.url}
          <div class="chips">
            <button class="chip" onclick={() => rename(b.url, b.title)}><Icon name="pencil-simple" />{m.t("Изменить", "Edit")}</button>
            <button class="chip" onclick={() => { more = null; m.newTab(b.url); }}><Icon name="plus" />{m.t("В новой вкладке", "New tab")}</button>
            <button class="chip" onclick={() => { more = null; sim.toggleBookmark(b.url, b.title); m.say(m.t("Закладка удалена", "Bookmark deleted"), m.t("Вернуть", "Undo"), () => sim.toggleBookmark(b.url, b.title)); }}><Icon name="trash" />{m.t("Удалить", "Delete")}</button>
          </div>
        {/if}
      {/each}
    {:else if kind === "downloads"}
      {#each dls as d (d.at)}
        <button class="row" onclick={() => (open = d)}><span class="ri"><Icon name="file-text" /></span><span class="rt"><span class="one">{d.file}</span><small class="one">{d.kb} KB · {m.addr(d.url)} · {fmtTime(d.at, m.ru ? "ru" : "en")}</small></span></button>
      {/each}
    {:else if kind === "reading"}
      {#each [false, true] as read (read)}
        {#if rl.some((r) => r.read === read)}<p class="cap">{read ? m.t("Прочитано", "Read") : m.t("Не прочитано", "Unread")}</p>{/if}
        {#each rl.filter((r) => r.read === read) as r (r.url)}
          <div class="row press"><button class="bare" onclick={() => { m.reading.v = m.reading.v.map((x) => (x.url === r.url ? { ...x, read: true } : x)); m.go(r.url); }}><Fav {m} url={r.url} size={26} /><span class="rt"><span class="one">{r.title}</span><small class="one">{m.addr(r.url)}</small></span></button>
            <button class="ib" onclick={() => (m.reading.v = m.reading.v.map((x) => (x.url === r.url ? { ...x, read: !x.read } : x)))} aria-label={read ? m.t("Отметить непрочитанным", "Mark as unread") : m.t("Отметить прочитанным", "Mark as read")}><Icon name={read ? "arrow-counter-clockwise" : "check"} /></button>
            <button class="ib" onclick={() => (m.reading.v = m.reading.v.filter((x) => x.url !== r.url))} aria-label={m.t("Убрать из списка", "Remove")}><Icon name="x" /></button></div>
        {/each}
      {/each}
    {:else}
      {#each [...sim.closed].reverse() as c, i (i)}
        <button class="row" onclick={() => { m.clear(); const k = sim.closed.length - 1 - i; const [x] = sim.closed.splice(k, 1); sim.closed.push(x); sim.reopenClosed(); }}><Fav {m} url={c.h[c.i]} size={26} /><span class="rt"><span class="one">{c.h[c.i] === "newtab" ? m.t("Новая вкладка", "New tab") : m.pageName(c.h[c.i])}</span><small class="one">{m.addr(c.h[c.i]) || m.t("новая вкладка", "new tab")}</small></span></button>
      {/each}
    {/if}
  </div>
</div>

<style>
  .sq { flex: 1; min-width: 0; height: 46px; border: 0; outline: 0; background: transparent; font-size: 18px; }
  .lnk { color: var(--a-acc); }
  .row .ib { color: var(--a-mut); font-size: 20px; }
  .file { display: grid; justify-items: center; gap: 10px; padding: 48px 24px; text-align: center; overflow-wrap: anywhere; } .file small { color: var(--a-mut); margin-bottom: 14px; }
  .file .eic { width: 84px; height: 84px; display: grid; place-items: center; border-radius: 22px; background: var(--a-surf); color: var(--a-acc); font-size: 40px; }
  .file .btn { min-width: 220px; min-height: 46px; }
</style>
