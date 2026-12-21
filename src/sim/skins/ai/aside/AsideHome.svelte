<!--
  Aside's new tab: the mark, one box that searches or asks (Search | Ask), and under it the tasks,
  running ones with their latest steps, and the routines. Before the first task: example tasks.
-->
<script lang="ts" module>
  export interface Routine { id: string; name: string; goal: string; when: string; on: boolean }
</script>

<script lang="ts">
  import Icon from "$lib/Icon.svelte";
  import { mark } from "$lib/icons.js";
  import type { Browser } from "$lib/catalog";
  import { ago } from "../shared/util";
  import LanePreview from "../crew/LanePreview.svelte";
  import type { Lane } from "../crew/crew.svelte";

  interface Props {
    b: Browser;
    t: (ru: string, en: string) => string;
    lang: "ru" | "en";
    lanes: Lane[];
    routines: Routine[];
    mode: "search" | "ask";
    askFirst: boolean;
    think: string;
    onsearch: (q: string) => void;
    onstart: (goal: string) => void;
    onopen: (l: Lane) => void;
    onall: () => void;
    onroutine: (r: Routine) => void;
    onnewroutine: () => void;
    ondelroutine: (r: Routine) => void;
    onthink: (e: MouseEvent) => void;
    focus?: boolean;
  }
  let { b, t, lang, lanes, routines = $bindable(), mode = $bindable(), askFirst = $bindable(), think, onsearch, onstart, onopen, onall, onroutine, onnewroutine, ondelroutine, onthink, focus = false }: Props = $props();
  let q = $state(""), tab = $state<"tasks" | "routines">("tasks");
  let box = $state<HTMLTextAreaElement>();
  $effect(() => { if (focus) box?.focus({ preventScroll: true }); });
  const examples = $derived([
    t("Распишись в гостевой книге Пингвина", "Sign Penguin's guestbook"),
    t("Купи плюшевого Пингвина на market.ice", "Buy the Penguin plush on market.ice"),
    t("Что писали в новостях в 1995 году?", "What was in the news in 1995?"),
  ]);
  const shown = $derived([...lanes].reverse().slice(0, 3));
  function send() {
    const v = q.trim();
    if (!v) { box?.focus(); return; }
    q = "";
    if (mode === "ask") onstart(v); else onsearch(v);
  }
  const status = (l: Lane) => l.state === "run" ? t(`Работает ${l.secs} с`, `Working for ${l.secs}s`) : l.state === "need" || l.state === "you" ? t("Нужны вы", "Needs your input") : l.state === "ask" ? t("Ждёт одобрения", "Waiting for approval") : l.state === "done" ? ago(Date.now() - (l.ended || l.started), lang) + t(" назад", " ago") : l.state === "stop" ? t("Остановлено", "Stopped") : t("Не получилось", "Failed");
</script>

