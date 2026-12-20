// The light of every depth, in one shader on a canvas over the ice and under the labels. Each pixel
// looks up the tier it lies in, so two tiers on screen are lit differently and melt into each other.
// The canvas is black where there is no light and is blended over the page with "screen".
export const FRAG = `precision highp float;
uniform vec2 uRes, uPtr, uSun; uniform vec3 uPeak; uniform float uPx, uScroll, uT, uTop[8], uKind[7], uDark, uCursed, uBeat, uWide; uniform int uN;
float h(vec2 p){ p = fract(p * vec2(127.31, 311.7)); p += dot(p, p + 34.53); return fract(p.x * p.y); }
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
float ridge(vec2 p){ return 1. - abs(2.*n2(p) - 1.); }
// The net of light that waves throw on whatever is below them.
float net(vec2 p, float t){ vec2 w = vec2(n2(p*.7 + t*.21), n2(p*.7 + 9. - t*.17)) * 1.5; float a = ridge(p + w + vec2(t*.13, t*.05)), b = ridge(p*1.37 - w*.8 + vec2(-t*.09, t*.11)); return pow(a, 7.) * .55 + pow(min(a, b), 5.) * 1.1; }
// Shafts from a point above.
float shafts(vec2 p, float src, float t){ float x = (p.x - src) / (p.y + 620.); return pow(n2(vec2(x*9. + t*.05, t*.11)), 2.2) * 1.2 + pow(n2(vec2(x*23. - t*.07, t*.17)), 3.) * .8; }
// Points that drift and glow.
float dust(vec2 p, float size, float t, float r){ vec2 c = floor(p/size), f = fract(p/size); float a = h(c), b = h(c + 7.7); vec2 at = .5 + .34*vec2(sin(t*(.3+a) + a*40.), cos(t*(.24+b) + b*40.)); float tw = .5 + .5*sin(t*(.6 + 1.7*b) + a*60.); float d = length(f - at) * size; return (exp(-d*d/(r*r)) + .35*exp(-d/(r*2.6))) * tw * tw * step(.35, b); }

vec3 sky(vec2 p, float v, float H, float t){
  vec3 c = vec3(0);
  if (uDark > .5 && uCursed < .5) { // polar lights
    for (int i = 0; i < 3; i++) { float k = float(i), x = p.x / uRes.x * (1.3 + .25*k) + k*3.1, e = H*(.40 + .07*k) - 120.*n2(vec2(x*1.7 + t*.04, k + t*.03)) - 46.*sin(x*2.6 + t*.11 + k), d = e - p.y;
      float ray = .45 + .55*n2(vec2(x*26. + sin(t*.2 + k), t*.22 + k)); c += mix(vec3(.12,.95,.55), vec3(.45,.25,.95), clamp(d/230., 0., 1.)) * smoothstep(-8., 26., d) * exp(-max(d, 0.)/(120. + 30.*k)) * ray * (.3 - .06*k); }
  } else { vec2 d = p - uSun; float a = atan(d.y, d.x), r = length(d); float s = pow(n2(vec2(a*7. + t*.04, t*.07)), 2.) * .7 + pow(n2(vec2(a*17. - t*.05, t*.1)), 3.) * .5;
    c += vec3(1., .93, .74) * (s * exp(-r/(uRes.x*.42)) * .55 + exp(-r*r/9000.) * .5) * (1. + uCursed*.5); }
  // Glints on the snow and on the waves.
  float in_ice = smoothstep(0., .12, (p.y - uPeak.y)/max(1., H - uPeak.y)) * smoothstep(1., .72, abs(p.x - uPeak.x) / max(1., uPeak.z * (p.y - uPeak.y)/max(1., H - uPeak.y))), g = dust(p, 46., t*1.6, 1.7);
  c += mix(vec3(1.), vec3(.6,.85,1.), uDark) * g * in_ice * .9;
  c += vec3(1., .96, .85) * pow(n2(vec2(p.x*.06, p.y*.5 - t*1.1)), 6.) * smoothstep(H - 15., H - 3., p.y) * 1.8 * mix(1., .45, uDark);
  return c;
}
vec3 surface(vec2 p, float v, float t){ float f = exp(-v*1.5); return vec3(.75, .97, 1.) * (net(p/118., t*1.25) * .95 * f + shafts(p, uRes.x*.6, t) * .16) * mix(1., .62, uDark); }
vec3 under(vec2 p, float v, float t){
  vec3 c = vec3(.5, .86, 1.) * (shafts(p + vec2(0, 300), uRes.x*(.55 + .1*sin(t*.06)), t) * .30 + net(p/190., t*.8) * .2*(1.-v)) + vec3(.8,.95,1.) * dust(p + vec2(0, t*9.), 120., t, 2.1) * .5;
  if (uCursed > .5) { float b = .75 + .25*sin(t*1.1); c = mix(c, vec3(1., .42, .12) * (shafts(p + vec2(0, 300), uRes.x*.86, t) * .16 + exp(-length(p - vec2(uRes.x*.92, 130.))/300.) * .42) * b, .7); }
  return c; }
vec3 heirs(vec2 p, float v, float H, float t){ // the colours of a browser that let you paint your tabs
  vec2 q = vec2(p.x/uRes.x, v); vec3 c = vec3(0);
  for (int i = 0; i < 4; i++) { float k = float(i); vec2 at = vec2(.5 + .42*sin(t*(.07 + .013*k) + k*1.9), .5 + .42*cos(t*(.06 + .017*k) + k*2.6)); vec3 col = k < .5 ? vec3(1.,.30,.52) : k < 1.5 ? vec3(.48,.34,1.) : k < 2.5 ? vec3(.18,.62,1.) : vec3(1.,.55,.28); float d = length((q - at)*vec2(1.5, 1.)); c += col * exp(-d*d*7.) * .34; }
  if (uCursed > .5) { float s = 0.; for (int i = 0; i < 8; i++) { float x = (float(i) + .5)/8. + .03*sin(t*.5 + float(i)); s += exp(-pow((q.x - x - (q.y - .1)*.06*sin(t*.4 + float(i)))/(.012 + .03*q.y), 2.)) * (1. - q.y); } c = c*.28 + vec3(.6,.75,1.)*s*.2; } // eight beams, all the same
  return c; }
vec3 deep(vec2 p, float v, float t){
  float near = exp(-dot(p - uPtr, p - uPtr)/26000.); vec3 cy = mix(vec3(.12,.95,.9), vec3(.3,.55,1.), n2(p/260.));
  vec3 c = cy * (dust(p + vec2(t*5., -t*3.), 64., t, 1.8) * (.42 + 1.5*near) + dust(p*1.07 + vec2(-t*8., 40.), 118., t*.8, 3.4) * (.4 + near)) + cy * near * .07;
  if (uCursed > .5) { float x = uRes.x*(.45 + .4*sin(t*.5)), b = exp(-pow((p.x - x)/(90. + .28*p.y), 2.)); c = vec3(.16, 1., .3) * (b*.24 + .03) * (.86 + .14*sin(p.y*2.2)) + c*.4*vec3(.3,1.,.3); } // a camera that looks for you
  return c; }
vec3 abyss(vec2 p, float v, float H, float t){ // a terminal somewhere below still has its screen on
  vec2 d = (p - vec2(uRes.x*.62, H*1.02)) / vec2(uRes.x*.62, H*.95); float g = exp(-dot(d, d)*2.3), fl = .93 + .07*n2(vec2(t*7., 3.)), line = .86 + .14*sin(p.y*1.75), roll = exp(-pow((fract(t*.09) * (H + 300.) - 150. - p.y)/60., 2.));
  return mix(vec3(.16, 1., .42), vec3(.9, .92, .9), uCursed*.8) * (g*.30 + roll*.07) * line * fl; }
vec3 seabed(vec2 p, vec2 s, float t){ // the lamp of a small submarine follows you
  vec2 o = vec2(uRes.x*.5, -90.), a = uPtr, dir = normalize(a - o), q = s - o; float l = length(q), c = dot(q/l, dir), L = length(a - o);
  float beam = smoothstep(.972, .9985, c) * smoothstep(0., 160., l) * exp(-l/1100.) * mix(.24, .13, uCursed) * (.75 + .5*n2(vec2(l/90. - t*.4, c*60.))), spot = exp(-dot(s - a, s - a)/34000.) * mix(.30, .11, uCursed);
  vec3 col = vec3(1., .95, .82) * (beam*(1. - smoothstep(L, L + 420., l)) + spot + dust(p + vec2(t*4., t*2.), 74., t, 1.5) * (beam*5. + spot*2.2));
  if (uCursed > .5) { float w = t*1.5, sw = pow(max(0., cos(atan(s.y - uRes.y*.12, s.x - uRes.x*.97) - w)), 10.); col = col*.8 + vec3(1., .07, .04) * (sw*.20 + .035) * exp(-length(s - vec2(uRes.x*.97, uRes.y*.12))/760.); } // the alarm is on, quietly
  return col; }
vec3 lit(float k, vec2 p, vec2 s, float v, float H, float t){
  return k < .5 ? sky(p, v, H, t) : k < 1.5 ? surface(p, v, t) : k < 2.5 ? under(p, v, t) : k < 3.5 ? heirs(p, v, H, t) : k < 4.5 ? deep(p, v, t) : k < 5.5 ? abyss(p, v, H, t) : seabed(p, s, t); }
void main(){
  vec2 s = vec2(gl_FragCoord.x, uRes.y*uPx - gl_FragCoord.y) / uPx; float Y = s.y + uScroll, soft = mix(90., 8., uCursed); vec3 c = vec3(0);
  for (int i = 0; i < 7; i++) { if (i >= uN) break; float a = uTop[i], b = uTop[i+1];
    float w = (i == 0 ? 1. : smoothstep(a - soft, a + soft, Y)) * (i == uN - 1 ? 1. : 1. - smoothstep(b - soft, b + soft, Y)); if (i == 0) w = 1. - step(b, Y); if (i == 1) w *= step(a, Y);
    if (w > .002) { float H = b - a, k = uKind[i]; vec2 q = vec2(s.x, Y - a); c += lit(k, q, s, clamp(q.y/H, 0., 1.), H, uT) * w; } }
  // Texts stand in the left column of wide screens: less light there.
  if (uWide > .5 && uCursed < .5 && Y > uTop[1]) c *= mix(mix(.14, .42, uDark), 1., smoothstep(.27, .46, s.x/uRes.x));
  c *= 1. + uBeat*.5; c += (h(s + fract(uT)) - .5) / 255.; gl_FragColor = vec4(clamp(c, 0., 1.), 1.);
}`;
