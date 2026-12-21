<!--
  Beaker's drive dialogs: New Hyperdrive (Title, Description, Tags), Fork Drive (a label for the
  fork) and Drive Properties of your own drive. The fields are the ones of the 1.x create and fork
  dialogs; "From Folder" and "From Git Repo" are left out, a simulation has no folder to read.
-->
<script lang="ts">
  import type { Cr } from "../kit.svelte";
  import type { Mode } from "./drives.svelte";
  import { short } from "./drives.svelte";

  interface Props { cr: Cr; mode: Mode; onclose: () => void; ondone: (v: { title: string; desc: string; tags: string; label: string }) => void }
  let { cr, mode, onclose, ondone }: Props = $props();
  const t = (ru: string, en: string) => cr.t(ru, en);

  // svelte-ignore state_referenced_locally
  const src = mode.kind === "new" ? null : mode.d;
  let title = $state(src?.title ?? "");
  let desc = $state(src?.desc ?? "");
  let tags = $state(src?.tags ?? "");
  let label = $state("");
  let first = $state<HTMLInputElement>();
  $effect(() => { first?.focus(); });

  const head = $derived(mode.kind === "new" ? t("Новый гипердрайв", "New Hyperdrive") : mode.kind === "fork" ? t("Форк драйва", "Fork Drive") : t("Свойства драйва", "Drive Properties"));
  function submit(e: SubmitEvent) {
    e.preventDefault();
    ondone({ title: title.trim(), desc: desc.trim(), tags: tags.trim(), label: label.trim() });
  }
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class="scrim" onclick={(e) => { if (e.target === e.currentTarget) onclose(); }}>
  <form class="dlg" aria-label={head} onsubmit={submit}>
    <h2>{head}</h2>
    {#if mode.kind === "fork"}
      <p class="sub">{t("Копия", "A copy of")} <b>{mode.d.title}</b> <code>hyper://{short(mode.d.key)}/</code>. {t("Копия будет вашей: её можно править.", "The copy is yours to edit.")}</p>
      <label><span>{t("Метка форка", "Fork label")}</span><input bind:this={first} bind:value={label} placeholder={t("например, dev", "e.g. dev")} /></label>
    {:else}
      <label><span>{t("Название", "Title")}</span><input bind:this={first} bind:value={title} placeholder={t("Мой сайт", "My website")} /></label>
      <label><span>{t("Описание", "Description")}</span><textarea bind:value={desc} rows="2"></textarea></label>
      <label><span>{t("Теги", "Tags")}</span><input bind:value={tags} placeholder={t("через пробел", "separated by spaces")} /></label>
    {/if}
    <div class="acts">
      <button type="button" onclick={onclose}>{t("Отмена", "Cancel")}</button>
      <button type="submit" class="pri">{mode.kind === "new" ? t("Создать", "Create Drive") : mode.kind === "fork" ? t("Создать форк", "Create Fork") : t("Сохранить", "Save")}</button>
    </div>
  </form>
</div>

<style>
  .scrim { position: absolute; inset: 0; z-index: 120; display: grid; place-items: start center; padding-top: 70px; background: rgba(0, 0, 0, .25); }
  .dlg { width: min(460px, calc(100% - 24px)); box-sizing: border-box; padding: 18px 20px 16px; border-radius: 6px; background: var(--bk-dlg, #fff); color: var(--bk-ink, #333); box-shadow: 0 10px 40px rgba(0, 0, 0, .3); font: 13px/1.4 var(--cr-font, system-ui); }
  h2 { margin: 0 0 12px; font-size: 17px; font-weight: 600; }
  .sub { margin: 0 0 12px; color: var(--bk-muted, #666); }
  .sub code { font-size: 12px; }
  label { display: grid; gap: 4px; margin-bottom: 10px; }
  label span { font-weight: 600; font-size: 12px; color: var(--bk-muted, #555); }
  input, textarea { box-sizing: border-box; width: 100%; padding: 6px 8px; border: 1px solid var(--bk-line, #ccc); border-radius: 4px; background: var(--bk-field, #fff); color: inherit; font: inherit; resize: vertical; }
  input:focus, textarea:focus { outline: 0; border-color: #2864dc; box-shadow: 0 0 0 2px rgba(40, 100, 220, .2); }
  .acts { display: flex; justify-content: flex-end; gap: 8px; margin-top: 14px; }
  .acts button { min-height: 30px; padding: 0 14px; border: 1px solid var(--bk-line, #ccc); border-radius: 4px; background: var(--bk-btn, #fafafa); color: inherit; font: inherit; cursor: default; }
  .acts .pri { border-color: #2864dc; background: #2864dc; color: #fff; }
  @media (pointer: coarse) { .acts button { min-height: 42px; } input { min-height: 40px; } }
</style>
