<!--
  Webterm, Beaker's terminal for the browser (Ctrl+~): bash-like commands over the hyperdrive of
  the attached page. Builtins from the Webterm docs: help, go, cd, ls, pwd, cat, mkdir, rm, edit,
  plus echo, env ($cwd, $@) and clear.
-->
<script lang="ts">
  import Icon from "$lib/Icon.svelte";
  import type { Cr } from "../kit.svelte";
  import type { Drives } from "./drives.svelte";
  import { HOST, split, toHyper, fromHyper, resolve } from "./drives.svelte";

  interface Props { cr: Cr; drives: Drives; compact?: boolean; onclose: () => void; onedit: (key: string, path: string) => void }
  let { cr, drives, compact = false, onclose, onedit }: Props = $props();
  const sim = $derived(cr.sim);
  const t = (ru: string, en: string) => cr.t(ru, en);

  // svelte-ignore state_referenced_locally
  const start = split(cr.sim.url) ?? { key: "private", path: "/" };
  let cwd = $state<{ key: string; path: string }>({ key: start.key, path: start.path.replace(/[^/]*$/, "") || "/" });
  let lines = $state<{ k: "in" | "out" | "err"; s: string }[]>([{ k: "out", s: t("Webterm. Наберите help, чтобы увидеть команды.", "Webterm. Type help to see the commands.") }]);
  let cmd = $state("");
  let hist: string[] = [];
  let hi = -1;
  let box = $state<HTMLInputElement>();
  let out = $state<HTMLDivElement>();
  $effect(() => { box?.focus(); });
  $effect(() => { lines.length; queueMicrotask(() => out && (out.scrollTop = out.scrollHeight)); });

  const here = $derived(`hyper://${cwd.key}${cwd.path}`);
  const say = (s: string, k: "out" | "err" = "out") => (lines = [...lines, { k, s }]);
  function where(arg: string) {
    if (/^hyper:\/\//.test(arg)) { const p = split(fromHyper(arg) ?? ""); return p ?? null; }
    const u = resolve(cwd.key, cwd.path, arg || ".");
    return split(u);
  }
  const HELP = ["help", "go <path|url>", "cd <path>", "ls [path]", "pwd", "cat <file>", "mkdir <dir>", "rm <path>", "edit <file>", "echo <text>", "env", "clear"];
  function run(line: string) {
    const raw = line.trim();
    lines = [...lines, { k: "in", s: `${here}> ${raw}` }];
    if (!raw) return;
    hist = [raw, ...hist.filter((x) => x !== raw)].slice(0, 40); hi = -1;
    const env: Record<string, string> = { cwd: here, "@": toHyper(sim.url) ?? sim.url };
    const [name, ...args] = raw.replace(/\$(\w+|@)/g, (m, v) => env[v] ?? m).split(/\s+/);
    switch (name) {
      case "help": say(HELP.join("\n")); break;
      case "clear": lines = []; break;
      case "pwd": say(here); break;
      case "env": say(Object.entries(env).map(([k, v]) => `$${k}=${v}`).join("\n")); break;
      case "echo": say(args.join(" ")); break;
      case "cd": {
        const p = where(args[0] ?? "/");
        const x = p && drives.get(p.key);
        if (!p || !x || !drives.isDir(x, p.path)) { say(`cd: ${args[0] ?? ""}: ${t("нет такой папки", "no such folder")}`, "err"); break; }
        cwd = { key: p.key, path: p.path.endsWith("/") ? p.path : p.path + "/" };
        break;
      }
      case "ls": {
        const p = where(args[0] ?? ".");
        const x = p && drives.get(p.key);
        if (!p || !x || !drives.isDir(x, p.path)) { say(`ls: ${args[0] ?? ""}: ${t("нет такой папки", "no such folder")}`, "err"); break; }
        const items = drives.ls(x, p.path);
        say(items.length ? items.map((i) => (i.dir ? i.name + "/" : `${i.name}  ${i.size}B`)).join("\n") : t("(пусто)", "(empty)"));
        break;
      }
      case "cat": {
        const p = where(args[0] ?? "");
        const x = p && drives.get(p.key);
        if (!p || !x || !(p.path in x.files)) { say(`cat: ${args[0] ?? ""}: ${t("нет такого файла", "no such file")}`, "err"); break; }
        say(x.files[p.path]);
        break;
      }
      case "mkdir": case "rm": case "edit": {
        const p = where(args[0] ?? "");
        const x = p && drives.get(p.key);
        if (!args[0] || !p || !x) { say(`${name}: ${t("укажите путь", "missing path")}`, "err"); break; }
        if (!x.own && name !== "edit") { say(`${name}: ${t("драйв только для чтения", "drive is read-only")}`, "err"); break; }
        if (name === "mkdir") { drives.write(x.key, p.path.replace(/\/?$/, "/") + ".keep", ""); say(t(`Создана папка ${p.path}`, `Created ${p.path}`)); }
        else if (name === "rm") { if (!(p.path in x.files) && !drives.isDir(x, p.path)) { say(`rm: ${args[0]}: ${t("не найдено", "not found")}`, "err"); break; } drives.remove(x.key, p.path); say(t(`Удалено: ${p.path}`, `Removed ${p.path}`)); if (sim.url.startsWith(`${HOST}/${x.key}/`)) sim.reload(); }
        else { if (!(p.path in x.files) && x.own) drives.write(x.key, p.path, ""); onedit(x.key, p.path); }
        break;
      }
      case "go": {
        const a = args[0] ?? "";
        if (!a) { say(`go: ${t("укажите путь или адрес", "missing path or URL")}`, "err"); break; }
        const p = /\.ice(\/|$)/.test(a) && !a.includes("://") ? null : where(a);
        if (p) { sim.go(`${HOST}/${p.key}${p.path}`); if (drives.get(p.key) && drives.isDir(drives.get(p.key)!, p.path)) cwd = { key: p.key, path: p.path.replace(/\/?$/, "/") }; }
        else sim.go(a);
        break;
      }
      default:
        say(`${name}: ${t("команда не найдена", "command not found")}`, "err");
    }
  }
  function key(e: KeyboardEvent) {
    if (e.key === "Enter") { e.preventDefault(); const c = cmd; cmd = ""; run(c); }
    else if (e.key === "ArrowUp") { e.preventDefault(); if (hist.length) { hi = Math.min(hist.length - 1, hi + 1); cmd = hist[hi]; } }
    else if (e.key === "ArrowDown") { e.preventDefault(); hi = Math.max(-1, hi - 1); cmd = hi < 0 ? "" : hist[hi]; }
  }
</script>

<div class="term" class:compact role="region" aria-label="Webterm">
  <div class="th"><Icon name="terminal-window" size="14px" /><b>Webterm</b><span class="grow"></span><button onclick={onclose} aria-label={t("Закрыть терминал", "Close terminal")} title={t("Закрыть терминал", "Close terminal")}><Icon name="x" size="14px" /></button></div>
  <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
  <div class="out" bind:this={out} onclick={() => box?.focus()}>
    {#each lines as l, i (i)}<pre class={l.k}>{l.s}</pre>{/each}
    <label class="prompt"><span>{here}&gt;</span><input bind:this={box} bind:value={cmd} onkeydown={key} spellcheck="false" autocomplete="off" aria-label={t("Команда", "Command")} /></label>
  </div>
</div>

<style>
  .term { flex: 0 0 min(40%, 460px); min-width: 0; display: flex; flex-direction: column; background: #fff; color: #333; border-left: 1px solid var(--bk-pane-border, #ccc); font: 12px/1.45 ui-monospace, Menlo, Consolas, monospace; }
  .term.compact { position: absolute; inset: 40% 0 0; z-index: 31; flex: none; border: 0; border-top: 1px solid #ccc; box-shadow: 0 -8px 24px rgba(0, 0, 0, .2); }
  :global(.bk.dark) .term { background: #1c1c1c; color: #ddd; }
  .th { flex: none; display: flex; align-items: center; gap: 6px; height: 28px; padding: 0 6px 0 10px; border-bottom: 1px solid var(--bk-pane-border, #ccc); font: 12px/1 -apple-system, BlinkMacSystemFont, system-ui, sans-serif; }
  .th button { width: 26px; height: 24px; border: 0; border-radius: 3px; display: grid; place-items: center; background: transparent; color: inherit; cursor: default; }
  .th button:hover { background: rgba(0, 0, 0, .08); }
  .grow { flex: 1; }
  .out { flex: 1; min-height: 0; overflow: auto; padding: 6px 10px 10px; cursor: text; }
  pre { margin: 0; white-space: pre-wrap; word-break: break-word; font: inherit; }
  pre.in { color: #2864dc; } pre.err { color: #c62828; }
  :global(.bk.dark) pre.in { color: #79a7ff; } :global(.bk.dark) pre.err { color: #ff8a80; }
  .prompt { display: flex; gap: 6px; align-items: center; }
  .prompt span { color: #2864dc; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 60%; }
  .prompt input { flex: 1; min-width: 60px; border: 0; outline: 0; background: transparent; color: inherit; font: inherit; padding: 2px 0; }
  @media (pointer: coarse) { .th { height: 44px; } .th button { width: 40px; height: 40px; } .prompt input { min-height: 36px; } }
</style>
