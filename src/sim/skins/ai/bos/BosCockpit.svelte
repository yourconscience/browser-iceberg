<!--
  BrowserOS neo's new tab, the cockpit: what every connected agent is doing right now, as live
  cards (the agent's page, LIVE, the site, time, tools used and the chain of tools), then a link
  to the whole audit trail.
-->
<script lang="ts" module>
  import type { Frame } from "../crew/crew.svelte";
  /** The neo tool name for a recorded step. */
  export const toolOf = (f: Frame) => ({ open: "navigate", read: "snapshot", click: "click", type: "fill", submit: "submit", need: "handoff", ask: "ask", vault: "fill" })[f.kind] ?? "run";
  export const dur = (s: number) => (s >= 60 ? `${Math.floor(s / 60)}m ${s % 60}s` : `${s}s`);
</script>

<script lang="ts">
  import Icon from "$lib/Icon.svelte";
  import type { Lane } from "../crew/crew.svelte";
  import LanePreview from "../crew/LanePreview.svelte";
  interface Props { lanes: Lane[]; t: (ru: string, en: string) => string; agentName: (who: string) => string; color: (who: string) => string; connected: number; onopen: (l: Lane) => void; onall: () => void; onconnect: () => void; onterm: () => void }
  let { lanes, t, agentName, color, connected, onopen, onall, onconnect, onterm }: Props = $props();
  const list = $derived([...lanes].filter((l) => l.who !== "you" && l.runs.length).sort((a, b) => Number(b.busy) - Number(a.busy) || b.started - a.started).slice(0, 5));
  const site = (l: Lane) => l.host && l.host !== "newtab" && !l.host.startsWith("about:") ? l.host : "";
  const ago = (l: Lane) => { const m = Math.round((Date.now() - (l.ended || Date.now())) / 60000); return m < 1 ? t("только что", "just now") : t(`${m} мин назад`, `${m}m ago`); };
</script>

<div class="ck">
  <h1>{t("Чем сейчас", "What are your agents")} <em>{t("заняты", "working on")}</em> {t("ваши агенты?", "right now?")}</h1>
  {#if list.length}
    <h2>{t("Недавняя активность", "Recent activity")}</h2>
    <div class="grid">
      {#each list as l, i (l.id)}
        <button class="card" class:big={i === 0} onclick={() => onopen(l)} data-state={l.state}>
          <span class="shot"><LanePreview sim={l.sim} scale={i === 0 ? 0.42 : 0.24} /></span>
          <span class="foot">
            <span class="who"><i style:background={color(l.who)}></i>{agentName(l.who).toUpperCase()}{#if l.busy}<span class="live"><i></i>{l.state === "need" || l.state === "you" ? t("ЖДЁТ ВАС", "NEEDS YOU") : "LIVE"}</span>{/if}</span>
            <b>{site(l) ? t(`Работа на ${site(l)}`, `Browsed ${site(l)}`) : l.name}</b>
            <small>{dur(l.secs)} · {l.frames.length} {i === 0 ? t("инстр.", "tools") : "t"} · {l.busy ? t("идёт сейчас", "running now") : ago(l)}</small>
            {#if i === 0 && l.frames.length}<small class="chain">{l.frames.slice(-5).map(toolOf).join(" → ")}{l.busy ? " → …" : ""}</small>{/if}
          </span>
        </button>
      {/each}
    </div>
    <button class="all" onclick={onall}>{t("ВСЯ АКТИВНОСТЬ", "VIEW ALL ACTIVITY")} <Icon name="arrow-right" /></button>
  {:else}
    <div class="empty">
      <p>{t("Пока ни один агент не работал в браузере. Подключите Claude Code, Codex или Cursor к neo и дайте задачу: каждая задача получит свою группу вкладок, а здесь будет видно, что происходит.", "No agent has used the browser yet. Connect Claude Code, Codex or Cursor to neo and give it a task: each task gets its own tab group, and you see here what is going on.")}</p>
      <div class="row">
        <button class="pri" onclick={onconnect}><Icon name="plugs-connected" />{t("Подключить агентов", "Connect agents")} <small>{connected} / 5</small></button>
        <button class="sec" onclick={onterm}><Icon name="terminal-window" />{t("Дать задачу в терминале", "Give a task in the terminal")}</button>
      </div>
    </div>
  {/if}
</div>

<style>
  .ck { max-width: 1000px; margin: 0 auto; padding: 46px 36px 40px; }
  h1 { margin: 0 0 30px; font: 700 38px/1.15 var(--bo-sans); letter-spacing: -.02em; color: var(--bo-ink); }
  em { font: italic 400 1.04em/1 var(--bo-serif); color: var(--bo-acc); letter-spacing: 0; }
  h2 { margin: 0 0 14px; font: 600 20px/1.2 var(--bo-sans); }
  .grid { display: grid; grid-template-columns: 2fr 1fr 1fr; grid-auto-rows: 214px; gap: 16px; }
  .card { position: relative; display: flex; flex-direction: column; padding: 0; border: 0; border-radius: 16px; overflow: hidden; background: var(--bo-navy); color: #fff; text-align: left; font: inherit; cursor: pointer; box-shadow: 0 0 0 1px var(--bo-line); }
  .card:hover { box-shadow: 0 0 0 2px var(--bo-acc); }
  .card.big { grid-row: span 2; }
  .shot { flex: 1; min-height: 0; display: block; } .shot :global(.lp) { width: 100%; height: 100%; }
  .foot { flex: none; display: grid; gap: 2px; padding: 12px 16px 14px; background: var(--bo-navy); }
  .who { display: flex; align-items: center; gap: 7px; font: 500 12px/1.3 var(--bo-mono); letter-spacing: .08em; color: #c9d3ee; }
  .who > i { width: 9px; height: 9px; border-radius: 50%; }
  .live { display: inline-flex; align-items: center; gap: 5px; margin-left: 6px; color: #8fb1ff; } .live i { width: 7px; height: 7px; border-radius: 50%; background: #5b8cff; animation: bl 1.4s ease-in-out infinite; }
  .card[data-state="need"] .live, .card[data-state="you"] .live { color: #f5c451; } .card[data-state="need"] .live i, .card[data-state="you"] .live i { background: #f5c451; }
  @keyframes bl { 50% { opacity: .3; } }
  .foot b { font-size: 15px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .big .foot b { font-size: 21px; }
  .foot small { font: 12.5px/1.4 var(--bo-mono); color: #b7c1dc; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .chain { color: #8f9bbd !important; }
  .all { display: inline-flex; align-items: center; gap: 8px; min-height: 40px; margin-top: 18px; padding: 0; border: 0; background: none; color: var(--bo-muted); font: 500 13px/1 var(--bo-mono); letter-spacing: .12em; cursor: pointer; } .all:hover { color: var(--bo-acc); }
  .empty { max-width: 640px; padding: 26px 28px; border-radius: 16px; background: var(--bo-card); box-shadow: 0 0 0 1px var(--bo-line); }
  .empty p { margin: 0 0 18px; color: var(--bo-muted); font-size: 15px; line-height: 1.55; }
  .row { display: flex; flex-wrap: wrap; gap: 10px; }
  .pri, .sec { display: inline-flex; align-items: center; gap: 9px; min-height: 42px; padding: 0 16px; border: 0; border-radius: 10px; font: 600 14px/1 var(--bo-sans); cursor: pointer; }
  .pri { background: var(--bo-acc); color: #fff; } .pri small { font: 500 12px/1 var(--bo-mono); opacity: .8; } .sec { background: var(--bo-soft); color: var(--bo-acc); }
  @container (max-width: 760px) {
    .ck { padding: 26px 16px 30px; } h1 { font-size: 28px; margin-bottom: 22px; }
    .grid { grid-template-columns: 1fr 1fr; grid-auto-rows: 190px; gap: 10px; } .card.big { grid-column: span 2; grid-row: span 1; }
  }
  @media (prefers-reduced-motion: reduce) { .live i { animation: none; } }
</style>
