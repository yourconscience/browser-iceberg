// Own "photo" of an iceberg, ray marched. berg W H mode seed out.raw ; mode 0 above water, 1 below.
// Writes float32 RGBA (linear light, alpha = ice coverage), rows from top.
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <vector>
#include <thread>
#include <atomic>
#include <algorithm>
using namespace std;
struct V { float x, y, z; };
static inline V operator+(V a, V b) { return {a.x + b.x, a.y + b.y, a.z + b.z}; }
static inline V operator-(V a, V b) { return {a.x - b.x, a.y - b.y, a.z - b.z}; }
static inline V operator*(V a, float s) { return {a.x * s, a.y * s, a.z * s}; }
static inline V operator*(V a, V b) { return {a.x * b.x, a.y * b.y, a.z * b.z}; }
static inline float dot(V a, V b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
static inline V norm(V a) { return a * (1.f / sqrtf(dot(a, a) + 1e-20f)); }
static inline float cl(float x, float a = 0, float b = 1) { return x < a ? a : x > b ? b : x; }
static inline float ss(float a, float b, float x) { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); }
static inline V mix(V a, V b, float f) { return a * (1 - f) + b * f; }
static inline unsigned hs(int x, int y, int z) { unsigned h = x * 374761393u + y * 668265263u + z * 2147483647u; h = (h ^ (h >> 13)) * 1274126177u; return h ^ (h >> 16); }
static inline float h1(int x, int y, int z) { return (hs(x, y, z) & 0xffffff) / 16777215.f; }
static float vn(V p) {
  int X = (int)floorf(p.x), Y = (int)floorf(p.y), Z = (int)floorf(p.z); float fx = p.x - X, fy = p.y - Y, fz = p.z - Z;
  fx = fx * fx * fx * (fx * (fx * 6 - 15) + 10); fy = fy * fy * fy * (fy * (fy * 6 - 15) + 10); fz = fz * fz * fz * (fz * (fz * 6 - 15) + 10);
  auto L = [](float a, float b, float f) { return a + (b - a) * f; };
  float a = L(L(h1(X, Y, Z), h1(X + 1, Y, Z), fx), L(h1(X, Y + 1, Z), h1(X + 1, Y + 1, Z), fx), fy);
  float b = L(L(h1(X, Y, Z + 1), h1(X + 1, Y, Z + 1), fx), L(h1(X, Y + 1, Z + 1), h1(X + 1, Y + 1, Z + 1), fx), fy);
  return L(a, b, fz);
}
static float fbm(V p, int o) { float s = 0, a = .5f; for (int i = 0; i < o; i++) { s += a * vn(p); p = {p.x * 1.6f + p.z * 1.2f + 3.1f, p.y * 2.03f + 7.7f, p.z * 1.6f - p.x * 1.2f + 1.7f}; a *= .5f; } return s; }
static float ridge(V p, int o) { float s = 0, a = .5f; for (int i = 0; i < o; i++) { float n = 1 - fabsf(2 * vn(p) - 1); s += a * n * n; p = {p.x * 1.6f + p.z * 1.2f + 3.1f, p.y * 2.03f + 7.7f, p.z * 1.6f - p.x * 1.2f + 1.7f}; a *= .5f; } return s; }
// ---- the shape: several rocks cut by random planes ----
struct Rock { V c; V s; vector<V> n; vector<float> h; };
static vector<Rock> R;
static int MODE; static float ST = 1; // ST: how much taller the berg is, with details of natural size
static float rnd(int &s) { s++; return h1(s, s * 7 + 3, 91); }
static Rock rock(V c, V s, int k, int &seed, float yb) {
  Rock r{c, s, {}, {}};
  for (int i = 0; i < k; i++) { float y = 1 - 2 * (i + .5f) / k, a = i * 2.39996f + rnd(seed) * 1.1f, q = sqrtf(1 - y * y); V n = norm({q * cosf(a), y * yb + (rnd(seed) - .5f) * .35f, q * sinf(a)}); r.n.push_back(n); r.h.push_back(.78f + .3f * rnd(seed)); }
  return r;
}
static float sdf(V p, int o) {
  // wobble first: straight cuts become broken cliffs
  V q = p; float w1 = fbm(p * 1.7f + V{4, 2, 9}, 3) - .47f, w2 = fbm(p * 1.7f + V{14, 22, 1}, 3) - .47f; q.x += w1 * .42f; q.y += w2 * .3f; q.z += (w1 - w2) * .3f;
  float d = 1e9f;
  float qy = q.y / ST; for (auto &r : R) { V l = {(q.x - r.c.x) / r.s.x, (qy - r.c.y) / r.s.y, (q.z - r.c.z) / r.s.z}; float m = -1e9f; for (size_t i = 0; i < r.n.size(); i++) m = max(m, dot(l, r.n[i]) - r.h[i]); m *= min(r.s.x, min(r.s.y, r.s.z)); float k = .07f, h = cl(.5f + .5f * (d - m) / k); d = d > 1e8f ? m : d * (1 - h) + m * h - k * h * (1 - h); }
  if (d > .35f) return d - .2f;
  if (MODE == 0) { d -= (ridge(V{p.x * 2.6f, p.y * 1.7f, p.z * 2.6f}, min(o, 4)) - .42f) * .17f; d -= (fbm(p * 9.f, o) - .48f) * .055f; d += .03f * ss(.62f, .8f, ridge(V{p.x * 3.4f + p.y * 1.5f, p.y * 1.1f, p.z * 3.1f}, 3)); }
  else { d -= (ridge(V{p.x * 1.5f, p.y * .75f, p.z * 1.5f}, min(o, 4)) - .42f) * .24f; d -= (fbm(V{p.x * 7, p.y * 3.2f, p.z * 7}, o) - .48f) * .07f; d -= .03f * (sinf(p.x * 1.1f + p.y * 1.9f + 4 * fbm(p * .8f, 3)) * .5f); }
  return d;
}
static V nrm(V p, float e, int o) { return norm({sdf(p + V{e, 0, 0}, o) - sdf(p - V{e, 0, 0}, o), sdf(p + V{0, e, 0}, o) - sdf(p - V{0, e, 0}, o), sdf(p + V{0, 0, e}, o) - sdf(p - V{0, 0, e}, o)}); }
static float march(V o, V d, float t, float far, int oc, int n) { for (int i = 0; i < n && t < far; i++) { float h = sdf(o + d * t, oc); if (h < .0012f * (1 + t * .05f)) return t; t += h * .55f; } return -1; }
static float shadow(V p, V l) { float r = 1, t = .03f; for (int i = 0; i < 46 && t < 3.2f; i++) { float h = sdf(p + l * t, 3); r = min(r, 11 * h / t); if (r < .01f) return 0; t += cl(h * .7f, .02f, .16f); } return cl(r); }
static float ao(V p, V n, float st) { float s = 0, w = 1; for (int i = 1; i < 6; i++) { float h = st * i; s += w * max(0.f, h - sdf(p + n * h, 4)); w *= .68f; } return cl(1 - s * .9f / st * .28f); }
static const V SUN = norm({-.62f, .62f, .5f});
int main(int c, char **v) {
  int W = atoi(v[1]), H = atoi(v[2]); MODE = atoi(v[3]); int seed = atoi(v[4]); float X0 = atof(v[6]), X1 = atof(v[7]), Y0 = atof(v[8]), Y1 = atof(v[9]); // world window
  if (MODE == 0) { int s = seed; R.push_back(rock({.2f, .12f, 0}, {.5f, .98f, .5f}, 17, s, 1)); R.push_back(rock({-.5f, .0f, .05f}, {.36f, .66f, .42f}, 15, s, 1)); R.push_back(rock({.74f, -.06f, .1f}, {.42f, .42f, .45f}, 14, s, 1)); R.push_back(rock({.02f, -.16f, .2f}, {1.12f, .32f, .55f}, 16, s, 1)); }
  else { int s = seed; R.push_back(rock({0, -.7f, 0}, {1.42f, 1.2f, .95f}, 20, s, 1)); R.push_back(rock({-.18f, -1.85f, .05f}, {1.08f, 1.35f, .85f}, 18, s, 1)); R.push_back(rock({.62f, -1.35f, .2f}, {.72f, 1.f, .6f}, 15, s, 1)); R.push_back(rock({.12f, -2.75f, 0}, {.62f, 1.1f, .6f}, 15, s, 1)); R.push_back(rock({-.95f, -1.05f, .1f}, {.5f, .7f, .5f}, 13, s, 1)); }
  vector<float> out(size_t(W) * H * 4); atomic<int> row{0}; int T = atoi(v[10]); if (c > 11) ST = atof(v[11]); vector<thread> th;
  auto work = [&] { for (int y; (y = row++) < H;) for (int x = 0; x < W; x++) {
    V acc{0, 0, 0}; float A = 0; const int S = 2;
    for (int s = 0; s < S; s++) {
      float u = (x + (s ? .72f : .24f)) / W, w = (y + (s ? .3f : .78f)) / H; V tgt{X0 + (X1 - X0) * u, Y0 + (Y1 - Y0) * w, 0}, cam{0, MODE ? -1.2f : .25f, 11}; V d = norm(tgt - cam); float t0 = (2.2f - cam.z) / d.z, t = march(cam, d, t0, t0 + 4.8f, 5, 170);
      if (t < 0) continue;
      V p = cam + d * t; V n = nrm(p, .004f, 7), big = nrm(p, .05f, 3); V col; A += 1;
      if (MODE == 0) {
        float sh = shadow(p + n * .02f, SUN), nl = max(0.f, dot(n, SUN)), a = ao(p, n, .045f), up = n.y * .5f + .5f; float cav = cl((a - .35f) / .65f);
        V alb = mix({.62f, .8f, .94f}, {.97f, .985f, 1.f}, ss(.2f, .75f, cav)); float dirt = ss(.56f, .7f, fbm(V{p.x * 5, p.y * 16, p.z * 5}, 4)); alb = mix(alb, {.8f, .86f, .9f}, dirt * .35f);
        V amb = mix({.1f, .2f, .34f}, {.3f, .5f, .78f}, up); col = alb * (V{1.5f, 1.38f, 1.2f} * (nl * sh) + amb * (.28f + .72f * a) * .9f); col = col + V{.02f, .12f, .2f} * ((1 - cav) * .6f);
        float wet = ss(.07f, .0f, p.y + .03f * vn(p * 14.f)); col = mix(col, col * V{.42f, .62f, .76f}, wet * .8f);
        float back = max(0.f, dot(norm(n + SUN * -.3f), norm(V{.7f, .1f, .2f}))); col = col + V{.02f, .05f, .09f} * back;
      } else {
        float dep = -p.y / ST; float a = ao(p, n, .07f), top = cl(n.y * .5f + .5f), lf = cl(dot(big, norm({-.45f, .55f, .7f})) * .6f + .4f), fc = cl(dot(n, V{0, .1f, .995f})); float fine = cl(dot(n, norm({-.5f, .75f, .42f})));
        float gl = .3f * top + .5f * lf * fine + .34f * lf; V deep{.004f, .05f, .3f}, midc{.016f, .25f, .86f}, hi{.2f, .72f, 1.1f}; float k = gl * (.45f + .55f * a); col = k < .42f ? mix(deep, midc, ss(.05f, .42f, k)) : mix(midc, hi, ss(.42f, .86f, k));
        float vein = ridge(V{p.x * 2.2f + p.y * .7f, p.y * .9f, p.z * 2}, 4); col = col + V{.05f, .22f, .34f} * (ss(.56f, .8f, vein) * .55f * a); float rim = powf(1 - fc, 2.4f); col = mix(col, V{.002f, .035f, .16f}, rim * .75f);
        float ca = powf(cl(1 - fabsf(2 * vn(V{p.x * 8 + 2 * vn(p * 3.f), p.z * 8 + p.y * 2, 3}) - 1)), 7) * ss(1.f, .0f, dep) * cl(n.y + .35f); col = col + V{.25f, .55f, .7f} * ca * .5f;
        float att = expf(-dep * .44f) * 1.12f; V ab{expf(-dep * 1.1f), expf(-dep * .74f), expf(-dep * .5f)}; col = col * ab * 1.5f; (void)att;
        float murk = cl((1.1f - p.z) * .18f); col = mix(col, V{.002f, .03f, .12f} * ab, murk);
      }
      acc = acc + col;
    }
    float *q = &out[(size_t(y) * W + x) * 4]; float k = A > 0 ? 1 / A : 0; q[0] = acc.x * k; q[1] = acc.y * k; q[2] = acc.z * k; q[3] = A / S;
  } };
  for (int i = 0; i < T; i++) th.emplace_back(work); for (auto &t : th) t.join();
  FILE *f = fopen(v[5], "wb"); fwrite(out.data(), 4, out.size(), f); fclose(f);
}
