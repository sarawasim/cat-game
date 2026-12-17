// Soft cartoon fur. The colour is smooth and painted, like an animated film, and a few thin
// layers around the outside give the cat a fluffy edge.
import * as THREE from 'three'
import { COAT_GLSL, coatUniforms, setCoat } from './coat.js'

// ---------- Pick a style: 'soft' or 'cartoon' ----------
const STYLE = 'soft'

const STYLES = {
  soft: {
    outline: 0,         // thickness of the dark outline, in metres; 0 is no outline
    length: 1,          // how long the fluff is: 0.5 is sleek, 1.4 is extra fluffy
    brushed: 0.16,      // how much you can see the fur's direction; 0 is perfectly smooth
    glow: 0.5,          // soft light around the edge
    flat: 0,            // 0 is soft shading, 1 is flat cartoon colour
  },
  cartoon: { outline: 0.0026, length: 0.55, brushed: 0.05, glow: 0.12, flat: 0.75 },
}

// Adding ?style=cartoon or ?style=soft to the web address tries a style without changing the code.
const asked = new URLSearchParams(location.search).get('style')

export const FUR = {
  ...(STYLES[asked] || STYLES[STYLE]),
  layers: 14,           // fewer is faster on phones, more is softer
  tufts: 0.0036,        // size of the little tufts along the edge, in metres
  movement: 1,          // how much the fluff sways and bounces; 0 is still
}

