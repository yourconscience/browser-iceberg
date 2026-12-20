<!--
  The text field of a phone: a real input (caret, paste and the computer keyboard work) that the
  phone's keys edit through MultiTap. The visitor's own on-screen keyboard stays closed.
-->
<script lang="ts">
  import type { MultiTap } from "./multitap.svelte";
  interface Props { value: string; tap?: MultiTap; class?: string; label?: string; el?: HTMLInputElement; auto?: boolean; select?: boolean; placeholder?: string; onfocus?: () => void }
  let { value = $bindable(), tap, class: cls = "", label = "", el = $bindable(), auto = true, select = false, placeholder = "", onfocus }: Props = $props();
  $effect(() => {
    if (!auto || !el) return;
    el.focus({ preventScroll: true });
    if (select) el.select(); else el.setSelectionRange(el.value.length, el.value.length);
    return () => tap?.commit();
  });
</script>

<input class="tf {cls}" bind:this={el} bind:value inputmode="none" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label={label} {placeholder} {onfocus} />

<style>
  .tf { width: 100%; min-width: 0; font: inherit; color: inherit; background: transparent; border: 0; padding: 0; outline: 0; }
</style>
