<!--
  A recorded agent session played back like a video: the page as it looked at each step, the
  agent's cursor and caption on it, a scrubber, 1x 2x 4x, and the action timeline beside it.
  F opens it full size, Esc returns.
-->
<script lang="ts">
  import Icon from "$lib/Icon.svelte";
  import { display } from "$lib/sim.svelte";
  import type { Lane, Frame } from "../crew/crew.svelte";
  interface Props { lane: Lane; t: (ru: string, en: string) => string; caps: string; agent: string; start?: number; onback: () => void }
  let { lane, t, caps, agent, start = 0, onback }: Props = $props();
  // svelte-ignore state_referenced_locally
  let at = $state(start), playing = $state(false), speed = $state(1), big = $state(false);
  let box = $state<HTMLElement>(), sc = $state<HTMLElement>();
  const frames = $derived(lane.frames);
  const f = $derived<Frame | undefined>(frames[Math.min(at, frames.length - 1)]);
  /** The page as it looked: the nearest frame at or before this one that kept its HTML. */
  const html = $derived.by(() => { for (let i = Math.min(at, frames.length - 1); i >= 0; i--) if (frames[i].html) return frames[i].html; return ""; });
  const t0 = $derived(frames[0]?.at ?? 0);
  const total = $derived(frames.length ? (frames[frames.length - 1].at - t0) / 1000 : 0);
  const now = $derived(f ? (f.at - t0) / 1000 : 0);
  const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
  let w = $state(0);
  const lw = $derived(lane.root?.clientWidth || 1200);
  const k = $derived(w ? w / lw : 0.5);
  $effect(() => { const s = sc, y = (f?.sy ?? 0) * k; if (s) s.scrollTop = y; });
  $effect(() => {
    if (!playing) return;
    if (at >= frames.length - 1) { playing = false; return; }
    const gap = Math.min(1600, Math.max(250, (frames[at + 1].at - frames[at].at) / speed));
    const h = setTimeout(() => (at = Math.min(frames.length - 1, at + 1)), gap);
    return () => clearTimeout(h);
  });
  function onkey(e: KeyboardEvent) {
    const tag = (e.target as HTMLElement).tagName;
    if (tag === "INPUT" && (e.target as HTMLInputElement).type !== "range") return;
    if (e.key === "f" || e.key === "F") { big = !big; e.preventDefault(); }
    else if (e.key === "Escape" && big) { big = false; e.preventDefault(); e.stopPropagation(); }
    else if (e.key === " ") { playing = !playing; e.preventDefault(); }
  }
  const kindName: Record<string, [string, string]> = { open: ["Навигация", "Navigate"], read: ["Чтение", "Read"], click: ["Щелчок", "Click"], type: ["Ввод", "Type"], submit: ["Отправка", "Submit"], need: ["Передача", "Hand-off"], ask: ["Вопрос", "Ask"], vault: ["Хранилище", "Vault"] };
</script>

