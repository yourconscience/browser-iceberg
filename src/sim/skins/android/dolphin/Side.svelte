<!-- The two sidebars behind the page: bookmarks (with history and most visited) on the left, add-ons on the right. -->
<script lang="ts">
  import Icon from "$lib/Icon.svelte";
  import type { Mob } from "../parts/mob.svelte";
  import { host, ago } from "../../oldphones/kit/pages";
  export interface AddOn { id: string; name: string; icon: string; color: string; about: string; act: () => void; on?: boolean; off?: boolean }
  interface Props { m: Mob<any>; side: "l" | "r"; addons: AddOn[]; hidden: string[]; sethidden: (l: string[]) => void; go: (url: string) => void; fresh: (url: string) => void }
  let { m, side, addons, hidden, sethidden, go, fresh }: Props = $props();
  let dir = $state<"" | "top" | "history">("");
  let edit = $state(false);
  let q = $state("");
  const rows = $derived.by(() => {
    const l = dir === "history" ? [...m.sim.visits].reverse().map((v) => ({ url: v.url, title: v.title, sub: ago(m.sim, v.at) })) : dir === "top" ? m.top(9).map((x) => ({ ...x, sub: host(x.url) })) : m.sim.bookmarks.map((x) => ({ ...x, sub: host(x.url) }));
    const s = q.trim().toLowerCase();
    return s ? l.filter((x) => (x.title + x.url).toLowerCase().includes(s)) : l;
  });
  function del(url: string) { if (dir === "history") m.sim.visits = m.sim.visits.filter((v) => v.url !== url); else m.sim.toggleBookmark(url); }
  const shown = $derived(addons.filter((a) => !hidden.includes(a.id)));
</script>

