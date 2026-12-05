// Post-production : halo lumineux, flou de vitesse, reflets d'objectif, étalonnage calé sur la vidéo, grain.
import { HEAD } from './sh_common.js';

export const FS_VS = HEAD + `
out vec2 vUv;
void main(){
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  vUv = p;
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}
`;

const CODEC = `
uniform float uLdr;
vec3 dec(vec3 c){ return uLdr > 0.5 ? c * c * 16.0 : c; }
vec3 encB(vec3 c){ return uLdr > 0.5 ? sqrt(min(c * 0.0625, 1.0)) : c; }
`;

// Réduction. Au premier passage, ne garde que les fortes lumières.
export const DOWN_FS = HEAD + CODEC + `
in vec2 vUv;
uniform sampler2D uTex;
uniform vec2 uTexel;
uniform float uFirst;
out vec4 o;
void main(){
  vec3 a = dec(texture(uTex, vUv + uTexel * vec2(-1.0, -1.0)).rgb);
  vec3 b = dec(texture(uTex, vUv + uTexel * vec2(1.0, -1.0)).rgb);
  vec3 c = dec(texture(uTex, vUv + uTexel * vec2(-1.0, 1.0)).rgb);
  vec3 d = dec(texture(uTex, vUv + uTexel * vec2(1.0, 1.0)).rgb);
  vec3 s;
  if (uFirst > 0.5) {
    // moyenne pondérée : évite les points blancs qui clignotent
    float wa = 1.0 / (1.0 + max(a.r, max(a.g, a.b))), wb = 1.0 / (1.0 + max(b.r, max(b.g, b.b)));
    float wc = 1.0 / (1.0 + max(c.r, max(c.g, c.b))), wd = 1.0 / (1.0 + max(d.r, max(d.g, d.b)));
    s = (a * wa + b * wb + c * wc + d * wd) / (wa + wb + wc + wd);
    float l = max(s.r, max(s.g, s.b));
    s *= smoothstep(1.3, 4.0, l);
    s = min(s, vec3(48.0));
  } else {
    s = (a + b + c + d) * 0.25;
  }
  o = vec4(encB(s), 1.0);
}
`;

// Agrandissement en tente, ajouté au niveau courant.
export const UP_FS = HEAD + CODEC + `
in vec2 vUv;
uniform sampler2D uTex;     // niveau plus petit, déjà cumulé
uniform sampler2D uTex2;    // niveau courant
uniform vec2 uTexel;
uniform float uSpread;
out vec4 o;
void main(){
  vec2 t = uTexel;
  vec3 s = dec(texture(uTex, vUv).rgb) * 4.0;
  s += dec(texture(uTex, vUv + vec2(t.x, 0.0)).rgb) * 2.0 + dec(texture(uTex, vUv - vec2(t.x, 0.0)).rgb) * 2.0;
  s += dec(texture(uTex, vUv + vec2(0.0, t.y)).rgb) * 2.0 + dec(texture(uTex, vUv - vec2(0.0, t.y)).rgb) * 2.0;
  s += dec(texture(uTex, vUv + t).rgb) + dec(texture(uTex, vUv - t).rgb);
  s += dec(texture(uTex, vUv + vec2(t.x, -t.y)).rgb) + dec(texture(uTex, vUv + vec2(-t.x, t.y)).rgb);
  s /= 16.0;
  vec3 cur = dec(texture(uTex2, vUv).rgb);
  o = vec4(encB(cur + s * uSpread), 1.0);
}
`;

