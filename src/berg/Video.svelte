<!-- The 25 second video about the site. open() is called from the click itself, so phones let it start with sound. -->
<script lang="ts">
  import { tr } from "$lib/prefs.svelte";
  import Icon from "$lib/Icon.svelte";
  import { hush } from "$lib/music";

  let dialog: HTMLDialogElement;
  let video: HTMLVideoElement;

  export function open() {
    if (!video.src) { video.poster = "/video.jpg"; video.src = "/video.mp4"; }
    hush(true);
    dialog.showModal();
    video.currentTime = 0;
    video.play().catch(() => { /* the player's own button is on screen */ });
  }
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
<dialog bind:this={dialog} aria-label={tr("Видео об айсберге", "Video about the iceberg")} onclose={() => { video.pause(); hush(false); }} onkeydown={(e) => e.stopPropagation()}
  onclick={(e) => { e.stopPropagation(); if (e.target === dialog) dialog.close(); }}>
  <!-- svelte-ignore a11y_media_has_caption -->
  <video bind:this={video} controls playsinline preload="none" width="1920" height="1080"></video>
  <button onclick={() => dialog.close()} aria-label={tr("Закрыть", "Close")}><Icon name="x" size="22px" /></button>
</dialog>

<style>
  dialog { position: fixed; inset: 0; width: 100%; height: 100%; max-width: none; max-height: none; margin: 0; padding: 0; border: 0; background: transparent; overflow: hidden; }
  dialog[open] { display: grid; place-items: center; }
  dialog::backdrop { background: rgba(2, 8, 15, .9); }
  video { display: block; width: min(100vw, 1440px, calc((100vh - 128px) * 16 / 9)); width: min(100vw, 1440px, calc((100dvh - 128px) * 16 / 9)); height: auto; aspect-ratio: 16 / 9; background: #040912; }
  button { position: absolute; top: max(10px, env(safe-area-inset-top)); right: max(10px, env(safe-area-inset-right)); width: 48px; height: 48px; display: grid; place-items: center; border: 0; border-radius: 50%; background: rgba(255, 255, 255, .16); color: #fff; cursor: pointer; }
  button:hover { background: rgba(255, 255, 255, .26); }
  button:focus-visible { outline: 3px solid #ff7a45; outline-offset: 2px; }
  @media (min-width: 821px) { video { border-radius: 14px; width: min(92vw, 1440px, calc((100vh - 128px) * 16 / 9)); } }
  /* A phone on its side: the video takes the whole screen. */
  @media (max-height: 500px) and (orientation: landscape) { video { width: min(100vw, calc(100vh * 16 / 9)); width: min(100vw, calc(100dvh * 16 / 9)); } }
</style>
