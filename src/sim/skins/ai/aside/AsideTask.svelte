<!--
  One Aside task as a page: what you asked, every step the agent took in its own tab, the cards
  where it needs you, the result, and a box to steer it or give the next job in the same task.
-->
<script lang="ts">
  import Icon from "$lib/Icon.svelte";
  import AiRun from "../shared/AiRun.svelte";
  import type { Cite } from "../shared/brain";
  import AsideAsk from "./AsideAsk.svelte";
  import LanePreview from "../crew/LanePreview.svelte";
  import type { Lane } from "../crew/crew.svelte";

  interface Props {
    lane: Lane | undefined;
    t: (ru: string, en: string) => string;
    verify: (what: string) => Promise<boolean>;
    askFirst: boolean;
    queued: string;
    onshow: (l: Lane) => void;
    onfollow: (l: Lane, goal: string) => void;
    onarchive: (l: Lane) => void;
    onaskfirst: () => void;
    oncite: (c: Cite) => void;
    onlink: (href: string) => void;
    onnew: () => void;
  }
  let { lane, t, verify, askFirst, queued, onshow, onfollow, onarchive, onaskfirst, oncite, onlink, onnew }: Props = $props();
  let text = $state("");
  let sc = $state<HTMLElement>();
  $effect(() => { lane?.frames.length; lane?.state; const s = sc; if (s) queueMicrotask(() => (s.scrollTop = s.scrollHeight)); });
  function send() { const v = text.trim(); if (!v || !lane) return; text = ""; onfollow(lane, v); }
</script>

