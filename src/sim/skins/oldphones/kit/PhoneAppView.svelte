<!--
  Messages, contacts, calls and the calendar of the phone, themed with --a-* variables by the device.
-->
<script lang="ts">
  import type { PhoneApps } from "./apps.svelte";
  import { reveal } from "./menu.svelte";
  import Icon from "$lib/Icon.svelte";
  interface Props { apps: PhoneApps; soft?: boolean; head?: boolean }
  let { apps, soft = true, head = true }: Props = $props();
  const t = (ru: string, en: string) => apps.sim.t(ru, en);
  const week = $derived(apps.sim.lang === "ru" ? ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"] : ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"]);
</script>

{#if apps.app}
  <div class="av">
    {#if head && apps.app !== "call"}<div class="av-h">{apps.title}</div>{/if}
    <div class="av-b" data-scroll>
      {#if apps.app === "messages" && apps.msg}
        {@const m = apps.messages[apps.sel]}
        <div class="av-m"><small>{m.at}</small><p>{m.text}</p><button type="button" class="av-l" tabindex="-1" onclick={() => apps.link(m.url)}>http://{m.url.replace(/\/$/, "")}</button></div>
      {:else if apps.app === "messages"}
        {#each apps.messages as m, i (i)}
          <button type="button" class="av-r" class:sel={i === apps.sel} class:new={!apps.read.includes(i)} tabindex="-1" onclick={() => apps.ok(i)} {@attach reveal(i === apps.sel)}>
            <Icon name="envelope-simple" size="1.3em" /><span><b>{m.from}</b><small>{m.text}</small></span><i>{m.at}</i>
          </button>
        {/each}
      {:else if apps.app === "contacts"}
        {#each apps.contacts as c, i (c.num)}
          <button type="button" class="av-r" class:sel={i === apps.sel} tabindex="-1" onclick={() => { apps.sel = i; apps.ok(i); }} {@attach reveal(i === apps.sel)}>
            <Icon name="user" size="1.3em" /><span><b>{c.name}</b></span><i>{c.num}</i>
          </button>
        {/each}
      {:else if apps.app === "calendar"}
        <div class="av-cm"><button type="button" tabindex="-1" aria-label={t("Раньше", "Earlier")} onclick={() => apps.moveDay(-7)}>&lt;</button><b>{apps.monthName}</b><button type="button" tabindex="-1" aria-label={t("Позже", "Later")} onclick={() => apps.moveDay(7)}>&gt;</button></div>
        <div class="av-c">
          {#each week as w (w)}<i>{w}</i>{/each}
          {#each apps.days as d, i (i)}{#if d}<button type="button" tabindex="-1" class:sel={d === apps.day} onclick={() => (apps.day = d)}>{d}</button>{:else}<span></span>{/if}{/each}
        </div>
      {:else}
        <div class="av-call"><span class="av-p"><Icon name="user-circle" size="100%" /></span><b>{apps.callee}</b><span>{apps.callText}</span></div>
      {/if}
    </div>
    {#if soft}
      <div class="av-s"><button type="button" tabindex="-1" onclick={() => apps.ok()} disabled={!apps.left}>{apps.left}</button><button type="button" tabindex="-1" onclick={() => apps.back()}>{apps.right}</button></div>
    {/if}
  </div>
{/if}

<style>
  .av { position: absolute; inset: 0; z-index: 5; display: flex; flex-direction: column; background: var(--a-bg, #fff); color: var(--a-ink, #000); font: var(--a-font, 13px/1.25 sans-serif); }
  .av-h { flex: none; padding: var(--a-h-pad, 4px 8px); font-weight: 700; background: var(--a-h, #2a5c9a); color: var(--a-h-ink, #fff); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .av-b { flex: 1; min-height: 0; overflow-y: auto; scrollbar-width: none; }
  .av-r { display: flex; align-items: center; gap: 8px; width: 100%; min-height: var(--a-row, 38px); padding: 3px 8px; border: 0; border-bottom: 1px solid var(--a-line, rgba(0, 0, 0, .12)); background: transparent; text-align: left; }
  .av-r span { flex: 1; min-width: 0; display: grid; }
  .av-r b, .av-r small { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .av-r b { font-weight: 400; } .av-r.new b { font-weight: 700; }
  .av-r small { opacity: .75; font-size: .9em; }
  .av-r i { font-style: normal; opacity: .75; font-size: .9em; }
  .av-r.sel, .av-c .sel { background: var(--a-sel, #2f7fe0); color: var(--a-sel-ink, #fff); }
  .av-m { padding: 8px; } .av-m p { margin: 6px 0 10px; }
  .av-l { border: 0; padding: 2px 3px; background: var(--a-sel, #2f7fe0); color: var(--a-sel-ink, #fff); text-decoration: underline; }
  .av-cm { display: flex; align-items: center; justify-content: space-between; padding: 4px 6px; text-transform: capitalize; }
  .av-cm button { border: 0; background: transparent; min-width: 26px; min-height: 22px; }
  .av-c { display: grid; grid-template-columns: repeat(7, 1fr); gap: 1px; padding: 0 5px; text-align: center; }
  .av-c i { font-style: normal; opacity: .65; font-size: .88em; }
  .av-c button { border: 0; padding: 0; background: transparent; min-height: var(--a-day, 26px); }
  .av-call { height: 100%; min-height: 100px; display: grid; place-content: center; justify-items: center; gap: 6px; text-align: center; }
  .av-call b { font-size: 1.25em; } .av-p { width: 54px; height: 54px; opacity: .85; }
  .av-s { flex: none; display: flex; justify-content: space-between; min-height: var(--a-s-h, 20px); background: var(--a-s, #1b1b1b); color: var(--a-s-ink, #fff); }
  .av-s button { border: 0; background: transparent; padding: 0 8px; min-width: 40%; text-align: left; } .av-s button + button { text-align: right; } .av-s button:disabled { color: inherit; }
</style>
