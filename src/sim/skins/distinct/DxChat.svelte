<!--
  A local messenger in a side panel (Opera's messengers, GX's Discord): contacts on the Floe answer
  with their own lines after a short typing pause. Conversations are kept per browser.
-->
<script lang="ts">
  import type { Sim } from "$lib/sim.svelte";
  import Icon from "$lib/Icon.svelte";
  import { Persist } from "./store.svelte";
  import { fmtTime, type Contact } from "./kit";

  interface Props { sim: Sim; room: string; title: string; contacts: Contact[]; onclose?: () => void; class?: string }
  let { sim, room, title, contacts, onclose, class: cls = "" }: Props = $props();

  type M = { me: boolean; text: string; at: number };
  // svelte-ignore state_referenced_locally
  const store = new Persist<Record<string, M[]>>(sim, "chat." + room, {});
  let open = $state<string | null>(null);
  let typing = $state<string | null>(null);
  let text = $state("");
  let log = $state<HTMLDivElement>();
  const c = $derived(contacts.find((x) => x.id === open) ?? null);
  const thread = $derived(open ? store.v[open] ?? [] : []);
  $effect(() => { thread.length; typing; queueMicrotask(() => log?.scrollTo({ top: log.scrollHeight })); });

  function seed(id: string): M[] {
    const ct = contacts.find((x) => x.id === id)!;
    return store.v[id] ?? [{ me: false, text: ct.replies[0], at: Date.now() - 1000 * 60 * 42 }];
  }
  function send(e: Event) {
    e.preventDefault();
    const t = text.trim();
    if (!t || !open) return;
    const id = open;
    const list = [...seed(id), { me: true, text: t, at: Date.now() }];
    store.v = { ...store.v, [id]: list };
    text = "";
    sim.later(() => { typing = id; }, 500);
    sim.later(() => {
      const ct = contacts.find((x) => x.id === id)!;
      const mine = list.filter((m) => m.me).length;
      const reply = ct.replies[1 + ((mine - 1) % (ct.replies.length - 1))];
      store.v = { ...store.v, [id]: [...(store.v[id] ?? list), { me: false, text: reply, at: Date.now() }] };
      typing = null;
      sim.sound("done");
    }, 1500 + Math.min(1500, t.length * 30));
  }
  const last = (id: string) => { const l = store.v[id]; return l?.length ? l[l.length - 1] : { me: false, text: contacts.find((x) => x.id === id)!.replies[0], at: 0 }; };
</script>

