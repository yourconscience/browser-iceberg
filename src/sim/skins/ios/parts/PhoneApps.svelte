<!-- Two small apps of the phone: Settings (appearance, language, wallpaper, default browser) and Notes. -->
<script lang="ts" module>
  export const WALLS: Record<string, [string, string]> = {
    ice: ["radial-gradient(90% 46% at 10% 30%, #a8e2ff, transparent 62%), radial-gradient(80% 50% at 96% 46%, #74b8ff, transparent 62%), radial-gradient(90% 60% at 10% 80%, #2f6fe0, transparent 66%), linear-gradient(170deg, #3c8fdc, #3f8fe8 55%, #123a8f)", "radial-gradient(90% 60% at 18% 8%, #1f4f86, transparent 60%), radial-gradient(80% 60% at 92% 30%, #123a78, transparent 62%), linear-gradient(170deg, #0b2348, #081530 55%, #030817)"],
    ember: ["radial-gradient(80% 50% at 80% 12%, #ffd9a0, transparent 62%), radial-gradient(90% 60% at 10% 60%, #ff5f4a, transparent 66%), linear-gradient(170deg, #e8763a, #e8455a 55%, #5a1a6e)", "radial-gradient(80% 50% at 80% 12%, #7a3a1e, transparent 62%), radial-gradient(90% 60% at 10% 60%, #6b1726, transparent 66%), linear-gradient(170deg, #3a1a18, #1d0a1c 60%, #0b0410)"],
    moss: ["radial-gradient(80% 45% at 20% 34%, #d8f0a8, transparent 62%), radial-gradient(90% 60% at 90% 70%, #0f8f6f, transparent 66%), linear-gradient(170deg, #4aa56a, #2fa37a 58%, #0b4a4a)", "radial-gradient(80% 55% at 20% 10%, #2a4a2a, transparent 62%), radial-gradient(90% 60% at 90% 70%, #0a3a30, transparent 66%), linear-gradient(170deg, #12281e, #081a18 58%, #030c0c)"],
    iris: ["radial-gradient(80% 45% at 75% 36%, #ffc4ee, transparent 62%), radial-gradient(90% 60% at 10% 70%, #5f3bff, transparent 66%), linear-gradient(170deg, #8a63e8, #7c5cff 55%, #231a7a)", "radial-gradient(80% 55% at 75% 12%, #4a2a66, transparent 62%), radial-gradient(90% 60% at 10% 70%, #251a78, transparent 66%), linear-gradient(170deg, #1d1440, #0e0a2a 55%, #050414)"],
  };
</script>

