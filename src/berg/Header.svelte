<!-- The site header over the ocean: name, which iceberg, depth, search, random, sounds, language, theme. -->
<script lang="ts">
  import { prefs, tr, type Mode } from "$lib/prefs.svelte";
  import { play } from "$lib/audio";
  import Icon from "$lib/Icon.svelte";
  import ModeSwitch from "./ModeSwitch.svelte";
  import { REPO } from "./text";

  interface Props { depth: string; tier: string; onsearch: () => void; onrandom: () => void; onhome: () => void; onmode: (m: Mode) => void }
  let { depth, tier, onsearch, onrandom, onhome, onmode }: Props = $props();

  const mac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
  const themes = ["auto", "light", "dark", "cursed"] as const;
  const themeIcon = $derived(prefs.theme === "auto" ? "circle-half" : prefs.theme === "light" ? "sun" : prefs.cursed ? "skull" : "moon");
  const themeLabel = $derived(
    prefs.theme === "auto" ? tr("Тема: как в системе", "Theme: system") : prefs.theme === "light" ? tr("Тема: светлая", "Theme: light") : prefs.cursed ? tr("Тема: проклятая", "Theme: cursed") : tr("Тема: тёмная", "Theme: dark"),
  );
  function cycleTheme() { prefs.setTheme(themes[(themes.indexOf(prefs.theme) + 1) % themes.length]); play("click"); }
  function toggleSound() { prefs.setSound(!prefs.sound); play("chime"); }
  function toggleMusic() { prefs.setMusic(!prefs.music); }
  function toggleLang() { prefs.setLang(prefs.lang === "ru" ? "en" : "ru"); play("click"); }
</script>

<header class="top">
  <a class="brand" href="#/" onclick={(e) => { e.preventDefault(); onhome(); }} aria-label={tr("Айсберг браузеров: наверх", "The Browser Iceberg: to the top")}>
    <span class="bi" aria-hidden="true"><i></i></span><span class="bt">{tr("Айсберг браузеров", "The Browser Iceberg")}</span>
  </a>
  <ModeSwitch {onmode} />
  <div class="right">
    <div class="depth" aria-live="polite"><b>{depth}</b><span>{tier}</span></div>
    <button class="search" onclick={onsearch} aria-label={tr("Найти браузер", "Find a browser")} title={tr("Найти браузер", "Find a browser") + (mac ? " (⌘K)" : " (Ctrl K)")} aria-keyshortcuts={mac ? "Meta+K /" : "Control+K /"}><Icon name="magnifying-glass" size="20px" /></button>
    <button class="ib wide" onclick={onrandom} title={tr("Случайный браузер", "Random browser")} aria-label={tr("Случайный браузер", "Random browser")}><Icon name="shuffle" size="20px" /></button>
    <button class="ib wide" onclick={toggleSound} aria-pressed={prefs.sound} title={prefs.sound ? tr("Звуки включены", "Sounds on") : tr("Звуки выключены", "Sounds off")} aria-label={tr("Звуки", "Sounds")}><Icon name={prefs.sound ? "speaker-high" : "speaker-slash"} size="20px" /></button>
    <button class="ib" class:playing={prefs.music} onclick={toggleMusic} aria-pressed={prefs.music} title={prefs.music ? tr("Музыка глубины: играет", "Music of the depths: on") : tr("Музыка глубины: выключена", "Music of the depths: off")} aria-label={tr("Музыка глубины", "Music of the depths")}><Icon name="music-notes" size="20px" /></button>
    <button class="ib lang" onclick={toggleLang} title={prefs.lang === "ru" ? "English" : "Русский"} aria-label={prefs.lang === "ru" ? "Switch to English" : "Переключить на русский"}>{prefs.lang === "ru" ? "EN" : "RU"}</button>
    <button class="ib" onclick={cycleTheme} title={themeLabel} aria-label={themeLabel}><Icon name={themeIcon} size="20px" /></button>
    <a class="ib" href={REPO} target="_blank" rel="noopener" title={tr("Исходный код на GitHub", "Source code on GitHub")} aria-label={tr("Исходный код на GitHub", "Source code on GitHub")}><Icon name="github-logo" size="20px" /></a>
  </div>
</header>

<style>
  .top { position: fixed; inset: 0 0 auto; z-index: 40; height: var(--hdr-h); display: flex; align-items: center; gap: 12px;
    padding: 0 max(16px, env(safe-area-inset-right)) 0 max(16px, env(safe-area-inset-left)); color: var(--ink);
    background: color-mix(in srgb, var(--panel) 90%, transparent); border-bottom: 1px solid var(--line-soft);
    backdrop-filter: blur(16px) saturate(1.4); }
  .brand { display: flex; align-items: center; gap: 10px; min-height: 44px; min-width: 0; color: inherit; text-decoration: none; font: 600 15px/1.1 var(--font-d); letter-spacing: -.01em; }
  .bt { white-space: nowrap; }
  .bi { position: relative; flex: none; width: 30px; height: 30px; border-radius: 9px; overflow: hidden; background: linear-gradient(var(--sky-2) 0 52%, var(--w2) 52%); box-shadow: inset 0 0 0 1px var(--line-soft); }
  .bi i { position: absolute; inset: 5px 6px 4px; background: linear-gradient(100deg, var(--ice-hi) 52%, var(--ice-deep) 52%); clip-path: polygon(52% 0, 72% 30%, 100% 50%, 80% 100%, 24% 100%, 0 50%, 32% 26%); }
  .right { margin-left: auto; display: flex; align-items: center; gap: 2px; }
  .depth { display: flex; align-items: baseline; gap: 8px; height: 36px; padding: 0 14px; margin-right: 6px; border-radius: 999px; background: var(--chip); font-size: 13px; white-space: nowrap; }
  .depth b { font: 600 13px/36px var(--font-m); font-variant-numeric: tabular-nums; }
  .depth span { color: var(--muted); }
  button, a.ib { width: 44px; height: 44px; display: grid; place-items: center; flex: none; border: 0; border-radius: 999px; background: transparent; color: inherit; cursor: pointer; transition: background .2s, transform .15s; }
  :is(button, a.ib):hover { background: var(--hover); }
  :is(button, a.ib):active { transform: scale(.95); }
  button[aria-pressed="true"] { color: var(--link); }
  button:focus-visible, a.ib:focus-visible, .brand:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; border-radius: 999px; }
  .playing { background: color-mix(in srgb, var(--accent) 16%, transparent); }
  .lang { font: 700 13px/1 var(--font-m); letter-spacing: .04em; }
  @media (max-width: 1320px) { .depth span { display: none; } }
  @media (max-width: 1180px) { .depth { display: none; } }
  /* On narrow screens this link stands with the buttons of the first screen. */
  @media (max-width: 820px) { a.ib { display: none; } }
  @media (max-width: 700px) {
    .top { padding-left: max(12px, env(safe-area-inset-left)); padding-right: max(6px, env(safe-area-inset-right)); gap: 6px; }
    .brand { font-size: 13.5px; flex: 0 1 auto; }
    .bt { white-space: normal; max-width: 8.2em; }
    .wide { display: none; }
  }
  @media (max-width: 380px) { .brand { font-size: 12px; gap: 7px; } }
  @media (max-width: 350px) { .bt { display: none; } }
</style>
