// YAVATMAL : the town itself. Static world mesh (ground, streets, houses, landmarks), instanced trees, and the depth
// passes for the sun's shadow map. Materials are chosen per vertex (iInfo.x) and drawn procedurally.
import { HEAD, COMMON } from './sh_common.js';

export const TOWN_VS = HEAD + `
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNrm;
layout(location=2) in vec3 aCol;
layout(location=3) in vec2 aUV;
layout(location=4) in vec4 aInfo;
uniform mat4 uViewProj;
uniform vec3 uShift;
uniform vec4 uRuins[12];
uniform int uNRuins;
out vec3 vPos;
out vec3 vWorld;
out vec3 vN;
out vec3 vCol;
out vec2 vUV;
flat out vec4 vInfo;
out float vRuin;
void main(){
  vec3 pos = aPos;
  float ruinMask = 0.0;
  if (uNRuins > 0) {
    for (int i = 0; i < 12; i++) {
      if (i >= uNRuins) break;
      float R = uRuins[i].z;
      if (R <= 0.0) continue;
      vec2 dd = pos.xz - uRuins[i].xy;
      float d = length(dd);
      if (d < R) {
        float k = 1.0 - smoothstep(R * 0.42, R, d);
        ruinMask = max(ruinMask, k);
        if (pos.y > 0.38) {
          float h = fract(sin(dot(floor(pos.xz * 0.55), vec2(12.9898, 78.233))) * 43758.5453);
          float rubbleY = 0.28 + h * 1.25;
          pos.y = mix(pos.y, min(pos.y * 0.10 + rubbleY, 1.85), k);
          if (d > 0.2) pos.xz += normalize(dd) * k * 0.85 * (h - 0.35);
        }
      }
    }
  }
  vWorld = pos;
  vPos = pos + uShift;
  vN = aNrm;
  vCol = aCol;
  vUV = aUV;
  vInfo = aInfo;
  vRuin = ruinMask;
  gl_Position = uViewProj * vec4(vPos, 1.0);
}
`;