export const COMPOSITE_FS = HEAD + CODEC + `
in vec2 vUv;
uniform sampler2D uScene;
uniform sampler2D uBloom;
uniform vec2 uVP;          // point de fuite, en uv
uniform float uBlur;
uniform vec3 uSunUv;       // position du soleil en uv, visibilité
uniform float uAspect;
uniform float uExposure;
uniform float uBloomK;
uniform float uRays;
uniform float uTime;
// >>> PROFONDEUR de champ + GTA-style main character focus & optical background bokeh
uniform highp sampler2D uDepth;
uniform vec4 uDof;         // x: focus distance (m), y: aperture strength (0 = off), z: max CoC blur radius, w: crisp hero deadzone (m)
uniform float uNear;       // active camera near plane (0.2 roam, 0.4 drive)
uniform float uBokeh;      // >0.5 enables optical circular highlight bokeh (GTA 5/6 High mode)
uniform vec4 uEnvFog;      // xyz: linear environmental mist color, w: low-intensity mist amount
float zLin(vec2 uv){
  float n = uNear > 0.0 ? uNear : 0.4;
  float d = texture(uDepth, uv).r * 2.0 - 1.0;
  return (2.0 * n * 26000.0) / ((26000.0 + n) - d * (26000.0 - n));
}
float cocDe(float z){
  if (uBokeh > 0.5) {
    // Realistic human / GTA V depth focus: hero + visible play area (0 .. uDof.x m) stay crisp,
    // while only the far background gradually softens across uDof.w meters up to subtle max CoC uDof.z.
    float t = clamp((z - uDof.x) / max(1.0, uDof.w), 0.0, 1.0);
    t = t * t * (3.0 - 2.0 * t);
    return uDof.z * t * clamp(uDof.y, 0.0, 1.0);
  }
  float dz = max(0.0, abs(z - uDof.x) - uDof.w);
  float c = uDof.y * dz / max(0.25, z * uDof.x);
  return min(uDof.z, c);
}
// <<< PROFONDEUR
out vec4 o;

vec3 aces(vec3 x){
  return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
}
void main(){
  vec2 uv = vUv;
  vec4 c0 = texture(uScene, uv);
  vec3 col = dec(c0.rgb);
  vec2 dir = uv - uVP;
  float amt = uBlur * c0.a * smoothstep(0.06, 0.60, length(dir * vec2(uAspect, 1.0)));
  if (amt > 0.0006) {
    vec3 acc = col;
    float ws = 1.0;
    float jit = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));      // un grain par pixel : plus de copies fantômes en bandes
    for (int i = 1; i <= 8; i++) {
      float f = (float(i) - 1.0 + jit) / 8.0;
      vec4 s = texture(uScene, uv - dir * amt * f);
      float w = s.a * (1.0 - 0.07 * float(i));
      acc += dec(s.rgb) * w;
      ws += w;
    }
    col = acc / ws;
  }
  // >>> PROFONDEUR de champ + GTA 5/6 main-character focus, ultra-light far blur & low-intensity environmental fog
  float zCenter = zLin(uv);
  if (uDof.y > 0.0) {
    float z = zCenter, c = cocDe(z);
    if (c > 0.0002) {
      bool optical = uBokeh > 0.5;
      float ws = optical ? 1.15 : 1.0;
      vec3 acc = col * ws;
      float a0 = 6.2832 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
      if (optical) {
        for (int i = 1; i <= 18; i++) {
          float r = sqrt(float(i) / 18.0) * c, an = float(i) * 2.39996 + a0;
          vec2 q = clamp(uv + vec2(cos(an) / uAspect, sin(an)) * r, vec2(0.001), vec2(0.999));
          float zs = zLin(q);
          float fg = zs >= z - 0.5 ? 1.0 : clamp(cocDe(zs) / max(c, 1e-4), 0.0, 1.0);
          vec3 s = dec(texture(uScene, q).rgb);
          float lum = dot(s, vec3(0.2126, 0.7152, 0.0722));
          if (lum > 2.2) s *= (2.2 + (lum - 2.2) * 0.06) / lum;
          float bokehW = 1.0 + smoothstep(0.9, 2.2, min(lum, 2.2)) * 0.28;
          float w = fg * bokehW;
          acc += s * w; ws += w;
        }
      } else {
        for (int i = 1; i <= 12; i++) {
          float r = sqrt(float(i) / 12.0) * c, an = float(i) * 2.39996 + a0;
          vec2 q = clamp(uv + vec2(cos(an) / uAspect, sin(an)) * r, vec2(0.001), vec2(0.999));
          float zs = zLin(q);
          float w = zs >= z - 0.15 ? 1.0 : clamp(cocDe(zs) / max(r, 1e-4), 0.0, 1.0);
          acc += dec(texture(uScene, q).rgb) * w; ws += w;
        }
      }
      col = acc / ws;
    }
  }
  if (uEnvFog.w > 0.001) {
    float fd = max(0.0, zCenter - 28.0);
    float fogAmt = (1.0 - exp(-fd * 0.0034)) * uEnvFog.w * (1.0 - smoothstep(4500.0, 14000.0, zCenter));
    col = mix(col, uEnvFog.rgb, clamp(fogAmt, 0.0, uEnvFog.w));
  }
  // <<< PROFONDEUR
  col += dec(texture(uBloom, uv).rgb) * uBloomK;

  // rayons du soleil entre les palmiers
  vec2 toSun = uSunUv.xy - uv;
  vec3 rays = vec3(0.0);
  float wr = 0.0;
  for (int i = 1; i <= 10; i++) {
    float f = float(i) / 10.0;
    float w = 1.0 - f * 0.65;
    rays += min(dec(texture(uBloom, uv + toSun * f * 0.92).rgb), vec3(2.5)) * w;
    wr += w;
  }
  col += rays / wr * uRays * uSunUv.z * smoothstep(1.1, 0.10, length(toSun * vec2(uAspect, 1.0)));

  // voile et reflets d'objectif du soleil
  vec2 sd = (uv - uSunUv.xy) * vec2(uAspect, 1.0);
  float sr = length(sd);
  col += vec3(1.0, 0.86, 0.66) * uSunUv.z * (0.085 * exp(-sr * 2.0) + 0.26 * exp(-sr * 6.5));
  vec2 gd = vec2(0.5) - uSunUv.xy;
  vec2 g1 = (uv - (uSunUv.xy + gd * 1.52)) * vec2(uAspect, 1.0);
  vec2 g2 = (uv - (uSunUv.xy + gd * 1.86)) * vec2(uAspect, 1.0);
  vec2 g3 = (uv - (uSunUv.xy + gd * 2.25)) * vec2(uAspect, 1.0);
  col += vec3(0.35, 0.55, 0.25) * uSunUv.z * 0.060 * (1.0 - smoothstep(0.010, 0.016, length(g1)));
  col += vec3(0.55, 0.40, 0.20) * uSunUv.z * 0.035 * (1.0 - smoothstep(0.022, 0.034, length(g2)));
  col += vec3(0.25, 0.35, 0.55) * uSunUv.z * 0.022 * (1.0 - smoothstep(0.045, 0.070, length(g3)));

  // étalonnage : exposition, balance chaude, courbe de film, noirs relevés
  col *= uExposure;
  col *= vec3(1.20, 1.0, 0.76);
  col = aces(col);
  col = pow(col, vec3(1.0 / 2.2));
  float l = dot(col, vec3(0.299, 0.587, 0.114));
  col = mix(vec3(l), col, 1.17);
  col = mix(col, col * col * (3.0 - 2.0 * col), 0.30);
  col *= mix(vec3(1.0), vec3(1.035, 1.0, 0.925), smoothstep(0.45, 1.0, l));
  col = col * 0.957 + vec3(0.040, 0.040, 0.042);
  o = vec4(col, dot(col, vec3(0.299, 0.587, 0.114)));
}
`;