export function growFur(geometry) {
  const layers = FUR.layers
  geometry.instanceCount = layers
  geometry.setAttribute('layer', new THREE.InstancedBufferAttribute(
    Float32Array.from({ length: layers }, (_, i) => i / (layers - 1)), 1))

  const uniforms = {
    ...coatUniforms(),
    uLength: { value: FUR.length }, uTufts: { value: 1 / FUR.tufts },
    uBrushed: { value: FUR.brushed }, uGlow: { value: FUR.glow }, uFlat: { value: FUR.flat },
    uTime: { value: 0 }, uSway: { value: FUR.movement },
    uDrift: { value: new THREE.Vector3() }, uSpin: { value: 0 },
    uPress: { value: 0 }, uFinger: { value: new THREE.Vector3(0, 9, 0) }, uFingerWay: { value: new THREE.Vector3(0, 0, -1) },
  }
  const material = new THREE.MeshLambertMaterial({ color: '#ffffff' })
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        attribute float layer, furLength;
        attribute vec3 comb;
        attribute vec4 region;
        uniform float uLength, uTime, uSway, uSpin, uPress;
        uniform vec3 uDrift, uFinger, uFingerWay;
        varying float vLayer, vPress;
        varying vec3 vRoot, vComb;
        varying vec4 vRegion;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vLayer = layer;
        vRoot = position;
        vComb = comb;
        vRegion = region;
        transformed += furLength * uLength * (normal * (layer - 0.25 * layer * layer) + comb * 0.9 * layer * layer);`)
      .replace('#include <skinning_vertex>', `#include <skinning_vertex>
        float fluff = furLength * uLength, tip = layer * layer;

        // A slow ripple, plus trailing behind when the cat moves or turns
        vec3 ripple = vec3(sin(uTime * 1.7 + position.y * 42.0 + position.z * 18.0), 0.0, sin(uTime * 1.3 + position.x * 36.0 + position.y * 25.0));
        vec3 trail = uDrift + uSpin * vec3(-transformed.z, 0.0, transformed.x);
        trail /= max(1.0, length(trail));
        transformed += fluff * tip * (ripple * 0.13 * uSway + trail);

        // Flattened under a finger. The finger is a line going into the screen.
        vec3 reach = transformed - uFinger;
        float gap = length(reach - uFingerWay * dot(reach, uFingerWay));
        float press = uPress * smoothstep(0.055, 0.012, gap);
        vPress = press;
        transformed -= normalize(objectNormal) * fluff * (layer - 0.25 * tip) * 0.85 * press;`)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform float uTufts, uBrushed, uGlow, uFlat;
        varying float vLayer, vPress;
        varying vec3 vRoot, vComb;
        varying vec4 vRegion;
        ${COAT_GLSL}`)
      .replace('#include <color_fragment>', `
        // Tufts that taper to a point. Tilted, so that rows never line up with the body.
        vec3 spot = mat3(0.36, 0.48, -0.8, -0.8, 0.6, 0.0, 0.48, 0.64, 0.6) * vRoot * uTufts + 60.0;
        vec3 cell = floor(spot);
        vec3 middle = 0.5 + 0.3 * (vec3(hash(cell + 7.1), hash(cell + 13.7), hash(cell + 29.3)) - 0.5);
        float tall = (0.6 + 0.4 * hash(cell)) * (0.55 + 0.6 * cloud(vRoot * 95.0));
        if (vLayer > 0.01 && length(fract(spot) - middle) > 0.85 * sqrt(max(0.0, 1.0 - vLayer / tall))) discard;

        // Wide, soft brush strokes that follow the fur
        float stroke = 0.0;
        for (int i = 0; i < 4; i++) stroke += cloud((vRoot + vComb * (float(i) - 1.5) * 0.0045) * 210.0);
        diffuseColor.rgb = coatColor(vRoot, vRegion) * (1.0 + (stroke * 0.25 - 0.5) * 2.0 * uBrushed);
        diffuseColor.rgb *= 1.0 + 0.16 * vPress;              // brushed fur catches the light`)
      .replace('#include <opaque_fragment>', `
        float rim = pow(1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0), 2.6);
        if (uFlat > 0.0) {                                    // two tones: lit and shaded
          float lit = step(0.78 * dot(diffuseColor.rgb, vec3(0.33)), dot(outgoingLight, vec3(0.33)));
          outgoingLight = mix(outgoingLight, diffuseColor.rgb * mix(0.8, 1.08, lit), uFlat);
        }
        outgoingLight += (diffuseColor.rgb * 0.75 + vec3(0.05, 0.04, 0.035)) * rim * uGlow;
        #include <opaque_fragment>`)
  }
  // The outline is the same cat in one dark colour, slightly bigger and turned inside out,
  // so that only its edge shows.
  const outline = FUR.outline && new THREE.MeshBasicMaterial({ color: '#3a2329', side: THREE.BackSide })
  if (outline) outline.onBeforeCompile = (shader) => {
    shader.uniforms.uLength = uniforms.uLength
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        attribute float furLength;
        attribute vec3 comb;
        uniform float uLength;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        transformed += normal * (furLength * uLength * 0.62 + ${FUR.outline.toFixed(5)}) + comb * furLength * uLength * 0.55;`)
  }

  // Each part of the movement is a small spring, so it lags behind, overshoots and settles.
  const spring = (stiffness, damping) => {
    let value = 0, speed = 0
    return (goal, dt) => {
      for (let left = dt; left > 0; left -= 1 / 120) {
        const step = Math.min(left, 1 / 120)
        speed += ((goal - value) * stiffness - speed * damping) * step
        value += speed * step
      }
      return value
    }
  }
  const [x, y, z, spin, press] = [spring(130, 9), spring(170, 8), spring(130, 9), spring(130, 9), spring(260, 20)]

  // `speed` is how the cat is moving (sideways, up, forwards), in metres per second.
  function move(dt, { speed, turning, touched }) {
    const m = FUR.movement
    uniforms.uTime.value += dt
    uniforms.uDrift.value.set(x(-speed.x * 1.1 * m, dt), y(-speed.y * 1.5 * m, dt), z(-speed.z * 1.1 * m, dt))
    uniforms.uSpin.value = spin(turning * 1.4 * m, dt)
    uniforms.uPress.value = press(touched ? 1 : 0, dt)
  }

  return {
    material, outline, move,
    blush: (amount) => { uniforms.uBlush.value = amount },
    paint: (look) => setCoat(uniforms, look),
    // Where a finger is touching, as a line in the cat's own space
    touch(from, way) {
      uniforms.uFinger.value.copy(from)
      uniforms.uFingerWay.value.copy(way)
    },
  }
}