export const TOWN_FS = HEAD + COMMON + `
in vec3 vPos;
in vec3 vWorld;
in vec3 vN;
in vec3 vCol;
in vec2 vUV;
flat in vec4 vInfo;
in float vRuin;
uniform sampler2D uSign;
uniform vec4 uRuins[12];
uniform int uNRuins;
out vec4 o;

float rectM(vec2 p, vec2 lo, vec2 hi, vec2 fw){
  vec2 a = smoothstep(lo - fw, lo + fw, p);
  vec2 b = 1.0 - smoothstep(hi - fw, hi + fw, p);
  return a.x * a.y * b.x * b.y;
}
float lineM(float x, float hw, float fw){ return 1.0 - smoothstep(hw - fw, hw + fw, abs(x)); }
vec3 glassCol(vec3 I, vec3 N, float seed){
  vec3 R = reflect(I, N);
  float ndv = max(dot(N, -I), 0.0);
  float F = 0.10 + 0.90 * pow(1.0 - ndv, 4.0);
  vec3 refl = skyBase(normalize(vec3(R.x, abs(R.y) + 0.03, R.z)));
  refl = mix(refl, vec3(0.30, 0.26, 0.22), smoothstep(0.12, -0.02, R.y) * 0.8);
  refl = min(refl, vec3(2.6)) * mix(0.25, 0.9, fract(seed * 7.31));
  vec3 inside = mix(vec3(0.022, 0.024, 0.028), vec3(0.12, 0.09, 0.06), step(0.72, seed));
  return mix(inside, refl, F * 0.75);
}
vec3 paint(float h){
  h = fract(h) * 6.0;
  if (h < 1.0) return vec3(0.045, 0.16, 0.33);
  if (h < 2.0) return vec3(0.05, 0.19, 0.12);
  if (h < 3.0) return vec3(0.30, 0.045, 0.03);
  if (h < 4.0) return vec3(0.17, 0.09, 0.045);
  if (h < 5.0) return vec3(0.26, 0.28, 0.30);
  return vec3(0.55, 0.30, 0.04);
}

// The next four helpers are adapted from GLSL Studies by Gökay Aydoğan (MIT), see THIRD_PARTY_NOTICES.md:
// Voronoi edge distance for cracks (urban/05, after Inigo Quilez), fired-clay colour and barrel tiles (construction/13),
// running brick courses (construction/08) and the dark tide line of an old water stain (wear/16).
vec2 hash22(vec2 p){ vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
float crackEdge(vec2 x){
  vec2 n = floor(x), f = fract(x), mg = vec2(0.0), mr = vec2(0.0);
  float md = 8.0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 g = vec2(float(i), float(j)), r = g + hash22(n + g) - f;
    float d = dot(r, r);
    if (d < md) { md = d; mr = r; mg = g; }
  }
  md = 8.0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 g = mg + vec2(float(i), float(j)), r = g + hash22(n + g) - f;
    if (dot(mr - r, mr - r) > 0.0001) md = min(md, dot(0.5 * (mr + r), normalize(r - mr)));
  }
  return md;
}
vec3 firedClay(vec2 p, float seed){
  float kiln = fbm2(p * 2.9 + seed * 27.0), sand = vnoise(p * 41.0), ash = fbm2(p * vec2(6.0, 2.1));
  vec3 c = mix(vec3(0.23, 0.050, 0.022), vec3(0.52, 0.175, 0.062), 0.52 * seed + 0.48 * kiln);
  c = mix(c, vec3(0.20, 0.105, 0.062), 0.72 * smoothstep(0.64, 0.87, ash));
  return c * (0.9 + 0.2 * sand);
}
vec3 brickWork(vec2 p, float fwp){
  float row = floor(p.y / 0.085);
  float bx = p.x / 0.23 + row * 0.5;
  float seed = hash21(vec2(floor(bx), row));
  float joint = 1.0 - smoothstep(0.035, 0.07 + fwp * 4.0, min(fract(bx), 1.0 - fract(bx))) * smoothstep(0.09, 0.18 + fwp * 10.0, min(fract(p.y / 0.085), 1.0 - fract(p.y / 0.085)));
  return mix(firedClay(p, seed), vec3(0.33, 0.28, 0.21), joint);
}

void main(){
  vec3 toF = vPos - uCam;
  float dist = length(toF);
  vec3 I = toF / dist;
  vec3 N = normalize(vN);
  if (dot(N, I) > 0.0) N = -N;
  int m = int(vInfo.x + 0.5);
  float W = vInfo.y, H = vInfo.z, seed = vInfo.w;
  float u = vUV.x, y = vUV.y;
  vec2 fw = vec2(max(fwidth(u), 1e-4), max(fwidth(y), 1e-4));
  vec2 wp = vWorld.xz;
  float fww = max(max(fwidth(wp.x), fwidth(wp.y)), 1e-4);
  float far = sat(max(fw.x, fw.y) * 1.4);
  float night = uAtmo.y;
  vec3 alb = vCol;
  float glass = 0.0, occ = 1.0, spec = 0.0, ao = 1.0;
  vec3 gcol = vec3(0.0), emit = vec3(0.0);

  if (m >= 1 && m <= 3) {
    // ---------- walls with windows
    float fh = 3.2;
    float nfl = max(1.0, floor((H - 0.9) / fh + 0.5));
    float fl = min(floor(y / fh), nfl - 1.0);
    float fy = y - fl * fh;
    float par = step(nfl * fh, y);
    float grime = fbm2(vec2(u * 0.55, y * 0.55) + seed * 40.0);
    alb = vCol * (0.86 + 0.28 * grime);
    // rain streaks under the parapet and the sills, damp at the foot of the wall
    float streak = smoothstep(0.52, 0.95, vnoise(vec2(u * 2.3 + seed * 9.0, y * 0.18)));
    alb *= 1.0 - 0.28 * streak * smoothstep(0.0, 0.8, y / H);
    alb = mix(alb, alb * vec3(0.62, 0.55, 0.48), (1.0 - smoothstep(0.1, 0.9, y + 0.35 * (grime - 0.5))) * 0.8);
    alb = mix(alb, alb * 1.14, lineM(fy - 3.1, 0.09, fw.y) * (1.0 - par));
    if (m == 3) {
      // government block: long windows between upright piers, deep floor slabs
      float bw = 2.6, bu = mod(u, bw) - bw * 0.5, bi = floor(u / bw);
      float win = rectM(vec2(bu, fy), vec2(-0.92, 0.95), vec2(0.92, 2.55), fw) * (1.0 - par) * step(0.35, u) * step(u, W - 0.35);
      float pier = lineM(abs(bu) - 1.25, 0.16, fw.x);
      float slab = lineM(fy - 0.10, 0.16, fw.y);
      alb = mix(alb, vec3(0.19, 0.22, 0.15), pier * (1.0 - par) * step(0.5, fract(seed * 3.0)));
      alb = mix(alb, vec3(0.62, 0.58, 0.50), slab);
      occ *= 1.0 - 0.55 * rectM(vec2(bu, fy), vec2(-1.05, 2.55), vec2(1.05, 3.02), fw) * (1.0 - par);
      float bars = lineM(fract(bu / 0.16) - 0.5, 0.09, fw.x / 0.16) * (1.0 - far);
      glass = win * (1.0 - max(bars, lineM(abs(bu) - 0.46, 0.03, fw.x)) * 0.85);
      gcol = glassCol(I, N, hash21(vec2(bi, fl) + seed * 71.0));
      alb = mix(alb, vec3(0.05, 0.045, 0.04), win);
      emit += vec3(1.0, 0.85, 0.55) * win * night * step(0.72, hash21(vec2(bi, fl) + seed * 19.0)) * 0.9;
    } else {
      float nb = max(1.0, floor(W / 3.1 + 0.35));
      float bw = W / nb, bi = floor(u / bw), bu = u - (bi + 0.5) * bw;
      float h = hash21(vec2(bi, fl) + seed * 71.0);
      bool shop = (m == 2) && fl < 0.5;
      if (shop) {
        // ground floor: open shops with their shelves, or rolling shutters
        float hb = hash21(vec2(bi, 3.0) + seed * 29.0);
        float op = rectM(vec2(bu, fy), vec2(-bw * 0.5 + 0.17, 0.30), vec2(bw * 0.5 - 0.17, 2.45), fw);
        vec3 inner;
        if (hb < 0.62) {
          vec2 cell = floor(vec2(u / 0.22, (fy - 0.3) / 0.43));
          vec3 goods = paint(hash21(cell + seed * 11.0)) * (0.7 + 1.6 * hash21(cell.yx + 3.0));
          float shelf = lineM(mod(fy - 0.3, 0.43) - 0.02, 0.025, fw.y);
          float have = step(0.35, hash21(cell * 1.7 + 5.0)) * step(0.08, fract((fy - 0.3) / 0.43)) * step(fract((fy - 0.3) / 0.43), 0.72);
          inner = mix(vec3(0.030, 0.022, 0.016), goods * 0.42, have * (1.0 - far * 0.5) * step(0.9, fy));
          inner = mix(inner, vec3(0.20, 0.12, 0.06), shelf);
          inner = mix(inner, vec3(0.16, 0.10, 0.06), 1.0 - smoothstep(0.95, 1.0, fy));      // counter
          emit += vec3(1.0, 0.78, 0.46) * op * (0.05 + 0.75 * night) * (inner + 0.04);
          occ *= 1.0 - 0.45 * op * smoothstep(1.2, 2.45, fy);
        } else {
          float rib = 0.5 + 0.5 * sin(fy * 55.0);
          inner = paint(hb * 7.3 + seed) * (0.85 + 0.3 * rib * (1.0 - far)) * (0.8 + 0.3 * grime) + 0.02;
          inner *= 1.0 - 0.35 * lineM(bu, 0.025, fw.x);
        }
        alb = mix(alb, inner, op);
        // sign band over the shop, painted with a few strokes of lettering
        float band = rectM(vec2(bu, fy), vec2(-bw * 0.5 + 0.10, 2.50), vec2(bw * 0.5 - 0.10, 3.12), fw);
        vec3 sc = paint(hash21(vec2(bi, 9.0) + seed * 5.0));
        float letters = step(0.42, vnoise(vec2(u * 7.0, 3.0 + seed * 20.0))) * rectM(vec2(bu, fy), vec2(-bw * 0.34, 2.66), vec2(bw * 0.34, 2.96), fw) * step(0.28, fract(u * 3.4));
        alb = mix(alb, mix(sc * 1.4, vec3(0.80, 0.74, 0.50), letters * (1.0 - far)), band);
        alb = mix(alb, vec3(0.28, 0.25, 0.21), 1.0 - smoothstep(0.30 - fw.y, 0.30 + fw.y, fy));
      } else {
        float hw = min(bw * 0.28, 0.75);
        float has = step(0.14, h);
        bool door = fl < 0.5 && abs(bi - floor(nb * fract(seed * 3.7))) < 0.5;
        float w0 = door ? 0.08 : 0.95, w1 = door ? 2.30 : 2.30;
        if (door) { has = 1.0; hw = 0.55; }
        float win = rectM(vec2(bu, fy), vec2(-hw, w0), vec2(hw, w1), fw) * has * (1.0 - par);
        float frame = rectM(vec2(bu, fy), vec2(-hw - 0.10, w0 - 0.10), vec2(hw + 0.10, w1 + 0.10), fw) * has * (1.0 - par);
        vec3 wood = paint(seed * 5.3);
        alb = mix(alb, mix(vec3(0.72, 0.68, 0.60), wood * 1.5, step(0.55, fract(seed * 9.0))), frame - win);
        occ *= 1.0 - 0.55 * rectM(vec2(bu, fy), vec2(-hw - 0.30, w1 + 0.10), vec2(hw + 0.30, w1 + 0.42), fw * 1.5) * has * (1.0 - par);
        alb = mix(alb, vec3(0.74, 0.70, 0.62), rectM(vec2(bu, fy), vec2(-hw - 0.32, w1 + 0.42), vec2(hw + 0.32, w1 + 0.54), fw) * has * (1.0 - par));
        if (door) {
          alb = mix(alb, wood * (0.8 + 0.3 * lineM(fract(bu * 3.0) - 0.5, 0.40, fw.x * 3.0)), win);
        } else {
          float grill = max(lineM(fract(bu / 0.15) - 0.5, 0.09, fw.x / 0.15), lineM(fract(fy / 0.34) - 0.5, 0.05, fw.y / 0.34)) * (1.0 - far);
          bool shut = fract(h * 13.0) < 0.28;
          alb = mix(alb, shut ? wood * (0.9 + 0.35 * lineM(fract(fy * 9.0) - 0.5, 0.22, fw.y * 9.0)) : vec3(0.035, 0.03, 0.028), win);
          glass = shut ? 0.0 : win * (1.0 - grill * 0.9) * (1.0 - lineM(bu, 0.035, fw.x));
          gcol = glassCol(I, N, h);
          // washing hung out to dry
          if (!shut && fl > 0.5 && fract(h * 29.0) > 0.86) {
            float cl = rectM(vec2(bu, fy), vec2(-hw, 0.45), vec2(hw, 1.35 + 0.2 * sin(u * 11.0)), fw);
            alb = mix(alb, paint(floor(u / 0.42) * 0.31 + seed) * 1.7 + 0.05, cl);
            glass *= 1.0 - cl;
          }
          emit += vec3(1.0, 0.76, 0.42) * win * (1.0 - grill) * night * step(0.58, hash21(vec2(bi, fl) + seed * 19.0)) * 0.85;
        }
      }
    }
    alb = mix(alb, vCol * 1.12, smoothstep(H - 0.16 - fw.y, H - 0.16 + fw.y, y));
    // age: damp creeping up from the ground with its tide line, hairline cracks, here and there plaster fallen off the brick
    float wall = (1.0 - glass) * step(0.2, y);
    float wetted = step(0.45, fract(seed * 11.0));
    float damp = y - 0.35 - 1.5 * fbm2(vec2(u * 0.45 + seed * 13.0, 2.0));
    alb *= 1.0 - wall * wetted * (0.14 * (1.0 - smoothstep(-0.05, 0.05, damp)) + 0.22 * exp(-abs(damp) * 22.0));
    if (dist < 55.0 && fract(seed * 17.0) > 0.55) {
      float f = fbm(vec2(u, y) * 0.75 + seed * 23.0) + 0.10 * (1.0 - smoothstep(0.0, 1.6, y));
      float near_ = 1.0 - smoothstep(35.0, 55.0, dist);
      float gone = smoothstep(0.725, 0.735, f) * wall * near_;
      alb *= 1.0 - 0.35 * wall * near_ * smoothstep(0.700, 0.724, f) * (1.0 - gone);
      alb = mix(alb, brickWork(vec2(u, y), max(fw.x, fw.y)), gone);
      vec2 cp = vec2(u, y) * 1.5 + seed * 7.0 + 0.22 * vec2(vnoise(vec2(u, y) * 4.0), vnoise(vec2(y, u) * 4.0 + 7.0));
      float cr = 1.0 - smoothstep(0.002, 0.006 + max(fw.x, fw.y) * 1.2, crackEdge(cp));
      alb *= 1.0 - 0.24 * cr * wall * smoothstep(0.62, 0.80, vnoise(vec2(u, y) * 0.8 + seed)) * (1.0 - smoothstep(14.0, 34.0, dist));
    }
  } else if (m == 4) {
    // flat concrete terrace
    alb = vCol * (0.75 + 0.45 * fbm(wp * 0.55 + seed * 10.0));
    alb *= 1.0 - 0.30 * smoothstep(0.55, 0.75, fbm2(wp * 0.23 + seed * 31.0));
  } else if (m == 5) {
    vec3 t = texture(uSign, vUV).rgb;
    alb = pow(t, vec3(2.2)) * 0.85 * vCol;
    emit += alb * night * 0.9;
  } else if (m == 6) {
    // iron railing and gates
    float per = max(0.15, fw.x * 5.0);
    float bar = 1.0 - smoothstep(0.09, 0.15, abs(fract(u / per) - 0.5));
    float rail = max(step(H - 0.08, y), max(step(y, 0.07), lineM(y - H * 0.62, 0.03, fw.y)));
    if (max(bar, rail) < 0.5) discard;
    spec = 0.25;
  } else if (m == 7) {
    float n1 = vnoise((wp + vWorld.y) * 4.0), n2 = vnoise((wp.yx - vWorld.y) * 13.0);
    alb = vCol * (0.45 + 1.1 * n1) * (0.7 + 0.6 * n2);
  } else if (m == 8) {
    emit += vCol * (0.25 + 4.5 * night);
    alb = vCol * 0.4;
  } else if (m == 9) {
    alb = vCol * (0.92 + 0.16 * vnoise(vec2(u, y) * 3.0));
    spec = 0.35;
  } else if (m == 10) {
    // dark bronze with a green-brown patina
    float p = fbm(vec2(vWorld.x + vWorld.y * 0.7, vWorld.z - vWorld.y * 0.4) * 2.2);
    alb = mix(vCol, vec3(0.045, 0.075, 0.055), smoothstep(0.52, 0.80, p) * 0.7);
    spec = 1.0;
  } else if (m == 11) {
    float row = floor(y / 0.45);
    vec2 cell = vec2(floor((u + row * 0.37) / 0.95), row);
    float j = max(lineM(fract(y / 0.45 + 0.5) - 0.5, 0.025, fw.y / 0.45), lineM(fract((u + row * 0.37) / 0.95 + 0.5) - 0.5, 0.012, fw.x / 0.95));
    alb = vCol * (0.82 + 0.34 * hash21(cell + seed)) * (0.9 + 0.2 * vnoise(vec2(u, y) * 5.0)) * (1.0 - 0.35 * j * (1.0 - far));
  } else if (m == 12) {
    // the maidan walk: curved bands of red, cream and slate interlocking pavers
    vec2 c = wp - vec2(-8.0, -8.0);
    float r = length(c * vec2(1.0, 0.78));
    float band = mod(floor(r / 0.85), 6.0);
    alb = band < 2.0 ? vec3(0.36, 0.085, 0.055) : band < 3.0 ? vec3(0.55, 0.40, 0.19) : band < 4.0 ? vec3(0.30, 0.075, 0.05) : band < 5.0 ? vec3(0.54, 0.42, 0.23) : vec3(0.085, 0.085, 0.095);
    float ang = atan(c.y, c.x) * r;
    float j = max(lineM(fract(r / 0.212) - 0.5, 0.03, fww / 0.212), lineM(fract(ang / 0.24) - 0.5, 0.03, fww / 0.24));
    float fa = sat(fww * 1.6);
    alb = mix(alb * (0.85 + 0.3 * vnoise(floor(vec2(r / 0.212, ang / 0.24)) * 0.73)), vec3(0.30, 0.19, 0.12), fa * 0.35);
    alb *= 1.0 - 0.28 * j * (1.0 - fa);
    alb = mix(alb, vec3(0.20, 0.155, 0.11), smoothstep(0.50, 0.82, fbm(wp * 0.19)) * 0.55);      // dust off the field
  } else if (m == 13) {
    // bare town ground: reddish-brown soil, grit, dry weeds
    float a = fbm(wp * 0.075), b = vnoise(wp * 1.7), g = smoothstep(0.54, 0.74, fbm(wp * 0.16 + 31.0));
    alb = mix(vec3(0.17, 0.115, 0.072), vec3(0.29, 0.215, 0.14), a) * (0.82 + 0.36 * b);
    alb = mix(alb, vec3(0.085, 0.095, 0.030) * (0.6 + 0.9 * b), g * 0.75);
    alb *= 1.0 - 0.25 * step(0.985, ntex(wp * 9.0).a) * (1.0 - sat(fww * 3.0));
  } else if (m == 14) {
    // Samata Maidan: trodden black cotton soil, the wear of a thousand matches
    float a = fbm(wp * 0.055), b = fbm2(wp * 0.35), c = vnoise(wp * 3.1);
    alb = mix(vec3(0.062, 0.047, 0.036), vec3(0.150, 0.108, 0.075), smoothstep(0.30, 0.74, a)) * (0.84 + 0.32 * b) * (0.88 + 0.24 * c);
    alb = mix(alb, vec3(0.24, 0.18, 0.12), smoothstep(0.55, 0.75, fbm(wp * 0.11 + 7.0)) * 0.55);
    alb *= 1.0 + 0.5 * step(0.975, ntex(wp * 6.0).a) * (1.0 - sat(fww * 4.0));
    // chalk lines of the football pitch and the tan strip of the cricket wicket (turned like the ground itself)
    vec2 q = wp - vec2(-6.0, -4.0);
    q = vec2(q.x * 0.956 + q.y * 0.292, -q.x * 0.292 + q.y * 0.956);
    vec2 hh = vec2(29.0, 48.0);
    float box = lineM(max(abs(q.x) - hh.x, abs(q.y) - hh.y), 0.07, fww);
    float mid = lineM(q.y, 0.06, fww) * step(abs(q.x), hh.x);
    float circ = lineM(length(q) - 8.0, 0.06, fww);
    float area = lineM(max(abs(q.x) - 12.0, abs(abs(q.y) - hh.y + 6.5) - 6.5), 0.06, fww);
    float chalk = max(max(box, mid), max(circ, area)) * smoothstep(0.28, 0.62, vnoise(wp * 0.7));
    float wicket = rectM(q - vec2(7.0, 0.0), vec2(-1.55, -10.5), vec2(1.55, 10.5), vec2(fww));
    alb = mix(alb, vec3(0.34, 0.25, 0.15) * (0.85 + 0.3 * c), wicket * 0.92);
    float crease = wicket * lineM(abs(q.y) - 9.0, 0.05, fww);
    alb = mix(alb, vec3(0.50, 0.46, 0.38), max(chalk, crease) * 0.55);
  } else if (m == 15) {
    // town street: patched asphalt, dusty at the edges
    float half_ = W, kind = H, d = y;
    float p = fbm(vec2(d * 0.3, u * 0.07)), g = vnoise(wp * 9.0);
    alb = vec3(0.060, 0.056, 0.052) * (0.75 + 0.5 * p) * (0.85 + 0.3 * g);
    alb = mix(alb, vec3(0.035, 0.032, 0.030), smoothstep(0.62, 0.70, vnoise(wp * 0.42 + 5.0)));
    if (dist < 30.0) {
      vec2 cp = wp * 1.15 + 0.5 * vec2(vnoise(wp * 2.3), vnoise(wp.yx * 2.3 + 5.0));
      alb = mix(alb, vec3(0.016), (1.0 - smoothstep(0.004, 0.010 + fww, crackEdge(cp))) * smoothstep(0.62, 0.80, vnoise(wp * 0.21)) * 0.75 * (1.0 - smoothstep(16.0, 30.0, dist)));      // tar-sealed cracks
    }
    float dust = smoothstep(half_ - 1.4, half_, abs(d) + (vnoise(wp * 0.8) - 0.5) * 1.1);
    alb = mix(alb, vec3(0.21, 0.155, 0.10) * (0.8 + 0.4 * g), dust);
    if (kind < 1.5) alb = mix(alb, vec3(0.42, 0.40, 0.34), lineM(d, 0.07, fww) * step(fract(u / 7.0), 0.45) * 0.8);
  } else if (m == 16) {
    float a = fbm(wp * 0.4), b = vnoise(wp * 7.0);
    alb = mix(vec3(0.050, 0.095, 0.018), vec3(0.14, 0.16, 0.045), a) * (0.7 + 0.6 * b);
    alb = mix(alb, vec3(0.22, 0.16, 0.10), smoothstep(0.62, 0.80, fbm(wp * 0.13 + 3.0)));
  } else if (m == 17) {
    // ploughed plots and cotton rows
    vec2 plot = floor(wp / vec2(26.0, 19.0));
    float h = hash21(plot);
    float row = 0.5 + 0.5 * sin((h > 0.5 ? wp.x : wp.y) * 5.2);
    vec3 soil = vec3(0.085, 0.060, 0.042), crop = vec3(0.060, 0.120, 0.025);
    alb = mix(soil, crop, smoothstep(0.35, 0.75, row) * step(0.35, h) * (0.6 + 0.4 * vnoise(wp * 2.5)));
    alb = mix(alb, vec3(0.70, 0.68, 0.62), step(0.965, ntex(wp * 4.0).g) * step(0.72, h) * (1.0 - sat(fww * 2.0)));      // cotton bolls
    float bund = max(lineM(mod(wp.x, 26.0) - 13.0, 12.6, fww), 0.0);
    alb = mix(soil * 1.6, alb, bund);
  } else if (m == 18) {
    vec3 n = normalize(vec3(vnoise(wp * 1.4 + uTime * 0.4) - 0.5, 5.0, vnoise(wp * 1.7 - uTime * 0.3) - 0.5));
    vec3 R = reflect(I, n); R.y = abs(R.y);
    float F = 0.03 + 0.95 * pow(1.0 - max(dot(n, -I), 0.0), 5.0);
    gcol = mix(vCol, skyBase(R), F);
    glass = 1.0;
  } else if (m == 19) {
    vec2 q = wp / 0.62, c = floor(q), f = fract(q);
    float j = max(lineM(f.x - 0.5, 0.47, fww / 0.62), 0.0) * lineM(f.y - 0.5, 0.47, fww / 0.62);
    alb = vec3(0.27, 0.235, 0.20) * (0.88 + 0.24 * hash21(c)) * (0.75 + 0.5 * fbm(wp * 0.12));
    alb *= mix(1.0, 0.72 + 0.28 * j, 1.0 - sat(fww * 1.8));
    alb = mix(alb, vec3(0.19, 0.13, 0.085), smoothstep(0.55, 0.78, fbm(wp * 0.07 + 11.0)));
  } else if (m == 20) {
    alb = vec3(0.30, 0.095, 0.045) * (0.8 + 0.4 * fbm(wp * 0.3)) * (0.9 + 0.2 * vnoise(wp * 6.0));
  } else if (m == 21) {
    glass = 1.0; gcol = glassCol(I, N, seed);
    emit += vec3(1.0, 0.8, 0.5) * night * step(0.5, seed) * 0.5;
  } else if (m == 22) {
    float rib = sin(u * 21.0) * (1.0 - far);
    alb = vCol * (0.80 + 0.22 * rib) * (0.75 + 0.45 * fbm(vec2(u * 0.4, y * 0.4)));
    alb = mix(alb, vec3(0.22, 0.09, 0.035), smoothstep(0.60, 0.80, fbm(vec2(u, y) * 0.6 + seed)) * 0.7);
    spec = 0.3;
  } else if (m == 23) {
    float row = floor(y / 0.28);
    alb = vCol * (0.78 + 0.4 * hash21(vec2(floor(u / 0.24 + row * 0.5), row))) * (1.0 - 0.35 * lineM(fract(y / 0.28) - 0.5, 0.05, fw.y / 0.28));
  } else if (m == 24) {
    float k = step(0.5, fract(u / 1.2));
    alb = k > 0.5 ? vec3(0.62, 0.43, 0.02) : vec3(0.025, 0.025, 0.025);
    alb *= 0.85 + 0.3 * vnoise(vec2(u, y) * 6.0);
  } else if (m == 25) {
    // Mangalore clay tiles: overlapping barrel courses
    float course = floor(y / 0.34), cx = u / 0.26 + 0.5 * mod(course, 2.0);
    float t = fract(cx) * 2.0 - 1.0, py = fract(y / 0.34);
    float near_ = 1.0 - sat(max(fw.x / 0.13, fw.y / 0.2));
    alb = firedClay(vec2(u, y), hash21(vec2(floor(cx), course) + seed));
    alb *= mix(0.82, (0.62 + 0.55 * sqrt(max(0.0, 1.0 - t * t))) * (0.62 + 0.38 * smoothstep(0.0, 0.22, py)), near_);
    alb = mix(alb, alb * vec3(0.5, 0.55, 0.45), smoothstep(0.55, 0.8, fbm2(vec2(u, y) * 0.8 + seed * 5.0)));
  } else if (m == 26) {
    float k = floor(mod(u / max(W, 0.05), 3.0));
    alb = k < 0.5 ? vCol : (k < 1.5 ? vec3(0.78, 0.72, 0.58) : vec3(0.60, 0.20, 0.02));
    alb *= 0.9 + 0.2 * vnoise(vec2(u, y) * 3.0);
  } else {
    alb = vCol * (0.84 + 0.32 * fbm2(vec2(u, y) * 0.9 + seed * 17.0));
    ao = mix(0.78, 1.0, smoothstep(0.0, 1.2, vWorld.y));
  }

  if (uNRuins > 0) {
    float crater = vRuin;
    for (int i = 0; i < 12; i++) {
      if (i >= uNRuins) break;
      float R = uRuins[i].z;
      if (R <= 0.0) continue;
      float d = length(wp - uRuins[i].xy);
      if (d < R) crater = max(crater, 1.0 - smoothstep(R * 0.32, R, d));
    }
    if (crater > 0.01) {
      float crack = 1.0 - smoothstep(0.015, 0.085, crackEdge(wp * 0.42 + vWorld.y * 0.3));
      float ash = fbm2(wp * 0.25 + vWorld.y * 0.5);
      alb = mix(alb, vec3(0.038, 0.036, 0.040) * (0.65 + 0.7 * ash), crater * 0.88);
      glass *= 1.0 - crater;
      spec *= 1.0 - crater * 0.9;
      float pulse = 0.45 + 0.55 * sin(uTime * 3.2 + wp.x * 0.25 + wp.y * 0.25);
      emit += mix(vec3(0.95, 0.28, 0.04), vec3(0.18, 0.78, 1.0), pulse) * crack * crater * 1.45;
    }
  }

  float ndl = max(dot(N, uSunDir), 0.0);
  float vis = 1.0 - townShadow(vPos + N * 0.12);
  if (m >= 12 && m <= 20) {
    // the ground takes the player's car shadow like the street does
    ao = 1.0;
  } else if (m < 4) ao = mix(0.72, 1.0, smoothstep(0.0, 2.6, vWorld.y));
  float wet = uAtmo.z;
  if (wet > 0.0 && N.y > 0.7) alb *= mix(1.0, 0.58, wet);
  vec3 col = alb * (SUN_E * ndl * vis * occ + ambient(N) * ao * mix(0.65, 1.0, occ) * (1.0 + 0.30 * (1.0 - uAtmo.y)));
  col = mix(col, gcol * (0.65 + 0.35 * vis), sat(glass));
  if (spec > 0.0) {
    vec3 Hh = normalize(-I + uSunDir);
    col += SUN_E * pow(max(dot(N, Hh), 0.0), 34.0) * 0.35 * spec * vis;
    col += skyBase(normalize(reflect(I, N) * vec3(1.0, 0.6, 1.0) + vec3(0.0, 0.25, 0.0))) * 0.06 * spec;
  }
  if (wet > 0.0 && N.y > 0.7) {
    vec3 R = reflect(I, vec3(0.0, 1.0, 0.0)); R.y = abs(R.y);
    col = mix(col, skyBase(R), wet * (0.03 + 0.5 * pow(1.0 - max(-I.y, 0.0), 5.0)) * smoothstep(0.35, 0.65, fbm2(wp * 0.3)));
  }
  col += emit;
  o = enc(applyHaze(col, I, dist), 1.0);
}
`;

