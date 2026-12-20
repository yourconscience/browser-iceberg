<!-- The sidebar music player: cover, progress, queue, volume. Plays the pieces of music.svelte.ts. -->
<script lang="ts">
  import type { Sim } from "$lib/sim.svelte";
  import { prefs } from "$lib/prefs.svelte";
  import Icon from "$lib/Icon.svelte";
  import { TRACKS, type Music } from "./music.svelte";
  let { sim, m, title, onclose, class: cls = "" }: { sim: Sim; m: Music; title: string; onclose?: () => void; class?: string } = $props();
  const t = $derived(m.track);
  const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
  const len = (x: (typeof TRACKS)[number]) => (x.bars * 4 * 60) / x.bpm;
</script>

<section class="pl {cls}" aria-label={title}>
  <header><b>{title}</b>{#if onclose}<button class="ib" aria-label={sim.t("Закрыть", "Close")} onclick={onclose}><Icon name="x" /></button>{/if}</header>
  <div class="cover" class:on={m.on} style="--a:{t.color[0]};--b:{t.color[1]}"><span class="eq" aria-hidden="true">{#each Array(14) as _, i (i)}<i style="--i:{i}"></i>{/each}</span></div>
  <div class="now"><b>{sim.t(t.ru, t.en)}</b><small>{sim.t(...t.by)}</small></div>
  <input class="seek" type="range" min="0" max={m.len} step="1" value={m.pos} oninput={(e) => m.seek(+e.currentTarget.value)} aria-label={sim.t("Позиция", "Position")} />
  <div class="tm"><span>{mmss(m.pos)}</span><span>{mmss(m.len)}</span></div>
  <div class="ctl">
    <button class="ib" class:act={m.shuffle} aria-pressed={m.shuffle} aria-label={sim.t("Вперемешку", "Shuffle")} onclick={() => (m.shuffle = !m.shuffle)}><Icon name="shuffle" /></button>
    <button class="ib" aria-label={sim.t("Предыдущая", "Previous")} onclick={() => m.prev()}><Icon name="skip-back" /></button>
    <button class="play" aria-label={m.on ? sim.t("Пауза", "Pause") : sim.t("Играть", "Play")} onclick={() => m.toggle()}><Icon name={m.on ? "pause" : "play"} /></button>
    <button class="ib" aria-label={sim.t("Следующая", "Next")} onclick={() => m.next()}><Icon name="skip-forward" /></button>
    <button class="ib" class:act={m.repeat} aria-pressed={m.repeat} aria-label={sim.t("Повтор", "Repeat")} onclick={() => (m.repeat = !m.repeat)}><Icon name="repeat" /></button>
  </div>
  <label class="vol"><Icon name="speaker-low" /><input type="range" min="0" max="1" step="0.05" bind:value={m.vol} aria-label={sim.t("Громкость", "Volume")} /><Icon name="speaker-high" /></label>
  {#if !prefs.sound}<button class="snd" onclick={() => prefs.setSound(true)}><Icon name="speaker-slash" />{sim.t("Звук выключен. Включить", "Sound is off. Turn it on")}</button>{/if}
  <ul>
    {#each TRACKS as x, i (x.id)}
      <li><button class:on={i === m.i} onclick={() => (i === m.i ? m.toggle() : m.play(i))}><span class="c" style="--a:{x.color[0]};--b:{x.color[1]}"><Icon name={i === m.i && m.on ? "pause" : "play"} /></span><span class="n"><b>{sim.t(x.ru, x.en)}</b><small>{sim.t(...x.by)}</small></span><time>{mmss(len(x))}</time></button></li>
    {/each}
  </ul>
</section>

<style>
  .pl { display: flex; flex-direction: column; height: 100%; min-height: 0; overflow: auto; padding: 0 16px 16px; color: var(--k-ink); background: var(--k-bg); font-size: 13px; }
  header { display: flex; align-items: center; justify-content: space-between; min-height: 50px; margin-right: -8px; font-size: 15px; }
  .cover { flex: none; height: 168px; border-radius: 18px; display: grid; place-items: end center; overflow: hidden; background: radial-gradient(90% 90% at 25% 15%, var(--a), transparent 70%), radial-gradient(100% 100% at 90% 90%, var(--b), transparent 75%), #15121f; }
  .eq { display: flex; align-items: flex-end; gap: 5px; height: 90px; padding-bottom: 18px; }
  .eq i { width: 6px; height: 8px; border-radius: 3px; background: rgba(255, 255, 255, .85); }
  .on .eq i { animation: eq .9s ease-in-out infinite alternate; animation-delay: calc(var(--i) * -.21s); }
  @keyframes eq { from { height: 8px; } to { height: 62px; } }
  .now { display: flex; flex-direction: column; margin: 12px 0 6px; }
  .now b { font-size: 16px; } small { color: var(--k-mut); font-size: 12px; }
  input { accent-color: var(--k-acc); width: 100%; }
  .tm { display: flex; justify-content: space-between; color: var(--k-mut); font-size: 11.5px; font-variant-numeric: tabular-nums; }
  .ctl { display: flex; align-items: center; justify-content: center; gap: 8px; margin: 6px 0 8px; }
  .ib { width: 36px; height: 36px; display: grid; place-items: center; border: 0; border-radius: 50%; background: transparent; font-size: 18px; cursor: pointer; }
  .ib:hover { background: var(--k-hi); } .ib.act { color: var(--k-acc); }
  .play { width: 50px; height: 50px; display: grid; place-items: center; border: 0; border-radius: 50%; background: var(--k-acc); color: var(--k-acc-ink, #fff) !important; font-size: 22px; cursor: pointer; }
  .vol { display: flex; align-items: center; gap: 10px; color: var(--k-mut); font-size: 16px; }
  .snd { display: flex; align-items: center; justify-content: center; gap: 8px; min-height: 36px; margin-top: 10px; border: 1px solid var(--k-acc); border-radius: 10px; background: transparent; cursor: pointer; }
  ul { list-style: none; margin: 12px -6px 0; padding: 0; }
  li button { width: 100%; display: flex; align-items: center; gap: 12px; padding: 6px; border: 0; border-radius: 10px; background: transparent; text-align: left; cursor: pointer; }
  li button:hover, li button.on { background: var(--k-hi); }
  .c { flex: none; width: 38px; height: 38px; border-radius: 9px; display: grid; place-items: center; color: #fff; background: linear-gradient(135deg, var(--a), var(--b)); }
  .n { flex: 1; min-width: 0; display: flex; flex-direction: column; } .n b { font-weight: 600; }
  time { color: var(--k-mut); font-size: 12px; }
</style>
