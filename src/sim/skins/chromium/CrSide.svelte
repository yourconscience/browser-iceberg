<!--
  Chrome's side panel on the right: reading list, bookmarks, history, and "Customize Chrome"
  (theme colour, mode, shortcuts). A drop-down in the header switches between them.
-->
<script lang="ts">
  import Icon from "$lib/Icon.svelte";
  import { display } from "$lib/sim.svelte";
  import type { Cr } from "./kit.svelte";
  import { ACCENTS } from "./kit.svelte";
  import CrFav from "./CrFav.svelte";

  interface Props { cr: Cr; customize?: boolean }
  let { cr, customize = true }: Props = $props();
  const sim = $derived(cr.sim);
  const t = (ru: string, en: string) => cr.t(ru, en);

  let pick = $state(false);
  let hq = $state("");
  const kinds = $derived([
    ["reading", t("Список для чтения", "Reading list"), "book-open"],
    ["bookmarks", t("Закладки", "Bookmarks"), "star"],
    ["history", t("История", "History"), "clock-counter-clockwise"],
    ...(customize ? [["customize", t(`Настроить ${cr.cfg.short}`, `Customize ${cr.cfg.short}`), "paint-brush"]] : []),
  ] as [string, string, string][]);
  const cur = $derived(kinds.find((k) => k[0] === cr.panel) ?? kinds[0]);
  const unread = $derived(cr.reading.filter((r) => !r.read));
  const read = $derived(cr.reading.filter((r) => r.read));
  const canAdd = $derived(!!sim.page && sim.url !== "newtab" && !cr.page && !cr.reading.some((r) => r.url === sim.url));
  const hist = $derived([...sim.visits].reverse().filter((v) => !hq || (v.title + v.url).toLowerCase().includes(hq.toLowerCase())).slice(0, 60));
  function mark(url: string, r: boolean) { cr.setReading(cr.reading.map((x) => (x.url === url ? { ...x, read: r } : x))); }
  function openRead(url: string) { mark(url, true); sim.go(url); }
</script>

