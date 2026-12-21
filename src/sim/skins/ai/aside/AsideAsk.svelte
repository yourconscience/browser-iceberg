<!--
  What a task needs from the person, as Aside shows it in the task and over the agent's tab: an
  approval before a post, a vault approval before a card is filled (always, with Touch ID), or a
  hand-off when a site needs a human.
-->
<script lang="ts">
  import Icon from "$lib/Icon.svelte";
  import type { Lane } from "../crew/crew.svelte";
  interface Props {
    lane: Lane;
    t: (ru: string, en: string) => string;
    /** Device check before the vault releases a card (Touch ID). Resolves true when passed. */
    verify: (what: string) => Promise<boolean>;
    /** Show the agent's tab, to step in there. */
    onshow?: () => void;
    small?: boolean;
  }
  let { lane, t, verify, onshow, small = false }: Props = $props();
  let always = $state(false);
  const a = $derived(lane.ask);
  async function card(scope: "once" | "task") {
    if (!(await verify(t(`оплатить картой ${a?.text}`, `pay with card ${a?.text}`)))) return;
    lane.answer(true, scope === "task");
  }
</script>

{#if a}
  <div class="aa" class:small role="group" aria-label={t("Нужно ваше решение", "Your decision is needed")}>
    {#if a.kind === "card"}
      <p class="k"><Icon name="lock-key" />Aside Vault</p>
      <p class="h">{t("Разрешить агенту оплату?", "Let the agent pay?")}</p>
      <p class="s">{a.title}. {t("Карта", "Card")} {a.text}. {t("Номер карты агент не увидит: хранилище само впишет его в форму.", "The agent never sees the number: the vault fills it into the form.")}</p>
      <div class="b"><button class="p" onclick={() => card("once")}><Icon name="fingerprint" />{t("Один раз", "Once")}</button><button onclick={() => card("task")}>{t("На эту задачу", "This task")}</button><button onclick={() => lane.answer(false)}>{t("Запретить", "Deny")}</button></div>
    {:else}
      <p class="k"><Icon name="shield-check" />{t("Нужно одобрение", "Approval required")}</p>
      <p class="h">{a.kind === "post" ? t("Опубликовать от вашего имени?", "Post this as you?") : t("Войти с сохранённым логином?", "Sign in with your saved login?")}</p>
      <p class="s">{a.site} · {a.text}</p>
      <label class="al"><input type="checkbox" bind:checked={always} />{t("Больше не спрашивать в этой задаче", "Don't ask again for this task")}</label>
      <div class="b"><button class="p" onclick={() => lane.answer(true, always)}><Icon name="check" />{t("Одобрить", "Approve")}</button><button onclick={() => lane.answer(false)}>{t("Не сейчас", "Not now")}</button></div>
    {/if}
  </div>
{:else if lane.state === "need" || lane.state === "you"}
  <div class="aa hand" class:small role="group" aria-label={t("Передача управления", "Hand-off")}>
    <p class="k"><Icon name="hand-pointing" />{t("Нужны вы", "Screen handoff")}</p>
    <p class="h">{lane.need || t("Вы управляете вкладкой агента", "You have control of the agent's tab")}</p>
    <p class="s">{lane.state === "you" ? t("Сделайте шаг на странице и верните управление: агент продолжит с того же места.", "Do the step on the page, then hand control back: the agent goes on from there.") : t("Возьмите управление живой вкладкой, сделайте шаг и верните его.", "Take control of the live tab, do the step and hand it back.")}</p>
    <div class="b">
      {#if lane.state === "you"}<button class="p" onclick={() => lane.handBack()}><Icon name="arrow-u-up-left" />{t("Вернуть управление", "Hand back")}</button>
      {:else}<button class="p" onclick={() => { lane.takeOver(); onshow?.(); }}><Icon name="hand-pointing" />{t("Взять управление", "Take control")}</button>{/if}
      {#if onshow}<button onclick={onshow}><Icon name="eye" />{t("Открыть вкладку", "Open the tab")}</button>{/if}
      <button onclick={() => lane.stop()}><Icon name="stop" />{t("Остановить", "Stop")}</button>
    </div>
  </div>
{/if}

<style>
  .aa { display: grid; gap: 6px; padding: 14px 16px; border-radius: 14px; background: var(--ai-pop, #fff); box-shadow: 0 0 0 1px var(--ai-line, #e5e5e5), 0 10px 30px -18px rgba(0, 0, 0, .4); }
  .hand { box-shadow: 0 0 0 1.5px #e5a50a, 0 10px 30px -18px rgba(0, 0, 0, .4); }
  .k { display: flex; align-items: center; gap: 7px; margin: 0; color: var(--ai-muted, #777); font-size: 12px; font-weight: 600; text-transform: uppercase; letter-spacing: .04em; }
  .h { margin: 0; font-size: 15px; font-weight: 600; } .s { margin: 0; color: var(--ai-muted, #666); overflow-wrap: anywhere; }
  .al { display: flex; align-items: center; gap: 8px; min-height: 32px; color: var(--ai-muted, #666); cursor: pointer; }
  .b { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 4px; }
  .b button { display: inline-flex; align-items: center; gap: 6px; min-height: 34px; padding: 0 13px; border: 0; border-radius: 9px; background: var(--ai-chip, #eee); color: var(--ai-ink, inherit); font: inherit; font-weight: 500; cursor: pointer; }
  .b .p { background: var(--ai-acc, #0a99ff); color: var(--ai-acc-ink, #fff); }
  .small { padding: 11px 13px; } .small .h { font-size: 14px; }
  @media (pointer: coarse) { .b button, .al { min-height: 42px; } }
</style>
