<!--
  The prompt box of a chat browser. "@" picks open tabs as context, "/" runs a saved skill, Enter
  sends, Shift+Enter adds a line. On a new tab it also lists what typing this address would open.
-->
<script lang="ts" module>
  export interface Skill { id: string; name: string; text: string; icon?: string }
</script>

<script lang="ts">
  import type { Snippet } from "svelte";
  import Icon from "$lib/Icon.svelte";
  import AiFavicon from "./AiFavicon.svelte";
  import AiRows from "./AiRows.svelte";
  import { urlOf, isSite, type AiBase, type Row } from "./base.svelte";

  interface Props {
    base: AiBase;
    value?: string;
    ctx?: number[];
    placeholder: string;
    skills?: Skill[];
    skillsLabel?: string;
    onsend: (text: string) => void;
    onskill?: (s: Skill, text: string) => void;
    onnewskill?: () => void;
    busy?: boolean;
    onstop?: () => void;
    focus?: boolean;
    /** Pop-ups open above the box (chat panels) or below (new tab). */
    up?: boolean;
    rows?: Row[];
    left?: Snippet;
    right?: Snippet;
    sendIcon?: string;
    plusLabel?: string;
    /** One line: plus, text, buttons (ChatGPT's pill) instead of text over buttons. */
    inline?: boolean;
    /** More things to add from the plus menu, above the tabs. */
    extras?: { icon: string; label: string; on?: boolean; act: () => void }[];
  }
  let { base, value = $bindable(""), ctx = $bindable([]), placeholder, skills = [], skillsLabel, onsend, onskill, onnewskill, busy = false, onstop, focus = false, up = true, rows = [], left, right, sendIcon = "arrow-up", plusLabel, inline = false, extras = [] }: Props = $props();
  // svelte-ignore state_referenced_locally
  const sim = base.sim, t = base.t;
  let ta = $state<HTMLTextAreaElement>();
  let box = $state<HTMLElement>();
  let pop = $state<"" | "at" | "slash">("");
  let q = $state(""), sel = $state(0), rsel = $state(-1);
  $effect(() => { if (focus) ta?.focus({ preventScroll: true }); });
  $effect(() => { value; if (ta) { ta.style.height = "auto"; ta.style.height = Math.min(150, ta.scrollHeight) + "px"; } });
  $effect(() => {
    if (!pop) return;
    const away = (e: PointerEvent) => { if (!box?.contains(e.target as Node)) pop = ""; };
    document.addEventListener("pointerdown", away, true);
    return () => document.removeEventListener("pointerdown", away, true);
  });

  const free = $derived(sim.tabs.filter((x) => isSite(urlOf(x)) && !ctx.includes(x.id) && (!q || (base.title(x) + urlOf(x)).toLowerCase().includes(q.toLowerCase()))));
  const found = $derived(skills.filter((s) => !q || (s.name + s.text).toLowerCase().includes(q.toLowerCase())));
  const count = $derived(pop === "at" ? free.length + (free.length > 1 ? 1 : 0) : found.length);

  function input() {
    rsel = -1;
    const at = value.match(/(?:^|\s)@([^\s@]*)$/), sl = value.match(/^\/([^\s/]*)$/);
    if (at) { pop = "at"; q = at[1]; sel = 0; } else if (sl && skills.length) { pop = "slash"; q = sl[1]; sel = 0; } else pop = "";
  }
  function addTab(ids: number[]) { ctx = [...ctx, ...ids]; value = value.replace(/@[^\s@]*$/, ""); pop = ""; ta?.focus(); }
  function run(s: Skill) { const rest = value.replace(/^\/[^\s]*\s*/, ""); value = ""; pop = ""; onskill?.(s, rest); }
  function choose() {
    if (pop === "slash") { if (found[sel]) run(found[sel]); return; }
    const all = free.length > 1 ? 1 : 0;
    if (all && sel === 0) addTab(free.map((x) => x.id)); else if (free[sel - all]) addTab([free[sel - all].id]);
  }
  function send() {
    if (busy) { onstop?.(); return; }
    const named = value.match(/^\/([^\s]+)\s*(.*)$/s);
    const s = named && skills.find((x) => x.name.toLowerCase() === named[1].toLowerCase());
    if (s) return run(s);
    const v = value.trim();
    if (!v) { ta?.focus(); return; }
    value = ""; pop = "";
    onsend(v);
  }
  function onkeydown(e: KeyboardEvent) {
    if (pop && count) {
      if (e.key === "ArrowDown") { sel = (sel + 1) % count; e.preventDefault(); return; }
      if (e.key === "ArrowUp") { sel = (sel - 1 + count) % count; e.preventDefault(); return; }
      if (e.key === "Enter" || e.key === "Tab") { e.preventDefault(); choose(); return; }
    }
    if (e.key === "Escape" && pop) { pop = ""; e.preventDefault(); e.stopPropagation(); return; }
    if (rows.length && e.key === "ArrowDown") { rsel = Math.min(rows.length - 1, rsel + 1); e.preventDefault(); return; }
    if (rows.length && e.key === "ArrowUp" && rsel >= 0) { rsel--; e.preventDefault(); return; }
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); if (rsel >= 0 && rows[rsel]) { const r = rows[rsel]; value = ""; r.run(); } else send(); }
  }
  const toggle = (p: "at" | "slash") => { q = ""; sel = 0; pop = pop === p ? "" : p; ta?.focus(); };
