<!-- The component bar: the five programs of the suite, in the corner of every SeaMonkey window. -->
<script lang="ts">
  import type { Suite, Kind } from "../sm.svelte";
  import { SM } from "../sm-icons";
  let { suite, here }: { suite: Suite; here: Kind | "nav" } = $props();
  const T = (ru: string, en: string) => suite.gk.t(ru, en);
  const ITEMS = $derived([["nav", "c_nav", T("Браузер", "Browser"), T("Браузер", "Browser")], ["mail", "c_mail", T("Почта и новости", "Mail & Newsgroups"), T("Почта", "Mail")], ["editor", "c_edit", "Composer", "Composer"], ["book", "c_book", T("Адресная книга", "Address Book"), T("Адреса", "Address")], ["chat", "c_chat", "ChatZilla", "ChatZilla"]] as [Kind | "nav", string, string, string][]);
</script>

<div class="cbar" role="toolbar" aria-label={T("Программы SeaMonkey", "SeaMonkey programs")}>
  {#each ITEMS as [k, ic, label, short] (k)}
    <button class:on={k === here} aria-current={k === here} title={label} aria-label={label} onclick={() => (k === "nav" ? suite.navigator() : suite.open(k))}>{@html SM[ic]}<span>{short}</span>{#if k === "mail" && suite.unread}<i>{suite.unread}</i>{/if}</button>
  {/each}
</div>
