<!-- Sonar: the round wave listens, the command is typed or picked, the answer is shown and done. -->
<script lang="ts">
  import Icon from "$lib/Icon.svelte";
  import type { Mob } from "../parts/mob.svelte";
  interface Props { m: Mob<any>; /** Understand a phrase: what will be done and how. */ obey: (s: string) => { say: string; act: () => void }; samples: string[]; close: () => void }
  let { m, obey, samples, close }: Props = $props();
  let q = $state("");
  let said = $state("");
  let loud = $state(0);
  let el: HTMLInputElement;
  let timer: ReturnType<typeof setTimeout> | undefined;
  $effect(() => { el?.focus({ preventScroll: true }); return () => clearTimeout(timer); });
  // The wave answers to typing.
  $effect(() => { const id = setInterval(() => (loud = loud * 0.82), 70); return () => clearInterval(id); });
  function go(s: string) { s = s.trim(); if (!s || said) return; q = s; const r = obey(s); said = r.say; loud = 1; timer = setTimeout(() => { close(); r.act(); }, 900); }
</script>

<div class="so" role="dialog" aria-label="Sonar">
  <button class="x" onclick={close} aria-label={m.t("Закрыть", "Close")}><Icon name="x" size="24px" /></button>
  <h2>{said || m.t("Слушаю...", "Listening...")}</h2>
  <button class="wave" class:done={!!said} style:--l={loud} onclick={() => (q.trim() ? go(q) : (loud = 1, el.focus()))} aria-label={q.trim() ? m.t("Выполнить", "Do it") : m.t("Говорить", "Speak")}><i></i><i></i><i></i><span><Icon name={said ? "check" : "microphone"} size="46px" /></span></button>
  <form onsubmit={(e) => { e.preventDefault(); go(q); }}><input bind:this={el} bind:value={q} oninput={() => (loud = Math.min(1, loud + 0.45))} placeholder={m.t("Скажите клавиатурой", "Say it with the keyboard")} aria-label={m.t("Команда", "Command")} autocomplete="off" spellcheck="false" /></form>
  <p>{m.t("Например:", "For example:")}</p>
  <div class="ex">{#each samples as s (s)}<button onclick={() => go(s)}>{s}</button>{/each}</div>
</div>

<style>
  .so { position: absolute; inset: 0; z-index: 52; display: flex; flex-direction: column; align-items: center; padding: calc(var(--sb, 0px) + 18px) 18px calc(var(--nb, 0px) + 10px); background: radial-gradient(70% 45% at 50% 40%, #2f4a27, #10150f); color: #fff; overflow-y: auto; animation: f .18s; } @keyframes f { from { opacity: 0; } }
  .x { position: absolute; right: 8px; top: calc(var(--sb, 0px) + 8px); width: 46px; height: 46px; border: 0; background: transparent; display: grid; place-items: center; }
  h2 { margin: 6px 44px 0; min-height: 56px; font: 300 24px/1.2 var(--a-font); text-align: center; }
  .wave { position: relative; flex: none; width: 190px; height: 190px; margin: 4px 0 8px; border: 0; padding: 0; background: transparent; display: grid; place-items: center; } .wave i { position: absolute; inset: 42px; border-radius: 50%; border: 2px solid var(--h-acc); opacity: .7; transform: scale(calc(1 + var(--l) * .9)); transition: transform .09s; animation: w 2.4s infinite linear; } .wave i:nth-child(2) { animation-delay: -.8s; } .wave i:nth-child(3) { animation-delay: -1.6s; } @keyframes w { from { inset: 46px; opacity: .9; } to { inset: 4px; opacity: 0; } }
  .wave span { width: 100px; height: 100px; border-radius: 50%; display: grid; place-items: center; background: var(--h-acc); box-shadow: 0 0 calc(18px + var(--l) * 50px) var(--h-acc); } .done i { animation: none; opacity: 0; }
  form { width: 100%; } input { width: 100%; height: 46px; padding: 0 10px; border: 0; border-bottom: 2px solid var(--h-acc); background: rgba(255, 255, 255, .08); color: #fff; font-size: 18px; text-align: center; outline: 0; } input::placeholder { color: rgba(255, 255, 255, .55); }
  p { margin: 12px 0 6px; opacity: .7; font-size: 14px; } .ex { display: flex; flex-wrap: wrap; justify-content: center; gap: 7px; } .ex button { min-height: 40px; padding: 0 13px; border: 1px solid rgba(255, 255, 255, .35); border-radius: 3px; background: transparent; font-size: 14.5px; } .ex button:active { background: var(--h-acc); }
  @media (prefers-reduced-motion: reduce) { .wave i { animation-duration: 8s; } }
</style>
