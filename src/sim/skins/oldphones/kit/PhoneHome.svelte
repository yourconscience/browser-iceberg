<!--
  The phone's own screens when the browser is closed with the red key: the idle screen (a snippet of
  the device), dialling, the icon menu with the browsers of this device, messages, contacts, calendar,
  wallpapers. Themed with --h-* (here) and --a-* (PhoneAppView) variables.
-->
<script lang="ts" module>
  export const WALLS = [
    "radial-gradient(90% 60% at 70% 18%, #fff8, transparent 60%), linear-gradient(180deg, #0d3b66, #1f7fb3 46%, #9bdcf2 58%, #0c5579 59%, #062a40)",
    "radial-gradient(60% 40% at 30% 30%, #ffd9a0, transparent 70%), linear-gradient(180deg, #43275e, #c2506a 48%, #ffb36b 60%, #3a1d45 61%, #160a20)",
    "conic-gradient(from 210deg at 60% 40%, #0a3d2c, #2fa36b, #b6e36f, #2fa36b, #0a3d2c)",
    "repeating-linear-gradient(115deg, #20252e 0 14px, #2a313d 14px 28px)",
  ];
</script>
<script lang="ts">
  import type { Snippet } from "svelte";
  import type { Sim } from "$lib/sim.svelte";
  import type { Browser } from "$lib/catalog";
  import { BROWSERS, nameOf } from "$lib/catalog";
  import { mark } from "$lib/icons.js";
  import Icon from "$lib/Icon.svelte";
  import type { Handset } from "./handset.svelte";
  import type { PhoneApps } from "./apps.svelte";
  import PhoneAppView from "./PhoneAppView.svelte";
  import { reveal } from "./menu.svelte";

  interface Props { sim: Sim; b: Browser; hs: Handset; apps: PhoneApps; cols?: number; status?: Snippet; idle: Snippet; center?: string; labels?: boolean; wall?: number; class?: string }
  let { sim, b, hs, apps, cols = 3, status, idle, center, labels = true, wall = $bindable(0), class: cls = "" }: Props = $props();
  const t = (ru: string, en: string) => sim.t(ru, en);
  let menu = $state(false);
  let sel = $state(0);

  const browsers = $derived([b, ...BROWSERS.filter((x) => x.sim.desk === b.sim.desk && x.id !== b.id)]);
  interface Tile { label: string; icon?: string; b?: Browser; act: () => void; col: string; badge?: number }
  const tiles = $derived<Tile[]>([
    ...browsers.map((x) => ({ label: nameOf(x, sim.lang), b: x, col: "#fff", act: () => { if (x.id === b.id) { menu = false; hs.toApp(); } else location.hash = "#/run/" + x.id; } })),
    { label: t("Сообщения", "Messages"), icon: "envelope-simple", col: "#f2b134", badge: apps.unread, act: () => apps.open("messages") },
    { label: t("Контакты", "Contacts"), icon: "users", col: "#5cc38a", act: () => apps.open("contacts") },
    { label: t("Календарь", "Calendar"), icon: "calendar-blank", col: "#ff7b6b", act: () => apps.open("calendar") },
    { label: t("Обои", "Wallpaper"), icon: "image", col: "#59a7f0", act: () => { wall = (wall + 1) % WALLS.length; sim.setState("wall", wall); menu = false; } },
    { label: t("Карточка", "About"), icon: "info", col: "#b294ee", act: () => sim.info() },
    { label: t("Выключить", "Switch off"), icon: "power", col: "#e0e4ea", act: () => sim.exit() },
  ]);
  // svelte-ignore state_referenced_locally
  wall = sim.getState("wall", wall);

  // svelte-ignore state_referenced_locally
  hs.onHomeKey = (k) => {
    if (apps.app) return apps.key(k);
    if (menu) {
      const n = tiles.length;
      if (k === "ArrowRight") sel = (sel + 1) % n;
      else if (k === "ArrowLeft") sel = (sel + n - 1) % n;
      else if (k === "ArrowDown") sel = sel + cols < n ? sel + cols : sel % cols;
      else if (k === "ArrowUp") sel = sel - cols >= 0 ? sel - cols : Math.min(n - 1, sel + cols * Math.floor((n - 1) / cols));
      else if (k === "Enter" || k === "SoftLeft") tiles[sel].act();
      else if (k === "SoftRight" || k === "GoBack" || k === "EndCall" || k === "Escape" || k === "Backspace") menu = false;
      else if (/^[1-9]$/.test(k) && tiles[+k - 1]) { sel = +k - 1; tiles[sel].act(); }
      else if (k === "Call") apps.open("contacts");
      return true;
    }
    if (apps.dialKey(k)) return true;
    if (k === "Enter" || k === "ContextMenu" || k === "Home") { menu = true; return true; }
    if (k === "SoftLeft") { apps.open("messages"); return true; }
    if (k === "SoftRight") { hs.toApp(); return true; }
    if (/^Arrow/.test(k)) { if (k === "ArrowDown") apps.open("contacts"); else if (k === "ArrowRight") apps.open("calendar"); else menu = true; return true; }
    return false;
  };
</script>

