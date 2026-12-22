import { mount } from "svelte";
import "./app.css";
import App from "./App.svelte";
import { BROWSERS } from "$lib/catalog";
import { bridge } from "$lib/web/real";
import { load } from "$lib/web/web.js";

if (bridge?.test) Object.assign(window, { browserIds: BROWSERS.map((b) => b.id), loadPage: load });
mount(App, { target: document.getElementById("app")! });
