// The colours of the fur: stripes, patches, pale chest and paws.
// This part runs on the graphics chip, so it is written in GLSL.
import * as THREE from 'three'
import { HEAD } from './sculpt.js'

const PATTERNS = { plain: 0, tabby: 1, tuxedo: 2, calico: 3, galaxy: 4 }

export const coatUniforms = () => ({
  uFur: { value: new THREE.Color() },
  uLight: { value: new THREE.Color() },
  uMarks: { value: new THREE.Color() },
  uPattern: { value: 0 },
  uBlush: { value: 0 },
})

export function setCoat(uniforms, { fur, light, marks, pattern }) {
  uniforms.uFur.value.set(fur)
  uniforms.uLight.value.set(light)
  uniforms.uMarks.value.set(marks)
  uniforms.uPattern.value = PATTERNS[pattern] ?? 0
}

// p: where the hair grows.  region: how much it belongs to the head, legs, tail, inner ear.
export const COAT_GLSL = /* glsl */`
uniform vec3 uFur, uLight, uMarks;
uniform int uPattern;
uniform float uBlush;

float hash(vec3 p) {
  p = fract(p * vec3(0.1031, 0.1030, 0.0973));
  p += dot(p, p.yxz + 33.33);
  return fract((p.x + p.y) * p.z);
}
float cloud(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
}

vec3 coatColor(vec3 p, vec4 region) {
  vec3 q = p - vec3(${HEAD.map((v) => v.toFixed(4)).join(', ')});
  float head = region.x, leg = region.y, tail = region.z;
  float body = clamp(1.0 - head - leg - tail, 0.0, 1.0);
  float n = cloud(p * 34.0), x = abs(p.x);
  float ragged = (n - 0.5) * 0.012;                          // so that edges wander a little
  vec3 color = uFur;

  if (uPattern == 1) {
    float m = body * smoothstep(0.1, 0.65, sin(p.z * 118.0 + (n - 0.5) * 5.0 + x * 26.0)) * smoothstep(0.085, 0.125, p.y);
    m = max(m, body * smoothstep(0.013, 0.005, x + ragged * 0.4) * smoothstep(0.14, 0.16, p.y));
    m = max(m, tail * smoothstep(0.1, 0.6, sin(p.z * 175.0 + n)));
    m = max(m, leg * 0.75 * smoothstep(0.25, 0.8, sin(p.y * 215.0 + n * 3.0)) * smoothstep(0.035, 0.05, p.y));
    float top = smoothstep(0.034, 0.056, q.y + ragged) * smoothstep(0.058, 0.04, x);
    m = max(m, head * top * smoothstep(0.1, 0.7, cos(x * 262.0 + (n - 0.5) * 1.2)));
    float cheek = smoothstep(0.076, 0.092, x + ragged) * smoothstep(-0.062, -0.04, q.y) * smoothstep(0.03, 0.01, q.y);
    m = max(m, head * cheek * smoothstep(0.15, 0.7, sin(q.y * 235.0 + x * 60.0 + n * 1.5)));
    m = max(m, head * smoothstep(-0.02, -0.05, q.z) * smoothstep(0.2, 0.7, sin(p.y * 170.0 + (n - 0.5) * 5.0)));
    color = mix(color, uMarks, m * 0.9);
  } else if (uPattern == 3) {
    float a = cloud(p * 15.0 + 3.7), b = cloud(p * 13.0 + 21.3);
    float high = smoothstep(0.07, 0.15, p.y);
    color = mix(color, uMarks, smoothstep(0.50, 0.54, a * high));
    color = mix(color, vec3(0.085, 0.06, 0.06), smoothstep(0.56, 0.60, b * high));
    color = mix(color, uMarks, tail * smoothstep(-0.2, -0.22, p.z));
  } else if (uPattern == 4) {
    float a = cloud(p * 17.0 + 8.0), b = cloud(p * 21.0 + 40.0);
    color = mix(uFur * 0.55, uFur, smoothstep(0.02, 0.3, p.y));
    color = mix(color, uMarks, smoothstep(0.45, 0.85, a) * 0.75);
    color = mix(color, vec3(0.12, 0.75, 0.68), smoothstep(0.5, 0.9, b) * 0.6);
    vec3 g = p * 85.0, c = floor(g);                          // little round stars
    float twinkle = smoothstep(0.3, 0.16, length(fract(g) - 0.5 - 0.2 * (vec3(hash(c + 5.0), hash(c + 9.0), hash(c + 17.0)) - 0.5)));
    color = mix(color, vec3(1.0, 0.95, 0.78), twinkle * step(0.8, hash(c)));
  }

  // Pale muzzle, chin, chest, tummy, paws and tail tip
  float pale = head * smoothstep(1.2, 0.8, length((q - vec3(0.0, -0.05, 0.078)) / vec3(0.046, 0.032, 0.05)) + ragged * 8.0);
  pale = max(pale, (1.0 - head * 0.6) * (1.0 - leg) * smoothstep(1.15, 0.85, length((p - vec3(0.0, 0.135, 0.112)) / vec3(0.045, 0.058, 0.05)) + ragged * 8.0));
  pale = max(pale, body * smoothstep(0.088, 0.07, p.y + ragged));
  pale = max(pale, leg * smoothstep(0.042, 0.03, p.y + ragged));
  if (uPattern != 3) pale = max(pale, tail * smoothstep(-0.272, -0.288, p.z + ragged));
  if (uPattern == 2) pale = max(pale, head * smoothstep(0.012, 0.005, x + ragged * 0.3 + max(0.0, q.y) * 0.1) * smoothstep(0.075, 0.045, q.y));
  color = mix(color, uLight, pale);

  vec2 rosy = (vec2(x, q.y) - vec2(0.077, -0.037)) / vec2(0.021, 0.015);
  color = mix(color, vec3(1.0, 0.33, 0.36), head * uBlush * 0.55 * smoothstep(1.3, 0.1, length(rosy)) * smoothstep(0.0, 0.03, q.z));

  return mix(color, vec3(0.93, 0.47, 0.48), region.w * 0.85); // inner ear
}
`
