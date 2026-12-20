<!-- The on-screen keyboard of a Pocket PC: types into the focused field; letters, capitals, symbols, Russian. -->
<script lang="ts">
  import { insertText, backspace } from "./multitap.svelte";
  import { tr } from "$lib/prefs.svelte";
  import { play } from "$lib/audio";
  interface Props { onenter?: () => void; onhide?: () => void }
  let { onenter, onhide }: Props = $props();
  let shift = $state(false);
  let num = $state(false);
  let ru = $state(false);
  const EN = ["qwertyuiop", "asdfghjkl", "zxcvbnm"], RU = ["йцукенгшщзх", "фывапролджэ", "ячсмитьбюъ"], NUM = ["1234567890", "@#$%&*-+()", "!\"':;/?_="];
  const rows = $derived(num ? NUM : ru ? RU : EN);
  // The last field that had the focus: tapping the keyboard must not lose it.
  let last: HTMLInputElement | null = document.activeElement instanceof HTMLInputElement ? document.activeElement : null;
  const note = (e: Event) => { if (e.target instanceof HTMLInputElement) last = e.target; };
  const field = () => { const a = document.activeElement; if (a instanceof HTMLInputElement) last = a; return last?.isConnected ? last : null; };
  function put(c: string) { const f = field(); if (!f) return; f.focus({ preventScroll: true }); insertText(f, shift ? c.toUpperCase() : c); shift = false; play("key"); }
  function del() { const f = field(); if (f) { f.focus({ preventScroll: true }); backspace(f); play("key"); } }
  function enter() { const f = field(); if (onenter) onenter(); else if (f?.form) f.form.requestSubmit(); }
  let hit = $state("");
  const flash = (c: string) => { hit = c; setTimeout(() => (hit = ""), 110); };
</script>

<svelte:document onfocusin={note} onclickcapture={note} />

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="sip" onmousedown={(e) => e.preventDefault()}>
  {#each rows as r, i (i)}
    <div class="sr">
      {#if i === 2}<button type="button" tabindex="-1" class="f" class:on={shift} aria-label="Shift" onclick={() => (shift = !shift)}>⇧</button>{/if}
      {#each r as c (c)}<button type="button" tabindex="-1" class:hit={hit === c} onclick={() => { flash(c); put(c); }}>{shift ? c.toUpperCase() : c}</button>{/each}
      {#if i === 2}<button type="button" tabindex="-1" class="f" aria-label={tr("Стереть", "Backspace")} onclick={del}>⌫</button>{/if}
    </div>
  {/each}
  <div class="sr">
    <button type="button" tabindex="-1" class="f w" class:on={num} aria-label={tr("Цифры и знаки", "Numbers and symbols")} onclick={() => (num = !num)}>123</button>
    <button type="button" tabindex="-1" class="f" class:on={ru} aria-label={tr("Русские буквы", "Russian letters")} onclick={() => { ru = !ru; num = false; }}>{ru ? "АБ" : "EN"}</button>
    <button type="button" tabindex="-1" onclick={() => put("/")}>/</button>
    <button type="button" tabindex="-1" class="sp" aria-label={tr("Пробел", "Space")} onclick={() => put(" ")}></button>
    <button type="button" tabindex="-1" onclick={() => put(".")}>.</button>
    <button type="button" tabindex="-1" class="f" aria-label={tr("Ввод", "Enter")} onclick={enter}>↵</button>
    {#if onhide}<button type="button" tabindex="-1" class="f" aria-label={tr("Убрать клавиатуру", "Hide the keyboard")} onclick={onhide}>▾</button>{/if}
  </div>
</div>

<style>
  .sip { flex: none; display: grid; gap: 1px; padding: 1px; background: #5d6b80; border-top: 1px solid #2c3a52; }
  .sr { display: flex; gap: 1px; }
  .sr button { flex: 1; min-width: 0; height: 25px; padding: 0; border: 0; border-radius: 1px; background: linear-gradient(#fff, #e3e7ee); color: #10182a; font: 13px/1 var(--op-tahoma, Tahoma, sans-serif); text-align: center; }
  .sr .f { flex: 1.5; background: linear-gradient(#cdd6e4, #a9b6ca); font-size: 12px; } .sr .sp { flex: 4; }
  .sr button:active, .sr .hit, .sr .on { background: #1f4fa3; color: #fff; }
</style>
