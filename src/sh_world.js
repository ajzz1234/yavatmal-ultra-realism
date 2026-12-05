// Sol (route, promenade, plage, côté ville), mer et ciel.
import { HEAD, COMMON } from './sh_common.js';
// YAVATMAL : la chaussée de la boucle, ses trottoirs, la terre jusqu'à l'horizon et le ciel (le reste de la ville : sh_ville.js)

export const STRIP_VS = HEAD + `
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aSDT;
uniform mat4 uViewProj;
out vec3 vPos;
out vec3 vSDT;
void main(){
  vPos = aPos;
  vSDT = aSDT;
  gl_Position = uViewProj * vec4(aPos, 1.0);
}
`;

export const ROAD_FS = HEAD + COMMON + `
in vec3 vPos;
in vec3 vSDT;
uniform vec4 uHero;
uniform vec4 uFeux[3];      // chowks proches : abscisse, feu de la rue, feu de la traverse, passage zébré
out vec4 o;
float lineAA(float x, float hw, float fw){ return 1.0 - smoothstep(hw - fw, hw + fw, abs(x)); }
float rectAA(vec2 p, vec2 h, vec2 fw){ vec2 a = 1.0 - smoothstep(h - fw, h + fw, abs(p)); return a.x * a.y; }
void main(){
  float s = vSDT.x, d = vSDT.y;
  vec3 toF = vPos - uCam;
  float dist = length(toF);
  vec3 I = toF / dist;
  vec3 V = -I;
  vec2 sunL = sunLocal(vSDT.z);
  float tEl = sunTanEl();
  float fwd = max(fwidth(d), 1e-4), fws = max(fwidth(s), 1e-4);

  float stretch = 1.0 + uSpeed * 0.10;
  float patches = fbm(vec2(d * 0.22, s * 0.05));
  float grain = vnoise(vec2(d * 11.0, s * 11.0 / stretch));
  float grain2 = vnoise(vec2(d * 37.0 + 5.0, s * 37.0 / stretch));
  vec3 alb = vec3(0.082, 0.074, 0.064) * (0.78 + 0.44 * patches) * (0.86 + 0.28 * grain);
  float lane = abs(d);
  float lc = mod(lane - 0.2, 3.65);
  float track = exp(-pow((abs(lc - 1.82) - 0.82) / 0.32, 2.0));
  alb *= 1.0 + 0.25 * track;
  float gloss = sat(0.28 + 0.30 * track - 0.3 * (grain2 - 0.5));      // YAVATMAL : un goudron mat et poussiéreux
  float seam = 1.0 - smoothstep(0.010, 0.028 + fwd, abs(vnoise(vec2(d * 0.33 + 3.0, s * 0.11)) - 0.5));
  alb *= 1.0 - 0.45 * seam;
  alb *= 1.0 - 0.20 * exp(-pow((lc - 1.82) / 0.35, 2.0)) * smoothstep(0.3, 0.7, vnoise(vec2(d * 0.2, s * 0.03)));

  float sgn = d < 0.0 ? 7.0 : 0.0;
  vec3 pr = hash32(vec2(floor(lane / 3.65) + sgn, floor(s / 11.0)));
  vec2 pq = vec2(mod(lane, 3.65), mod(s, 11.0)) - vec2(0.9 + pr.y * 1.9, 2.5 + pr.z * 6.0);
  float repair = step(0.84, pr.x) * rectAA(pq, vec2(0.5 + pr.z * 0.8, 1.2 + pr.y * 2.4), vec2(fwd, fws)) * step(lane, 7.1);
  alb = mix(alb, alb * 0.62 + vec3(0.003), repair * 0.9);
  gloss = mix(gloss, gloss * 0.65, repair);
  float crack = (1.0 - smoothstep(0.0, 0.010 + fwd * 0.6, abs(vnoise(vec2(d * 0.9 + 7.0, s * 0.5)) - 0.5))) * smoothstep(0.50, 0.68, vnoise(vec2(d * 0.11, s * 0.07)));
  alb *= 1.0 - 0.5 * crack;
  vec3 kr = hash32(vec2(floor(lane / 3.65) + sgn, floor(s / 37.0) + 11.0));
  float ks = fract(s / 37.0);
  float kx = mod(lane, 3.65) - (1.3 + kr.y) - (ks - 0.5) * (kr.z - 0.5) * 1.6;
  float skid = step(0.70, kr.x) * (lineAA(kx - 0.72, 0.10, fwd) + lineAA(kx + 0.72, 0.10, fwd)) * smoothstep(0.15, 0.40, ks) * (1.0 - smoothstep(0.55, 0.90, ks)) * step(lane, 7.0);
  alb *= 1.0 - 0.42 * skid * (0.6 + 0.4 * grain);
  float mk = floor((s + 13.0) / 53.0);
  float ms = mod(s + 13.0, 53.0) - 26.5;
  float md = mix(1.6, 5.9, hash11(mk)) * (hash11(mk + 0.5) > 0.5 ? 1.0 : -1.0);
  float mr = length(vec2(d - md, ms));
  float fwr = max(fwd, fws);
  float cover = 1.0 - smoothstep(0.36 - fwr, 0.36 + fwr, mr);
  float grid = step(0.5, fract((d - md) * 7.0)) * step(0.5, fract(ms * 7.0)) * (1.0 - sat(fwr * 8.0));
  alb = mix(alb, vec3(0.030, 0.029, 0.028) * (0.8 + 0.5 * grid), cover);
  alb = mix(alb, vec3(0.055), cover * smoothstep(0.30 - fwr, 0.30 + fwr, mr));
  gloss = mix(gloss, 0.85, cover);
  // caniveau en béton le long des bordures, avec ses grilles
  float gut = smoothstep(7.16 - fwd, 7.16 + fwd, lane);
  vec3 gcol = vec3(0.19, 0.18, 0.165) * (0.82 + 0.36 * grain) * (1.0 - 0.3 * lineAA(mod(s, 3.0) - 1.5, 0.012, fws));
  float grate = rectAA(vec2(lane - 7.38, mod(s, 40.0) - 20.0), vec2(0.16, 0.34), vec2(fwd, fws));
  gcol = mix(gcol, vec3(0.02) + 0.05 * step(0.5, fract(s * 13.0)) * (1.0 - sat(fws * 10.0)), grate);
  alb = mix(alb, gcol, gut);

  // YAVATMAL : la terre rousse que le vent et les roues ramènent sur les bords
  float poussiere = smoothstep(4.6, 7.5, lane + (fbm2(vec2(s * 0.23, d * 0.8)) - 0.5) * 2.6);
  alb = mix(alb, vec3(0.215, 0.150, 0.090) * (0.8 + 0.4 * grain), poussiere * 0.62);
  gloss *= 1.0 - 0.7 * poussiere;
  // marquages
  float wear = 0.30 + 0.45 * smoothstep(0.22, 0.7, vnoise(vec2(d * 3.0, s * 0.9)));
  float fwm = fwd * 0.8;
  float yel = max(lineAA(d - 0.17, 0.06, fwm), lineAA(d + 0.17, 0.06, fwm));
  float ph = mod(s, 12.0);
  float dash = smoothstep(0.0, fws, ph) * (1.0 - smoothstep(3.0, 3.0 + fws, ph));
  dash = mix(dash, 0.25, sat(fws / 8.0));
  float wht = lineAA(lane - 3.65, 0.065, fwm) * dash;
  float edge = lineAA(lane - 6.95, 0.07, fwm) * 0.95;
  float cs = 1000.0, zOn = 0.0;
  for (int i = 0; i < 3; i++) {
    float q = abs(s - uFeux[i].x);
    if (q < cs) { cs = q; zOn = uFeux[i].w; }
  }
  float stop = lineAA(cs - 10.1, 0.16, fws) * step(0.4, lane) * (1.0 - step(7.0, lane)) * zOn;
  float junction = 1.0 - smoothstep(13.0, 15.0, cs);
  yel *= 1.0 - junction; wht *= 1.0 - junction; edge *= 1.0 - junction;
  float zb = (1.0 - smoothstep(1.6, 1.6 + fws, abs(cs - 7.6))) * (1.0 - smoothstep(7.0, 7.1, lane)) * zOn;
  zb *= 1.0 - smoothstep(0.25 - fwd / 1.2, 0.25 + fwd / 1.2, abs(fract(d / 1.2) - 0.5));
  zb *= 1.0 - sat(fwd / 0.9) * 0.6;
  alb = mix(alb, vec3(0.50, 0.33, 0.045), yel * wear * 0.92);
  alb = mix(alb, vec3(0.50, 0.49, 0.46), max(max(wht, edge), max(zb * 1.1, stop)) * wear);
  float paint = max(yel, max(wht, max(edge, zb)));
  gloss = mix(gloss, 0.75, paint * 0.6);

  // ombres
  float shP = townShadow(vPos + vec3(0.0, 0.03, 0.0));
  float shC = carShadows(vec2(s, d), 0.0, sunL, tEl);
  float vis = (1.0 - shP) * (1.0 - shC);
  float ao = 1.0 - 0.88 * carContact(vec2(s, d));

  vec3 N = normalize(vec3((grain - 0.5) * 0.09, 1.0, (grain2 - 0.5) * 0.09));
  // MUMBAI : chaussée mouillée par la pluie : plus sombre, presque un miroir, criblée de petits anneaux de gouttes
  float wet = uAtmo.z;
  if (wet > 0.0) {
    vec2 cell = floor(vec2(s, d) * 2.2), fc = fract(vec2(s, d) * 2.2) - 0.5;
    float ph = fract(uTime * 1.7 + hash21(cell) * 7.0), ring = exp(-pow((length(fc) - ph * 0.45) * 26.0, 2.0)) * (1.0 - ph);
    N = normalize(N + vec3(fc.y, 0.0, fc.x) * ring * 0.9 * wet);
    alb *= mix(1.0, 0.50, wet); gloss = mix(gloss, 1.0, wet);
  }
  float ndl = max(dot(N, uSunDir), 0.0);
  vec3 col = alb * (SUN_E * ndl * vis + ambient(N) * ao * (1.0 - 0.38 * shC));

  // reflet rasant : le soleil et le ciel devant, les immeubles sombres côté ville
  float ndv = max(dot(N, V), 0.0);
  float Fr = mix((0.015 + 0.25 * pow(1.0 - ndv, 3.0)) * gloss, 0.05 + 0.75 * pow(1.0 - ndv, 4.0), wet);
  vec3 R = reflect(I, N);
  R.y = abs(R.y);
  float c = cos(vSDT.z), sn = sin(vSDT.z);
  float Rl = R.x * c - R.z * sn;
  float bl = smoothstep(0.50, 0.05, R.y);      // YAVATMAL : des maisons des deux côtés
  vec3 env = mix(skyBase(R), vec3(0.20, 0.17, 0.155), bl);
  float nearSun = pow(max(dot(R, uSunDir), 0.0), 5.0);
  env *= 1.0 - max(shP, shC) * (0.40 + 0.58 * nearSun);
  col = mix(col, env, Fr * ao);
  vec3 Hh = normalize(V + uSunDir);
  float nh = max(dot(N, Hh), 0.0);
  float speck = step(0.90, ntex(vec2(d, s / stretch) * 41.0).b);
  col += SUN_E * (pow(nh, 90.0) * 1.3 + pow(nh, 22.0) * 0.26) * gloss * vis * (0.25 + 0.75 * pow(1.0 - ndv, 2.0)) * (1.0 + 0.7 * speck);

  // MUMBAI : la nuit, les lampadaires du terre-plein posent des flaques de lumière sur la chaussée (et s'y reflètent quand il pleut)
  if (uAtmo.y > 0.0) {
    float ls = mod(s - 9.0, 30.0);
    ls = min(ls, 30.0 - ls);      // un lampadaire tous les 30 m sur le terre-plein
    float pool = exp(-ls * ls / 40.0) * exp(-pow((abs(d) - 2.2) / 2.4, 2.0));
    float streak = exp(-ls * ls / (4.0 + 26.0 * wet)) * wet * exp(-pow((abs(d) - 2.2) / 0.9, 2.0));
    col += vec3(1.0, 0.78, 0.48) * (pool * 0.22 + streak * 1.2) * uAtmo.y;
  }
  // feux stop sur l'asphalte
  vec2 hp = vec2(d - uHero.y, s - (uHero.x - 3.6));
  col += vec3(0.9, 0.04, 0.02) * uHero.w * exp(-dot(hp * vec2(0.55, 0.42), hp * vec2(0.55, 0.42))) * 0.05;

  o = enc(applyHaze(col, I, dist), 1.0);
}
`;

