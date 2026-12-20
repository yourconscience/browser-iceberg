// The mascot: a cheap nineties CGI penguin. peng scene W H out.raw ; linear RGBA float32.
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
static inline V cross(V a, V b) { return {a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x}; }
static inline float len(V a) { return sqrtf(dot(a, a)); }
static inline V norm(V a) { return a * (1.f / (len(a) + 1e-12f)); }
static inline float cl(float x, float a = 0, float b = 1) { return x < a ? a : x > b ? b : x; }
static inline float ss(float a, float b, float x) { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); }
static inline V mix(V a, V b, float f) { return a * (1 - f) + b * f; }
static float sm(float a, float b, float k) { float h = cl(.5f + .5f * (b - a) / k); return b * (1 - h) + a * h - k * h * (1 - h); }
static float ell(V p, V r) { V q{p.x / r.x, p.y / r.y, p.z / r.z}, w{q.x / r.x, q.y / r.y, q.z / r.z}; float k = len(q), g = len(w); return k < 1e-4f ? -min(r.x, min(r.y, r.z)) : k * (k - 1) / g; }
static V rz(V p, float a) { float c = cosf(a), s = sinf(a); return {p.x * c - p.y * s, p.x * s + p.y * c, p.z}; }
static V rx(V p, float a) { float c = cosf(a), s = sinf(a); return {p.x, p.y * c - p.z * s, p.y * s + p.z * c}; }
static V ry(V p, float a) { float c = cosf(a), s = sinf(a); return {p.x * c + p.z * s, p.y, -p.x * s + p.z * c}; }
static int SC; static float WAVE = 2.4f, MOUTH = .0f, TILT = 0, TURN = 0, EYE = .115f, PUP = .062f, NECK = 0, GAZEX = 0, GAZEY = 0; static bool GROUND = true, CLONES = false;
struct H { float d; int m; };
static H mn(H a, H b) { return a.d < b.d ? a : b; }
static H one(V p) {
  H h{1e9f, 0}; V b = p - V{0, .78f, 0}; float body = ell(b, {.6f, .8f, .54f}); V q = p - V{0, 1.62f + NECK, .04f}; q = ry(rz(q, TILT), TURN);
  float head = ell(q, {.42f, .4f + NECK * .2f, .4f}); float bh = sm(body, head, .26f + NECK * .2f); h = {bh, 1};
  for (int s = -1; s <= 1; s += 2) { V f = p - V{s * .55f, 1.22f, .02f}; float a = s > 0 ? WAVE : .42f; f = rz(f, s * -a); // hangs down, or waves
    f.y += .36f; h = mn(h, {ell(f, {.1f, .44f, .22f}), 2}); V t = p - V{s * .25f, .05f, .34f}; t = ry(t, -s * .35f); h = mn(h, {ell(t, {.2f, .075f, .3f}), 3}); }
  V e = q - V{0, -.06f, .4f}; float up = ell(rx(e - V{0, .022f, .05f}, .08f), {.135f, .05f, .22f}), lo = ell(rx(e - V{0, -.03f - MOUTH * .06f, .02f}, .1f + MOUTH * .42f), {.115f, .035f, .18f}); h = mn(h, {min(up, lo), 3});
  if (MOUTH > .1f) h = mn(h, {ell(e - V{0, -.02f, -.02f}, {.09f, .05f * MOUTH + .02f, .12f}), 6});
  for (int s = -1; s <= 1; s += 2) h = mn(h, {len(q - V{s * .155f, .085f, .325f}) - EYE, 4});
  return h;
}
static H map(V p) {
  H h{1e9f, 0};
  if (CLONES) { for (int i = 0; i < 8; i++) { int r = i < 3 ? 0 : i < 5 ? 1 : 2; float x = r == 0 ? (i - 1) * 1.55f : r == 1 ? (i - 3.5f) * 1.6f : (i - 6) * 1.6f; float z = -r * 1.35f; V q = p - V{x, 0, z}; float g = len(q - V{0, 1, 0}) - 1.35f; if (g > .3f) h = mn(h, {g, 1}); else h = mn(h, one(q)); } }
  else h = one(p);
  if (GROUND) h = mn(h, {p.y + .03f * sinf(p.x * 1.3f + 1) * sinf(p.z * 1.1f), 5});
  return h;
}
static V nrm(V p) { float e = .0015f; return norm({map(p + V{e, 0, 0}).d - map(p - V{e, 0, 0}).d, map(p + V{0, e, 0}).d - map(p - V{0, e, 0}).d, map(p + V{0, 0, e}).d - map(p - V{0, 0, e}).d}); }
static float shadow(V p, V l) { float r = 1, t = .02f; for (int i = 0; i < 60 && t < 6; i++) { float h = map(p + l * t).d; r = min(r, 9 * h / t); if (r < .01f) return 0; t += cl(h, .015f, .3f); } return cl(r); }
static float ao(V p, V n) { float s = 0, w = 1; for (int i = 1; i < 6; i++) { float h = .06f * i; s += w * (h - map(p + n * h).d); w *= .65f; } return cl(1 - s * 2.2f); }
int main(int c, char **v) {
  SC = atoi(v[1]); int W = atoi(v[2]), Hh = atoi(v[3]);
  V cam{0, 1.5f, 5.2f}, at{0, 1.12f, 0}, sun = norm({-.5f, .75f, .62f}), lc{1.75f, 1.6f, 1.4f}, am{.34f, .45f, .64f}; float fov = .5f; V bg0{.1f, .34f, .85f}, bg1{.62f, .82f, 1.f}; float spec = 1; bool sky = true;
  if (SC == 0) { MOUTH = .5f; TURN = -.15f; TILT = .07f; cam = {-.35f, 1.3f, 3.5f}; at = {.06f, 1.02f, 0}; }
  if (SC == 1) { WAVE = .42f; MOUTH = 0; GAZEX = .062f; PUP = .05f; TURN = .34f; cam = {0, 1.75f, 2.5f}; at = {0, 1.62f, 0}; }
  if (SC == 2) { WAVE = 2.7f; MOUTH = .9f; EYE = .145f; PUP = .035f; cam = {.1f, 1.25f, 2.1f}; at = {.06f, 1.5f, 0}; fov = .55f; }
  if (SC == 3) { CLONES = true; WAVE = .42f; cam = {0, 2.7f, 5.6f}; at = {0, 1.0f, -.9f}; fov = .42f; }
  if (SC == 4) { WAVE = .42f; NECK = .28f; PUP = .03f; GAZEY = .05f; TURN = 0; cam = {1.1f, 3.7f, 3.0f}; at = {.12f, .95f, 0}; fov = .5f; }
  if (SC == 5) { WAVE = .42f; NECK = .04f; PUP = .12f; EYE = .13f; cam = {0, 1.62f, 2.0f}; at = {0, 1.55f, 0}; fov = .34f; GROUND = false; sky = false; sun = norm({-.35f, .4f, .8f}); am = {.8f, .8f, .8f}; lc = {.16f, .16f, .16f}; }
  if (SC == 6) { WAVE = .42f; NECK = .1f; PUP = .0f; EYE = .13f; cam = {0, 1.66f, 1.9f}; at = {0, 1.66f, 0}; GROUND = false; sky = false; sun = norm({.2f, -.7f, .6f}); lc = {.5f, .5f, .5f}; am = {.004f, .004f, .006f}; }
  if (SC == 7) { WAVE = .42f; MOUTH = 1.1f; NECK = .0f; PUP = .012f; EYE = .15f; TILT = 0; cam = {0, 1.5f, 1.55f}; at = {0, 1.56f, 0}; GROUND = false; sky = false; sun = norm({.1f, -.5f, .8f}); lc = {2.2f, 2.f, 1.9f}; am = {.02f, .02f, .03f}; fov = .8f; }
  V f = norm(at - cam), r = norm(cross(f, {0, 1, 0})), u = cross(r, f); vector<float> out(size_t(W) * Hh * 4); atomic<int> row{0}; vector<thread> th;
  auto work = [&] { for (int y; (y = row++) < Hh;) for (int x = 0; x < W; x++) { V acc{0, 0, 0}; float A = 0; const int S = 3;
    for (int sy = 0; sy < S; sy++) for (int sx = 0; sx < S; sx++) {
      float X = ((x + (sx + .5f) / S) / W * 2 - 1) * W / Hh, Y = 1 - (y + (sy + .5f) / S) / Hh * 2; V d = norm(f + r * (X * fov) + u * (Y * fov)); float t = 0; H h{0, 0}; bool hit = false;
      for (int i = 0; i < 200 && t < 30; i++) { h = map(cam + d * t); if (h.d < .0008f * (1 + t * .2f)) { hit = true; break; } t += h.d * .85f; }
      V col = sky ? mix(bg1, bg0, ss(-.05f, .42f, d.y)) : V{0, 0, 0}; if (hit) { A += 1; V p = cam + d * t, n = nrm(p); V alb{.02f, .022f, .03f}; float sp = .5f * spec, pw = 40; V o = p;
        if (CLONES) { float bd = 1e9f; for (int i = 0; i < 8; i++) { int rr = i < 3 ? 0 : i < 5 ? 1 : 2; float cx = rr == 0 ? (i - 1) * 1.55f : rr == 1 ? (i - 3.5f) * 1.6f : (i - 6) * 1.6f; V q = p - V{cx, 0, -rr * 1.35f}; float g = q.x * q.x + q.z * q.z; if (g < bd) { bd = g; o = q; } } }
        if (h.m == 1) { V q = ry(rz(o - V{0, 1.62f + NECK, .04f}, TILT), TURN); float belly = ss(1.06f, .94f, sqrtf(powf(o.x / .43f, 2) + powf((o.y - .7f) / .66f, 2))) * ss(0, .05f, o.z); float ck = min(sqrtf(powf((q.x - .15f) / .2f, 2) + powf((q.y - .04f) / .27f, 2)), sqrtf(powf((q.x + .15f) / .2f, 2) + powf((q.y - .04f) / .27f, 2))); float face = ss(1.05f, .93f, ck) * ss(0, .05f, q.z); alb = mix(alb, {.92f, .93f, .95f}, max(belly, face)); }
        if (h.m == 3) { alb = {1.f, .42f, .02f}; sp = .6f; pw = 60; } if (h.m == 5) { alb = {.5f, .56f, .66f}; sp = .02f; } if (h.m == 6) { alb = {.35f, .02f, .03f}; }
        if (h.m == 4) { V q = ry(rz(o - V{0, 1.62f + NECK, .04f}, TILT), TURN); float s = q.x > 0 ? 1 : -1; V e = norm(q - V{s * .155f, .085f, .325f}); V g = norm({GAZEX * 9 - s * .06f, GAZEY * 9, 1}); float a = acosf(cl(dot(e, g), -1, 1)) * EYE; alb = mix({.015f, .015f, .02f}, {.96f, .96f, .95f}, PUP <= 0 ? 0 : ss(PUP, PUP + .006f, a)); if (SC == 6) alb = {.9f, .9f, .85f}; sp = 1.4f; pw = 120; }
        float nl = max(0.f, dot(n, sun)), s = GROUND || SC == 5 ? shadow(p + n * .01f, sun) : 1, a = ao(p, n); V hv = norm(sun - d); float q = powf(max(0.f, dot(n, hv)), pw) * sp * s; V amb = am * (.55f + .45f * n.y) * a; col = alb * (lc * (nl * s) + amb) + lc * q * .6f; float fr = powf(1 - max(0.f, -dot(n, d)), 4); col = col + am * fr * .25f * a; if (h.m == 5) col = mix(col, bg1, ss(6, 26, t)); }
      acc = acc + V{min(col.x, 3.f), min(col.y, 3.f), min(col.z, 3.f)}; }
    float *q = &out[(size_t(y) * W + x) * 4], k = 1.f / (S * S); q[0] = acc.x * k; q[1] = acc.y * k; q[2] = acc.z * k; q[3] = A * k; } };
  for (int i = 0; i < 8; i++) th.emplace_back(work); for (auto &t : th) t.join(); FILE *fo = fopen(v[4], "wb"); fwrite(out.data(), 4, out.size(), fo); fclose(fo);
}
