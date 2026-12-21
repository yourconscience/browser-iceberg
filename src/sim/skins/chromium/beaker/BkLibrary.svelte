<!--
  beaker://library/: the drives this Beaker knows. Your own drives (editable), the drives you host
  for other people, the ones you only visited, and the private system drive.
-->
<script lang="ts">
  import Icon from "$lib/Icon.svelte";
  import type { Cr } from "../kit.svelte";
  import type { Drive, Drives } from "./drives.svelte";
  import { short } from "./drives.svelte";

  interface Props { cr: Cr; drives: Drives; oncreate: () => void; onedit: (d: Drive) => void; onfork: (d: Drive) => void }
  let { cr, drives, oncreate, onedit, onfork }: Props = $props();
  const sim = $derived(cr.sim);
  const t = (ru: string, en: string) => cr.t(ru, en);
  let tab = $state<"mine" | "hosting" | "all">("all");

  const shown = $derived(drives.list.filter((d) => tab === "all" || (tab === "mine" ? d.own : d.hosting)));
  function remove(d: Drive) {
    sim.confirm(d.own ? t(`Удалить драйв «${d.title}» с этого компьютера?`, `Delete "${d.title}" from this computer?`) : t(`Убрать «${d.title}» из библиотеки?`, `Remove "${d.title}" from your library?`), () => drives.drop(d.key), { title: t("Библиотека", "Library") });
  }
</script>

<div class="lib">
  <aside>
    <h1>{t("Библиотека", "Library")}</h1>
    {#each [["all", t("Все драйвы", "All drives")], ["mine", t("Мои драйвы", "My drives")], ["hosting", t("Я раздаю", "Hosting")]] as [id, n] (id)}
      <button class:on={tab === id} onclick={() => (tab = id as typeof tab)}>{n}</button>
    {/each}
    <button class="new" onclick={oncreate}><Icon name="plus" size="14px" />{t("Новый гипердрайв", "New Hyperdrive")}</button>
  </aside>
  <section>
    {#each shown as d (d.key)}
      <div class="row">
        <span class="ic" class:priv={d.key === "private"}><Icon name={d.key === "private" ? "lock-key" : "hard-drives"} size="18px" /></span>
        <button class="name" onclick={() => sim.go(drives.url(d))}>
          <b>{d.key === "private" ? t("Мой приватный драйв", "My Private Drive") : d.title}</b>
          <small>hyper://{short(d.key)}/ {#if d.forkOf}· {t("форк", "fork")}{d.label ? ` "${d.label}"` : ""}{/if}</small>
        </button>
        <span class="tag">{d.key === "private" ? t("Приватный", "Private") : d.own ? t("Мой", "Mine") : d.hosting ? t("Раздаю", "Hosting") : t("Посещён", "Visited")}</span>
        <span class="peers" title={t("Участники сети", "Peers")}><Icon name="share-network" size="13px" />{d.peers.length}</span>
        <span class="acts">
          {#if d.own && d.key !== "private"}<button onclick={() => onedit(d)}>{t("Править", "Edit")}</button>{/if}
          {#if d.key !== "private"}<button onclick={() => onfork(d)}>{t("Форк", "Fork")}</button>{/if}
          {#if !d.own}<button onclick={() => drives.setHosting(d, !d.hosting)}>{d.hosting ? t("Не раздавать", "Stop hosting") : t("Раздавать", "Host")}</button>{/if}
          {#if d.key !== "private"}<button class="rm" onclick={() => remove(d)} aria-label={t("Удалить", "Remove")} title={t("Удалить", "Remove")}><Icon name="trash-simple" size="14px" /></button>{/if}
        </span>
      </div>
    {:else}
      <p class="empty">{tab === "hosting" ? t("Вы пока не раздаёте чужие драйвы. Откройте чужой драйв и включите «Раздавать этот гипердрайв» в меню участников.", "You are not hosting anyone's drives yet. Open someone's drive and turn on Host This Hyperdrive in its peers menu.") : t("Здесь пока пусто.", "Nothing here yet.")}</p>
    {/each}
  </section>
</div>

<style>
  .lib { position: absolute; inset: 0; overflow: auto; display: flex; background: var(--bk-page, #fff); color: var(--bk-ink, #333); font: 13px/1.4 var(--cr-font, system-ui); }
  aside { flex: 0 0 200px; display: flex; flex-direction: column; gap: 2px; padding: 18px 10px; border-right: 1px solid var(--bk-line, #e3e3e8); }
  h1 { margin: 0 8px 10px; font-size: 18px; font-weight: 600; }
  aside button { display: flex; align-items: center; gap: 6px; min-height: 30px; padding: 0 10px; border: 0; border-radius: 4px; background: transparent; color: inherit; font: inherit; text-align: left; cursor: default; }
  aside button:hover { background: var(--bk-hover, rgba(0, 0, 0, .05)); }
  aside button.on { background: #2864dc; color: #fff; }
  aside .new { margin-top: 12px; color: #2864dc; }
  section { flex: 1; min-width: 0; padding: 14px 18px; }
  .row { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; padding: 8px 4px; border-bottom: 1px solid var(--bk-line, #eee); }
  .ic { width: 30px; height: 30px; flex: none; display: grid; place-items: center; border-radius: 6px; background: linear-gradient(160deg, #3a7bf0, #1f4fbf); color: #fff; }
  .ic.priv { background: #6b7280; }
  .name { flex: 1 1 200px; min-width: 0; display: grid; padding: 0; border: 0; background: none; color: inherit; font: inherit; text-align: left; cursor: pointer; }
  .name b { font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .name small { color: var(--bk-muted, #778); font: 11px/1.4 ui-monospace, Menlo, monospace; }
  .name:hover b { text-decoration: underline; }
  .tag { padding: 1px 7px; border-radius: 9px; background: var(--bk-hover, rgba(0, 0, 0, .05)); color: var(--bk-muted, #667); font-size: 11px; }
  .peers { display: flex; align-items: center; gap: 4px; color: var(--bk-muted, #667); min-width: 32px; }
  .acts { display: flex; gap: 4px; }
  .acts button { min-height: 26px; padding: 0 9px; border: 1px solid var(--bk-line, #d5d5dc); border-radius: 4px; background: var(--bk-btn, #fafafa); color: inherit; font: inherit; font-size: 12px; cursor: default; display: grid; place-items: center; }
  .acts button:hover { border-color: #9db5ef; }
  .empty { color: var(--bk-muted, #778); }
  @container (max-width: 560px) { .lib { flex-direction: column; } aside { flex: none; flex-direction: row; flex-wrap: wrap; border-right: 0; border-bottom: 1px solid var(--bk-line, #e3e3e8); padding: 10px; } h1 { width: 100%; margin-bottom: 4px; } aside .new { margin-top: 0; } section { padding: 8px 12px; } }
  @media (pointer: coarse) { aside button, .acts button { min-height: 40px; } .acts button.rm { min-width: 40px; } }
</style>
