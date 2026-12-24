// window.iceberg for the private web version, instead of electron/preload.cjs. The server fetches the
// documents; there is no Chromium to lend, so every browser draws real pages with the abilities of its year.
(() => {
  const nothing = async () => {};
  const charset = (type, bytes) =>
    /charset=["']?([\w-]+)/i.exec(type)?.[1] ?? /<meta[^>]+charset=["']?([\w-]+)/i.exec(new TextDecoder("latin1").decode(bytes.subarray(0, 4096)))?.[1] ?? "utf-8";
  const text = (type, bytes) => { try { return new TextDecoder(charset(type, bytes)).decode(bytes); } catch { return new TextDecoder().decode(bytes); } };

  window.iceberg = {
    test: false, chromium: "",
    async fetch(_profile, url) {
      let res;
      try {
        res = await fetch("/fetch", { method: "POST", headers: { "X-Iceberg": "1" }, body: url });
        if (!res.ok) return { error: "ERR_FAILED" };
        const h = (name) => res.headers.get("X-Page-" + name) ?? "";
        if (h("Error")) return { error: h("Error") };
        const type = h("Type"), bytes = new Uint8Array(await res.arrayBuffer());
        return { url: h("Url"), status: +h("Status"), type: type.split(";")[0].trim().toLowerCase() || "text/html", body: text(type, bytes), cut: h("Cut") === "1" };
      } catch { return { error: "ERR_INTERNET_DISCONNECTED" }; } // the phone has no way to the server
    },
    // This page came over https, where Safari shows no pictures from http.
    picture: (url) => (/^http:/i.test(url) ? `${location.origin}/picture?u=${encodeURIComponent(url)}` : url),
    go: nothing, stop: nothing, forget: nothing, theme: nothing, on() {},
  };
})();