<script lang="ts">
  import type { Sim } from "$lib/sim.svelte";
  import Icon from "$lib/Icon.svelte";
  import { nameOf } from "$lib/catalog";
  import { prefs } from "$lib/prefs.svelte";
  import { phoneOf, PHONE_APPS, OTHER_PHONES } from "./phone.svelte";
  let { sim, app, onback }: { sim: Sim; app: "settings" | "notes"; onback: () => void } = $props();
  const T = (ru: string, en: string) => sim.t(ru, en);
  // svelte-ignore state_referenced_locally
  const phone = phoneOf(sim);
  const me = $derived(nameOf(sim.b, sim.lang).replace(/ \(.*/, ""));
  let sel = $state<number | null>(null);
  const note = $derived(phone.notes.find((n) => n.id === sel));
  const THEMES = $derived<["light" | "dark" | "auto", string][]>([["light", T("Светлое", "Light")], ["dark", T("Тёмное", "Dark")], ["auto", T("Автоматически", "Automatic")]]);
  const when = (at: number) => new Date(at).toLocaleString(sim.lang === "ru" ? "ru-RU" : "en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
</script>

<div class="app" class:notes={app === "notes"}>
  {#if app === "settings"}
    <header><button class="i26-glass i26-round" onclick={onback} aria-label={T("На экран «Домой»", "Back to the Home Screen")}><Icon name="caret-left" size="22px" /></button></header>
    <h1>{T("Настройки", "Settings")}</h1>
    {#if phone.settings}
      <div class="i26-list"><button class="i26-row" onclick={() => { onback(); phone.home = false; phone.settings?.(); }}><span class="i26-ic" style:background={sim.b.mk[0]} style:color={sim.b.mk[1]}><b>{sim.b.mk[2]}</b></span><span class="grow">{me}<small>{T("Панель вкладок, конфиденциальность, чтение", "Tabs, privacy, reading")}</small></span><span class="chev"><Icon name="caret-right" size="15px" /></span></button></div>
    {/if}
    <p class="i26-h">{T("Экран и яркость", "Display & Brightness")}</p>
    <div class="i26-list th">
      {#each THEMES as [k, l] (k)}<button onclick={() => prefs.setTheme(k)} aria-pressed={prefs.theme === k}><i class={k}></i>{l}<span class="rd" class:on={prefs.theme === k}>{#if prefs.theme === k}<Icon name="check" size="14px" />{/if}</span></button>{/each}
    </div>
    <p class="i26-h">{T("Обои", "Wallpaper")}</p>
    <div class="i26-list wl">{#each Object.entries(WALLS) as [k, v] (k)}<button class:on={phone.wallpaper === k} style:background={v[sim.dark ? 1 : 0]} onclick={() => phone.setWall(k)} aria-label={k} aria-pressed={phone.wallpaper === k}></button>{/each}</div>
    <p class="i26-h">{T("Браузер по умолчанию", "Default Browser App")}</p>
    <div class="i26-list">{#each PHONE_APPS as b (b.id)}<button class="i26-row" onclick={() => phone.setDefault(b.id)}><span class="i26-ic" style:background={b.mk[0]} style:color={b.mk[1]}><b>{b.mk[2]}</b></span><span class="grow">{nameOf(b, sim.lang).replace(/ \(.*/, "")}</span>{#if phone.defaultBrowser === b.id}<span style:color="var(--c-blue)"><Icon name="check" size="20px" /></span>{/if}</button>{/each}</div>
    <p class="i26-f">{T("В нём открываются ссылки из «Заметок» и результаты поиска на экране «Домой».", "Links from Notes and Home Screen search results open in it.")}</p>
    <p class="i26-h">{T("Основные", "General")}</p>
    <div class="i26-list">
      <div class="i26-row"><span class="grow">{T("Звуки", "Sounds")}</span><button class="i26-sw" role="switch" aria-checked={prefs.sound} aria-label={T("Звуки", "Sounds")} onclick={() => { prefs.setSound(!prefs.sound); sim.sound("chime"); }}></button></div>
      <button class="i26-row" onclick={() => prefs.setLang("ru")}><span class="grow">Русский</span>{#if sim.lang === "ru"}<span style:color="var(--c-blue)"><Icon name="check" size="20px" /></span>{/if}</button>
      <button class="i26-row" onclick={() => prefs.setLang("en")}><span class="grow">English</span>{#if sim.lang === "en"}<span style:color="var(--c-blue)"><Icon name="check" size="20px" /></span>{/if}</button>
    </div>
    <div class="i26-list"><div class="i26-row"><span class="grow">{T("Браузеров на этом телефоне", "Browsers on this phone")}</span><span class="val">{PHONE_APPS.length}</span></div><div class="i26-row"><span class="grow">{T("На других телефонах", "On other phones")}</span><span class="val">{OTHER_PHONES.length}</span></div></div>
  {:else if note}
    <header><button class="i26-glass i26-round" onclick={() => (sel = null)} aria-label={T("Все заметки", "All notes")}><Icon name="caret-left" size="22px" /></button><span></span><button class="i26-glass i26-round" onclick={() => { phone.notes = phone.notes.filter((n) => n.id !== sel); phone.saveNotes(); sel = null; }} aria-label={T("Удалить заметку", "Delete note")}><Icon name="trash" size="21px" /></button></header>
    <p class="nd">{when(note.at)}</p>
    <textarea bind:value={note.text} oninput={() => phone.saveNotes()} aria-label={T("Текст заметки", "Note text")} spellcheck="false"></textarea>
    {#if note.url}<button class="nl" onclick={() => { onback(); phone.openIn(phone.defaultBrowser, note.url!); }}><Icon name="link" size="20px" /><span>{note.url}</span></button>{/if}
  {:else}
    <header><button class="i26-glass i26-round" onclick={onback} aria-label={T("На экран «Домой»", "Back to the Home Screen")}><Icon name="caret-left" size="22px" /></button></header>
    <h1>{T("Заметки", "Notes")}</h1>
    {#if phone.notes.length}
      <div class="i26-list">{#each phone.notes as n (n.id)}<button class="i26-row" onclick={() => (sel = n.id)}><span class="grow"><b class="nt">{n.text.split("\n")[0] || T("Новая заметка", "New Note")}</b><small>{when(n.at)}{n.url ? " · " + n.url : ""}</small></span></button>{/each}</div>
    {:else}<p class="none">{T("Здесь появятся заметки и страницы, сохранённые через «Поделиться».", "Notes, and pages saved from the Share sheet, appear here.")}</p>{/if}
    <button class="i26-glass i26-round new" onclick={() => (sel = phone.addNote(""))} aria-label={T("Новая заметка", "New note")}><Icon name="note-pencil" size="23px" /></button>
  {/if}
</div>

<style>
  .app { position: absolute; inset: 0; z-index: 30; padding: calc(var(--ios-top) + 4px) 0 calc(var(--kb) + 50px); background: var(--c-group); color: var(--c-ink); overflow: auto; scrollbar-width: none; animation: in .3s cubic-bezier(.2, .9, .3, 1); }
  @keyframes in { from { transform: scale(.7); opacity: 0; border-radius: 60px; } }
  :global(.i26.dark) .app { background: #000; } :global(.i26.dark) .app .i26-list { background: #1c1c1e; }
  .app.notes { display: flex; flex-direction: column; }
  header { display: flex; justify-content: space-between; padding: 4px 16px 6px; } header .i26-round { width: 44px; height: 44px; }
  h1 { margin: 4px 20px 16px; font: 700 34px/1.1 var(--ios-font); letter-spacing: -.02em; }
  .i26-ic b { font-size: 12px; font-weight: 750; }
  .th { display: grid; grid-template-columns: repeat(3, 1fr); padding: 16px 8px; } .th button { display: grid; justify-items: center; gap: 8px; border: 0; background: none; font-size: 14px; }
  .th i { width: 58px; height: 96px; border-radius: 12px; border: 1px solid var(--c-sep); background: linear-gradient(#fff 0 34%, #dfe9f7 34%); } .th i.dark { background: linear-gradient(#111 0 34%, #243248 34%); } .th i.auto { background: linear-gradient(90deg, #fff 50%, #1b2433 50%); }
  .rd { width: 22px; height: 22px; border-radius: 50%; border: 1.5px solid var(--c-ink3); display: grid; place-items: center; } .rd.on { background: var(--c-blue); border-color: var(--c-blue); color: #fff; }
  .wl { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; padding: 14px; } .wl button { aspect-ratio: .56; border-radius: 14px; border: 0; } .wl button.on { box-shadow: 0 0 0 2px var(--c-cell), 0 0 0 4.5px var(--c-blue); }
  .nt { font-weight: 600; display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .none { margin: 22vh 46px 0; text-align: center; color: var(--c-ink2); }
  .new { position: absolute; right: 20px; bottom: 40px; color: #d99a00 !important; }
  .nd { margin: 4px 0 8px; text-align: center; font-size: 13px; color: var(--c-ink2); }
  textarea { flex: 1; min-height: 120px; margin: 0 20px; padding: 0; border: 0; resize: none; background: none; color: inherit; font-size: 19px !important; line-height: 1.4; outline: 0; }
  .nl { display: flex; align-items: center; gap: 10px; margin: 10px 16px; min-height: 52px; padding: 0 16px; border: 0; border-radius: 20px; background: var(--c-cell); color: var(--c-blue) !important; }
</style>