// YAVATMAL : les trottoirs : bordure noire et jaune, pavés autobloquants rouges et gris, terre là où une rue débouche
export const FOOT_FS = HEAD + COMMON + `
in vec3 vPos;
in vec3 vSDT;
out vec4 o;
void main(){
  float s = vSDT.x, d = vSDT.y, a = abs(d);
  vec3 toF = vPos - uCam;
  float dist = length(toF);
  vec3 I = toF / dist;
  vec3 V = -I;
  vec3 Ng = normalize(cross(dFdx(vPos), dFdy(vPos)));
  if (dot(Ng, V) < 0.0) Ng = -Ng;
  vec2 sunL = sunLocal(vSDT.z);
  float tEl = sunTanEl();
  float fwd = max(fwidth(d), 1e-4), fws = max(fwidth(s), 1e-4);
  float grit = vnoise(vec2(d * 13.0, s * 13.0)), blot = fbm(vec2(d * 0.55, s * 0.16));
  float open = 1.0 - smoothstep(0.02, 0.07, vPos.y);
  vec3 alb;
  if (a < 7.92) {
    float k = step(0.5, fract(s / 1.2));
    alb = mix(vec3(0.030), vec3(0.58, 0.40, 0.025), k);
    alb = mix(alb, vec3(0.24, 0.18, 0.12), smoothstep(0.35, 0.75, blot) * 0.65);
    alb *= 0.85 + 0.3 * grit;
  } else {
    vec2 q = vec2(a - 7.9, s) / 0.24;
    q.y += 0.5 * mod(floor(q.x), 2.0);
    vec2 c = floor(q), f = fract(q);
    float j = smoothstep(0.0, 0.06 + fwd / 0.24, min(f.x, 1.0 - f.x)) * smoothstep(0.0, 0.06 + fws / 0.24, min(f.y, 1.0 - f.y));
    float fa = sat(max(fwd, fws) / 0.5);
    float bande = step(0.62, fract(s / 3.6));
    vec3 pave = mix(vec3(0.34, 0.12, 0.075), vec3(0.27, 0.25, 0.22), bande);
    alb = mix(pave * (0.8 + 0.4 * hash21(c)) * (0.62 + 0.38 * j), vec3(0.30, 0.155, 0.11), fa);
    alb = mix(alb, vec3(0.25, 0.175, 0.105) * (0.75 + 0.5 * grit), smoothstep(0.42, 0.72, blot + 0.18 * smoothstep(9.4, 10.9, a)));
    alb *= 1.0 - 0.25 * step(0.992, ntex(vec2(d, s) * 8.0).a) * (1.0 - fa);
  }
  vec3 rue = mix(vec3(0.062, 0.057, 0.050), vec3(0.20, 0.145, 0.09), smoothstep(8.6, 10.9, a + (blot - 0.5) * 3.0)) * (0.8 + 0.4 * grit);
  alb = mix(alb, rue, open);
  float wet = uAtmo.z;
  alb *= mix(1.0, 0.55, wet);
  float vis = 1.0 - townShadow(vPos + vec3(0.0, 0.03, 0.0));
  float visH = 1.0 - heroShadow(vec2(s, d), vPos.y, sunL, tEl);
  float visC = 1.0 - carShadows(vec2(s, d), vPos.y, sunL, tEl);
  float ndl = max(dot(Ng, uSunDir), 0.0);
  vec3 col = alb * (SUN_E * ndl * vis * visH * visC + ambient(Ng) * (0.55 + 0.45 * visH));
  vec3 R = reflect(I, vec3(0.0, 1.0, 0.0)); R.y = abs(R.y);
  col = mix(col, skyBase(R), wet * (0.03 + 0.45 * pow(1.0 - max(V.y, 0.0), 5.0)));
  o = enc(applyHaze(col, I, dist), 1.0);
}
`;