<section class="ch {cls}" aria-label={title}>
  <header>
    {#if c}
      <button class="ib" aria-label={sim.t("Назад", "Back")} onclick={() => (open = null)}><Icon name="arrow-left" /></button>
      <span class="av" style:background={c.color}>{c.name[0]}</span>
      <div class="who"><b>{c.name}</b><small>{typing === c.id ? sim.t("печатает...", "typing...") : c.status}</small></div>
    {:else}
      <b class="tt">{title}</b>
    {/if}
    <span class="sp"></span>
    {#if onclose}<button class="ib" aria-label={sim.t("Закрыть", "Close")} onclick={onclose}><Icon name="x" /></button>{/if}
  </header>
  {#if !c}
    <ul class="list">
      {#each contacts as ct (ct.id)}
        {@const m = last(ct.id)}
        <li><button onclick={() => (open = ct.id)}>
          <span class="av" style:background={ct.color}>{ct.name[0]}</span>
          <span class="li"><b>{ct.name}</b><small>{m.me ? sim.t("Вы: ", "You: ") : ""}{m.text}</small></span>
          {#if m.at}<span class="tm">{fmtTime(m.at, sim.lang)}</span>{/if}
        </button></li>
      {/each}
    </ul>
  {:else}
    <div class="log" bind:this={log}>
      {#each seed(c.id) as m, i (i)}
        <p class:me={m.me}>{m.text}<small>{fmtTime(m.at, sim.lang)}</small></p>
      {/each}
      {#if typing === c.id}<p class="dots"><i></i><i></i><i></i></p>{/if}
    </div>
    <form onsubmit={send}>
      <input bind:value={text} placeholder={sim.t("Сообщение", "Message")} aria-label={sim.t("Сообщение", "Message")} />
      <button class="snd" disabled={!text.trim()} aria-label={sim.t("Отправить", "Send")}><Icon name="arrow-up" /></button>
    </form>
  {/if}
</section>

<style>
  .ch { display: flex; flex-direction: column; height: 100%; min-height: 0; background: var(--ch-bg, var(--k-bg, #fff)); color: var(--k-ink, #111); font-size: 14px; }
  header { display: flex; align-items: center; gap: 10px; padding: 10px 10px 10px 14px; min-height: 52px; border-bottom: 1px solid var(--k-line, rgba(0, 0, 0, .1)); background: var(--ch-head, transparent); color: var(--ch-head-ink, inherit); }
  .tt { font-size: 15px; }
  .sp { flex: 1; }
  .ib { width: 32px; height: 32px; display: grid; place-items: center; border: 0; border-radius: 8px; background: transparent; color: inherit; font-size: 16px; cursor: pointer; }
  .ib:hover { background: var(--k-hi, rgba(0, 0, 0, .06)); }
  .av { flex: none; width: 36px; height: 36px; border-radius: 50%; display: grid; place-items: center; color: #fff; font-weight: 700; }
  .who { display: flex; flex-direction: column; line-height: 1.2; }
  .who small { color: var(--ch-mut, var(--k-mut, #666)); font-size: 12px; }
  .list { list-style: none; margin: 0; padding: 4px 0; overflow: auto; }
  .list button { width: 100%; display: flex; align-items: center; gap: 12px; padding: 10px 14px; border: 0; background: transparent; text-align: left; cursor: pointer; }
  .list button:hover { background: var(--k-hi, rgba(0, 0, 0, .05)); }
  .li { flex: 1; min-width: 0; display: flex; flex-direction: column; }
  .li small { color: var(--k-mut, #666); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .tm { font-size: 11px; color: var(--k-mut, #666); align-self: flex-start; margin-top: 3px; }
  .log { flex: 1; min-height: 0; overflow: auto; padding: 12px; display: flex; flex-direction: column; gap: 6px; background: var(--ch-wall, transparent); }
  .log p { margin: 0; max-width: 80%; align-self: flex-start; padding: 7px 10px 5px; border-radius: 12px 12px 12px 4px; background: var(--ch-them, var(--k-hi, #eee)); line-height: 1.35; }
  .log p.me { align-self: flex-end; border-radius: 12px 12px 4px 12px; background: var(--ch-me, var(--k-acc, #0f6cbd)); color: var(--ch-me-ink, #fff); }
  .log small { display: block; text-align: right; font-size: 10.5px; opacity: .6; margin-top: 2px; }
  .dots { display: flex; gap: 4px; padding: 10px 12px !important; }
  .dots i { width: 6px; height: 6px; border-radius: 50%; background: currentColor; animation: dx-dots 1s infinite; }
  .dots i:nth-child(2) { animation-delay: .15s; } .dots i:nth-child(3) { animation-delay: .3s; }
  form { display: flex; gap: 8px; padding: 10px; border-top: 1px solid var(--k-line, rgba(0, 0, 0, .1)); }
  input { flex: 1; min-width: 0; height: 38px; padding: 0 14px; border: 1px solid var(--k-line, rgba(0, 0, 0, .15)); border-radius: 999px; background: var(--k-field, #f4f4f4); color: inherit; font: inherit; outline: 0; }
  input:focus { border-color: var(--ch-me, var(--k-acc)); }
  .snd { width: 38px; height: 38px; flex: none; display: grid; place-items: center; border: 0; border-radius: 50%; background: var(--ch-me, var(--k-acc, #0f6cbd)); color: #fff; font-size: 16px; cursor: pointer; }
  .snd:disabled { opacity: .4; cursor: default; }
</style>
