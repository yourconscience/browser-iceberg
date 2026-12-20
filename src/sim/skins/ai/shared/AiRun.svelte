<!-- One agent run in a chat: the goal, each step as it happens, then the result read off the pages. -->
<script lang="ts">
  import type { Run } from "./agent.svelte";
  import type { Cite } from "./brain";
  import Icon from "$lib/Icon.svelte";
  import { tr } from "$lib/prefs.svelte";
  import AiAnswer from "./AiAnswer.svelte";

  interface Props { run: Run; onstop?: () => void; oncite: (c: Cite) => void; onlink: (href: string) => void; label?: string }
  let { run, onstop, oncite, onlink, label }: Props = $props();
  let fold = $state(false);
  $effect(() => { if (run.state !== "run" && run.steps.length > 4) fold = true; });
</script>

<div class="air" data-state={run.state}>
  <div class="air-h">
    <span class="air-dot">{#if run.state === "run"}<span class="spin"></span>{:else if run.state === "ok"}<Icon name="check" />{:else}<Icon name={run.state === "stop" ? "stop" : "x"} />{/if}</span>
    <span class="air-t">{label ?? (run.state === "run" ? tr("Работаю над задачей", "Working on it") : run.state === "ok" ? tr("Готово", "Done") : run.state === "stop" ? tr("Остановлено", "Stopped") : tr("Не получилось", "Could not finish"))} · {run.steps.length} {tr("шаг.", run.steps.length === 1 ? "step" : "steps")}</span>
    {#if run.state === "run" && onstop}<button class="air-stop" onclick={onstop}><Icon name="stop" />{tr("Стоп", "Stop")}</button>{/if}
    {#if run.state !== "run" && run.steps.length > 4}<button class="air-fold" onclick={() => (fold = !fold)} aria-expanded={!fold}><Icon name={fold ? "caret-down" : "caret-up"} /></button>{/if}
  </div>
  {#if !fold}
    <ol class="air-steps">
      {#each run.steps as s, i (i)}
        <li data-s={s.s}><span class="m">{#if s.s === "run"}<span class="spin"></span>{:else if s.s === "ok"}<Icon name="check" />{:else}<Icon name="x" />{/if}</span>{s.t}</li>
      {/each}
    </ol>
  {/if}
  {#if run.result}<p class="air-res">{run.result}</p>{/if}
  {#if run.answer}<AiAnswer a={run.answer} {oncite} {onlink} sources={false} />{/if}
</div>

<style>
  .air { border: 1px solid var(--ai-line, rgba(127, 127, 127, .25)); border-radius: 12px; padding: 10px 12px; background: var(--ai-card, transparent); }
  .air-h { display: flex; align-items: center; gap: 8px; font-weight: 600; font-size: .92em; }
  .air-t { flex: 1; min-width: 0; }
  .air-dot { width: 20px; height: 20px; display: grid; place-items: center; border-radius: 50%; background: var(--ai-acc, #2563eb); color: #fff; font-size: 12px; flex: none; }
  .air[data-state="fail"] .air-dot, .air[data-state="stop"] .air-dot { background: #9a9a9a; }
  .air-stop { display: inline-flex; align-items: center; gap: 4px; padding: 4px 10px; border: 0; border-radius: 999px; background: var(--ai-acc, #2563eb); color: #fff; font: inherit; font-size: .85em; cursor: pointer; }
  .air-fold { border: 0; background: none; color: inherit; cursor: pointer; padding: 4px; }
  .air-steps { list-style: none; margin: 8px 0 0; padding: 0; display: grid; gap: 3px; font-size: .88em; }
  .air-steps li { display: flex; gap: 8px; align-items: flex-start; color: var(--ai-muted, #777); }
  .air-steps li[data-s="run"] { color: var(--ai-ink, inherit); font-weight: 550; }
  .air-steps li[data-s="fail"] { color: #c2410c; }
  .air-steps .m { width: 14px; flex: none; display: grid; place-items: center; padding-top: 3px; }
  .air-res { white-space: pre-wrap; margin: 10px 0 6px; line-height: 1.5; }
  .spin { width: 11px; height: 11px; border-radius: 50%; border: 2px solid currentColor; border-right-color: transparent; animation: air-spin .7s linear infinite; display: inline-block; }
  @keyframes air-spin { to { transform: rotate(1turn); } }
  @media (prefers-reduced-motion: reduce) { .spin { animation: none; } }
</style>
