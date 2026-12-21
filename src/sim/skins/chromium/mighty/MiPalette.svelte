<!--
  Mighty's ⌘M search: one box over the page that finds open tabs (marked with a purple dot),
  documents (with document access on; here the encyclopedia of the .ice web stands in for them),
  recent pages and Mighty's own commands, such as Setup Mighty.
-->
<script lang="ts">
  import Icon from "$lib/Icon.svelte";
  import { BROWSERS, nameOf } from "$lib/catalog";
  import { display } from "$lib/sim.svelte";
  import type { Cr } from "../kit.svelte";
  import type { Host } from "./host.svelte";

  interface Cmd { id: string; n: [string, string]; icon: string }
  interface Props { cr: Cr; host: Host; commands: Cmd[]; onclose: () => void; oncommand: (id: string) => void }
  let { cr, host, commands, onclose, oncommand }: Props = $props();
  const sim = $derived(cr.sim);
  const t = (ru: string, en: string) => cr.t(ru, en);

  let q = $state("");
  let sel = $state(0);
  let box = $state<HTMLInputElement>();
  $effect(() => { box?.focus(); });

  type Row = { kind: "tab" | "doc" | "page" | "cmd" | "search"; label: string; sub: string; icon: string; run: () => void };
  const has = (s: string) => !q.trim() || s.toLowerCase().includes(q.trim().toLowerCase());
  const rows = $derived.by<Row[]>(() => {
    const out: Row[] = [];
    sim.tabs.forEach((tab, i) => { const title = cr.tabTitle(tab), u = cr.tabUrl(tab); if (has(title + " " + u)) out.push({ kind: "tab", label: title, sub: u === "newtab" ? "" : display(u, true), icon: "browser", run: () => sim.switchTab(i) }); });
    if (host.s.docs && q.trim()) for (const b of BROWSERS) { const n = nameOf(b, sim.lang); if (has(n)) out.push({ kind: "doc", label: n, sub: t("Документ · энциклопедия", "Document · encyclopedia"), icon: "file-text", run: () => sim.newTab("wiki.ice/" + b.id) }); }
    const seen = new Set(sim.tabs.map((x) => cr.tabUrl(x)));
    for (const v of [...sim.visits].reverse()) { if (seen.has(v.url) || !has(v.title + " " + v.url)) continue; seen.add(v.url); out.push({ kind: "page", label: v.title || display(v.url, true), sub: display(v.url, true), icon: "clock-counter-clockwise", run: () => sim.newTab(v.url) }); }
    for (const c of commands) if (has(c.n[0] + " " + c.n[1])) out.push({ kind: "cmd", label: cr.tt(c.n), sub: t("Команда Mighty", "Mighty command"), icon: c.icon, run: () => oncommand(c.id) });
    if (q.trim()) out.push({ kind: "search", label: q.trim(), sub: t(`Искать: ${cr.engineName}`, `Search ${cr.engineName}`), icon: "magnifying-glass", run: () => cr.navigate(q) });
    return out.slice(0, 12);
  });
  $effect(() => { q; sel = 0; });
  function go(r: Row | undefined) { if (!r) return; onclose(); r.run(); }
  function onkey(e: KeyboardEvent) {
    if (e.key === "ArrowDown") { sel = Math.min(rows.length - 1, sel + 1); e.preventDefault(); }
    else if (e.key === "ArrowUp") { sel = Math.max(0, sel - 1); e.preventDefault(); }
    else if (e.key === "Enter") { go(rows[sel]); e.preventDefault(); }
  }
</script>

<div class="scrim" role="presentation" onpointerdown={(e) => { if (e.target === e.currentTarget) onclose(); }}>
  <div class="pal" role="dialog" aria-label={t("Поиск Mighty", "Mighty search")} data-popkeep>
    <label class="in"><Icon name="magnifying-glass" size="18px" />
      <input bind:this={box} bind:value={q} onkeydown={onkey} placeholder={t("Вкладки, документы, команды", "Search tabs, docs and commands")} aria-label={t("Поиск", "Search")} spellcheck="false" autocomplete="off" />
      <kbd>⌘M</kbd></label>
    <div class="list" role="listbox">
      {#each rows as r, i (r.kind + r.label + i)}
        <button class="r" class:on={i === sel} role="option" aria-selected={i === sel} onpointerenter={() => (sel = i)} onclick={() => go(r)}>
          <span class="ic"><Icon name={r.icon} size="16px" />{#if r.kind === "tab"}<i class="dot" title={t("Открытая вкладка", "Open tab")}></i>{/if}</span>
          <span class="tx"><b>{r.label}</b>{#if r.sub}<small>{r.sub}</small>{/if}</span>
        </button>
      {:else}
        <p class="none">{t("Ничего не найдено", "No results")}</p>
      {/each}
    </div>
    <p class="hint">{t("↑↓ выбрать · Enter открыть · Esc закрыть", "↑↓ to move · Enter to open · Esc to close")}</p>
  </div>
</div>

<style>
  .scrim { position: absolute; inset: 0; z-index: 105; display: flex; justify-content: center; padding: 10% 12px 12px; box-sizing: border-box; background: rgba(0, 0, 0, .18); }
  .pal { width: min(620px, 100%); max-height: 100%; display: flex; flex-direction: column; border-radius: 14px; background: var(--cr-menu-bg, #fff); color: var(--cr-menu-ink, #202124); box-shadow: 0 30px 80px rgba(0, 0, 0, .35), 0 0 0 .5px rgba(0, 0, 0, .2); overflow: hidden; font: 13px/1.35 var(--cr-font, system-ui); align-self: flex-start; }
  .in { display: flex; align-items: center; gap: 10px; padding: 0 14px; min-height: 52px; border-bottom: 1px solid var(--cr-menu-sep, #e3e3e3); color: var(--cr-menu-muted, #5f6368); }
  .in input { flex: 1; min-width: 0; border: 0; outline: 0; background: transparent; color: var(--cr-menu-ink, #202124); font: 16px/1.3 var(--cr-font, system-ui); }
  kbd { padding: 2px 6px; border-radius: 5px; background: var(--cr-hover, rgba(0, 0, 0, .07)); font: 11px/1.2 var(--cr-font, system-ui); }
  .list { overflow: auto; padding: 6px; }
  .r { width: 100%; display: flex; align-items: center; gap: 10px; min-height: 40px; padding: 4px 8px; border: 0; border-radius: 8px; background: transparent; color: inherit; font: inherit; text-align: left; cursor: default; }
  .r.on { background: rgba(128, 99, 243, .14); }
  .ic { position: relative; flex: none; width: 26px; height: 26px; border-radius: 7px; display: grid; place-items: center; background: var(--cr-hover, rgba(0, 0, 0, .06)); color: var(--cr-menu-muted, #5f6368); }
  .dot { position: absolute; right: -2px; top: -2px; width: 8px; height: 8px; border-radius: 50%; background: #8063f3; box-shadow: 0 0 0 2px var(--cr-menu-bg, #fff); }
  .tx { min-width: 0; display: grid; } .tx b, .tx small { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .tx b { font-weight: 500; } .tx small { color: var(--cr-menu-muted, #5f6368); }
  .none { margin: 10px; color: var(--cr-menu-muted, #5f6368); }
  .hint { margin: 0; padding: 7px 14px; border-top: 1px solid var(--cr-menu-sep, #e3e3e3); color: var(--cr-menu-muted, #5f6368); font-size: 11px; }
  @media (pointer: coarse) { .r { min-height: 44px; } }
</style>
