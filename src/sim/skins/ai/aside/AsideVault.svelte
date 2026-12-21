<!--
  Aside Vault: the saved login and card the agent may use, the agent access policy (payment cards
  are always asked about), and the log of every time an agent used something.
-->
<script lang="ts" module>
  export interface VaultLog { at: number; what: string; site: string; task: string; ok: boolean }
</script>

<script lang="ts">
  import Icon from "$lib/Icon.svelte";
  import { ago } from "../shared/util";
  interface Props {
    t: (ru: string, en: string) => string;
    lang: "ru" | "en";
    agents: boolean;
    logins: "allow" | "ask";
    log: VaultLog[];
    verify: (what: string) => Promise<boolean>;
    onclear: () => void;
  }
  let { t, lang, agents = $bindable(), logins = $bindable(), log, verify, onclear }: Props = $props();
  let shown = $state("");
  let item = $state<"login" | "card">("login");
  async function reveal(k: string) {
    if (shown === k) { shown = ""; return; }
    if (await verify(t("показать пароль", "show the password"))) { shown = k; setTimeout(() => { if (shown === k) shown = ""; }, 8000); }
  }
</script>

<div class="av">
  <aside class="ls">
    <h1><Icon name="lock-key" />Aside Vault</h1>
    <button class:on={item === "login"} onclick={() => (item = "login")}><span class="fav lg">M</span><span><b>market.ice</b><small>penguin@floe.ice</small></span></button>
    <button class:on={item === "card"} onclick={() => (item = "card")}><span class="fav cd"><Icon name="credit-card" /></span><span><b>{t("Карта", "Card")} •••• 4242</b><small>{t("Пингвин", "Penguin")} · 12/29</small></span></button>
  </aside>
  <section class="dt">
    {#if item === "login"}
      <h2>market.ice</h2>
      <dl><dt>{t("Имя пользователя", "Username")}</dt><dd>penguin@floe.ice</dd>
        <dt>{t("Пароль", "Password")}</dt><dd class="pw"><code>{shown === "pw" ? "floe-1997!" : "••••••••••"}</code><button onclick={() => reveal("pw")} aria-label={shown === "pw" ? t("Скрыть пароль", "Hide password") : t("Показать пароль", "Show password")}><Icon name={shown === "pw" ? "eye-slash" : "eye"} /></button></dd>
        <dt>{t("Сайт", "Website")}</dt><dd>market.ice</dd></dl>
    {:else}
      <h2>{t("Карта", "Card")} •••• 4242</h2>
      <dl><dt>{t("Номер", "Number")}</dt><dd class="pw"><code>{shown === "cd" ? "4242 4242 4242 4242" : "•••• •••• •••• 4242"}</code><button onclick={() => reveal("cd")} aria-label={shown === "cd" ? t("Скрыть номер", "Hide number") : t("Показать номер", "Show number")}><Icon name={shown === "cd" ? "eye-slash" : "eye"} /></button></dd>
        <dt>{t("Срок", "Expiry")}</dt><dd>12/29</dd><dt>{t("Сайт", "Website")}</dt><dd>market.ice</dd></dl>
    {/if}
    <h3>{t("Доступ для агентов", "Agent access")}</h3>
    <div class="row"><div><b>{t("Разрешить агентам пользоваться хранилищем", "Let agents use Aside Vault")}</b><small>{t("Выключите, и ни одна задача не получит ни логин, ни карту.", "Turn it off and no task gets a login or a card.")}</small></div><button class="sw" role="switch" aria-checked={agents} aria-label={t("Разрешить агентам пользоваться хранилищем", "Let agents use Aside Vault")} onclick={() => (agents = !agents)}><i></i></button></div>
    <div class="row"><div><b>{t("Логины и прочее", "Logins, IDs and other items")}</b><small>{t("Агент получает форму заполненной, но сам пароль не видит.", "The agent gets the form filled but never sees the password.")}</small></div><div class="seg" role="radiogroup" aria-label={t("Логины", "Logins")}><button role="radio" aria-checked={logins === "allow"} class:on={logins === "allow"} disabled={!agents} onclick={() => (logins = "allow")}>{t("Разрешить", "Allow")}</button><button role="radio" aria-checked={logins === "ask"} class:on={logins === "ask"} disabled={!agents} onclick={() => (logins = "ask")}>{t("Спрашивать", "Ask first")}</button></div></div>
    <div class="row"><div><b>{t("Платёжные карты", "Payment cards")}</b><small>{t("Всегда с вашим подтверждением и Touch ID. Это не отключается.", "Always with your approval and Touch ID. This cannot be turned off.")}</small></div><span class="lock"><Icon name="lock-simple" />{t("Всегда спрашивать", "Always ask")}</span></div>
    <h3>{t("Недавние действия", "Recent activity")}{#if log.length}<button class="clr" onclick={onclear}>{t("Очистить", "Clear")}</button>{/if}</h3>
    {#if log.length}
      <ul class="log">{#each [...log].reverse().slice(0, 12) as x, i (i)}<li><Icon name={x.ok ? "check-circle" : "prohibit"} /><span><b>{x.what}</b> · {x.site}<small>{x.task} · {ago(Date.now() - x.at, lang)} {t("назад", "ago")}</small></span></li>{/each}</ul>
    {:else}<p class="none">{t("Агенты ещё ничего не брали из хранилища. Попробуйте задачу «Купи кружку на market.ice».", "No agent has used the vault yet. Try the task “Buy the mug on market.ice”.")}</p>{/if}
  </section>
</div>

<style>
  .av { height: 100%; overflow: auto; display: flex; background: var(--ai-page); color: var(--ai-ink); }
  .ls { flex: none; width: 260px; padding: 20px 12px; border-right: 1px solid var(--ai-line); display: grid; align-content: start; gap: 4px; }
  h1 { display: flex; align-items: center; gap: 8px; margin: 0 6px 12px; font-size: 18px; }
  .ls button { display: flex; align-items: center; gap: 10px; min-height: 48px; padding: 6px 8px; border: 0; border-radius: 10px; background: none; color: inherit; font: inherit; text-align: left; cursor: pointer; } .ls button.on { background: var(--ai-chip); }
  .ls span:last-child { display: grid; min-width: 0; } .ls small { color: var(--ai-muted); }
  .fav { width: 30px; height: 30px; flex: none; display: grid; place-items: center; border-radius: 8px; color: #fff; font-weight: 700; } .lg { background: #b45309; } .cd { background: #334155; }
  .dt { flex: 1; min-width: 0; max-width: 720px; padding: 22px 28px 40px; }
  h2 { margin: 0 0 12px; font-size: 20px; } h3 { display: flex; align-items: center; gap: 10px; margin: 26px 0 8px; font-size: 14px; color: var(--ai-muted); text-transform: uppercase; letter-spacing: .04em; }
  dl { display: grid; grid-template-columns: 130px 1fr; gap: 8px 14px; margin: 0; padding: 14px 16px; border-radius: 12px; background: var(--ai-pop); box-shadow: 0 0 0 1px var(--ai-line); } dt { color: var(--ai-muted); } dd { margin: 0; overflow-wrap: anywhere; }
  .pw { display: flex; align-items: center; gap: 8px; } .pw button { width: 32px; height: 32px; display: grid; place-items: center; border: 0; border-radius: 8px; background: var(--ai-chip); color: inherit; cursor: pointer; }
  .row { display: flex; align-items: center; gap: 14px; padding: 12px 0; border-bottom: 1px solid var(--ai-line); } .row > div:first-child { flex: 1; display: grid; } .row small { color: var(--ai-muted); }
  .sw { flex: none; width: 40px; height: 24px; padding: 2px; border: 0; border-radius: 999px; background: var(--ai-chip); cursor: pointer; } .sw i { display: block; width: 20px; height: 20px; border-radius: 50%; background: #fff; box-shadow: 0 1px 2px rgba(0, 0, 0, .3); transition: transform .15s; } .sw[aria-checked="true"] { background: var(--ai-acc); } .sw[aria-checked="true"] i { transform: translateX(16px); }
  .seg { flex: none; display: flex; padding: 3px; border-radius: 10px; background: var(--ai-chip); } .seg button { min-height: 30px; padding: 0 11px; border: 0; border-radius: 8px; background: none; color: var(--ai-muted); font: inherit; cursor: pointer; } .seg .on { background: var(--ai-pop); color: var(--ai-ink); } .seg button:disabled { cursor: default; opacity: .5; }
  .lock { flex: none; display: inline-flex; align-items: center; gap: 6px; color: var(--ai-muted); }
  .clr { margin-left: auto; min-height: 28px; padding: 0 10px; border: 0; border-radius: 8px; background: var(--ai-chip); color: var(--ai-ink); font: inherit; font-size: 12px; text-transform: none; letter-spacing: 0; cursor: pointer; }
  .log { list-style: none; margin: 0; padding: 0; display: grid; gap: 6px; } .log li { display: flex; gap: 10px; align-items: flex-start; } .log span { display: grid; } .log small { color: var(--ai-muted); }
  .none { color: var(--ai-muted); }
  @container (max-width: 640px) { .av { flex-direction: column; } .ls { width: auto; border-right: 0; border-bottom: 1px solid var(--ai-line); } .dt { padding: 16px; } dl { grid-template-columns: 100px 1fr; } }
  @media (pointer: coarse) { .seg button, .clr { min-height: 42px; } .pw button { width: 42px; height: 42px; } .sw { width: 50px; height: 30px; } .sw i { width: 26px; height: 26px; } .sw[aria-checked="true"] i { transform: translateX(20px); } }
</style>