const TREE_PLACE = `
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNrm;
layout(location=2) in float aKind;
layout(location=3) in vec4 iPos;     // x, y, z, scale
layout(location=4) in vec4 iPar;     // rotation, seed, species, 0
uniform mat4 uViewProj;
uniform vec3 uShift;
uniform float uTime;
vec3 place(out vec3 n){
  float c = cos(iPar.x), s = sin(iPar.x);
  vec3 p = aPos * iPos.w;
  n = vec3(aNrm.x * c + aNrm.z * s, aNrm.y, -aNrm.x * s + aNrm.z * c);
  p.xz = vec2(p.x * c + p.z * s, -p.x * s + p.z * c);
  if (aKind > 0.5) {
    float h = clamp(aPos.y / 8.0, 0.0, 1.0);
    p.x += sin(uTime * 1.3 + iPar.y * 40.0 + aPos.y * 0.9) * 0.07 * h * iPos.w;
    p.z += cos(uTime * 1.1 + iPar.y * 23.0 + aPos.x * 1.1) * 0.06 * h * iPos.w;
  }
  return p + iPos.xyz;
}
`;

export const TREE_VS = HEAD + TREE_PLACE + `
out vec3 vPos;
out vec3 vObj;
out vec3 vN;
flat out vec3 vPar;
void main(){
  vec3 n;
  vec3 w = place(n);
  vPos = w + uShift;
  vObj = aPos + iPar.y * 31.0;
  vN = n;
  vPar = vec3(aKind, iPar.y, iPar.z);
  gl_Position = uViewProj * vec4(vPos, 1.0);
}
`;

