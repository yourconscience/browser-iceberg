<!--
  neo's audit trail: every agent session with its agent, site, time and tool count; one session
  opens as a record (started, ended, duration, tools, site, session id, screenshots) with the way
  to its replay.
-->
<script lang="ts">
  import Icon from "$lib/Icon.svelte";
  import { display } from "$lib/sim.svelte";
  import type { Lane } from "../crew/crew.svelte";
  import { toolOf, dur } from "./BosCockpit.svelte";
  interface Props {
    lanes: Lane[]; lane: Lane | null; t: (ru: string, en: string) => string; lang: string; caps: string;
    agentName: (who: string) => string; color: (who: string) => string;
    onopen: (l: Lane) => void; onback: () => void; onreplay: (l: Lane, at?: number) => void; onfinal: (l: Lane) => void; onskill: (l: Lane) => void; say: (s: string) => void;
  }
  let { lanes, lane, t, lang, caps, agentName, color, onopen, onback, onreplay, onfinal, onskill, say }: Props = $props();
  const list = $derived([...lanes].filter((l) => l.who !== "you" && l.runs.length).sort((a, b) => b.started - a.started));
  const site = (l: Lane) => (l.host && l.host !== "newtab" && !l.host.startsWith("about:") ? l.host : "");
  const chip = (l: Lane) => l.busy ? (l.state === "need" || l.state === "you" ? t("ЖДЁТ ВАС", "NEEDS YOU") : "LIVE") : l.state === "done" ? t("ГОТОВО", "DONE") : l.state === "stop" ? t("ОСТАНОВЛЕНО", "STOPPED") : t("ОШИБКА", "FAILED");
  const when = (ms: number) => new Date(ms).toLocaleString(lang === "ru" ? "ru-RU" : "en-GB", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit" });
  /** A stable session id for a lane, shaped like the ones neo shows. */
  const sid = (l: Lane) => { let h = 2166136261 ^ l.id; const hex = Array.from({ length: 32 }, (_, i) => { h = Math.imul(h ^ (l.started + i), 16777619); return ((h >>> 0) % 16).toString(16); }).join(""); return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`; };
  const shots = $derived(lane ? lane.frames.map((f, i) => ({ f, i })).filter((x) => x.f.html).slice(-8) : []);
  const t0 = $derived(lane?.frames[0]?.at ?? 0);
  function copy(s: string) { navigator.clipboard?.writeText(s).then(() => say(t("Идентификатор скопирован", "Session id copied")), () => say(s)); }
</script>

{#if lane}
  <div class="au">
    <button class="bk" onclick={onback}><Icon name="caret-left" />{t("Назад", "Back")}</button>
    <section class="rec">
      <p class="who"><i style:background={color(lane.who)}></i><b>{agentName(lane.who)}</b><span class="chip" data-s={lane.state}>{chip(lane)}</span></p>
      <h1>{site(lane) ? t(`Работа на ${site(lane)}`, `Browsed ${site(lane)}`) : lane.name}</h1>
      <p class="goal">{lane.goals.join(" · ")}</p>
      <dl>
        <div><dt>{t("Начало", "Started")}</dt><dd>{when(lane.started)}</dd></div>
        <div><dt>{t("Конец", "Ended")}</dt><dd>{lane.ended ? when(lane.ended) : "…"}</dd></div>
        <div><dt>{t("Длительность", "Duration")}</dt><dd>{dur(lane.secs)}</dd></div>
        <div><dt>{t("Инструменты", "Tools")}</dt><dd>{lane.frames.length}</dd></div>
        <div><dt>{t("Сайт", "Site")}</dt><dd>{site(lane) || "-"}</dd></div>
        <div class="w2"><dt>{t("Сеанс", "Session")}</dt><dd>{sid(lane)} <button class="cp" onclick={() => copy(sid(lane!))} aria-label={t("Скопировать", "Copy")}><Icon name="copy" /></button></dd></div>
      </dl>
      <div class="acts">
        <button class="pri" onclick={() => onreplay(lane!)} disabled={!lane.frames.length}><Icon name="play" />{t("Смотреть повтор", "View Session Replay")}</button>
        <button class="sec" onclick={() => onfinal(lane!)} disabled={!site(lane)}><Icon name="arrow-square-out" />{t("Открыть последний адрес", "Open final URL")}</button>
        <button class="ter" onclick={() => onskill(lane!)}><Icon name="lightning" />{t("Сохранить как навык", "Save as skill")}</button>
      </div>
    </section>
    <section class="sh">
      <h2>{t("Снимки", "Screenshots")} ({shots.length})</h2>
      {#if shots.length}
        <div class="strip">{#each shots as s (s.i)}<button class="th" onclick={() => onreplay(lane!, s.i)} aria-label={t(`Повтор с шага ${s.i + 1}`, `Replay from step ${s.i + 1}`)}><span class="pg"><span class="pr ua-modern {caps}">{@html s.f.html}</span></span><small><span>T+{((s.f.at - t0) / 1000).toFixed(1)}s</span><span>{display(s.f.url, true).split("/")[0]}</span></small></button>{/each}</div>
      {:else}<p class="none">{t("Снимков пока нет.", "No screenshots yet.")}</p>{/if}
      <h2>{t("Шаги", "Steps")} ({lane.frames.length})</h2>
      <ol>{#each lane.frames as f, i (i)}<li><code>{toolOf(f)}</code><span>{f.text}</span><time>T+{((f.at - t0) / 1000).toFixed(1)}s</time></li>{/each}</ol>
    </section>
  </div>
{:else}
  <div class="au">
    <h1 class="pt">{t("Журнал", "Audit trail")}</h1>
    <p class="lead">{t("Каждый сеанс агента записан: шаги, снимки, длительность. Любой можно пересмотреть как видео.", "Every agent session is logged: steps, screenshots, duration. Rewind any of them like a video.")}</p>
    {#if list.length}
      <ul class="ls">
        {#each list as l (l.id)}
          <li>
            <button class="row" onclick={() => onopen(l)}>
              <i style:background={color(l.who)}></i>
              <span class="tx"><b>{site(l) ? t(`Работа на ${site(l)}`, `Browsed ${site(l)}`) : l.name}</b><small>{agentName(l.who)} · {l.name} · {dur(l.secs)} · {l.frames.length} {t("инстр.", "tools")}</small></span>
              <span class="chip" data-s={l.state}>{chip(l)}</span>
            </button>
            <button class="rp" onclick={() => onreplay(l)} disabled={!l.frames.length} aria-label={t(`Повтор: ${l.name}`, `Replay: ${l.name}`)}><Icon name="play" /><span>{t("ПОВТОР", "REPLAY")}</span></button>
          </li>
        {/each}
      </ul>
    {:else}<p class="none">{t("Сеансов пока нет. Когда агент поработает в браузере, он появится здесь.", "No sessions yet. Once an agent has used the browser, it shows up here.")}</p>{/if}
  </div>
{/if}

<style>
  .au { max-width: 980px; margin: 0 auto; padding: 34px 32px 40px; }
  .bk { display: inline-flex; align-items: center; gap: 6px; min-height: 36px; margin-bottom: 16px; padding: 0 6px; border: 0; background: none; color: var(--bo-muted); font: inherit; font-size: 15px; cursor: pointer; } .bk:hover { color: var(--bo-ink); }
  .rec, .sh { padding: 22px 24px; border-radius: 16px; background: var(--bo-card); box-shadow: 0 0 0 1px var(--bo-line); }
  .sh { margin-top: 20px; }
  .who { display: flex; align-items: center; gap: 8px; margin: 0 0 8px; } .who i, .row > i { width: 10px; height: 10px; border-radius: 50%; flex: none; }
  .chip { padding: 4px 9px; border-radius: 7px; background: #dcf5e4; color: #15803d; font: 600 11.5px/1 var(--bo-mono); letter-spacing: .06em; white-space: nowrap; }
  .chip[data-s="run"] { background: var(--bo-soft); color: var(--bo-acc); } .chip[data-s="need"], .chip[data-s="you"], .chip[data-s="ask"] { background: #fff4d6; color: #a15c00; } .chip[data-s="stop"], .chip[data-s="fail"] { background: #fde8e8; color: #b42318; }
  h1 { margin: 0; font: 700 30px/1.2 var(--bo-sans); letter-spacing: -.01em; } .pt { font-size: 38px; }
  .goal { margin: 6px 0 0; color: var(--bo-muted); }
  .lead { margin: 8px 0 24px; color: var(--bo-muted); font-size: 16px; }
  dl { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 16px 20px; margin: 22px 0; } .w2 { grid-column: span 2; }
  dt { color: var(--bo-muted); font-size: 13.5px; } dd { margin: 4px 0 0; font: 14px/1.4 var(--bo-mono); overflow-wrap: anywhere; display: flex; align-items: center; gap: 6px; }
  .cp { width: 32px; height: 32px; display: grid; place-items: center; flex: none; border: 0; border-radius: 8px; background: none; color: var(--bo-muted); cursor: pointer; } .cp:hover { background: var(--bo-hov); }
  .acts { display: flex; flex-wrap: wrap; gap: 10px; }
  .pri, .sec, .ter { display: inline-flex; align-items: center; gap: 8px; min-height: 42px; padding: 0 16px; border: 0; border-radius: 9px; font: 500 15px/1 var(--bo-sans); cursor: pointer; }
  .pri { background: var(--bo-acc); color: #fff; } .sec { background: var(--bo-soft); color: var(--bo-acc); } .ter { background: none; color: var(--bo-ink); } .ter:hover { background: var(--bo-hov); }
  .acts button:disabled { opacity: .45; cursor: default; }
  h2 { margin: 0 0 12px; font: 500 15px/1.2 var(--bo-sans); color: var(--bo-muted); } h2 + ol, .strip + h2, .none + h2 { margin-top: 0; } .strip + h2, .none + h2 { margin-top: 22px; }
  .strip { display: flex; gap: 14px; overflow-x: auto; padding-bottom: 6px; }
  .th { flex: none; width: 210px; display: grid; gap: 6px; padding: 0; border: 0; background: none; color: inherit; font: inherit; text-align: left; cursor: pointer; }
  .pg { position: relative; display: block; height: 132px; border-radius: 10px; overflow: hidden; background: #fff; box-shadow: 0 0 0 1px var(--bo-line); pointer-events: none; }
  .th:hover .pg { box-shadow: 0 0 0 2px var(--bo-acc); }
  .pg .pr { position: absolute; left: 0; top: 0; width: 1000px; transform: scale(.21); transform-origin: 0 0; }
  .th small { display: flex; justify-content: space-between; color: var(--bo-muted); font: 12px/1.2 var(--bo-mono); }
  ol { list-style: none; margin: 0; padding: 0; display: grid; gap: 2px; }
  ol li { display: flex; align-items: baseline; gap: 12px; padding: 7px 4px; border-bottom: 1px solid var(--bo-line); } ol code { flex: none; min-width: 74px; color: var(--bo-acc); font: 12.5px/1.3 var(--bo-mono); } ol span { flex: 1; min-width: 0; } ol time { color: var(--bo-muted); font: 12px/1.3 var(--bo-mono); }
  .ls { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; }
  .ls li { display: flex; align-items: stretch; border-radius: 14px; background: var(--bo-card); box-shadow: 0 0 0 1px var(--bo-line); }
  .row { flex: 1; min-width: 0; display: flex; align-items: center; gap: 12px; padding: 12px 16px; border: 0; border-radius: 14px 0 0 14px; background: none; color: inherit; font: inherit; text-align: left; cursor: pointer; } .row:hover { background: var(--bo-hov); }
  .tx { flex: 1; min-width: 0; display: grid; } .tx b { font-size: 15.5px; font-weight: 600; } .tx small { color: var(--bo-muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .rp { flex: none; display: inline-flex; align-items: center; gap: 7px; padding: 0 16px; border: 0; border-left: 1px solid var(--bo-line); border-radius: 0 14px 14px 0; background: none; color: var(--bo-acc); font: 500 12px/1 var(--bo-mono); letter-spacing: .1em; cursor: pointer; } .rp:hover { background: var(--bo-soft); } .rp:disabled { color: var(--bo-muted); cursor: default; }
  .none { color: var(--bo-muted); }
  @container (max-width: 760px) {
    .au { padding: 18px 12px 30px; } .rec, .sh { padding: 16px; } h1 { font-size: 23px; } .pt { font-size: 30px; }
    dl { grid-template-columns: 1fr 1fr; } .w2 { grid-column: span 2; }
    .rp span { display: none; } .rp { padding: 0 14px; min-width: 48px; justify-content: center; }
  }
</style>
