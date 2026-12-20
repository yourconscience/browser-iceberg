<!-- ChatZilla: an IRC client with one small network. icebot answers from the site's own catalogue. -->
<script lang="ts">
  import { tick } from "svelte";
  import type { Suite, SWin } from "../sm.svelte";
  import SmWin from "./SmWin.svelte";
  import SmText from "./SmText.svelte";
  let { suite, w }: { suite: Suite; w: SWin } = $props();
  const T = (ru: string, en: string) => suite.gk.t(ru, en);
  let text = $state(""), box = $state<HTMLDivElement>(), seen = $state<Record<string, number>>({});
  const r = $derived(suite.rooms[suite.room]);
  $effect(() => { if (!r) return; const n = r.lines.length; seen[r.name] = n; tick().then(() => box && (box.scrollTop = box.scrollHeight)); });
  function send(e: SubmitEvent) { e.preventDefault(); suite.say(text); text = ""; }
</script>

<SmWin {suite} {w} title="ChatZilla! - {r?.name ?? ''}" status={T(`Вы: ${suite.nick}`, `You are ${suite.nick}`)}>
  {#if r}
    <div class="row hd"><b>{r.name}</b><span>{r.topic}</span></div>
    <div class="pn">
      {#if r.users.length}<div class="lst us" aria-label={T("В канале", "In this channel")}>{#each r.users as u (u)}<button class="it" title={T("Обратиться", "Mention")} onclick={() => (text = u.replace("@", "") + ", " + text)}><span>{u}</span></button>{/each}</div>{/if}
      <div class="lst ln" bind:this={box} role="log">{#each r.lines as l, i (i)}<p class={l.kind}><b>{l.kind === "act" ? "* " + l.who : l.who ? `<${l.who}>` : "==="}</b>{" "}<SmText {suite} text={l.text} /></p>{/each}</div>
    </div>
    <div class="row tabs" role="tablist">{#each suite.rooms as x, i (x.name)}<button role="tab" aria-selected={i === suite.room} class:on={i === suite.room} class:new={i !== suite.room && x.lines.length > (seen[x.name] ?? 0)} onclick={() => (suite.room = i)}>{x.name}</button>{/each}{#if suite.room > 0}<button class="x" onclick={() => suite.part(suite.room)} title={T("Выйти из канала", "Leave channel")} aria-label={T("Выйти из канала", "Leave channel")}>×</button>{/if}</div>
    <form class="row in" onsubmit={send}><label for="sm-irc">{suite.nick}</label><input id="sm-irc" class="tf" bind:value={text} autocomplete="off" spellcheck="false" placeholder={r.name === "#iceberg" ? T("Напишите название браузера", "Type the name of a browser") : "/join #iceberg"} /><button class="pb">{T("Сказать", "Say")}</button></form>
  {/if}
</SmWin>

<style>
  .hd { gap: 10px; padding: 5px 10px; background: var(--sm-st); } .hd span { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .pn { flex: 1; min-height: 0; display: flex; background: var(--sm-st); gap: 4px; } .us { width: 112px; flex: none; border-width: 0 1px 0 0; padding-top: 3px; } .ln { flex: 1; border-width: 0 0 0 1px; padding: 6px 10px; user-select: text; -webkit-user-select: text; font: 13px/1.5 "JetBrains Mono", Consolas, monospace; } .ln p { margin: 0; overflow-wrap: anywhere; } .ln b { color: #2a5db0; } .ln .me b { color: #a3331f; } .ln .info { color: #5f6a78; } .ln .info b { color: #5c9a3a; } .ln .act { font-style: italic; }
  .tabs { background: var(--sm-st); border-top: 1px solid var(--sm-line); } .tabs button { padding: 3px 14px; border: 0; border-right: 1px solid var(--sm-line); background: transparent; } .tabs .on { background: #fff; font-weight: 700; } .tabs .new { color: #c22; } .tabs .x { margin-left: auto; padding: 0 12px; border: 0; } .in { align-items: center; gap: 8px; padding: 5px 8px; border: 0; } .in input { flex: 1; }
  :global(.sm.compact) .us { display: none; } :global(.sm.compact) .tabs button { min-height: 40px; }
</style>