export const TREE_FS = HEAD + COMMON + `
in vec3 vPos;
in vec3 vObj;
in vec3 vN;
flat in vec3 vPar;
out vec4 o;
void main(){
  vec3 toF = vPos - uCam;
  float dist = length(toF);
  vec3 I = toF / dist;
  vec3 N = normalize(vN);
  float kind = vPar.x, seed = vPar.y, sp = vPar.z;
  vec3 alb;
  float trans = 0.0;
  if (kind < 0.5) {
    alb = vec3(0.085, 0.058, 0.038) * (0.65 + 0.7 * vnoise(vec2((vObj.x + vObj.z) * 9.0, vObj.y * 2.0)));
  } else {
    if (dot(N, I) > 0.0 && kind > 1.5) N = -N;
    float ndv = abs(dot(N, -I));
    float a = vnoise(vec2(vObj.x + vObj.y * 0.63, vObj.z - vObj.y * 0.41) * 3.4);
    float b = vnoise(vec2(vObj.x - vObj.z * 0.37, vObj.y + vObj.z * 0.59) * 8.5);
    float leaf = a * 0.6 + b * 0.4;
    // ragged silhouette: the rim of every clump breaks into leaves (not when they would be smaller than a pixel)
    if (dist < 150.0 && ndv < 0.62 && leaf < (0.62 - ndv) * 0.95 + 0.10) discard;
    alb = sp < 0.5 ? vec3(0.052, 0.105, 0.022) : sp < 1.5 ? vec3(0.062, 0.115, 0.035) : sp < 2.5 ? vec3(0.070, 0.115, 0.024) : sp < 3.5 ? vec3(0.075, 0.125, 0.022) : vec3(0.060, 0.100, 0.028);
    alb *= 0.45 + 1.15 * leaf;
    alb *= 0.85 + 0.35 * seed;
    if (sp > 1.5 && sp < 2.5) alb = mix(alb, vec3(0.62, 0.075, 0.012), smoothstep(0.56, 0.66, vnoise(vObj.xz * 1.5 + 9.0)) * step(0.0, N.y + 0.25));      // gulmohar in flower
    trans = pow(max(dot(I, uSunDir), 0.0), 3.0) * 1.1;
  }
  float vis = 1.0 - townShadow(vPos + N * 0.5 + uSunDir * 0.7);
  float ndl = max(dot(N, uSunDir) * 0.65 + 0.35, 0.0);
  vec3 col = alb * (SUN_E * (ndl + trans) * vis + ambient(N) * (0.55 + 0.45 * sat(N.y + 0.5)));
  o = enc(applyHaze(col, I, dist), 1.0);
}
`;

