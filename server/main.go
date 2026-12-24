// The private web version: the site, plus the real web inside the simulated browsers, for a phone that
// cannot run the desktop app. It fetches any public address for whoever reaches it, so it must never be
// open to the internet: it listens on this machine alone, behind Tailscale Serve (docs/LIVE-WEB.md).
package main

import (
	"bytes"
	"context"
	"crypto/sha256"
	"crypto/tls"
	"crypto/x509"
	"embed"
	"encoding/base64"
	"errors"
	"flag"
	"io"
	"log"
	"net"
	"net/http"
	"net/http/cookiejar"
	"net/netip"
	"net/url"
	"os"
	"path"
	"path/filepath"
	"regexp"
	"strings"
	"syscall"
	"time"
)

const (
	maxPage    = 5e6
	maxPicture = 20e6
)

//go:embed web
var own embed.FS

func main() {
	addr := flag.String("addr", "127.0.0.1:4180", "address to listen on; loopback only")
	dist := flag.String("dist", "dist", "the built site")
	flag.Parse()
	if host, _, err := net.SplitHostPort(*addr); err != nil || !net.ParseIP(host).IsLoopback() {
		log.Fatal("-addr must be a loopback address: this server fetches anything it is asked for")
	}
	index, policy, err := indexPage(filepath.Join(*dist, "index.html"))
	if err != nil {
		log.Fatal(err)
	}
	srv := &http.Server{Addr: *addr, Handler: handler(*dist, index, policy), ReadHeaderTimeout: 10 * time.Second, IdleTimeout: 2 * time.Minute}
	log.Println("listening on", *addr)
	log.Fatal(srv.ListenAndServe())
}

func handler(dist string, index []byte, policy string) http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("POST /fetch", fetchPage)
	mux.HandleFunc("GET /picture", fetchPicture)
	mux.HandleFunc("GET /", func(w http.ResponseWriter, r *http.Request) {
		name := path.Clean(r.URL.Path)
		if name == "/" || name == "/index.html" {
			w.Header().Set("Content-Type", "text/html; charset=utf-8")
			w.Header().Set("Content-Security-Policy", policy)
			w.Header().Set("Cache-Control", "no-cache")
			w.Write(index)
			return
		}
		if body, err := own.ReadFile("web" + name); err == nil {
			if strings.HasSuffix(name, ".webmanifest") {
				w.Header().Set("Content-Type", "application/manifest+json")
			}
			w.Header().Set("Cache-Control", "no-cache")
			http.ServeContent(w, r, name, time.Time{}, bytes.NewReader(body))
			return
		}
		serveSite(w, r, dist, name)
	})
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		// Sites whose pictures a page shows must not learn the name of this machine.
		w.Header().Set("Referrer-Policy", "no-referrer")
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("X-Frame-Options", "DENY")
		mux.ServeHTTP(w, r)
	})
}

var inline = regexp.MustCompile(`(?s)<script>(.*?)</script>`)
var counter = regexp.MustCompile(`<script[^>]*data-website-id[^>]*></script>`)

// indexPage is the site's own page with the bridge in place of the visit counter, and what a home screen
// needs. Scripts only from this server: a second wall behind the sanitizer of src/lib/web/period.ts.
func indexPage(file string) ([]byte, string, error) {
	page, err := os.ReadFile(file)
	if err != nil {
		return nil, "", err
	}
	if len(counter.FindAll(page, -1)) != 1 {
		return nil, "", errors.New("index.html: expected one visit counter to replace")
	}
	page = counter.ReplaceAllLiteral(page, []byte(`<script src="/bridge.js"></script>
<link rel="manifest" href="/app.webmanifest">
<link rel="apple-touch-icon" href="/icon-180.png">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="Iceberg">
<meta name="robots" content="noindex">`))
	scripts := "'self'"
	for _, m := range inline.FindAllSubmatch(page, -1) {
		sum := sha256.Sum256(m[1])
		scripts += " 'sha256-" + base64.StdEncoding.EncodeToString(sum[:]) + "'"
	}
	return page, "default-src 'self' data: blob:; script-src " + scripts + "; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https:; " +
		"object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'", nil
}