<aside class="side" aria-label={cur[1]}>
  <header>
    <div class="pk">
      <button class="ttl" onclick={() => (pick = !pick)} aria-expanded={pick}><Icon name={cur[2]} size="18px" /><span>{cur[1]}</span><Icon name="caret-down" size="14px" /></button>
      {#if pick}
        <div class="dd" role="listbox">
          {#each kinds as k (k[0])}
            <button role="option" aria-selected={k[0] === cr.panel} class:on={k[0] === cr.panel} onclick={() => { cr.panel = k[0]; pick = false; }}><Icon name={k[2]} size="18px" />{k[1]}</button>
          {/each}
        </div>
      {/if}
    </div>
    <button class="ib" onclick={() => (cr.panel = null)} aria-label={t("Закрыть боковую панель", "Close side panel")} title={t("Закрыть", "Close")}><Icon name="x" size="18px" /></button>
  </header>

  <div class="sc">
    {#if cur[0] === "reading"}
      <button class="add" disabled={!canAdd} onclick={() => cr.addReading()}><Icon name="plus" size="16px" />{t("Добавить текущую вкладку", "Add current tab")}</button>
      {#if !cr.reading.length}
        <div class="empty"><Icon name="book-open" size="48px" /><b>{t("Список для чтения пуст", "Your reading list is empty")}</b><p>{t("Сохраняйте страницы, чтобы прочитать их позже.", "Save pages to read later.")}</p></div>
      {/if}
      {#if unread.length}<h4>{t("Непрочитанное", "Unread")}</h4>{/if}
      {#each unread as r (r.url)}
        <div class="it">
          <CrFav {cr} url={r.url} size={20} />
          <button class="lk" onclick={() => openRead(r.url)}><b>{r.title}</b><small>{r.url.split("/")[0]}</small></button>
          <button class="ib sm" onclick={() => mark(r.url, true)} title={t("Отметить как прочитанное", "Mark as read")} aria-label={t("Отметить как прочитанное", "Mark as read")}><Icon name="check" size="16px" /></button>
          <button class="ib sm" onclick={() => cr.setReading(cr.reading.filter((x) => x.url !== r.url))} title={t("Удалить", "Delete")} aria-label={t("Удалить", "Delete")}><Icon name="x" size="16px" /></button>
        </div>
      {/each}
      {#if read.length}<h4>{t("Прочитанное", "Read")}</h4>{/if}
      {#each read as r (r.url)}
        <div class="it done">
          <CrFav {cr} url={r.url} size={20} />
          <button class="lk" onclick={() => sim.go(r.url)}><b>{r.title}</b><small>{r.url.split("/")[0]}</small></button>
          <button class="ib sm" onclick={() => mark(r.url, false)} title={t("Отметить как непрочитанное", "Mark as unread")} aria-label={t("Отметить как непрочитанное", "Mark as unread")}><Icon name="arrow-counter-clockwise" size="16px" /></button>
          <button class="ib sm" onclick={() => cr.setReading(cr.reading.filter((x) => x.url !== r.url))} title={t("Удалить", "Delete")} aria-label={t("Удалить", "Delete")}><Icon name="x" size="16px" /></button>
        </div>
      {/each}

    {:else if cur[0] === "bookmarks"}
      <h4><Icon name="folder-open" size="16px" />{t("Панель закладок", "Bookmarks bar")}</h4>
      {#each sim.bookmarks as b (b.url)}
        <div class="it">
          <CrFav {cr} url={b.url} size={20} />
          <button class="lk" onclick={() => sim.go(b.url)}><b>{b.title}</b><small>{display(b.url, true)}</small></button>
          <button class="ib sm" onclick={() => cr.setBookmarks(sim.bookmarks.filter((x) => x.url !== b.url))} title={t("Удалить", "Delete")} aria-label={t("Удалить", "Delete")}><Icon name="trash" size="16px" /></button>
        </div>
      {:else}
        <div class="empty"><Icon name="star" size="48px" /><b>{t("Закладок нет", "No bookmarks")}</b></div>
      {/each}
      <button class="add" onclick={() => cr.open("bookmarks")}><Icon name="arrow-square-out" size="16px" />{t("Диспетчер закладок", "Bookmark manager")}</button>

    {:else if cur[0] === "history"}
      <label class="hs"><Icon name="magnifying-glass" size="16px" /><input bind:value={hq} placeholder={t("Искать в истории", "Search history")} aria-label={t("Искать в истории", "Search history")} /></label>
      {#each hist as v (v.url)}
        <div class="it">
          <CrFav {cr} url={v.url} size={20} />
          <button class="lk" onclick={() => sim.go(v.url)}><b>{v.title || display(v.url, true)}</b><small>{v.url.split("/")[0]}</small></button>
        </div>
      {:else}
        <div class="empty"><Icon name="clock-counter-clockwise" size="48px" /><b>{t("История пуста", "No history yet")}</b></div>
      {/each}
      <button class="add" onclick={() => cr.open("history")}><Icon name="arrow-square-out" size="16px" />{t("Вся история", "Show full history")}</button>

    {:else}
      <h4>{t("Внешний вид", "Appearance")}</h4>
      <div class="sw">
        <button class="chipc def" class:on={!cr.set.accent} onclick={() => cr.save("accent", null)} aria-label={t("По умолчанию", "Default")} title={t("По умолчанию", "Default")}></button>
        {#each ACCENTS as a (a.c)}<button class="chipc" class:on={cr.set.accent === a.c} style:--c={a.c} onclick={() => cr.save("accent", a.c)} aria-label={cr.tt(a.n)} title={cr.tt(a.n)}></button>{/each}
      </div>
      <div class="seg">
        {#each [["light", t("Светлый", "Light"), "sun"], ["dark", t("Тёмный", "Dark"), "moon"], ["device", t("Система", "Device"), "desktop"]] as [v, l, ic] (v)}
          <button class:on={cr.set.mode === v} onclick={() => cr.save("mode", v)}><Icon name={ic} size="16px" />{l}</button>
        {/each}
      </div>
      <h4>{t("Ярлыки", "Shortcuts")}</h4>
      <label class="tgrow"><span>{t("Показывать ярлыки", "Show shortcuts")}</span><input type="checkbox" class="tg" checked={cr.set.x.hideShortcuts !== true} onchange={(e) => cr.saveX("hideShortcuts", !(e.target as HTMLInputElement).checked)} /></label>
      <div class="radios">
        <label><input type="radio" name="scm" checked={cr.set.x.mostVisited !== true} onchange={() => cr.saveX("mostVisited", false)} />{t("Мои ярлыки", "My shortcuts")}</label>
        <label><input type="radio" name="scm" checked={cr.set.x.mostVisited === true} onchange={() => cr.saveX("mostVisited", true)} />{t("Часто посещаемые сайты", "Most visited sites")}</label>
      </div>
    {/if}
  </div>
</aside>

<style>
  .side { width: var(--side-w, 320px); flex: none; display: flex; flex-direction: column; background: var(--cr-tool, #fff); color: var(--cr-ink, #1f1f1f); border-left: 1px solid var(--cr-sep-soft, #e3e3e3);
    font: 13px/1.4 var(--cr-font, system-ui); min-height: 0; border-radius: var(--side-r, 0); }
  header { display: flex; align-items: center; gap: 6px; height: 48px; padding: 0 8px 0 10px; flex: none; }
  .pk { position: relative; flex: 1; min-width: 0; }
  .ttl { display: flex; align-items: center; gap: 8px; height: 34px; padding: 0 10px; border: 0; border-radius: 17px; background: transparent; color: inherit; font: 500 14px/1 var(--cr-font, system-ui); cursor: default; max-width: 100%; }
  .ttl span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .ttl:hover { background: var(--cr-hover, rgba(31, 31, 31, .07)); }
  .dd { position: absolute; z-index: 5; top: 100%; left: 0; min-width: 220px; padding: 8px 0; background: var(--cr-menu-bg, #fff); border-radius: 8px; box-shadow: 0 2px 6px 2px rgba(60, 64, 67, .15), 0 1px 2px rgba(60, 64, 67, .3); display: flex; flex-direction: column; }
  .dd button { display: flex; align-items: center; gap: 12px; height: 36px; padding: 0 16px; border: 0; background: transparent; color: var(--cr-menu-ink, inherit); font: inherit; text-align: left; cursor: default; }
  .dd button:hover, .dd button.on { background: var(--cr-menu-hi, rgba(31, 31, 31, .08)); }
  .ib { width: 32px; height: 32px; border-radius: 50%; border: 0; display: grid; place-items: center; background: transparent; color: var(--cr-icon, #474747); cursor: default; flex: none; }
  .ib.sm { width: 28px; height: 28px; opacity: 0; }
  .it:hover .ib.sm, .ib.sm:focus-visible { opacity: 1; }
  @media (pointer: coarse) { .ib.sm { opacity: 1; } }
  .ib:hover { background: var(--cr-hover, rgba(31, 31, 31, .08)); }
  .sc { flex: 1; min-height: 0; overflow: auto; padding: 4px 8px 16px; }
  .add { display: flex; align-items: center; justify-content: center; gap: 8px; width: calc(100% - 8px); margin: 6px 4px 10px; height: 34px; border: 1px solid var(--cr-sep-soft, #c4c7c5); border-radius: 17px; background: transparent; color: var(--cr-accent, #0b57d0); font: 500 13px/1 var(--cr-font, system-ui); cursor: default; }
  .add:disabled { color: var(--cr-muted, #8a8a8a); }
  .add:hover:not(:disabled) { background: color-mix(in srgb, var(--cr-accent, #0b57d0) 8%, transparent); }
  h4 { display: flex; align-items: center; gap: 8px; margin: 12px 8px 6px; font: 500 12px/1.2 var(--cr-font, system-ui); color: var(--cr-muted, #5e5e5e); }
  .it { display: flex; align-items: center; gap: 10px; padding: 6px 4px 6px 8px; border-radius: 8px; }
  .it:hover { background: var(--cr-hover, rgba(31, 31, 31, .05)); }
  .it.done .lk b { color: var(--cr-muted, #5e5e5e); }
  .lk { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 1px; border: 0; background: transparent; color: inherit; font: inherit; text-align: left; padding: 0; cursor: pointer; }
  .lk b { font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .lk small { color: var(--cr-muted, #5e5e5e); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .empty { display: flex; flex-direction: column; align-items: center; gap: 6px; text-align: center; padding: 40px 16px 20px; color: var(--cr-muted, #5e5e5e); }
  .empty b { color: var(--cr-ink, #1f1f1f); font-weight: 500; font-size: 14px; }
  .empty p { margin: 0; }
  .hs { display: flex; align-items: center; gap: 8px; height: 36px; margin: 4px; padding: 0 12px; border-radius: 18px; background: var(--cr-omni, #edf2fa); color: var(--cr-muted, #5e5e5e); }
  .hs input { flex: 1; min-width: 0; border: 0; outline: 0; background: transparent; color: var(--cr-ink, #1f1f1f); font: inherit; }
  .sw { display: flex; flex-wrap: wrap; gap: 10px; padding: 4px 8px 12px; }
  .chipc { width: 30px; height: 30px; border-radius: 50%; border: 0; padding: 0; background: var(--c); cursor: default; }
  .chipc.def { background: conic-gradient(#c4c7c5 0 50%, #fff 0); box-shadow: inset 0 0 0 1px #c4c7c5; }
  .chipc.on { box-shadow: 0 0 0 2px var(--cr-tool, #fff), 0 0 0 4px var(--cr-accent, #0b57d0); }
  .seg { display: flex; margin: 0 8px 8px; border-radius: 18px; box-shadow: inset 0 0 0 1px var(--cr-sep-soft, #c4c7c5); overflow: hidden; }
  .seg button { flex: 1; display: flex; align-items: center; justify-content: center; gap: 6px; height: 34px; border: 0; background: transparent; color: inherit; font: inherit; cursor: default; }
  .seg button + button { border-left: 1px solid var(--cr-sep-soft, #c4c7c5); }
  .seg button.on { background: color-mix(in srgb, var(--cr-accent, #0b57d0) 18%, transparent); }
  .tgrow { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 6px 8px 10px; }
  .tg { appearance: none; -webkit-appearance: none; flex: none; width: 36px; height: 20px; border-radius: 10px; background: transparent; box-shadow: inset 0 0 0 2px #747775; position: relative; margin: 0; }
  .tg::after { content: ""; position: absolute; left: 5px; top: 5px; width: 10px; height: 10px; border-radius: 50%; background: #747775; transition: all .15s; }
  .tg:checked { background: var(--cr-accent, #0b57d0); box-shadow: none; }
  .tg:checked::after { left: 19px; top: 3px; width: 14px; height: 14px; background: #fff; }
  .radios { display: grid; gap: 10px; padding: 4px 8px; }
  .radios label { display: flex; align-items: center; gap: 10px; }
  .radios input { accent-color: var(--cr-accent, #0b57d0); margin: 0; }
</style>
