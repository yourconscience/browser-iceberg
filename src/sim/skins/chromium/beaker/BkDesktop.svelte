<!--
  beaker://desktop/, Beaker 1.1's new tab page (userland/desktop): links in the upper right
  (+ New Hyperdrive, My Library, Help), the Patreon support banner with its dismiss button, the
  "Welcome to Beaker 1.1!" release notice and pinned bookmarks as thumbnails with a + tile.
  Thumbnails are drawn monograms here, not screenshots of the sites.
-->
<script lang="ts">
  import Icon from "$lib/Icon.svelte";
  import type { Cr } from "../kit.svelte";
  import { favOf } from "../kit.svelte";
  import type { Drives } from "./drives.svelte";
  import { fromHyper, toHyper, split } from "./drives.svelte";

  interface Props { cr: Cr; drives: Drives; oncreate: () => void }
  let { cr, drives, oncreate }: Props = $props();
  const sim = $derived(cr.sim);
  const t = (ru: string, en: string) => cr.t(ru, en);

  interface Pin { url: string; title: string }
  // svelte-ignore state_referenced_locally
  let pins = $state<Pin[]>(cr.sim.getState<Pin[]>("bk.pins", [
    { url: "home.ice/", title: cr.t("Льдина", "The Floe") },
    { url: "hyper.ice/9f3c1e7a52b04d68c9e1f0a7b3d25c4e8a61f9d07b2c35e4a8d1c6f0b9e7a234/", title: "Penguin's Hyperdrive" },
    { url: "wiki.ice/beaker", title: cr.t("Энциклопедия: Beaker", "Encyclopedia: Beaker") },
    { url: "news.ice/", title: cr.t("Ледовые ведомости", "The Ice Gazette") },
  ]));
  // svelte-ignore state_referenced_locally
  let banner = $state(!cr.sim.getState("bk.banner", false));
  // svelte-ignore state_referenced_locally
  let notice = $state(!cr.sim.getState("bk.notice", false));
  const savePins = (p: Pin[]) => { pins = p; sim.setState("bk.pins", p); };

  function thumb(p: Pin) {
    const h = split(p.url);
    if (h) { const d = drives.get(h.key); return { bg: "linear-gradient(160deg, #3a7bf0, #1f4fbf)", ch: (d?.title ?? p.title).slice(0, 1).toUpperCase() }; }
    return favOf(p.url, cr.ru) ?? { bg: "#8a94a6", ch: p.title.slice(0, 1).toUpperCase() };
  }
  function add() {
    sim.prompt(t("Адрес закладки", "Bookmark URL"), "", (v) => {
      const raw = v.trim();
      if (!raw) return;
      const url = fromHyper(raw) ?? raw.replace(/^[a-z]+:\/\//i, "");
      sim.prompt(t("Название", "Title"), toHyper(url) ? t("Гипердрайв", "Hyperdrive") : url.split("/")[0], (n) => {
        savePins([...pins.filter((x) => x.url !== url), { url, title: n.trim() || url }]);
      }, { title: t("Новая закладка", "New bookmark") });
    }, { title: t("Новая закладка", "New bookmark") });
  }
  function remove(p: Pin) {
    sim.confirm(t(`Убрать «${p.title}» с рабочего стола?`, `Unpin "${p.title}" from the desktop?`), () => savePins(pins.filter((x) => x !== p)), { title: t("Закладка", "Bookmark") });
  }
</script>

<div class="desk">
  <nav class="tr">
    <button class="lk" onclick={oncreate}>+ {t("Новый гипердрайв", "New Hyperdrive")}</button>
    <button class="lk" onclick={() => sim.go("about:library")}>{t("Моя библиотека", "My Library")}</button>
    <button class="lk" onclick={() => cr.open("help")}>{t("Справка", "Help")}</button>
  </nav>
  {#if banner}
    <div class="banner">
      <span><Icon name="heart" size="14px" /> {t("Поддержите Beaker на Patreon и помогите нам делать peer-to-peer программы!", "Support Beaker through Patreon and help us build peer-to-peer software!")}</span>
      <button class="x" onclick={() => { banner = false; sim.setState("bk.banner", true); }} aria-label={t("Закрыть", "Dismiss")} title={t("Закрыть", "Dismiss")}><Icon name="x" size="14px" /></button>
    </div>
  {/if}
  <main>
    {#if notice}
      <button class="notice" onclick={() => { notice = false; sim.setState("bk.notice", true); sim.go("wiki.ice/beaker"); }}>
        <Icon name="rocket" size="15px" /><b>{t("Добро пожаловать в Beaker 1.1!", "Welcome to Beaker 1.1!")}</b> {t("Нажмите, чтобы узнать, что нового.", "Click here to see what's new.")}
      </button>
    {/if}
    <div class="pins">
      {#each pins as p (p.url)}
        {@const f = thumb(p)}
        <div class="pin">
          <button class="go" onclick={() => sim.go(p.url)} oncontextmenu={(e) => { e.preventDefault(); remove(p); }} title={toHyper(p.url) ?? p.url}>
            <span class="th"><i style:background={f.bg}>{f.ch}</i></span>
            <span class="ti">{p.title}</span>
          </button>
          <button class="rm" onclick={() => remove(p)} aria-label={t(`Убрать: ${p.title}`, `Unpin ${p.title}`)} title={t("Убрать", "Unpin")}><Icon name="x" size="12px" /></button>
        </div>
      {/each}
      <button class="pin add" onclick={add} aria-label={t("Добавить закладку", "Add a bookmark")} title={t("Добавить закладку", "Add a bookmark")}><span class="th"><Icon name="plus" size="22px" /></span></button>
    </div>
  </main>
</div>

<style>
  .desk { position: absolute; inset: 0; overflow: auto; background: var(--bk-page, #fff); color: var(--bk-ink, #333); font: 13px/1.4 var(--cr-font, system-ui); }
  .tr { display: flex; justify-content: flex-end; flex-wrap: wrap; gap: 4px 18px; padding: 12px 18px 0; }
  .lk { border: 0; padding: 4px 0; background: none; color: var(--bk-ink, #333); font: inherit; cursor: pointer; }
  .lk:hover { text-decoration: underline; }
  .banner { display: flex; align-items: center; gap: 10px; margin: 12px 18px 0; padding: 8px 8px 8px 14px; border-radius: 4px; background: var(--bk-banner, #f4f6fb); color: var(--bk-muted, #556); }
  .banner span { flex: 1; display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
  .x { width: 28px; height: 28px; flex: none; display: grid; place-items: center; border: 0; border-radius: 4px; background: transparent; color: inherit; cursor: default; }
  .x:hover { background: rgba(0, 0, 0, .06); }
  main { max-width: 820px; margin: 0 auto; padding: 40px 20px 60px; }
  .notice { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; width: 100%; margin: 0 0 26px; padding: 12px 16px; border: 1px solid var(--bk-notice-line, #d8e2fb); border-radius: 6px; background: var(--bk-notice, #f2f6ff); color: #2864dc; font: inherit; text-align: left; cursor: pointer; }
  .notice b { font-weight: 600; }
  .pins { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 16px; }
  .pin { position: relative; }
  .go, .add { width: 100%; display: grid; gap: 6px; padding: 0; border: 0; background: none; color: inherit; font: inherit; text-align: center; cursor: pointer; }
  .th { height: 96px; display: grid; place-items: center; border: 1px solid var(--bk-line, #e3e3e8); border-radius: 4px; background: var(--bk-thumb, #f7f7fa); color: var(--bk-muted, #889); }
  .go:hover .th, .add:hover .th { border-color: #9db5ef; }
  .th i { width: 44px; height: 44px; display: grid; place-items: center; border-radius: 9px; color: #fff; font: 700 20px/1 var(--cr-font, system-ui); font-style: normal; }
  .ti { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 12px; }
  .rm { position: absolute; top: 4px; right: 4px; width: 22px; height: 22px; display: grid; place-items: center; border: 0; border-radius: 50%; background: rgba(0, 0, 0, .55); color: #fff; opacity: 0; cursor: default; }
  .pin:hover .rm, .rm:focus-visible { opacity: 1; }
  @media (pointer: coarse) { .rm { opacity: 1; width: 40px; height: 40px; top: 0; right: 0; background: rgba(0, 0, 0, .4); border-radius: 0 4px 0 8px; } .lk { min-height: 40px; } .x { width: 40px; height: 40px; } }
  @container (max-width: 520px) { .pins { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; } main { padding: 24px 14px 40px; } .th { height: 80px; } }
</style>