func serveSite(w http.ResponseWriter, r *http.Request, dist, name string) {
	file := filepath.Join(dist, filepath.FromSlash(name))
	if st, err := os.Stat(file); err != nil || st.IsDir() {
		http.NotFound(w, r)
		return
	}
	if strings.HasPrefix(name, "/assets/") {
		w.Header().Set("Cache-Control", "public, max-age=31536000, immutable")
	}
	w.Header().Set("Vary", "Accept-Encoding")
	if strings.Contains(r.Header.Get("Accept-Encoding"), "gzip") && r.Header.Get("Range") == "" {
		if gz, err := os.Open(file + ".gz"); err == nil {
			defer gz.Close()
			st, err := gz.Stat()
			if err == nil {
				w.Header().Set("Content-Encoding", "gzip")
				// ServeContent takes the type from the name, which is the one without .gz.
				http.ServeContent(w, r, name, st.ModTime(), gz)
				return
			}
		}
	}
	http.ServeFile(w, r, file)
}

// ---------- the web ----------

var errPrivate = errors.New("not a public address")

// Addresses that are global to Go but lead into a private network or to this machine through another door.
var closed = []netip.Prefix{
	netip.MustParsePrefix("0.0.0.0/8"),
	netip.MustParsePrefix("100.64.0.0/10"), // Tailscale and carrier NAT
	netip.MustParsePrefix("192.0.0.0/24"),
	netip.MustParsePrefix("198.18.0.0/15"),
	netip.MustParsePrefix("240.0.0.0/4"),
	netip.MustParsePrefix("64:ff9b::/96"), // IPv4 inside IPv6
	netip.MustParsePrefix("64:ff9b:1::/48"),
	netip.MustParsePrefix("2002::/16"),
	netip.MustParsePrefix("2001::/32"),
}

func public(ip netip.Addr) bool {
	ip = ip.Unmap()
	if !ip.IsGlobalUnicast() || ip.IsPrivate() || ip.Zone() != "" {
		return false
	}
	for _, p := range closed {
		if p.Contains(ip) {
			return false
		}
	}
	return !mine(ip)
}

// mine: the server's own public address would show what listens there as if from inside.
func mine(ip netip.Addr) bool {
	addrs, err := net.InterfaceAddrs()
	if err != nil {
		return true
	}
	for _, a := range addrs {
		if p, err := netip.ParsePrefix(a.String()); err == nil && p.Addr().Unmap() == ip {
			return true
		}
	}
	return false
}

// The check runs on the address a connection is really made to, after the name was looked up and for
// every redirect, so a name that points into a private network does not help.
var transport = &http.Transport{
	DialContext: (&net.Dialer{Timeout: 10 * time.Second, Control: func(_, address string, _ syscall.RawConn) error {
		to, err := netip.ParseAddrPort(address)
		if err != nil || !public(to.Addr()) || (to.Port() != 80 && to.Port() != 443 && to.Port() < 1024) {
			return errPrivate
		}
		return nil
	}}).DialContext,
	ForceAttemptHTTP2:   true,
	TLSHandshakeTimeout: 10 * time.Second,
	IdleConnTimeout:     30 * time.Second,
}

// get follows redirects with cookies that live for this one request: some sites loop without them.
func get(r *http.Request, address, accept string) (*http.Response, context.CancelFunc, error) {
	u, err := url.Parse(address)
	if err != nil || (u.Scheme != "http" && u.Scheme != "https") || u.Host == "" || u.User != nil {
		return nil, nil, errPrivate
	}
	ctx, cancel := context.WithTimeout(r.Context(), 20*time.Second)
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, u.String(), nil)
	if err != nil {
		cancel()
		return nil, nil, err
	}
	req.Header.Set("Accept", accept)
	// The visitor's own browser is what shows the page in the end.
	for _, h := range []string{"User-Agent", "Accept-Language"} {
		req.Header.Set(h, r.Header.Get(h))
	}
	jar, _ := cookiejar.New(nil)
	res, err := (&http.Client{Transport: transport, Jar: jar}).Do(req)
	if err != nil {
		cancel()
		return nil, nil, err
	}
	return res, cancel, nil
}

var readable = regexp.MustCompile(`^text/|xml$|json$`)

