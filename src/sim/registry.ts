// Skins and desktops are found by file name, so a new one is just a new file.
// A skin lives at src/sim/skins/<family>/<Skin>.svelte (parts go one folder deeper), a desktop at src/sim/desktops/<Desk>.svelte.
import type { Component } from "svelte";

const skinFiles = import.meta.glob("./skins/*/*.svelte");
const deskFiles = import.meta.glob("./desktops/*.svelte");

const base = (p: string) => p.split("/").pop()!.replace(/\.svelte$/, "");
const skinByName = Object.fromEntries(Object.entries(skinFiles).map(([p, f]) => [base(p), f]));
const deskByName = Object.fromEntries(Object.entries(deskFiles).map(([p, f]) => [base(p), f]));

export const hasSkin = (name: string) => name in skinByName;

export async function loadSkin(name: string): Promise<{ c: Component<any>; fallback: boolean }> {
  const f = skinByName[name] ?? skinByName["Fallback"];
  const m = (await f()) as { default: Component<any> };
  return { c: m.default, fallback: !(name in skinByName) };
}

export async function loadDesk(name: string): Promise<Component<any>> {
  const f = deskByName[name] ?? deskByName["Plain"];
  return ((await f()) as { default: Component<any> }).default;
}