// ---------- sun shadow map: depth only ----------
export const TOWN_DEPTH_VS = HEAD + `
layout(location=0) in vec3 aPos;
layout(location=3) in vec2 aUV;
layout(location=4) in vec4 aInfo;
uniform mat4 uViewProj;
uniform vec3 uShift;
uniform vec4 uRuins[12];
uniform int uNRuins;
out vec2 vUV;
flat out vec2 vM;
void main(){
  vec3 pos = aPos;
  if (uNRuins > 0) {
    for (int i = 0; i < 12; i++) {
      if (i >= uNRuins) break;
      float R = uRuins[i].z;
      if (R <= 0.0) continue;
      float d = length(pos.xz - uRuins[i].xy);
      if (d < R && pos.y > 0.38) {
        float k = 1.0 - smoothstep(R * 0.42, R, d);
        pos.y = mix(pos.y, min(pos.y * 0.10 + 0.65, 1.85), k);
      }
    }
  }
  vUV = aUV; vM = vec2(aInfo.x, aInfo.z);
  gl_Position = uViewProj * vec4(pos + uShift, 1.0);
}
`;
export const TOWN_DEPTH_FS = HEAD + `
in vec2 vUV;
flat in vec2 vM;
out vec4 o;
void main(){
  if (abs(vM.x - 6.0) < 0.5 && abs(fract(vUV.x / 0.15) - 0.5) > 0.14 && vUV.y < vM.y - 0.08) discard;
  o = vec4(1.0);
}
`;
export const TREE_DEPTH_VS = HEAD + TREE_PLACE + `
void main(){
  vec3 n;
  gl_Position = uViewProj * vec4(place(n) + uShift, 1.0);
}
`;
export const TREE_DEPTH_FS = HEAD + `
out vec4 o;
void main(){ o = vec4(1.0); }
`;
