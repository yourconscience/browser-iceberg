<!-- Zephium's new tab: the window opens onto the sky, with the name, the time, and the day's figures at the foot. -->
<script lang="ts">
  import type { Sim } from "$lib/sim.svelte";
  import Icon from "$lib/Icon.svelte";

  interface Task { id: number; text: string; done: boolean }
  interface Props { sim: Sim; blockedTotal: number; onask: () => void; ongo: (url: string) => void }
  let { sim, blockedTotal, onask, ongo }: Props = $props();
  const t = (ru: string, en: string) => sim.t(ru, en);
  let now = $state(new Date());
  // svelte-ignore state_referenced_locally
  const since = sim.getState<number>("since", Date.now());
  // svelte-ignore state_referenced_locally
  sim.setState("since", since);
  $effect(() => { const id = setInterval(() => (now = new Date()), 1000); return () => clearInterval(id); });
  const loc = $derived(sim.lang === "ru" ? "ru-RU" : "en-US");
  const focus = $derived.by(() => { const m = Math.floor((now.getTime() - since) / 60e3); return m < 60 ? `${m} ${t("мин", "min")}` : `${Math.floor(m / 60)} ${t("ч", "h")} ${m % 60} ${t("мин", "min")}`; });

  // svelte-ignore state_referenced_locally
  let tasks = $state<Task[]>(sim.getState("tasks", [{ id: 1, text: t("Прочитать статью об Arc", "Read the article on Arc"), done: false }]));
  $effect(() => sim.setState("tasks", $state.snapshot(tasks)));
  let open = $state(false);
  let text = $state("");
  const due = $derived(tasks.filter((x) => !x.done).length);
  function add() { if (text.trim()) { tasks = [...tasks, { id: Date.now(), text: text.trim(), done: false }]; text = ""; } }
</script>