<aside class={side} aria-label={side === "l" ? m.t("Закладки", "Bookmarks") : m.t("Дополнения", "Add-ons")}>
  {#if side === "l"}
    <div class="hd">{#if dir}<button class="bk" onclick={() => { dir = ""; edit = false; }}><Icon name="caret-left" size="20px" />{dir === "top" ? m.t("Частые", "Most visited") : m.t("История", "History")}</button>{:else}<b>{m.t("Закладки", "Bookmarks")}</b>{/if}
      {#if dir !== "top" && rows.length}<button class="ed" class:on={edit} onclick={() => (edit = !edit)} aria-pressed={edit}>{edit ? m.t("Готово", "Done") : m.t("Изменить", "Edit")}</button>{/if}</div>
    <label class="se"><Icon name="magnifying-glass" size="17px" /><input bind:value={q} placeholder={m.t("Найти в списке", "Search the list")} aria-label={m.t("Найти в списке", "Search the list")} /></label>
    <div class="ls">
      {#if !dir && !q}<button class="rw" onclick={() => (dir = "history")}><span class="fo"><Icon name="clock" size="20px" /></span><span class="tx"><b>{m.t("История", "History")}</b></span><Icon name="caret-right" size="16px" /></button><button class="rw" onclick={() => (dir = "top")}><span class="fo"><Icon name="folder" size="20px" /></span><span class="tx"><b>{m.t("Частые", "Most visited")}</b></span><Icon name="caret-right" size="16px" /></button>{/if}
      {#each rows as x (x.url)}<div class="rw"><button class="go" onclick={() => go(x.url)}><span class="fv" style:background={m.fav(x.url)?.color ?? "#777"}>{m.fav(x.url)?.letter ?? "W"}</span><span class="tx"><b>{x.title}</b><small>{x.sub}</small></span></button>{#if edit && dir !== "top"}<button class="ic" onclick={() => del(x.url)} aria-label="{m.t('Удалить', 'Delete')}: {x.title}"><Icon name="trash" size="20px" /></button>{:else}<button class="ic" onclick={() => fresh(x.url)} aria-label="{m.t('В новой вкладке', 'In a new tab')}: {x.title}"><Icon name="plus" size="18px" /></button>{/if}</div>{:else}<p>{q ? m.t("Ничего не нашлось", "Nothing found") : m.t("Пока пусто", "Empty so far")}</p>{/each}
    </div>
    {#if !dir && m.web}<button class="ft" onclick={() => m.sim.toggleBookmark()}><Icon name={m.sim.isBookmarked() ? "minus" : "plus"} size="18px" />{m.sim.isBookmarked() ? m.t("Убрать эту страницу", "Remove this page") : m.t("Добавить эту страницу", "Add this page")}</button>
    {:else if dir === "history" && m.sim.visits.length}<button class="ft" onclick={() => (m.sim.visits = [])}><Icon name="trash" size="18px" />{m.t("Очистить историю", "Clear history")}</button>{/if}
  {:else}
    <div class="hd"><b>{m.t("Дополнения", "Add-ons")}</b></div>
    <div class="ls">
      {#if edit}{#each addons as a (a.id)}<button class="rw" role="checkbox" aria-checked={!hidden.includes(a.id)} onclick={() => sethidden(hidden.includes(a.id) ? hidden.filter((x) => x !== a.id) : [...hidden, a.id])}><span class="ai" style:background={a.color}><Icon name={a.icon} size="21px" /></span><span class="tx"><b>{a.name}</b><small class="wrap">{a.about}</small></span><span class="h-chk"></span></button>{/each}
      {:else}{#each shown as a (a.id)}<button class="rw" disabled={a.off} onclick={a.act}><span class="ai" style:background={a.color}><Icon name={a.icon} size="21px" /></span><span class="tx"><b>{a.name}</b></span>{#if a.on}<Icon name="check" size="18px" />{/if}</button>{:else}<p>{m.t("Все дополнения выключены", "All add-ons are off")}</p>{/each}{/if}
    </div>
    <button class="ft" onclick={() => (edit = !edit)}><Icon name={edit ? "check" : "puzzle-piece"} size="18px" />{edit ? m.t("Готово", "Done") : m.t("Управление", "Manage add-ons")}</button>
  {/if}
</aside>

<style>
  aside { position: absolute; top: var(--sb, 0); bottom: var(--nb, 0); width: 272px; display: flex; flex-direction: column; background: #2b2d2a; color: #f2f2f2; } .l { left: 0; } .r { right: 0; width: 236px; } aside button { color: inherit; }
  .hd { flex: none; display: flex; align-items: center; justify-content: space-between; height: 46px; padding: 0 12px; background: #1f211e; border-bottom: 2px solid var(--h-acc); } .hd b { font-size: 17px; font-weight: 500; } .bk { display: flex; align-items: center; gap: 4px; height: 44px; margin-left: -8px; border: 0; background: transparent; font-size: 17px; } .ed { min-height: 34px; padding: 0 10px; border: 1px solid #555; border-radius: 2px; background: transparent; font-size: 13.5px; } .ed.on { background: var(--h-acc); border-color: transparent; }
  .se { flex: none; display: flex; align-items: center; gap: 7px; margin: 8px 10px; padding: 0 9px; height: 36px; background: #1f211e; border-radius: 2px; color: #aaa; } .se input { flex: 1; min-width: 0; border: 0; outline: 0; background: transparent; color: #fff; font-size: 15px; }
  .ls { flex: 1; min-height: 0; overflow-y: auto; overscroll-behavior: contain; } .ls p { padding: 22px 14px; margin: 0; color: #aaa; text-align: center; }
  .rw { display: flex; align-items: center; gap: 10px; width: 100%; min-height: 52px; padding: 4px 10px; border: 0; border-bottom: 1px solid #3c3f3a; background: transparent; text-align: left; } button.rw:active, .go:active, .ic:active { background: color-mix(in srgb, var(--h-acc) 45%, transparent); } .rw:disabled { opacity: .4; cursor: default; } .go { flex: 1; min-width: 0; align-self: stretch; display: flex; align-items: center; gap: 10px; border: 0; padding: 0; background: transparent; text-align: left; } .ic { flex: none; width: 42px; height: 44px; margin-right: -8px; border: 0; background: transparent; display: grid; place-items: center; opacity: .75; }
  .tx { flex: 1; min-width: 0; display: grid; } .tx b { font-weight: 400; font-size: 15.5px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .tx small { font-size: 12.5px; color: #a9aca6; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .tx .wrap { white-space: normal; }
  .fv, .ai, .fo { flex: none; display: grid; place-items: center; width: 30px; height: 30px; border-radius: 3px; font-weight: 700; color: #fff; } .ai { width: 38px; height: 38px; border-radius: 6px; } .fo { color: var(--h-acc); }
  .ft { flex: none; display: flex; align-items: center; justify-content: center; gap: 8px; height: 48px; border: 0; border-top: 1px solid #111; background: #1f211e; font-size: 15px; } .ft:active { background: var(--h-acc); }
</style>