<div class="ho {cls}" style:--wall={WALLS[wall % WALLS.length]}>
  <div class="ho-st">{@render status?.()}</div>
  <div class="ho-m">
    {#if apps.app}
      <PhoneAppView {apps} />
    {:else if menu}
      <div class="ho-menu">
        <div class="ho-t">{tiles[sel].label}</div>
        <div class="ho-g" data-scroll style:grid-template-columns="repeat({cols}, 1fr)">
          {#each tiles as x, i (x.label)}
            <button type="button" tabindex="-1" class:sel={i === sel} aria-label={x.label} onclick={() => { sel = i; x.act(); }} {@attach reveal(i === sel)}>
              <span class="ho-i" style:--c={x.col}>{#if x.b}{@html mark(x.b, "ho-mk")}{:else}<Icon name={x.icon!} size="100%" />{/if}{#if x.badge}<em>{x.badge}</em>{/if}</span>
              {#if labels}<small>{x.label}</small>{/if}
            </button>
          {/each}
        </div>
      </div>
    {:else}
      <div class="ho-idle">
        {@render idle()}
        {#if apps.dial}<div class="ho-dial">{apps.dial}</div>{/if}
      </div>
    {/if}
  </div>
  {#if !apps.app}
    <div class="ho-s">
      {#if menu}
        <button type="button" tabindex="-1" onclick={() => hs.press("SoftLeft")}>{t("Выбрать", "Select")}</button><button type="button" tabindex="-1" onclick={() => hs.press("SoftRight")}>{t("Назад", "Back")}</button>
      {:else if apps.dial}
        <button type="button" tabindex="-1" onclick={() => hs.press("SoftLeft")}>{t("Вызов", "Call")}</button><button type="button" tabindex="-1" onclick={() => hs.press("SoftRight")}>{t("Стереть", "Clear")}</button>
      {:else}
        <button type="button" tabindex="-1" onclick={() => hs.press("SoftLeft")}>{t("Сообщ.", "Messages")}</button>
        <button type="button" tabindex="-1" class="c" onclick={() => hs.press("Enter")}>{center ?? t("Меню", "Menu")}</button>
        <button type="button" tabindex="-1" onclick={() => hs.press("SoftRight")}>{t("Браузер", "Browser")}</button>
      {/if}
    </div>
  {/if}
</div>

<style>
  .ho { position: absolute; inset: 0; z-index: 30; display: flex; flex-direction: column; color: var(--h-ink, #fff); background: var(--h-bg, var(--wall)); font: var(--h-font, 13px/1.2 sans-serif); user-select: none; -webkit-user-select: none; }
  .ho button { font: inherit; color: inherit; cursor: default; }
  .ho-st { flex: none; position: relative; z-index: 2; background: var(--h-st, transparent); }
  .ho-m { position: relative; flex: 1; min-height: 0; }
  .ho-idle { position: absolute; inset: 0; display: flex; flex-direction: column; }
  .ho-dial { position: absolute; left: 0; right: 0; bottom: 0; padding: 8px 10px; background: var(--h-dial, rgba(255, 255, 255, .92)); color: var(--h-dial-ink, #111); font-size: 1.7em; text-align: right; overflow-wrap: anywhere; }
  .ho-menu { position: absolute; inset: 0; display: flex; flex-direction: column; background: var(--h-menu, rgba(10, 18, 30, .78)); color: var(--h-menu-ink, #fff); }
  .ho-t { flex: none; padding: 4px 8px; text-align: center; font-weight: 700; background: var(--h-t, transparent); }
  .ho-g { flex: 1; min-height: 0; overflow-y: auto; scrollbar-width: none; display: grid; align-content: space-evenly; gap: 2px; padding: 2px 6px 6px; }
  .ho-g button { display: grid; justify-items: center; align-content: center; gap: 3px; min-width: 0; padding: 5px 2px; border: 1px solid transparent; border-radius: var(--h-r, 6px); background: transparent; }
  .ho-g button.sel { background: var(--h-sel, rgba(255, 255, 255, .22)); border-color: var(--h-sel-b, rgba(255, 255, 255, .55)); color: var(--h-sel-ink, inherit); }
  .ho-g small { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: .85em; }
  .ho-i { position: relative; width: var(--h-i, 40px); height: var(--h-i, 40px); padding: 6px; border-radius: 10px; color: #14202e; background: radial-gradient(90% 70% at 30% 15%, rgba(255, 255, 255, .85), transparent 60%), var(--c); box-shadow: 0 1px 3px rgba(0, 0, 0, .45), inset 0 -4px 8px rgba(0, 0, 0, .16); }
  .ho-i :global(.ho-mk) { position: absolute; inset: 0; width: 100%; height: 100%; --s: var(--h-i, 40px); border-radius: 10px; }
  .ho-i em { position: absolute; right: -5px; top: -5px; min-width: 15px; height: 15px; padding: 0 3px; border-radius: 8px; display: grid; place-items: center; background: #e02b2b; color: #fff; font: 700 10px/1 sans-serif; }
  .ho-s { flex: none; display: grid; grid-auto-flow: column; grid-auto-columns: 1fr; align-items: center; min-height: var(--h-s-h, 20px); background: var(--h-s, rgba(0, 0, 0, .55)); color: var(--h-s-ink, #fff); }
  .ho-s button { border: 0; background: transparent; padding: 0 8px; text-align: left; white-space: nowrap; } .ho-s button:last-child { text-align: right; } .ho-s .c { text-align: center; font-weight: 700; padding: 0; }
</style>