<div class="ah">
  <div class="mk">{@html mark(b, "ah-mk")}</div>
  <form class="box" class:ask={mode === "ask"} onsubmit={(e) => { e.preventDefault(); send(); }}>
    <div class="row">
      <textarea bind:this={box} bind:value={q} rows="1" placeholder={mode === "ask" ? t("Что сделать? Например: купи кружку на market.ice", "What should Aside do? Say where to stop") : t("Поиск или адрес", "Search or type a URL")} aria-label={mode === "ask" ? t("Задача для Aside", "Task for Aside") : t("Поиск или адрес", "Search or type a URL")}
        onkeydown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }}></textarea>
      <div class="seg" role="radiogroup" aria-label={t("Режим", "Mode")}><button type="button" role="radio" aria-checked={mode === "search"} class:on={mode === "search"} onclick={() => (mode = "search")}>{t("Поиск", "Search")}</button><button type="button" role="radio" aria-checked={mode === "ask"} class:on={mode === "ask"} onclick={() => (mode = "ask")}>{t("Задача", "Ask")}</button></div>
    </div>
    {#if mode === "ask"}
      <div class="opts">
        <button type="button" class="chip" class:on={askFirst} aria-pressed={askFirst} onclick={() => (askFirst = !askFirst)} title={t("Спрашивать перед отправкой сообщений и постов", "Ask before sending messages and posts")}><Icon name={askFirst ? "shield-check" : "shield"} />{askFirst ? t("Сначала спросить", "Ask first") : t("Без подтверждения", "Skip confirmation")}</button>
        <button type="button" class="chip" onclick={onthink} aria-haspopup="menu"><Icon name="brain" />{think}</button>
        <span class="sp"></span>
        <button type="submit" class="go" aria-label={t("Начать задачу", "Start the task")}><Icon name="arrow-up" /></button>
      </div>
    {/if}
  </form>

  <section class="list">
    <header><div class="tabs" role="tablist"><button role="tab" aria-selected={tab === "tasks"} class:on={tab === "tasks"} onclick={() => (tab = "tasks")}>{t("Задачи", "Tasks")}</button><button role="tab" aria-selected={tab === "routines"} class:on={tab === "routines"} onclick={() => (tab = "routines")}>{t("Рутины", "Routines")}</button></div>
      {#if tab === "tasks" && lanes.length}<button class="all" onclick={onall}>{t("Все задачи", "All tasks")}<Icon name="caret-right" /></button>{/if}</header>
    {#if tab === "tasks"}
      <div class="cards">
        {#each shown as l (l.id)}
          <button class="card" onclick={() => onopen(l)}>
            <small class:live={l.busy}>{status(l)}</small>
            <b>{l.name}</b>
            {#if l.busy}<ul>{#each l.frames.slice(-3) as f, i (i)}<li><Icon name={f.kind === "open" ? "globe-simple" : f.kind === "read" ? "eye" : "cursor-click"} />{f.text}</li>{/each}</ul>
            {:else if l.run?.result}<span class="res">{l.run.result}</span>{/if}
            <LanePreview sim={l.sim} scale={0.24} />
          </button>
        {:else}
          {#each examples as e (e)}<button class="card ex" onclick={() => onstart(e)}><small>{t("Попробуйте", "Try")}</small><b>{e}</b><span class="res">{t("Aside сделает это в своей вкладке, пока вы заняты своим.", "Aside does it in a tab of its own while you carry on.")}</span></button>{/each}
        {/each}
      </div>
    {:else}
      <div class="rts">
        {#each routines as r (r.id)}
          <div class="rt"><span class="ic"><Icon name="clock-counter-clockwise" /></span><div class="tx"><b>{r.name}</b><small>{r.when} · {r.goal}</small></div>
            <button class="sw" role="switch" aria-checked={r.on} aria-label={t(`Рутина «${r.name}» включена`, `Routine “${r.name}” on`)} onclick={() => (routines = routines.map((x) => (x.id === r.id ? { ...x, on: !x.on } : x)))}><i></i></button>
            <button class="mini" onclick={() => onroutine(r)}>{t("Запустить", "Run now")}</button>
            <button class="mini ic2" onclick={() => ondelroutine(r)} aria-label={t(`Удалить «${r.name}»`, `Delete “${r.name}”`)}><Icon name="trash" /></button></div>
        {/each}
        <button class="new" onclick={onnewroutine} disabled={routines.length >= 3} title={routines.length >= 3 ? t("На бесплатном тарифе до трёх рутин", "The Free plan allows 3 routines") : ""}><Icon name="plus" />{t("Новая рутина", "New routine")}{#if routines.length >= 3}<small>{t("(не больше трёх на бесплатном тарифе)", "(Free plan: 3 at most)")}</small>{/if}</button>
      </div>
    {/if}
  </section>
</div>

<style>
  .ah { height: 100%; overflow: auto; display: flex; flex-direction: column; align-items: center; padding: 8vh 24px 32px; background: var(--ai-page); color: var(--ai-ink); }
  .mk { margin-bottom: 26px; } .mk :global(.ah-mk) { --s: 54px; opacity: .85; filter: grayscale(.85); }
  .box { width: min(660px, 100%); padding: 6px 6px 6px 18px; border-radius: 22px; background: var(--ai-pop); box-shadow: 0 0 0 1px var(--ai-line), 0 8px 26px -16px rgba(0, 0, 0, .3); }
  .box.ask { border-radius: 20px; }
  .row { display: flex; align-items: center; gap: 10px; }
  textarea { flex: 1; min-width: 0; resize: none; border: 0; outline: 0; background: none; color: inherit; font: inherit; font-size: 16px; line-height: 1.5; padding: 9px 0; }
  .seg { flex: none; display: flex; padding: 3px; border-radius: 999px; background: var(--ai-chip); } .seg button { min-height: 32px; padding: 0 14px; border: 0; border-radius: 999px; background: none; color: var(--ai-muted); font: inherit; font-weight: 500; cursor: pointer; } .seg .on { background: var(--ai-pop); color: var(--ai-ink); box-shadow: 0 1px 3px rgba(0, 0, 0, .14); }
  .opts { display: flex; align-items: center; gap: 6px; padding: 6px 0 2px; } .sp { flex: 1; }
  .chip { display: inline-flex; align-items: center; gap: 6px; min-height: 32px; padding: 0 11px; border: 0; border-radius: 999px; background: var(--ai-chip); color: var(--ai-ink); font: inherit; font-size: 13px; cursor: pointer; } .chip.on { background: color-mix(in srgb, var(--ai-acc) 16%, transparent); color: var(--ai-acc); }
  .go { width: 36px; height: 36px; display: grid; place-items: center; border: 0; border-radius: 50%; background: var(--ai-acc); color: #fff; cursor: pointer; }
  .list { width: min(760px, 100%); margin-top: 9vh; }
  .list header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 12px; }
  .tabs { display: flex; gap: 4px; } .tabs button { min-height: 32px; padding: 0 13px; border: 0; border-radius: 999px; background: var(--ai-chip); color: var(--ai-muted); font: inherit; cursor: pointer; } .tabs .on { background: var(--ai-pop); color: var(--ai-ink); box-shadow: 0 0 0 1px var(--ai-line); }
  .all { display: inline-flex; align-items: center; gap: 4px; min-height: 32px; border: 0; background: none; color: var(--ai-muted); font: inherit; cursor: pointer; }
  .cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 12px; }
  .card { display: flex; flex-direction: column; gap: 5px; min-height: 150px; padding: 13px 14px; border: 0; border-radius: 14px; background: var(--ai-pop); box-shadow: 0 0 0 1px var(--ai-line); color: inherit; font: inherit; text-align: left; cursor: pointer; overflow: hidden; } .card:hover { box-shadow: 0 0 0 1px var(--ai-acc); }
  .card small { color: var(--ai-muted); } .card small.live { color: var(--ai-acc); } .card b { font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .card ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 2px; color: var(--ai-muted); font-size: 12.5px; } .card li { display: flex; gap: 6px; align-items: center; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .res { color: var(--ai-muted); font-size: 13px; display: -webkit-box; -webkit-line-clamp: 3; line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
  .card :global(.lp) { height: 74px; margin-top: auto; border-radius: 8px; box-shadow: 0 0 0 1px var(--ai-line); }
  .ex { min-height: 120px; }
  .rts { display: grid; gap: 8px; }
  .rt { display: flex; align-items: center; gap: 10px; padding: 10px 12px; border-radius: 12px; background: var(--ai-pop); box-shadow: 0 0 0 1px var(--ai-line); } .ic { color: var(--ai-acc); font-size: 18px; } .tx { flex: 1; min-width: 0; display: grid; } .tx small { color: var(--ai-muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .sw { flex: none; width: 40px; height: 24px; padding: 2px; border: 0; border-radius: 999px; background: var(--ai-chip); cursor: pointer; } .sw i { display: block; width: 20px; height: 20px; border-radius: 50%; background: #fff; box-shadow: 0 1px 2px rgba(0, 0, 0, .3); transition: transform .15s; } .sw[aria-checked="true"] { background: var(--ai-acc); } .sw[aria-checked="true"] i { transform: translateX(16px); }
  .mini { min-height: 32px; padding: 0 11px; border: 0; border-radius: 9px; background: var(--ai-chip); color: inherit; font: inherit; cursor: pointer; } .ic2 { width: 32px; padding: 0; display: grid; place-items: center; }
  .new { display: inline-flex; align-items: center; gap: 7px; min-height: 38px; padding: 0 13px; border: 1px dashed var(--ai-line); border-radius: 12px; background: none; color: var(--ai-muted); font: inherit; cursor: pointer; } .new:disabled { cursor: default; opacity: .7; } .new small { margin-left: 4px; }
  @media (pointer: coarse) { .seg button, .chip, .tabs button, .mini, .all, .new { min-height: 42px; } .go { width: 42px; height: 42px; } .ic2 { width: 42px; } .sw { height: 30px; width: 50px; } .sw i { width: 26px; height: 26px; } .sw[aria-checked="true"] i { transform: translateX(20px); } }
</style>