func fetchPage(w http.ResponseWriter, r *http.Request) {
	// Another site cannot send this header without asking first, and nobody answers.
	if r.Header.Get("X-Iceberg") != "1" {
		http.Error(w, "forbidden", http.StatusForbidden)
		return
	}
	h := w.Header()
	h.Set("Cache-Control", "no-store")
	h.Set("Content-Type", "application/octet-stream")
	address, err := io.ReadAll(http.MaxBytesReader(w, r.Body, 16<<10))
	if err != nil {
		h.Set("X-Page-Error", "ERR_INVALID_URL")
		return
	}
	res, cancel, err := get(r, string(address), "text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.5")
	if err != nil {
		h.Set("X-Page-Error", errorName(err))
		return
	}
	defer cancel()
	defer res.Body.Close()
	kind := res.Header.Get("Content-Type")
	h.Set("X-Page-Url", res.Request.URL.String())
	h.Set("X-Page-Status", res.Status[:3])
	h.Set("X-Page-Type", kind)
	short := strings.ToLower(strings.TrimSpace(strings.Split(kind, ";")[0]))
	if short != "" && !readable.MatchString(short) {
		return
	}
	body, err := io.ReadAll(io.LimitReader(res.Body, maxPage+1))
	if err != nil {
		h.Set("X-Page-Error", errorName(err))
		return
	}
	if len(body) > maxPage {
		h.Set("X-Page-Cut", "1")
		body = body[:maxPage]
	}
	w.Write(body)
}

func fetchPicture(w http.ResponseWriter, r *http.Request) {
	if r.Header.Get("Sec-Fetch-Site") != "same-origin" {
		http.Error(w, "forbidden", http.StatusForbidden)
		return
	}
	res, cancel, err := get(r, r.URL.Query().Get("u"), "image/*")
	if err != nil {
		http.Error(w, "no picture", http.StatusBadGateway)
		return
	}
	defer cancel()
	defer res.Body.Close()
	kind := res.Header.Get("Content-Type")
	if res.StatusCode != http.StatusOK || !strings.HasPrefix(strings.ToLower(kind), "image/") {
		http.Error(w, "no picture", http.StatusBadGateway)
		return
	}
	h := w.Header()
	h.Set("Content-Type", kind)
	h.Set("Content-Security-Policy", "default-src 'none'; sandbox") // an SVG may hold scripts
	h.Set("Cache-Control", "private, max-age=3600")
	io.Copy(w, io.LimitReader(res.Body, maxPicture))
}

// errorName speaks Chromium's names: the error pages and the step from https to http know them.
func errorName(err error) string {
	var dns *net.DNSError
	var host x509.HostnameError
	var authority x509.UnknownAuthorityError
	var invalid x509.CertificateInvalidError
	var verify *tls.CertificateVerificationError
	var record tls.RecordHeaderError
	var alert tls.AlertError
	var timeout net.Error
	switch {
	case errors.Is(err, errPrivate):
		return "ERR_BLOCKED"
	case errors.As(err, &dns) && !dns.IsTimeout:
		return "ERR_NAME_NOT_RESOLVED"
	case errors.As(err, &host):
		return "ERR_CERT_COMMON_NAME_INVALID"
	case errors.As(err, &invalid) && invalid.Reason == x509.Expired:
		return "ERR_CERT_DATE_INVALID"
	case errors.As(err, &authority):
		return "ERR_CERT_AUTHORITY_INVALID"
	case errors.As(err, &verify):
		return "ERR_CERT_INVALID"
	case errors.As(err, &record), errors.As(err, &alert), strings.Contains(err.Error(), "tls: "):
		return "ERR_SSL_PROTOCOL_ERROR"
	case errors.As(err, &timeout) && timeout.Timeout():
		return "ERR_TIMED_OUT"
	case errors.Is(err, syscall.ECONNREFUSED):
		return "ERR_CONNECTION_REFUSED"
	case errors.Is(err, syscall.ECONNRESET), errors.Is(err, io.EOF), errors.Is(err, io.ErrUnexpectedEOF):
		return "ERR_CONNECTION_RESET"
	case errors.Is(err, syscall.EHOSTUNREACH), errors.Is(err, syscall.ENETUNREACH):
		return "ERR_ADDRESS_UNREACHABLE"
	}
	return "ERR_FAILED"
}