export const FINAL_FS = HEAD + `
in vec2 vUv;
uniform sampler2D uTex;
uniform vec2 uTexel;
uniform float uTime;
uniform float uAspect;
out vec4 o;
float hash21(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
void main(){
  vec2 uv = vec2(1.0 - vUv.x, vUv.y);      // YAVATMAL : image en miroir, pour rouler à gauche sur la vraie carte (voir tools/gen_map.py)
  vec2 px = uTexel;
  float lM = texture(uTex, uv).a;
  float lNW = texture(uTex, uv + vec2(-1.0, -1.0) * px).a;
  float lNE = texture(uTex, uv + vec2(1.0, -1.0) * px).a;
  float lSW = texture(uTex, uv + vec2(-1.0, 1.0) * px).a;
  float lSE = texture(uTex, uv + vec2(1.0, 1.0) * px).a;
  float lMin = min(lM, min(min(lNW, lNE), min(lSW, lSE)));
  float lMax = max(lM, max(max(lNW, lNE), max(lSW, lSE)));
  vec2 dir = vec2(-((lNW + lNE) - (lSW + lSE)), (lNW + lSW) - (lNE + lSE));
  float red = max((lNW + lNE + lSW + lSE) * 0.03125, 1.0 / 128.0);
  float rcp = 1.0 / (min(abs(dir.x), abs(dir.y)) + red);
  dir = clamp(dir * rcp, -8.0, 8.0) * px;
  vec3 rgbA = 0.5 * (texture(uTex, uv + dir * (1.0 / 3.0 - 0.5)).rgb + texture(uTex, uv + dir * (2.0 / 3.0 - 0.5)).rgb);
  vec3 rgbB = rgbA * 0.5 + 0.25 * (texture(uTex, uv - dir * 0.5).rgb + texture(uTex, uv + dir * 0.5).rgb);
  float lB = dot(rgbB, vec3(0.299, 0.587, 0.114));
  vec3 col = (lB < lMin || lB > lMax) ? rgbA : rgbB;

  float lC = dot(col, vec3(0.299, 0.587, 0.114));
  col *= clamp(1.0 + (lC - (lNW + lNE + lSW + lSE) * 0.25) * 1.15 / max(lC, 0.06), 0.72, 1.40);

  // légère aberration chromatique vers les bords
  vec2 c = uv - 0.5;
  float r2 = dot(c * vec2(uAspect, 1.0), c * vec2(uAspect, 1.0));
  float ca = 0.0022 * r2;
  col.r = mix(col.r, texture(uTex, uv + c * ca).r, 0.85);
  col.b = mix(col.b, texture(uTex, uv - c * ca).b, 0.85);

  col *= 1.0 - 0.15 * smoothstep(0.30, 1.25, r2);
  float g = hash21(gl_FragCoord.xy + fract(uTime * 7.13) * vec2(113.0, 57.0)) - 0.5;
  col += g * 0.030 * (1.0 - 0.5 * lM);
  o = vec4(col, 1.0);
}
`;
