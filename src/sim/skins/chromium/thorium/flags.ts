// Thorium's own flags and build variants. Titles and descriptions are the project's own, from
// src/chrome/browser/thorium_flag_entries.h and docs/ABOUT_RELEASES.md (December 2026). Every flag
// listed here changes the simulated window after a relaunch; flags without a visible effect are left out.
import type { FlagDef } from "../kit.svelte";

const ON = ["Default", "Enabled", "Disabled"];

export const THORIUM_FLAGS: FlagDef[] = [
  { id: "thorium-2024", title: "Enable Experimental Thorium 2024 (Th24) UI", desc: "Enable a new \"hybrid\" UI, which restores many parts of the pre-Chrome Refresh 2023 UI. Good for people who find the new UI ugly or harder to use.", opts: ON },
  { id: "thorium-internal-url-scheme", title: "Use thorium:// for internal URLs", desc: "Displays and copies internal browser URLs using the thorium:// alias. The canonical internal scheme remains chrome://, and both schemes are accepted.", opts: ON },
  { id: "thorium-keyboard-shortcuts", title: "Thorium Keyboard Shortcuts", desc: "Enables Thorium's keyboard shortcuts: Ctrl/Cmd+Shift+D duplicates the tab, Ctrl/Cmd+Shift+P moves it to a new window, and Ctrl/Cmd+Shift+K opens a new tab to its right. On Windows, Linux and Android Ctrl+Shift+Q exits, and on Windows and Linux the system print dialog moves to Ctrl+Alt+P. When disabled, all shortcuts are the same as in Chromium.", opts: ON },
  { id: "force-dark-mode", title: "Enable Dark Mode", desc: "Enables dark mode for all UI elements (but not web contents - turn on #enable-force-dark for darkening web contents).", opts: ON },
  { id: "left-aligned-tab-strip-combo-button", title: "Left-Aligned Tab Strip Combo Button", desc: "Places the horizontal tab strip combo button on the physical left side of the tab strip. The combo button is on the right by default.", opts: ON },
  { id: "restore-tab-button", title: "Restore Tab Button", desc: "Enable a new toolbar button to restore your recently closed tabs.", opts: ON },
  { id: "prominent-active-tab-titles", title: "Prominent Active Tab Titles", desc: "Makes the active tab title bolder so that it is easier to identify.", opts: ON },
  { id: "disable-thorium-icons", title: "Disable Thorium Custom Icons", desc: "Uses Chromium's default icon designs and colors instead of Thorium's custom icons throughout the browser UI.", opts: ON },
  { id: "disable-chrome-labs", title: "Disable Chrome Labs", desc: "Hides the Chrome Labs entry from the toolbar and app menu.", opts: ON },
  { id: "hide-extensions-menu", title: "Hide Extensions Menu", desc: "Hides the extensions container. This includes the puzzle piece icon as well as any pinned extensions.", opts: ON },
  { id: "classic-omnibox", title: "Classic Omnibox UI", desc: "Changes the omnibox shape to be more square.", opts: ON },
  { id: "rectangular-tabs", title: "Thorium Rectangular Tabs UI", desc: "Changes the look of browser tabs to appear with a rectangular shape, similar to Vivaldi or Cent Browser.", opts: ON },
  { id: "ctrl-tab-mru", title: "Ctrl+Tab Switches to Most Recently Used Tab", desc: "Makes Ctrl+Tab switch to the previously used tab instead of the next adjacent tab.", opts: ON },
  { id: "custom-tab-width", title: "Custom Tab Width", desc: "Allows setting the default tab width, in DIP. Normally 1 DIP = 1 Pixel, and the standard width for tabs is 240.", opts: ["Default", "60", "120", "180", "240", "300", "400"] },
  { id: "scroll-tabs", title: "Scroll Switches Active Tab", desc: "Switch to the left/right tab if a scroll wheel event happens over the tabstrip, or the empty space beside the tabstrip.", opts: ["Default", "Always", "Never"] },
  { id: "download-shelf", title: "Restore Download Shelf", desc: "When enabled, the traditional download shelf is used instead of the download bubble in the toolbar. Thorium flag", opts: ON },
  { id: "tab-hover-cards", title: "Tab Hover Cards", desc: "Allows removing the tab hover cards or using a tooltip as a replacement.", opts: ["Default", "none", "tooltip"] },
  { id: "hide-tab-close-buttons", title: "Hide Tab Close Buttons", desc: "Hides the close buttons on tabs.", opts: ON },
  { id: "double-click-close-tab", title: "Double Click to Close Tab", desc: "Enables double clicking a tab to close it.", opts: ON },
  { id: "right-click-to-close-tab", title: "Right Click to Close Tab", desc: "Enables closing tabs with a right click. Hold Shift while right clicking to show the tab context menu instead.", opts: ON },
  { id: "close-confirmation", title: "Close Confirmation", desc: "Show a warning prompt when closing browser window(s).", opts: ["Default", "Show confirmation with last window", "Show confirmation with multiple windows", "Show confirmation with any window"] },
  { id: "close-window-with-last-tab", title: "Close window with last tab", desc: "Determines whether a window should close once the last tab is closed.", opts: ["Default", "never"] },
  { id: "show-fps-counter", title: "Show FPS Counter", desc: "Draws a heads-up-display showing Frames Per Second as well as GPU memory usage.", opts: ON },
];

/** Chrome Labs in Thorium shows these two experiments (thorium-chrome-labs-experiments.patch). */
export const LABS: { id: string; n: string; d: string }[] = [
  { id: "thorium-2024", n: "Enable Thorium 2024 UI", d: "Enable an experimental UI that restores many parts of the interface from before Chrome Refresh 2023." },
  { id: "restore-tab-button", n: "Restore Tab Button", d: "Enable a toolbar button to restore recently closed tabs." },
];

/** Windows builds of the latest Windows release with assets (M138.0.7204.303, 2026-02-18) and what
 *  each needs, from docs/ABOUT_RELEASES.md. The AVX2 build uses the stricter avx2_fma profile. */
export const VARIANTS: { id: string; needs: string[] }[] = [
  { id: "SSE3", needs: ["SSE3"] },
  { id: "SSE4", needs: ["SSE3", "SSSE3", "SSE4.1", "SSE4.2"] },
  { id: "AVX", needs: ["SSE3", "AVX"] },
  { id: "AVX2", needs: ["SSE3", "AVX", "AVX2", "FMA", "F16C"] },
];
/** "Standard desktop x64 builds use AVX" (README). */
export const DEFAULT_VARIANT = "AVX";
/** The simulated machine: a processor with AVX but without AVX2, FMA or F16C. */
export const CPU = ["SSE2", "SSE3", "SSSE3", "SSE4.1", "SSE4.2", "AVX"];
export const missing = (v: string) => (VARIANTS.find((x) => x.id === v)?.needs ?? []).filter((n) => !CPU.includes(n));
