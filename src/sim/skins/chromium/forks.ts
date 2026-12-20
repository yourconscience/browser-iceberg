// Per-browser differences of the plain Chromium family: Chrome, ungoogled-chromium, Supermium.
// Flag names and descriptions are the projects' own (ungoogled-chromium docs/flags.md,
// Supermium's supermium_flag_entries.h).
import type { Fork, FlagDef } from "./kit.svelte";

export const BASE_PAGES = ["settings", "help", "history", "downloads", "bookmarks", "extensions"];
const ON = ["Default", "Enabled", "Disabled"];

export const UNGOOGLED_FLAGS: FlagDef[] = [
  { id: "show-avatar-button", title: "Show avatar button", desc: "Sets visibility of the avatar button. The flag requires one of the values: 'always', 'incognito-and-guest' (only show Incognito or Guest modes), or 'never'. ungoogled-chromium", opts: ["Default", "always", "incognito-and-guest", "never"] },
  { id: "hide-extensions-menu", title: "Hide Extensions Menu", desc: "Hides the extensions container. This includes the puzzle piece icon as well as any pinned extensions. ungoogled-chromium", opts: ON },
  { id: "hide-tab-close-buttons", title: "Hide tab close buttons", desc: "Hides the close buttons on tabs. ungoogled-chromium", opts: ON },
  { id: "tab-hover-cards", title: "Tab Hover Cards", desc: "Allows removing the tab hover cards or using a tooltip as a replacement. ungoogled-chromium", opts: ["Default", "none", "tooltip"] },
  { id: "close-window-with-last-tab", title: "Close window with last tab", desc: "Determines whether a window should close once the last tab is closed. ungoogled-chromium", opts: ["Default", "never"] },
  { id: "bookmark-bar-ntp", title: "Bookmark Bar on New-Tab-Page", desc: "Sets the visibility of the bookmark bar on the New Tab Page. ungoogled-chromium", opts: ["Default", "never"] },
  { id: "remove-grab-handle", title: "Remove Grab Handle", desc: "Removes the reserved empty space in the tabstrip for moving the window. ungoogled-chromium", opts: ON },
  { id: "hide-window-buttons", title: "Hide window buttons", desc: "Hides the close, minimize, and maximize buttons on browser-drawn title bars and reclaims their space for tabs. ungoogled-chromium", opts: ON },
  { id: "omnibox-autocomplete-filtering", title: "Omnibox Autocomplete Filtering", desc: "Restrict omnibox autocomplete results to a combination of search suggestions (if enabled), bookmarks, and internal chrome pages. ungoogled-chromium", opts: ["Default", "search", "search-bookmarks", "search-chrome", "search-bookmarks-chrome"] },
  { id: "keep-old-history", title: "Keep old history", desc: "Disables deletion of local browser history after 90 days. ungoogled-chromium", opts: ON },
  { id: "popups-to-tabs", title: "Popups to tabs", desc: "Makes popups open in new tabs. ungoogled-chromium", opts: ON },
  { id: "disable-search-engine-collection", title: "Disable search engine collection", desc: "Disable automatic search engine scraping from webpages. ungoogled-chromium", opts: ON },
];

export const SUPERMIUM_FLAGS: FlagDef[] = [
  { id: "supermium-tab-options", title: "Supermium Tab Options", desc: "Select one of the preset Supermium tab options: v109 tabs (default), v60 tabs, CR23 tabs or rectangular tabs.", opts: ["Default", "v60 Tabs", "CR23 Tabs", "Rectangular Tabs"] },
  { id: "transparent-tabs", title: "Semi-Transparent Tabs", desc: "Reduces the opacity of tabs and the new tab button, as was done before the 2018 UI refresh.", opts: ON },
  { id: "override-tab-outline-default", title: "Override Tab Outline Default", desc: "Trapezoidal tabs normally have outlines while rounded tabs do not. This option allows the user to override the default setting for the tab shape.", opts: ON },
  { id: "compact-ui", title: "Compact UI", desc: "Reduces the amount of padding in all UI elements.", opts: ON },
  { id: "force-dark-mode", title: "Force Dark Mode", desc: "Persistent dark mode on the browser's UI elements.", opts: ON },
  { id: "force-gdi", title: "Force GDI", desc: "GDI font rendering.", opts: ON },
  ...UNGOOGLED_FLAGS.filter((f) => ["hide-tab-close-buttons", "tab-hover-cards", "show-avatar-button"].includes(f.id)),
];

export const FORKS: Record<string, Fork> = {
  chrome: { scheme: "chrome", product: "Google Chrome", short: "Chrome", google: true, translate: true, pages: BASE_PAGES, lastTabCloses: true },
  ungoogled: { scheme: "chrome", product: "Chromium", short: "Chromium", google: false, translate: false, pages: [...BASE_PAGES, "flags", "version"], flags: UNGOOGLED_FLAGS, lastTabCloses: true },
  supermium: { scheme: "chrome", product: "Supermium", short: "Supermium", google: true, translate: true, pages: [...BASE_PAGES, "flags", "version"], flags: SUPERMIUM_FLAGS, lastTabCloses: true, mode: "light" },
};
