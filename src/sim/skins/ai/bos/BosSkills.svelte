<!--
  neo's skills: saved workflows an agent can run again, as cards with the site they work on.
  Saved from a finished session or written by hand; Run hands the goal to a connected agent.
-->
<script lang="ts" module>
  export interface Skill { id: number; name: string; goal: string; site: string }
</script>

<script lang="ts">
  import Icon from "$lib/Icon.svelte";
  import AiFavicon from "../shared/AiFavicon.svelte";
  interface Props { skills: Skill[]; t: (ru: string, en: string) => string; runner: string; onrun: (s: Skill) => void; ondelete: (s: Skill) => void; onadd: (name: string, goal: string) => void }
  let { skills, t, runner, onrun, ondelete, onadd }: Props = $props();
  let adding = $state(false), name = $state(""), goal = $state("");
  function save(e: SubmitEvent) { e.preventDefault(); if (!goal.trim()) return; onadd(name.trim() || goal.trim().slice(0, 40), goal.trim()); name = ""; goal = ""; adding = false; }
</script>

<div class="sk">
  <div class="top"><div><h1>{t("Навыки", "Skills")}</h1><p>{t("Сохранённые сценарии, которые агент может повторить. Запускает их", "Saved workflows an agent can run again. Runs with")} <b>{runner || t("подключённый агент", "a connected agent")}</b>.</p></div>
    <button class="pri" onclick={() => (adding = !adding)} aria-expanded={adding}><Icon name={adding ? "x" : "plus"} />{adding ? t("Отмена", "Cancel") : t("Новый навык", "New skill")}</button></div>
  {#if adding}
    <form class="new" onsubmit={save}>
      <label><span>{t("Название", "Name")}</span><input bind:value={name} placeholder={t("Подписать гостевую книгу", "Sign the guestbook")} /></label>
      <label><span>{t("Что сделать", "What to do")}</span><input bind:value={goal} required placeholder={t("Распишись в гостевой книге Пингвина", "Sign Penguin's guestbook")} /></label>
      <button class="pri" type="submit"><Icon name="check" />{t("Сохранить", "Save")}</button>
    </form>
  {/if}
  {#if skills.length}
    <div class="grid">
      {#each skills as s (s.id)}
        <article>
          <header><span class="fav"><AiFavicon url={s.site} size={18} /></span><small>{s.site.split("/")[0] || t("любой сайт", "any site")}</small></header>
          <h2>{s.name}</h2><p>{s.goal}</p>
          <footer><button class="run" onclick={() => onrun(s)}><Icon name="play" />{t("Запустить", "Run")}</button><button class="del" onclick={() => ondelete(s)} aria-label={t(`Удалить навык «${s.name}»`, `Delete skill “${s.name}”`)}><Icon name="trash" /></button></footer>
        </article>
      {/each}
    </div>
  {:else}<p class="none">{t("Навыков нет. Сохраните удачный сеанс из журнала или добавьте свой.", "No skills yet. Save a good session from the audit trail, or add your own.")}</p>{/if}
</div>

<style>
  .sk { max-width: 980px; margin: 0 auto; padding: 40px 32px; }
  .top { display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; margin-bottom: 22px; flex-wrap: wrap; }
  h1 { margin: 0; font: 700 38px/1.15 var(--bo-sans); letter-spacing: -.02em; } .top p { margin: 6px 0 0; color: var(--bo-muted); font-size: 15px; }
  .pri { display: inline-flex; align-items: center; gap: 8px; min-height: 42px; padding: 0 16px; border: 0; border-radius: 10px; background: var(--bo-acc); color: #fff; font: 600 14px/1 var(--bo-sans); cursor: pointer; }
  .new { display: grid; grid-template-columns: 1fr 2fr auto; gap: 12px; align-items: end; margin-bottom: 22px; padding: 16px; border-radius: 14px; background: var(--bo-card); box-shadow: 0 0 0 1px var(--bo-line); }
  label { display: grid; gap: 6px; } label span { color: var(--bo-muted); font-size: 13px; }
  input { min-height: 42px; padding: 0 12px; border: 1px solid var(--bo-line); border-radius: 9px; background: var(--bo-bg); color: var(--bo-ink); font: inherit; font-size: 15px; } input:focus { outline: 2px solid var(--bo-acc); outline-offset: -1px; }
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 14px; }
  article { display: flex; flex-direction: column; gap: 8px; padding: 18px; border-radius: 16px; background: var(--bo-card); box-shadow: 0 0 0 1px var(--bo-line); }
  article header { display: flex; align-items: center; gap: 8px; } .fav { width: 32px; height: 32px; display: grid; place-items: center; border-radius: 9px; background: var(--bo-soft); } article small { color: var(--bo-muted); font: 12.5px/1 var(--bo-mono); }
  h2 { margin: 4px 0 0; font: 600 17px/1.3 var(--bo-sans); } article p { flex: 1; margin: 0; color: var(--bo-muted); font-size: 14px; line-height: 1.5; }
  footer { display: flex; gap: 8px; margin-top: 4px; }
  .run { display: inline-flex; align-items: center; gap: 7px; min-height: 40px; padding: 0 14px; border: 0; border-radius: 9px; background: var(--bo-soft); color: var(--bo-acc); font: 600 14px/1 var(--bo-sans); cursor: pointer; } .run:hover { background: var(--bo-acc); color: #fff; }
  .del { width: 40px; height: 40px; display: grid; place-items: center; margin-left: auto; border: 0; border-radius: 9px; background: none; color: var(--bo-muted); cursor: pointer; } .del:hover { background: #fde8e8; color: #b42318; }
  .none { color: var(--bo-muted); }
  @container (max-width: 760px) { .sk { padding: 22px 14px; } h1 { font-size: 30px; } .new { grid-template-columns: 1fr; } }
</style>