<svelte:window onkeydown={onkey} />
<div class="rp" class:big>
  <header>
    <button class="bk" onclick={onback}><Icon name="arrow-left" />{t("Журнал", "Audit trail")}</button>
    <span class="tag"><Icon name="clock-counter-clockwise" />{t("ПОВТОР", "REPLAY")}</span>
    <div class="ti"><b>{lane.name}</b><small>{agent} · {lane.host || "neo"}</small></div>
    <span class="st" data-s={lane.state}>{lane.busy ? "LIVE" : lane.state === "done" ? t("Готово", "Completed") : lane.state === "stop" ? t("Остановлено", "Stopped") : t("Ошибка", "Failed")}</span>
    <dl><dt>{t("ДЛИТЕЛЬНОСТЬ", "DURATION")}</dt><dd>{mmss(total)}</dd><dt>{t("ШАГИ", "STEPS")}</dt><dd>{frames.length}</dd></dl>
  </header>
  <div class="main">
    <section class="vid">
      <div class="frame" bind:this={box} bind:clientWidth={w}>
        <div class="bar"><i></i><i></i><i></i><span>{f ? display(f.url, true) || "about:blank" : ""}</span></div>
        <div class="scr" bind:this={sc}>
          {#if html}<div class="inner" style:width="{lw}px" style:transform="scale({k})"><div class="pr ua-modern {caps}">{@html html}</div></div>{:else}<p class="none">{t("Запись пустая: агент ещё ничего не сделал.", "Nothing recorded yet: the agent has not done anything.")}</p>{/if}
          {#if f && f.x > 0}<i class="cur" style:left="{f.x * k}px" style:top="{(f.y + f.sy) * k}px"></i>{/if}
        </div>
        {#if f}<span class="cap"><Icon name="eye" />{f.text}</span>{/if}
      </div>
      <div class="ctl">
        <button class="pl" onclick={() => { if (at >= frames.length - 1) at = 0; playing = !playing; }} aria-label={playing ? t("Пауза", "Pause") : t("Воспроизвести", "Play")}><Icon name={playing ? "pause" : at >= frames.length - 1 && frames.length > 1 ? "arrow-counter-clockwise" : "play"} /></button>
        <span class="tm">{mmss(now)} / {mmss(total)}</span>
        <input type="range" min="0" max={Math.max(0, frames.length - 1)} bind:value={at} aria-label={t("Шаг записи", "Recording step")} />
        <div class="sp" role="radiogroup" aria-label={t("Скорость", "Speed")}>{#each [1, 2, 4] as s (s)}<button role="radio" aria-checked={speed === s} class:on={speed === s} onclick={() => (speed = s)}>{s}×</button>{/each}</div>
        <button class="pl sec" onclick={() => (big = !big)} aria-label={big ? t("Обычный размер (Esc)", "Normal size (Esc)") : t("Во весь размер (F)", "Full size (F)")}><Icon name={big ? "arrows-in" : "arrows-out"} /></button>
      </div>
    </section>
    <aside class="tl">
      <h3><Icon name="list-checks" />{t("Хронология действий", "Action timeline")}</h3>
      <ol>{#each frames as x, i (i)}<li><button class:on={i === at} onclick={() => { at = i; playing = false; }}><Icon name={x.kind === "open" ? "globe-simple" : x.kind === "read" ? "eye" : x.kind === "need" ? "hand-pointing" : "cursor-click"} /><span><b>{t(...(kindName[x.kind] ?? ["Шаг", "Step"]))}</b><small>{x.text}</small></span><time>{mmss((x.at - t0) / 1000)}</time></button></li>{/each}</ol>
    </aside>
  </div>
</div>

<style>
  .rp { height: 100%; display: flex; flex-direction: column; background: var(--bo-bg); color: var(--bo-ink); }
  .rp.big { position: absolute; inset: 0; z-index: 70; }
  header { flex: none; display: flex; align-items: center; gap: 14px; padding: 14px 22px; border-bottom: 1px solid var(--bo-line); flex-wrap: wrap; }
  .bk { display: inline-flex; align-items: center; gap: 8px; min-height: 34px; padding: 0 10px; border: 0; border-radius: 9px; background: none; font-size: 16px; font-weight: 600; cursor: pointer; } .bk:hover { background: var(--bo-hov); }
  .tag { display: inline-flex; align-items: center; gap: 6px; padding: 5px 12px; border-radius: 999px; background: var(--bo-soft); color: var(--bo-acc); font: 600 12px/1 var(--bo-mono); letter-spacing: .08em; }
  .ti { flex: 1; min-width: 160px; display: grid; } .ti b { font-size: 16px; } .ti small { color: var(--bo-muted); }
  .st { padding: 5px 12px; border-radius: 999px; background: #dcf5e4; color: #15803d; font-weight: 600; } .st[data-s="run"], .st[data-s="need"], .st[data-s="you"] { background: var(--bo-soft); color: var(--bo-acc); } .st[data-s="stop"], .st[data-s="fail"] { background: #fde8e8; color: #b42318; }
  dl { display: grid; grid-template-columns: auto auto; grid-auto-flow: column; grid-template-rows: auto auto; gap: 0 22px; margin: 0; } dt { color: var(--bo-muted); font: 600 11px/1.4 var(--bo-mono); letter-spacing: .08em; } dd { margin: 0; font: 600 18px/1.2 var(--bo-mono); }
  .main { flex: 1; min-height: 0; display: flex; }
  .vid { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 12px; padding: 16px 20px; }
  .frame { position: relative; flex: 1; min-height: 0; display: flex; flex-direction: column; border-radius: 14px; overflow: hidden; background: var(--bo-card); box-shadow: 0 0 0 4px color-mix(in srgb, var(--bo-acc) 18%, transparent); }
  .bar { flex: none; display: flex; align-items: center; gap: 6px; height: 30px; padding: 0 12px; background: var(--bo-soft); } .bar i { width: 10px; height: 10px; border-radius: 50%; background: #ff5f57; } .bar i:nth-child(2) { background: #febc2e; } .bar i:nth-child(3) { background: #28c840; } .bar span { margin-left: 10px; padding: 3px 12px; border-radius: 7px; background: var(--bo-card); font: 12px/1.3 var(--bo-mono); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .scr { position: relative; flex: 1; min-height: 0; overflow: hidden; background: #fff; pointer-events: none; }
  .inner { position: absolute; left: 0; top: 0; transform-origin: 0 0; } .inner .pr { min-height: 100%; }
  .none { margin: 30px; color: #667; }
  .cur { position: absolute; width: 14px; height: 14px; margin: -7px 0 0 -7px; border-radius: 50%; background: var(--bo-acc); box-shadow: 0 0 0 4px color-mix(in srgb, var(--bo-acc) 30%, transparent); transition: left .35s, top .35s; }
  .cap { position: absolute; left: 50%; bottom: 16px; transform: translateX(-50%); display: inline-flex; align-items: center; gap: 8px; max-width: calc(100% - 30px); padding: 8px 16px; border-radius: 999px; background: rgba(10, 22, 64, .88); color: #fff; font-size: 13px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .ctl { flex: none; display: flex; align-items: center; gap: 12px; padding: 10px 12px; border-radius: 14px; background: var(--bo-card); box-shadow: 0 0 0 1px var(--bo-line); }
  .pl { width: 40px; height: 40px; display: grid; place-items: center; flex: none; border: 0; border-radius: 10px; background: var(--bo-acc); color: #fff; font-size: 18px; cursor: pointer; } .pl.sec { background: var(--bo-soft); color: var(--bo-acc); }
  .tm { flex: none; font: 13px/1 var(--bo-mono); color: var(--bo-muted); }
  input[type="range"] { flex: 1; min-width: 60px; accent-color: var(--bo-acc); }
  .sp { display: flex; padding: 3px; border-radius: 9px; background: var(--bo-soft); } .sp button { min-width: 38px; min-height: 32px; border: 0; border-radius: 7px; background: none; color: var(--bo-muted); font: 600 13px/1 var(--bo-mono); cursor: pointer; } .sp .on { background: var(--bo-card); color: var(--bo-ink); }
  .tl { flex: none; width: 320px; overflow: auto; border-left: 1px solid var(--bo-line); }
  h3 { display: flex; align-items: center; gap: 9px; margin: 0; padding: 16px 18px; font-size: 16px; border-bottom: 1px solid var(--bo-line); }
  ol { list-style: none; margin: 0; padding: 8px; display: grid; gap: 4px; }
  ol button { width: 100%; display: flex; align-items: flex-start; gap: 10px; padding: 9px 10px; border: 0; border-radius: 10px; background: none; color: inherit; font: inherit; text-align: left; cursor: pointer; } ol button:hover { background: var(--bo-hov); } ol button.on { background: var(--bo-soft); }
  ol span { flex: 1; display: grid; min-width: 0; } ol small { color: var(--bo-muted); overflow-wrap: anywhere; } ol time { font: 12px/1.4 var(--bo-mono); color: var(--bo-muted); }
  @container (max-width: 760px) { .main { flex-direction: column; } .tl { width: auto; max-height: 34%; border-left: 0; border-top: 1px solid var(--bo-line); } header { padding: 10px 12px; gap: 8px; } .vid { padding: 10px; } .frame { min-height: 220px; } .ctl { flex-wrap: wrap; } }
  @media (pointer: coarse) { .bk, ol button { min-height: 44px; } .sp button { min-height: 42px; min-width: 44px; } .pl { width: 44px; height: 44px; } }
  @media (prefers-reduced-motion: reduce) { .cur { transition: none; } }
</style>
