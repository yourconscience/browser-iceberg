<!--
  The address bar being edited: a full-screen layer with the field (on top or at the bottom, where
  the browser keeps it) and live suggestions from history, bookmarks and the .ice web.
-->
<script lang="ts">
  import type { Snippet } from "svelte";
  import Icon from "$lib/Icon.svelte";
  import { suggest } from "$sim/skins/distinct/kit";
  import type { Mob } from "./mob.svelte";
  import Fav from "./Fav.svelte";

  interface Props {
    m: Mob<any>;
    placeholder: string;
    bottom?: boolean;
    /** Show the current page with copy, share and edit above the suggestions. */
    current?: boolean;
    lead?: Snippet;
    trail?: Snippet;
    /** Shown while the field is empty, instead of most visited sites. */
    blank?: Snippet;
    /** Text typed as a command (Alice, Copilot): return true when it was used. */
    command?: (q: string) => boolean;
    /** Field starts with the address instead of empty. */
    keep?: boolean;
    class?: string;
  }
  let { m, placeholder, bottom = false, current = true, lead, trail, blank, command, keep = false, class: cls = "" }: Props = $props();
  // svelte-ignore state_referenced_locally
  let q = $state(m.edit || (keep ? m.addr() : ""));
  let input: HTMLInputElement;
  $effect(() => { input?.focus(); input?.select(); });
  const list = $derived(suggest(m.ui, q, m.scheme, {}));
  const ICON = { go: "globe", search: "magnifying-glass", history: "clock-counter-clockwise", bookmark: "star", page: "globe", internal: "gear-six" } as const;

  function go(url: string) { m.edit = null; m.clear(); m.sim.go(url); }
  function submit(e: Event) {
    e.preventDefault();
    const s = q.trim();
    if (!s) { m.edit = null; return; }
    if (command?.(s)) return;
    go(s);
  }
</script>

<div class="oe {cls}" class:bottom role="dialog" aria-label={m.t("Адресная строка", "Address bar")}>
  <form class="of" onsubmit={submit}>
    <button type="button" class="ib" onclick={() => (m.edit = null)} aria-label={m.t("Назад", "Back")}><Icon name="arrow-left" /></button>
    <div class="fi">
      {@render lead?.()}
      <input bind:this={input} bind:value={q} {placeholder} aria-label={placeholder} autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="go" />
      {#if q}<button type="button" class="ib sm" onclick={() => { q = ""; input.focus(); }} aria-label={m.t("Очистить", "Clear")}><Icon name="x" /></button>
      {:else}{@render trail?.()}{/if}
    </div>
  </form>
  <div class="ol">
    {#if current && m.page && !q}
      <div class="row cur">
        <Fav {m} url={m.url} size={26} />
        <span class="rt"><span class="one">{m.title()}</span><small class="one">{m.addr()}</small></span>
        <button class="ib sm" onclick={() => { m.edit = null; m.show("share"); }} aria-label={m.t("Поделиться", "Share")}><Icon name="share-network" /></button>
        <button class="ib sm" onclick={() => m.copy(m.link())} aria-label={m.t("Копировать адрес", "Copy address")}><Icon name="copy" /></button>
        <button class="ib sm" onclick={() => { q = m.addr(); input.focus(); }} aria-label={m.t("Изменить адрес", "Edit address")}><Icon name="pencil-simple" /></button>
      </div>
    {/if}
    {#if !q}
      {#if blank}{@render blank()}
      {:else}
        {#each [...m.sim.visits].reverse().filter((v) => v.url !== m.url).slice(0, 4) as v (v.url)}
          <button class="row" onclick={() => go(v.url)}><span class="ri"><Icon name="clock-counter-clockwise" /></span><span class="rt"><span class="one">{v.title}</span><small class="one">{m.addr(v.url)}</small></span></button>
        {/each}
        {#each m.top(6) as s (s.url)}
          <button class="row" onclick={() => go(s.url)}><Fav {m} url={s.url} size={24} /><span class="rt"><span class="one">{s.title}</span><small class="one">{m.addr(s.url)}</small></span></button>
        {/each}
      {/if}
    {:else}
      {#each list as s (s.kind + s.url)}
        <div class="row">
          <button class="bare" onclick={() => go(s.url)}>
            <span class="ri">{#if m.fav(s.url) && s.kind !== "search"}<Fav {m} url={s.url} size={24} />{:else}<Icon name={ICON[s.kind]} />{/if}</span>
            <span class="rt"><span class="one">{s.text}</span>{#if s.sub}<small class="one">{s.sub}</small>{/if}</span>
          </button>
          <button class="ib sm up" onclick={() => { q = s.kind === "search" ? s.text : m.addr(s.url); input.focus(); }} aria-label={m.t("Вставить в строку", "Put in the address bar")}><Icon name="arrow-up" /></button>
        </div>
      {/each}
    {/if}
  </div>
</div>

<style>
  .oe { position: absolute; inset: 0; z-index: 55; display: flex; flex-direction: column; background: var(--a-view, var(--a-bg)); padding-top: var(--sb); animation: an-fade .14s; }
  .oe.bottom { flex-direction: column-reverse; padding-bottom: var(--nb); }
  .of { flex: none; display: flex; align-items: center; gap: 2px; padding: 8px 12px 8px 4px; }
  .fi { flex: 1; min-width: 0; display: flex; align-items: center; min-height: 50px; padding: 0 4px 0 18px; border-radius: var(--a-om-r, 25px); background: var(--a-field, var(--a-surf2)); }
  .fi input { flex: 1; min-width: 0; height: 48px; border: 0; outline: 0; background: transparent; font-size: 16px; caret-color: var(--a-acc); }
  .fi input::placeholder { color: var(--a-mut); }
  .ol { flex: 1; min-height: 0; overflow: auto; padding: 4px 0 20px; }
  .bottom .ol { display: flex; flex-direction: column-reverse; justify-content: flex-start; }
  .sm { width: 42px; height: 42px; font-size: 19px; color: var(--a-mut); }
  .up { transform: rotate(-45deg); }
  .cur { background: var(--a-surf); border-radius: 16px; margin: 2px 10px 8px; width: auto; padding: 8px 6px 8px 14px; gap: 10px; }
  .cur .ib { width: 40px; margin: 0 -2px; }
</style>
