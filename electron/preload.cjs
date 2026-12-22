// The whole surface between the site and the main process: window.iceberg (typed in src/lib/web/real.ts).
const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("iceberg", {
  test: process.argv.includes("--iceberg-test"),
  chromium: process.versions.chrome.split(".")[0],
  fetch: (profile, url) => ipcRenderer.invoke("fetch", profile, url),
  go: (to) => ipcRenderer.invoke("go", to),
  stop: (tab) => ipcRenderer.invoke("stop", tab),
  forget: (tab) => ipcRenderer.invoke("forget", tab),
  theme: (t) => ipcRenderer.invoke("theme", t),
  on: (fn) => { ipcRenderer.on("guest", (_e, m) => fn(m)); },
});
