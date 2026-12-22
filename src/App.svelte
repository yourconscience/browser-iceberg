<!--
  Routing and the transitions between the iceberg and a running browser:
  #/            the iceberg
  #/b/<id>      the iceberg with a browser's card open
  #/run/<id>    the browser, full screen
  Launching morphs the chip into the screen (View Transitions); moving to a relative from a
  running browser goes back out, swims along the link to the relative, and opens it.
-->
<script lang="ts">
  import { tick } from "svelte";
  import { byId, editionsOf } from "$lib/catalog";
  import { prefs, type Mode } from "$lib/prefs.svelte";
  import { play } from "$lib/audio";
  import { count, countErrors, source, view } from "$lib/count";
  import Berg from "$berg/Berg.svelte";
  import InfoSheet from "$berg/InfoSheet.svelte";
  import SimShell from "$sim/SimShell.svelte";

  type Route = { view: "berg" | "run"; id: string | null };
  const parse = (h: string): Route => {
    const m = h.match(/^#\/(b|run)\/([a-z0-9-]+)/);
    if (m && byId[m[2]]) return { view: m[1] === "run" ? "run" : "berg", id: m[2] };
    return { view: "berg", id: null };
  };

  let route = $state<Route>(parse(location.hash));
  /** A browser is shown on the iceberg it lives on, whichever version is open. */
  async function toBergOf(id: string | null) {
    if (!id || byId[id].form === prefs.mode) return;
    prefs.showMode(byId[id].form);
    await tick();
  }
  // svelte-ignore state_referenced_locally
  if (route.id) prefs.showMode(byId[route.id].form);
  let infoOver = $state(false);
  let berg = $state<ReturnType<typeof Berg>>();
  let busy = false;
  let pushedRun = false;

  // The meme look of the iceberg is drawn on the dark theme; browsers inside keep the visitor's theme.
  $effect(() => { document.documentElement.dataset.theme = prefs.dark || (prefs.cursed && route.view === "berg") ? "dark" : "light"; });
  // The cursed look is for the iceberg and its card only: a running browser keeps its own fonts.
  $effect(() => { if (prefs.cursed && route.view === "berg") document.documentElement.dataset.look = "cursed"; else delete document.documentElement.dataset.look; });
  $effect(() => { document.documentElement.lang = prefs.lang; });

  const from = source();
  count(from ? `open ${from}` : "open");
  const running = $derived(route.view === "run" ? route.id : null);
  $effect(() => { if (running) count(`run ${running}`); });
  countErrors(() => running ?? "berg");
  $effect(() => view(route.view === "run" ? `/run/${route.id}` : route.id ? `/b/${route.id}` : "/"));

  const VT = "browser-window";
  const shellEl = () => document.querySelector<HTMLElement>(".shell");
  const canVT = () => !!document.startViewTransition && !prefs.reducedMotion;

  async function morph(update: () => Promise<void>) {
    if (!canVT()) { await update(); return; }
    const t = document.startViewTransition(update);
    await t.finished.catch(() => {});
  }

  async function enter(id: string) {
    play("whoosh");
    const st = berg?.stationEl(id);
    if (st) st.style.viewTransitionName = VT;
    await morph(async () => {
      if (st) st.style.viewTransitionName = "";
      route = { view: "run", id };
      await tick();
      const s = shellEl();
      if (s) s.style.viewTransitionName = VT;
    });
    const s = shellEl();
    if (s) s.style.viewTransitionName = "";
  }

  async function leave(id: string, next: Route) {
    const s = shellEl();
    if (s) s.style.viewTransitionName = VT;
    let st: HTMLElement | null | undefined;
    await morph(async () => {
      route = next;
      infoOver = false;
      await tick();
      st = berg?.stationEl(id);
      if (st) st.style.viewTransitionName = VT;
    });
    if (st) st.style.viewTransitionName = "";
  }

  /** To a relative on the other iceberg: they cross-fade, then the page scrolls to the browser. */
  async function crossTo(id: string) {
    await morph(() => toBergOf(id));
    await berg?.focus(id);
  }
  /** The switch in the header. An open card moves to the same browser's other edition, if there is one. */
  function setMode(m: Mode) {
    if (m === prefs.mode) return;
    play("chime");
    const other = route.id ? editionsOf(byId[route.id])[0] : null;
    void morph(async () => { prefs.setMode(m); await tick(); }).then(() => { if (route.id) select(other ? other.id : null); });
  }

  async function apply(next: Route) {
    if (busy) { route = next; await toBergOf(next.id); return; }
    busy = true;
    try {
      const prev = route;
      if (prev.view === "berg" && next.view === "run") {
        await toBergOf(next.id);
        await berg?.focus(next.id!);
        await enter(next.id!);
      } else if (prev.view === "run" && next.view === "berg") {
        await leave(prev.id!, next);
        if (next.id && byId[next.id].form !== prefs.mode) await crossTo(next.id);
      } else if (prev.view === "run" && next.view === "run" && prev.id !== next.id) {
        // To a relative: back out to the iceberg, swim along the link, go in again. No card on the
        // way: it would cover the ice.
        await leave(prev.id!, { view: "berg", id: null });
        play("chime");
        if (byId[next.id!].form === byId[prev.id!].form) await berg?.travel(prev.id!, next.id!);
        else await crossTo(next.id!);
        await enter(next.id!);
      } else {
        if (next.id && byId[next.id].form !== prefs.mode) await morph(async () => { route = next; await toBergOf(next.id); });
        else route = next;
        if (next.id && next.view === "berg") await berg?.focus(next.id);
      }
    } finally {
      busy = false;
    }
  }

  function onhashchange() { void apply(parse(location.hash)); }

  // Navigation helpers used by the iceberg, the card and the HUD.
  function select(id: string | null) { location.hash = id ? `#/b/${id}` : "#/"; }
  function launch(id: string) { pushedRun = true; location.hash = `#/run/${id}`; }
  function exitSim() {
    const id = route.id;
    if (pushedRun && history.length > 1) { pushedRun = false; history.back(); }
    else location.replace(`#/b/${id}`);
  }
  function family(id: string) { infoOver = false; location.hash = `#/run/${id}`; }
</script>

<svelte:window {onhashchange} />

<Berg bind:this={berg} selected={route.view === "berg" ? route.id : null} paused={route.view === "run"} onselect={select} onlaunch={launch} onmode={setMode} />

{#if route.view === "berg" && route.id}
  <InfoSheet b={byId[route.id]} onlaunch={launch} onclose={() => select(null)} onnav={(id) => select(id)} />
{/if}

{#if route.view === "run" && route.id}
  {#key route.id}
    <SimShell b={byId[route.id]} onexit={exitSim} oninfo={() => (infoOver = true)} onfamily={family} hidden={infoOver} />
  {/key}
  {#if infoOver}
    <InfoSheet b={byId[route.id]} overlay onlaunch={(id) => (id === route.id ? (infoOver = false) : family(id))} onclose={() => (infoOver = false)} onnav={family} />
  {/if}
{/if}