{#if lane}
  <div class="tk">
    <header>
      <div class="ti"><b>{lane.name}</b><small>{lane.busy ? t(`Работает ${lane.secs} с`, `Working for ${lane.secs}s`) : lane.state === "done" ? t(`Готово за ${lane.secs} с`, `Done in ${lane.secs}s`) : lane.state === "stop" ? t("Остановлено", "Stopped") : t("Не получилось", "Failed")} · {lane.sim.tabs.length} {t("вкл.", lane.sim.tabs.length === 1 ? "agent tab" : "agent tabs")}</small></div>
      <button class="hb" onclick={() => onshow(lane)}><Icon name="browsers" />{t("Вкладка агента", "Agent tab")}</button>
      {#if lane.busy}<button class="hb" onclick={() => lane.stop()}><Icon name="stop" />{t("Стоп", "Stop")}</button>{/if}
      <button class="hb ic" onclick={() => onarchive(lane)} disabled={lane.busy} aria-label={t("В архив", "Archive")} title={t("В архив", "Archive")}><Icon name="archive" /></button>
    </header>
    <div class="sc" bind:this={sc}>
      <div class="col">
        {#each lane.goals as g, i (i)}
          <div class="me">{g}</div>
          {#if lane.runs[i]}<AiRun run={lane.runs[i]} onstop={() => lane.stop()} {oncite} {onlink} />{/if}
        {/each}
        {#if lane.busy}
          <AsideAsk {lane} {t} {verify} onshow={() => onshow(lane)} />
          <button class="live" onclick={() => onshow(lane)} aria-label={t("Открыть вкладку агента", "Open the agent tab")}><LanePreview sim={lane.sim} scale={0.4} /><span><Icon name="eye" />{lane.title}</span></button>
        {/if}
        {#if queued}<p class="q"><Icon name="clock" />{t("В очереди после этой задачи:", "Queued after this run:")} {queued}</p>{/if}
      </div>
    </div>
    <form class="cp" onsubmit={(e) => { e.preventDefault(); send(); }}>
      <textarea bind:value={text} rows="1" placeholder={lane.busy ? t("Добавить указание: выполнится после текущего шага", "Steer: runs after the current task") : t("Следующая задача в этой же задаче", "What next? It continues in this task")} aria-label={t("Сообщение задаче", "Message to the task")} onkeydown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }}></textarea>
      <div class="cr"><button type="button" class="chip" class:on={askFirst} aria-pressed={askFirst} onclick={onaskfirst}><Icon name={askFirst ? "shield-check" : "shield"} />{askFirst ? t("Сначала спросить", "Ask first") : t("Без подтверждения", "Skip confirmation")}</button><span></span>
        {#if lane.busy}<button type="button" class="go stop" onclick={() => lane.stop()} aria-label={t("Остановить", "Stop")}><Icon name="stop" /></button>{/if}
        <button type="submit" class="go" aria-label={t("Отправить", "Send")}><Icon name="arrow-up" /></button></div>
    </form>
  </div>
{:else}
  <div class="gone"><p>{t("Эта задача в архиве.", "This task was archived.")}</p><button class="hb" onclick={onnew}><Icon name="note-pencil" />{t("Новая задача", "New task")}</button></div>
{/if}

<style>
  .tk { height: 100%; display: flex; flex-direction: column; background: var(--ai-page); color: var(--ai-ink); }
  header { flex: none; display: flex; align-items: center; gap: 6px; min-height: 52px; padding: 6px 16px; border-bottom: 1px solid var(--ai-line); }
  .ti { flex: 1; min-width: 0; display: grid; } .ti b { font-size: 15px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .ti small { color: var(--ai-muted); }
  .hb { display: inline-flex; align-items: center; gap: 6px; min-height: 32px; padding: 0 11px; border: 0; border-radius: 9px; background: var(--ai-chip); color: inherit; font: inherit; cursor: pointer; } .hb:disabled { opacity: .4; cursor: default; } .ic { width: 32px; padding: 0; justify-content: center; }
  .sc { flex: 1; min-height: 0; overflow: auto; user-select: text; -webkit-user-select: text; }
  .col { max-width: 720px; margin: 0 auto; padding: 22px 20px 30px; display: grid; gap: 12px; }
  .me { justify-self: end; max-width: 80%; padding: 9px 14px; border-radius: 16px 16px 4px 16px; background: var(--ai-chip); white-space: pre-wrap; }
  .live { position: relative; display: block; padding: 0; border: 0; border-radius: 12px; overflow: hidden; box-shadow: 0 0 0 1px var(--ai-line); background: none; cursor: pointer; } .live :global(.lp) { height: 170px; }
  .live span { position: absolute; left: 8px; bottom: 8px; display: inline-flex; align-items: center; gap: 6px; max-width: calc(100% - 16px); padding: 4px 9px; border-radius: 8px; background: rgba(20, 20, 22, .78); color: #fff; font-size: 12px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .q { display: flex; gap: 7px; align-items: center; margin: 0; color: var(--ai-muted); }
  .cp { flex: none; width: min(720px, calc(100% - 24px)); margin: 0 auto 14px; padding: 8px 8px 6px 14px; border-radius: 16px; background: var(--ai-pop); box-shadow: 0 0 0 1px var(--ai-line), 0 10px 28px -18px rgba(0, 0, 0, .4); }
  textarea { width: 100%; resize: none; border: 0; outline: 0; background: none; color: inherit; font: inherit; font-size: 15px; padding: 6px 0; }
  .cr { display: flex; align-items: center; gap: 6px; } .cr span { flex: 1; }
  .chip { display: inline-flex; align-items: center; gap: 6px; min-height: 30px; padding: 0 10px; border: 0; border-radius: 999px; background: var(--ai-chip); color: var(--ai-ink); font: inherit; font-size: 12.5px; cursor: pointer; } .chip.on { background: color-mix(in srgb, var(--ai-acc) 16%, transparent); color: var(--ai-acc); }
  .go { width: 34px; height: 34px; display: grid; place-items: center; border: 0; border-radius: 50%; background: var(--ai-acc); color: #fff; cursor: pointer; } .go.stop { background: var(--ai-ink); color: var(--ai-page); }
  .gone { height: 100%; display: grid; place-content: center; justify-items: center; gap: 10px; color: var(--ai-muted); background: var(--ai-page); }
  @media (pointer: coarse) { .hb, .chip { min-height: 42px; } .ic { width: 42px; } .go { width: 42px; height: 42px; } textarea { font-size: 16px; } }
</style>
