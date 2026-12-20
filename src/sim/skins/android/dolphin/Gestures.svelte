<!-- The list of gestures: what each shape does. Tap to change, the cross deletes, plus teaches a new one. -->
<script lang="ts">
  import Icon from "$lib/Icon.svelte";
  import type { Mob } from "../parts/mob.svelte";
  import { DEFAULTS, norm, path, recognise, LIMIT, type Gesture, type Pt } from "./gesture";
  import Pad from "./Pad.svelte";
  import { host } from "../../oldphones/kit/pages";
  interface Props { m: Mob<any>; list: Gesture[]; set: (l: Gesture[]) => void; name: (act: string) => string; cmds: { id: string; label: string; icon: string }[]; close: () => void; /** Start with teaching this action. */ first?: string }
  let { m, list, set, name, cmds, close, first }: Props = $props();
  // svelte-ignore state_referenced_locally
  let act = $state<string | null>(first ?? null);
  // svelte-ignore state_referenced_locally
  let step = $state<"list" | "draw" | "pick">(first ? "draw" : "list");
  let edit = $state<Gesture | null>(null);
  let pts = $state.raw<Pt[]>([]);
  let url = $state("");
  const sites = $derived([...new Map([...(m.web ? [{ url: m.url, title: m.title() }] : []), ...m.sim.bookmarks, ...m.top(6)].map((x) => [x.url, x])).values()]);
  function drawn(p: Pt[]) {
    const near = recognise(p, list.filter((g) => g.id !== edit?.id))[0];
    if (near && near.d < LIMIT) { m.say(m.t(`Похожий знак уже есть: ${name(near.g.act)}`, `A similar one exists: ${name(near.g.act)}`)); return; }
    pts = norm(p);
    if (act) save(act); else step = "pick";
  }
  function save(a: string) {
    set(edit ? list.map((g) => (g.id === edit!.id ? { ...g, act: a, pts: pts.length ? pts : g.pts } : g)) : [...list, { id: "g" + Date.now(), pts, act: a }]);
    m.say(m.t(`Жест сохранён: ${name(a)}`, `Gesture saved: ${name(a)}`));
    reset();
  }
  function reset() { step = "list"; edit = null; act = null; pts = []; url = ""; }
</script>

{#if step === "draw"}<Pad {m} {list} {name} run={() => {}} teach={drawn} close={() => (first && !edit ? close() : reset())} />
{:else}
  <div class="h-view" role="dialog" aria-label={m.t("Жесты", "Gestures")}>
    <div class="h-top"><button onclick={() => (step === "pick" ? reset() : close())}><Icon name="caret-left" size="20px" />{step === "pick" ? m.t("Что сделать", "Action") : m.t("Жесты", "Gestures")}</button><span class="sp"></span>{#if step === "list"}<button class="h-ab" onclick={() => (step = "draw")} aria-label={m.t("Новый жест", "New gesture")}><Icon name="plus" /></button>{/if}</div>
    <div class="h-list">
      {#if step === "pick"}
        <div class="cur"><svg viewBox="0 0 100 100" aria-hidden="true"><path d={path(pts.length ? pts : (edit?.pts ?? []))} /></svg>{#if edit}<button class="h-btn" onclick={() => { act = edit!.act; step = "draw"; }}>{m.t("Нарисовать иначе", "Draw it again")}</button>{/if}</div>
        <p class="h-sec">{m.t("Открыть сайт", "Open a site")}</p>
        <form class="h-row" onsubmit={(e) => { e.preventDefault(); if (url.trim()) save("url:" + url.trim()); }}><input class="h-inp" bind:value={url} placeholder={m.t("Адрес сайта", "Site address")} aria-label={m.t("Адрес сайта", "Site address")} autocapitalize="off" spellcheck="false" /><button class="h-btn pri" disabled={!url.trim()}>OK</button></form>
        {#each sites as s (s.url)}<button class="h-row" onclick={() => save("url:" + s.url)}><span class="h-fv" style:background={m.fav(s.url)?.color ?? "#777"}>{m.fav(s.url)?.letter ?? "W"}</span><span class="tx"><b>{s.title}</b><small>{host(s.url)}</small></span></button>{/each}
        <p class="h-sec">{m.t("Выполнить команду", "Run a command")}</p>
        {#each cmds as c (c.id)}<button class="h-row" onclick={() => save("cmd:" + c.id)}><Icon name={c.icon} size="24px" /><span class="tx"><b>{c.label}</b></span>{#if edit?.act === "cmd:" + c.id}<span class="h-val"><Icon name="check" size="20px" /></span>{/if}</button>{/each}
      {:else}
        {#each list as g (g.id)}<div class="h-row"><button class="h-go" onclick={() => { edit = g; step = "pick"; }}><svg viewBox="0 0 100 100" aria-hidden="true"><path d={path(g.pts)} /></svg><span class="tx"><b>{name(g.act)}</b><small>{g.act.startsWith("url:") ? host(g.act.slice(4)) : m.t("Команда", "Command")}</small></span></button><button class="h-x" onclick={() => set(list.filter((x) => x.id !== g.id))} aria-label="{m.t('Удалить жест', 'Delete gesture')}: {name(g.act)}"><Icon name="x" /></button></div>{:else}<p class="h-none">{m.t("Жестов нет. Плюс вверху научит новому.", "No gestures. The plus above teaches a new one.")}</p>{/each}
        <div class="end"><button class="h-btn" onclick={() => { set(DEFAULTS); m.say(m.t("Стандартные жесты на месте", "Default gestures are back")); }}>{m.t("Вернуть стандартные", "Restore defaults")}</button></div>
      {/if}
    </div>
  </div>
{/if}

<style>
  svg { flex: none; width: 46px; height: 46px; background: #2e332c; border-radius: 3px; } path { fill: none; stroke: var(--h-acc); stroke-width: 8; stroke-linecap: round; stroke-linejoin: round; }
  .cur { display: flex; align-items: center; gap: 14px; padding: 14px 12px 0; } .cur svg { width: 84px; height: 84px; } .end { padding: 16px 12px 22px; } form .h-inp { flex: 1; min-width: 0; }
</style>