<div class="zh" class:dark={sim.dark}>
  <svg class="sky" preserveAspectRatio="xMidYMid slice" viewBox="0 0 1200 760" aria-hidden="true">
    <defs>
      <linearGradient id="zh-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--s0)" /><stop offset=".55" stop-color="var(--s1)" /><stop offset="1" stop-color="var(--s2)" /></linearGradient>
      <linearGradient id="zh-fade" x1="0" y1="0" x2="0" y2="1"><stop offset=".05" stop-color="#000" /><stop offset=".5" stop-color="#777" /><stop offset=".9" stop-color="#fff" /></linearGradient>
      <mask id="zh-mask"><rect width="1200" height="760" fill="url(#zh-fade)" /></mask>
      <filter id="zh-clouds" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".0042 .0078" numOctaves="5" seed="11" /><feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  2.9 1.3 0 0 -1.55" /></filter>
    </defs>
    <rect width="1200" height="760" fill="url(#zh-sky)" />
    <g mask="url(#zh-mask)" opacity="var(--co)"><rect width="1200" height="760" filter="url(#zh-clouds)" /></g>
    <rect width="1200" height="760" fill="url(#zh-sky)" opacity=".12" />
  </svg>
  <button class="find" onclick={onask}><Icon name="magnifying-glass" /><span>{t("Поиск или адрес", "Search or enter an address")}</span></button>
  <div class="mid">
    <h1 aria-label="Zephium">ZEPHIUM</h1>
    <p>{now.toLocaleTimeString(loc, { hour: "numeric", minute: "2-digit" })}<i></i>{now.toLocaleDateString(loc, { weekday: "long", month: "long", day: "numeric" })}</p>
  </div>
  <div class="foot">
    <button onclick={() => ongo("news.ice/")}><Icon name="shield" />{t("Реклама и трекеры", "Ads & trackers blocked")} <b>{blockedTotal}</b></button>
    <span><Icon name="clock" />{t("В фокусе", "Focused")} <b>{focus}</b></span>
    <button onclick={() => (open = !open)} aria-expanded={open}><Icon name="list-checks" />{t("Задачи", "Due today")} <b>{due}</b></button>
  </div>
  {#if open}
    <div class="tasks" role="dialog" aria-label={t("Задачи", "Tasks")}>
      {#each tasks as x (x.id)}
        <label class:done={x.done}><input type="checkbox" bind:checked={x.done} /><span>{x.text}</span><button onclick={() => (tasks = tasks.filter((y) => y !== x))} aria-label={t("Удалить", "Delete")}><Icon name="x" /></button></label>
      {/each}
      <form onsubmit={(e) => { e.preventDefault(); add(); }}><Icon name="plus" /><input bind:value={text} placeholder={t("Новая задача", "New task")} aria-label={t("Новая задача", "New task")} /></form>
    </div>
  {/if}
</div>

<style>
  .zh { --s0: #1668d8; --s1: #5aa5ee; --s2: #e9f3fd; --co: .95; position: relative; flex: 1; min-height: 0; display: flex; flex-direction: column; align-items: center; overflow: hidden; color: #fff; }
  .zh.dark { --s0: #070d1e; --s1: #14264a; --s2: #2c3c5c; --co: .34; }
  .sky { position: absolute; inset: 0; width: 100%; height: 100%; }
  .find, .mid, .foot, .tasks { position: relative; }
  button { font: inherit; color: inherit; cursor: pointer; }
  .find { display: flex; align-items: center; gap: 9px; width: min(480px, calc(100% - 48px)); height: 40px; padding: 0 14px; border: 0; border-radius: 0 0 14px 14px; background: rgba(170, 208, 246, .62); color: #16324f; backdrop-filter: blur(12px); cursor: text; } .dark .find { background: rgba(60, 84, 130, .6); color: #dbe7fa; }
  .mid { margin: auto; padding-bottom: 6%; text-align: center; text-shadow: 0 1px 18px rgba(10, 50, 110, .35); }
  h1 { margin: 0; font: 300 clamp(30px, 5.4vw, 62px)/1 "Unbounded", system-ui, sans-serif; letter-spacing: .2em; padding-left: .2em; }
  .mid p { display: flex; align-items: center; justify-content: center; gap: 9px; margin: 12px 0 0; font-weight: 550; font-size: 14px; } .mid i { width: 3px; height: 3px; border-radius: 50%; background: currentColor; }
  .foot { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; padding: 0 12px 18px; color: #24405e; } .dark .foot { color: #dbe7fa; }
  .foot > * { display: inline-flex; align-items: center; gap: 6px; min-height: 30px; padding: 0 12px; border: 0; border-radius: 999px; background: rgba(255, 255, 255, .72); font-size: 12px; } .dark .foot > * { background: rgba(30, 44, 74, .8); }
  .tasks { position: absolute; bottom: 58px; width: min(320px, calc(100% - 24px)); padding: 6px; border-radius: 14px; background: rgba(255, 255, 255, .96); color: #1d2b3a; box-shadow: 0 20px 50px -16px rgba(10, 40, 90, .5); } .dark .tasks { background: #1e2a44; color: #e6eefb; }
  .tasks label, .tasks form { display: flex; align-items: center; gap: 9px; min-height: 38px; padding: 0 6px 0 10px; border-radius: 9px; } .tasks label:hover { background: rgba(127, 127, 127, .12); } .tasks label span { flex: 1; } .done span { text-decoration: line-through; opacity: .5; }
  .tasks button { width: 28px; height: 28px; display: grid; place-items: center; border: 0; border-radius: 7px; background: none; opacity: .5; } .tasks input[type="checkbox"] { width: 16px; height: 16px; accent-color: #2f7fe0; }
  .tasks form input { flex: 1; min-width: 0; border: 0; outline: 0; background: none; font: inherit; color: inherit; }
  @media (pointer: coarse) { .foot > * { min-height: 40px; } .tasks form input { font-size: 16px; } .find { height: 46px; } }
</style>