// YAVATMAL : la terre du plateau jusqu'à l'horizon (sous la ville)
export const GROUND_VS = HEAD + `
layout(location=0) in vec2 aPos;
uniform mat4 uViewProj;
uniform vec3 uCam;
out vec3 vPos;
void main(){
  vPos = vec3(uCam.x + aPos.x * 3200.0, -0.22, uCam.z + aPos.y * 3200.0);
  gl_Position = uViewProj * vec4(vPos, 1.0);
}
`;

export const GROUND_FS = HEAD + COMMON + `
in vec3 vPos;
out vec4 o;
void main(){
  vec3 toF = vPos - uCam;
  float dist = length(toF);
  vec3 I = toF / dist;
  vec2 wp = vPos.xz + uOriginXZ;
  float a = fbm(wp * 0.0625), b = vnoise(wp * 1.75), g = smoothstep(0.50, 0.72, fbm(wp * 0.15625 + 31.0));
  float far = sat(dist / 160.0);
  vec3 alb = mix(vec3(0.17, 0.115, 0.072), vec3(0.29, 0.215, 0.14), a) * (0.82 + mix(0.36 * b, 0.18, far));
  alb = mix(alb, vec3(0.075, 0.095, 0.028), g * 0.8);
  alb *= mix(1.0, 0.58, uAtmo.z);
  float vis = 1.0 - townShadow(vPos + vec3(0.0, 0.15, 0.0));
  vec3 col = alb * (SUN_E * max(uSunDir.y, 0.0) * vis + ambient(vec3(0.0, 1.0, 0.0)));
  o = enc(applyHaze(col, I, dist), 1.0);
}
`;

export const SKY_VS = HEAD + `
out vec2 vNdc;
void main(){
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  vNdc = p * 2.0 - 1.0;
  gl_Position = vec4(vNdc, 1.0, 1.0);
}
`;

export const SKY_FS = HEAD + COMMON + `
in vec2 vNdc;
uniform vec3 uCamR;
uniform vec3 uCamU;
uniform vec3 uCamF;
uniform vec2 uTanFov;
out vec4 o;
void main(){
  vec3 d = normalize(uCamF + uCamR * vNdc.x * uTanFov.x + uCamU * vNdc.y * uTanFov.y);
  vec3 col = d.y > 0.0 ? skyFull(d) : hazeColor(d);
  o = enc(col, 1.0);
}
`;
