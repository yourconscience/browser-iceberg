<!--
  The plain Adwaita title bar GNOME draws for windows without their own header (qutebrowser,
  servoshell, Flow): a centred bold title and the single close button. Double click restores the
  window or maximizes it again.
-->
<script lang="ts">
  import Icon from "$lib/Icon.svelte";
  interface Props { title: string; dark: boolean; onclose: () => void; close: string }
  let { title, dark, onclose, close }: Props = $props();
  let el = $state<HTMLElement>();
  let small = false;
  function toggle(e: MouseEvent) {
    if ((e.target as Element).closest("button")) return;
    small = !small;
    el?.dispatchEvent(new CustomEvent("simwindow", { detail: small ? "restore" : "maximize", bubbles: true }));
  }
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<header class="tbar" class:dark bind:this={el} ondblclick={toggle}><b>{title}</b><button onclick={onclose} aria-label={close} title={close}><Icon name="x" size="13px" /></button></header>

<style>
  .tbar { position: relative; flex: none; height: 36px; display: flex; align-items: center; justify-content: center; padding: 0 44px; background: #ebebed; color: #2e3436; border-bottom: 1px solid #d5d5d8; font: 14px/1 "Adwaita Sans", Cantarell, system-ui, sans-serif; user-select: none; }
  .tbar b { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; line-height: 1.4; }
  button { position: absolute; right: 8px; top: 6px; width: 24px; height: 24px; display: grid; place-items: center; padding: 0; border: 0; border-radius: 50%; background: rgba(0, 0, 0, .08); color: inherit; }
  button:hover { background: rgba(0, 0, 0, .15); }
  .dark { background: #2e2e32; color: #f6f5f4; border-color: #1c1c1f; }
  .dark button { background: rgba(255, 255, 255, .1); } .dark button:hover { background: rgba(255, 255, 255, .18); }
</style>