</script>

<div class="cp" class:up class:inline bind:this={box}>
  {#if ctx.length}
    <div class="cp-ctx">
      {#each ctx as id (id)}
        {@const x = sim.tabs.find((y) => y.id === id)}
        {#if x}<span class="cp-chip"><AiFavicon url={urlOf(x)} size={14} /><em>{base.title(x)}</em><button type="button" onclick={() => (ctx = ctx.filter((y) => y !== id))} aria-label={t(`Убрать «${base.title(x)}»`, `Remove “${base.title(x)}”`)}><Icon name="x" size="10px" /></button></span>{/if}
      {/each}
    </div>
  {/if}
  <textarea bind:this={ta} bind:value rows="1" {placeholder} aria-label={placeholder} spellcheck="false" oninput={input} {onkeydown}></textarea>
  <div class="cp-b">
    <button type="button" class="cp-i" class:on={pop === "at"} onclick={() => toggle("at")} title={plusLabel ?? t("Добавить вкладки (@)", "Add tabs (@)")} aria-label={plusLabel ?? t("Добавить вкладки", "Add tabs")}><Icon name="plus" /></button>
    {#if skills.length}<button type="button" class="cp-i" class:on={pop === "slash"} onclick={() => toggle("slash")} title={(skillsLabel ?? t("Навыки", "Skills")) + " (/)"} aria-label={skillsLabel ?? t("Навыки", "Skills")}><Icon name="lightning" /></button>{/if}
    {#if left}{@render left()}{/if}
    <span class="cp-sp"></span>
    {#if right}{@render right()}{/if}
    <button type="button" class="cp-send" class:ready={!!value.trim() || busy} onclick={send} aria-label={busy ? t("Остановить", "Stop") : t("Отправить", "Send")} title={busy ? t("Остановить", "Stop") : t("Отправить", "Send")}><Icon name={busy ? "stop" : sendIcon} /></button>
  </div>
  {#if rows.length}<div class="cp-rows"><AiRows {rows} sel={rsel} onrun={(r) => { value = ""; r.run(); }} /></div>{/if}
  {#if pop === "at"}
    <div class="cp-pop" role="listbox" aria-label={t("Вкладки", "Tabs")}>
      {#each extras as x (x.label)}<button type="button" class:hi={x.on} aria-pressed={x.on} onclick={() => { pop = ""; value = value.replace(/@[^\s@]*$/, ""); x.act(); ta?.focus(); }}><Icon name={x.icon} /><span>{x.label}</span>{#if x.on}<Icon name="check" />{/if}</button>{/each}
      <p>{t("Добавить в вопрос открытые вкладки", "Add open tabs to the question")}</p>
      {#if free.length > 1}<button type="button" class:hi={sel === 0} onclick={() => addTab(free.map((x) => x.id))}><Icon name="browsers" />{t(`Все вкладки (${free.length})`, `All tabs (${free.length})`)}</button>{/if}
      {#each free as x, i (x.id)}<button type="button" class:hi={sel === i + (free.length > 1 ? 1 : 0)} onclick={() => addTab([x.id])}><AiFavicon url={urlOf(x)} size={16} /><span>{base.title(x)}</span></button>{/each}
      {#if !free.length}
        {#each sim.bookmarks.slice(0, 4) as b (b.url)}<button type="button" onclick={() => { const back = sim.ti; sim.newTab(b.url); const id = sim.tab.id; sim.later(() => { sim.switchTab(back); addTab([id]); }, 900); }}><AiFavicon url={b.url} size={16} /><span>{t("Открыть и добавить: ", "Open and add: ")}{b.title}</span></button>{/each}
      {/if}
    </div>
  {:else if pop === "slash"}
    <div class="cp-pop" role="listbox" aria-label={skillsLabel ?? t("Навыки", "Skills")}>
      {#each found as s, i (s.id)}<button type="button" class:hi={sel === i} onclick={() => run(s)}><Icon name={s.icon ?? "lightning"} /><b>/{s.name}</b><span class="d">{s.text}</span></button>{/each}
      {#if !found.length}<p>{t("Такого нет", "Nothing by that name")}</p>{/if}
      {#if onnewskill}<button type="button" class="nw" onclick={() => { pop = ""; value = ""; onnewskill(); }}><Icon name="plus" />{t("Создать новый...", "Create a new one...")}</button>{/if}
    </div>
  {/if}
</div>

<style>
  .cp { position: relative; display: flex; flex-direction: column; padding: var(--cp-pad, 8px); border-radius: var(--cp-r, 16px); background: var(--cp-bg, var(--ai-pop, #fff)); color: var(--ai-ink, inherit); box-shadow: var(--cp-sh, 0 0 0 1px var(--ai-line, rgba(0, 0, 0, .12))); }
  .cp:focus-within { box-shadow: var(--cp-sh-f, var(--cp-sh, 0 0 0 1.5px var(--ai-acc, #2563eb))); }
  textarea { width: 100%; resize: none; border: 0; outline: 0; background: none; color: inherit; font: inherit; line-height: 1.45; padding: var(--cp-tp, 5px 7px); overflow-y: auto; }
  textarea::placeholder { color: var(--ai-muted, #777); opacity: 1; }
  .cp-ctx { display: flex; flex-wrap: wrap; gap: 5px; padding: 1px 2px 5px; }
  .cp-chip { display: inline-flex; align-items: center; gap: 6px; max-width: 210px; height: 26px; padding: 0 4px 0 7px; border-radius: 8px; background: var(--ai-chip, rgba(127, 127, 127, .14)); font-size: 12px; }
  .cp-chip em { font-style: normal; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .cp-chip button { width: 18px; height: 18px; display: grid; place-items: center; border: 0; border-radius: 5px; background: none; color: inherit; cursor: pointer; }
  .cp-chip button:hover { background: rgba(127, 127, 127, .25); }
  .cp-b { display: flex; align-items: center; gap: 2px; margin-top: 2px; }
  .cp-sp { flex: 1; }
  .cp-i { width: 30px; height: 30px; display: grid; place-items: center; border: 0; border-radius: 9px; background: none; color: var(--ai-muted, #777); font-size: 16px; cursor: pointer; flex: none; }
  .cp-i:hover, .cp-i.on { background: var(--ai-hov, rgba(127, 127, 127, .14)); color: var(--ai-ink, inherit); }
  .cp-send { width: var(--cp-s, 30px); height: var(--cp-s, 30px); display: grid; place-items: center; border: 0; border-radius: var(--cp-sr, 50%); background: var(--ai-chip, rgba(127, 127, 127, .2)); color: var(--ai-muted, #777); font-size: 15px; cursor: pointer; flex: none; margin-left: 4px; transition: background .15s; }
  .cp-send.ready { background: var(--ai-acc, #2563eb); color: var(--ai-acc-ink, #fff); }
  .inline { flex-direction: row; flex-wrap: wrap; align-items: center; }
  .inline .cp-b { display: contents; } .inline .cp-sp { display: none; }
  .inline .cp-ctx { width: 100%; order: -2; } .inline .cp-i { order: -1; } .inline textarea { flex: 1; width: auto; min-width: 90px; order: 0; } .inline .cp-send { order: 2; }
  .inline .cp-rows { width: 100%; order: 3; }
  .cp-rows { margin: 6px -2px -2px; padding-top: 6px; border-top: 1px solid var(--ai-line, rgba(0, 0, 0, .1)); }
  .cp-pop { position: absolute; z-index: 45; left: 0; right: 0; top: calc(100% + 6px); max-height: 290px; overflow: auto; padding: 6px; border-radius: 14px; background: var(--ai-pop, #fff); box-shadow: 0 0 0 1px var(--ai-line, rgba(0, 0, 0, .12)), 0 18px 46px -14px rgba(0, 0, 0, .45); text-align: left; }
  .up .cp-pop { top: auto; bottom: calc(100% + 6px); }
  .cp-pop p { margin: 4px 8px 6px; font-size: 12px; color: var(--ai-muted, #777); }
  .cp-pop button { width: 100%; display: flex; align-items: center; gap: 9px; min-height: 34px; padding: 0 9px; border: 0; border-radius: 9px; background: none; color: inherit; font: inherit; text-align: left; cursor: pointer; white-space: nowrap; overflow: hidden; }
  .cp-pop button:hover, .cp-pop button.hi { background: var(--ai-hov, rgba(127, 127, 127, .14)); }
  .cp-pop span { overflow: hidden; text-overflow: ellipsis; }
  .cp-pop .d { color: var(--ai-muted, #777); flex: 1; }
  .cp-pop .nw { color: var(--ai-acc, #2563eb); }
  @media (pointer: coarse) { .cp-i, .cp-send { width: 40px; height: 40px; } .cp-pop button { min-height: 44px; } textarea { font-size: 16px; } }
</style>
