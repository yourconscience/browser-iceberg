<!-- Agent Activity: a live card for every tab the agents are using, with the agent's cursor on it. -->
<script lang="ts">
  import Icon from "$lib/Icon.svelte";
  import LanePreview from "../crew/LanePreview.svelte";
  import type { Lane } from "../crew/crew.svelte";
  interface Props { lanes: Lane[]; t: (ru: string, en: string) => string; onshow: (l: Lane) => void; onclose: () => void; onnew: () => void }
  let { lanes, t, onshow, onclose, onnew }: Props = $props();
  const S = 0.34;
  const list = $derived([...lanes].sort((a, b) => Number(b.busy) - Number(a.busy) || b.id - a.id));
  const st = (l: Lane) => l.state === "run" ? l.agent.cur.say || t("Работает", "Working") : l.state === "need" || l.state === "you" ? l.need || t("Нужны вы", "Needs you") : l.state === "ask" ? t("Ждёт одобрения", "Waiting for approval") : l.state === "done" ? t("Готово", "Done") : l.state === "stop" ? t("Остановлено", "Stopped") : t("Не получилось", "Failed");
</script>

<div class="act">
  <header><h1>{t("Активность агентов", "Agent Activity")}</h1><span>{t(`Задач в работе: ${lanes.filter((l) => l.busy).length}`, `${lanes.filter((l) => l.busy).length} running`)}</span><button onclick={onclose} aria-label={t("Закрыть", "Close")}><Icon name="arrows-in" />{t("Свернуть", "Collapse")}</button></header>
  {#if list.length}
    <div class="grid">
      {#each list as l (l.id)}
        <button class="card" data-state={l.state} onclick={() => onshow(l)}>
          <div class="pv"><LanePreview sim={l.sim} scale={S} />{#if l.busy && l.agent.cur.on}<i class="cur" style:left="{l.agent.cur.x * S}px" style:top="{l.agent.cur.y * S}px"></i>{/if}</div>
          <div class="cap"><b>{l.name}</b><small><span class="dot"></span>{st(l)}</small><small class="u">{l.title}</small></div>
        </button>
      {/each}
    </div>
  {:else}
    <div class="none"><p>{t("Агенты сейчас ничего не делают. Дайте Aside задачу, и её вкладки появятся здесь.", "No agent is working right now. Give Aside a task and its tabs show up here.")}</p><button onclick={onnew}><Icon name="note-pencil" />{t("Новая задача", "New task")}</button></div>
  {/if}
</div>

<style>
  .act { height: 100%; overflow: auto; background: var(--ai-card); color: var(--ai-ink); padding: 18px 22px 30px; }
  header { display: flex; align-items: center; gap: 12px; margin-bottom: 16px; } h1 { margin: 0; font-size: 18px; } header span { flex: 1; color: var(--ai-muted); }
  header button, .none button { display: inline-flex; align-items: center; gap: 6px; min-height: 32px; padding: 0 11px; border: 0; border-radius: 9px; background: var(--ai-pop); box-shadow: 0 0 0 1px var(--ai-line); color: inherit; font: inherit; cursor: pointer; }
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 16px; }
  .card { display: flex; flex-direction: column; padding: 0; border: 0; border-radius: 14px; overflow: hidden; background: var(--ai-pop); box-shadow: 0 0 0 1px var(--ai-line), 0 12px 30px -20px rgba(0, 0, 0, .5); color: inherit; font: inherit; text-align: left; cursor: pointer; animation: rise .3s ease-out; }
  .card[data-state="run"] { box-shadow: 0 0 0 2px var(--ai-acc), 0 12px 30px -20px rgba(0, 0, 0, .5); } .card[data-state="need"], .card[data-state="ask"] { box-shadow: 0 0 0 2px #e5a50a; }
  .pv { position: relative; } .pv :global(.lp) { height: 190px; }
  .cur { position: absolute; width: 12px; height: 12px; margin: -6px 0 0 -6px; border-radius: 50%; background: var(--ai-acc); box-shadow: 0 0 0 3px color-mix(in srgb, var(--ai-acc) 30%, transparent); transition: left .6s, top .6s; }
  .cap { display: grid; gap: 2px; padding: 10px 12px 12px; border-top: 1px solid var(--ai-line); } .cap b { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .cap small { display: flex; align-items: center; gap: 6px; color: var(--ai-muted); overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
  .dot { width: 7px; height: 7px; flex: none; border-radius: 50%; background: #9ca3af; } [data-state="run"] .dot { background: var(--ai-acc); } [data-state="need"] .dot, [data-state="ask"] .dot { background: #e5a50a; } [data-state="done"] .dot { background: #22a06b; }
  .u { opacity: .8; }
  .none { display: grid; justify-items: start; gap: 10px; color: var(--ai-muted); }
  @keyframes rise { from { opacity: 0; transform: translateY(8px) scale(.98); } }
  @media (prefers-reduced-motion: reduce) { .card { animation: none; } .cur { transition: none; } }
  @media (pointer: coarse) { header button, .none button { min-height: 42px; } }
</style>
