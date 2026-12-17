// Puts the kitten together: bones, furry skin, eyes, nose, whiskers, collar and star.
// Its shape is in sculpt.js, its fur in fur.js and coat.js, its movement in animation.js.
import * as THREE from 'three'
import { blobShadow, flat, group, matte, mesh } from '../shapes.js'
import { buildEyes, EYE } from './eyes.js'
import { growFur } from './fur.js'
import { buildMouth } from './mouth.js'
import { faceDepth, JOINTS, sculptCat } from './sculpt.js'
import { paintStar, starMaterial, starShape } from './star.js'

// Something stuck on the face, turned to face outwards.
function onFace(x, y, lift = 0) {
  const e = 0.004, z = faceDepth(x, y)
  const out = new THREE.Vector3(faceDepth(x - e, y) - faceDepth(x + e, y), faceDepth(x, y - e) - faceDepth(x, y + e), 2 * e).normalize()
  const g = group([x + out.x * lift, y + out.y * lift, z + out.z * lift])
  g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), out)
  return g
}

const line = (points, thickness, material) =>
  mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), 20, thickness, 6), material)

function noseShape() {
  const s = new THREE.Shape()
  s.moveTo(0, -0.0062)
  s.quadraticCurveTo(-0.0035, -0.0035, -0.0086, 0.0022)
  s.quadraticCurveTo(-0.0098, 0.0052, -0.005, 0.0056)
  s.quadraticCurveTo(0, 0.0046, 0.005, 0.0056)
  s.quadraticCurveTo(0.0098, 0.0052, 0.0086, 0.0022)
  s.quadraticCurveTo(0.0035, -0.0035, 0, -0.0062)
  return new THREE.ExtrudeGeometry(s, { depth: 0.002, bevelEnabled: true, bevelSize: 0.0014, bevelThickness: 0.0022, bevelSegments: 5, curveSegments: 10 })
}

export function buildCat() {
  const nose = new THREE.MeshStandardMaterial({ color: '#e98a93', roughness: 0.4 })
  const ink = matte('#54353a'), whisker = flat('#fffaf2', { transparent: true, opacity: 0.8 }), collarCloth = matte('#fff')

  // ----- Bones -----
  const root = group(), body = group()
  root.add(body, blobShadow(0.34, 0.46))
  const torso = group(JOINTS.torso)
  const minus = (a, b) => a.map((v, i) => v - b[i])
  const head = group(minus(JOINTS.head, JOINTS.torso)), skull = group(JOINTS.skull)
  body.add(torso)
  torso.add(head)
  head.add(skull)
  const ears = [-1, 1].map((side) => group([side * JOINTS.ear[0], JOINTS.ear[1], JOINTS.ear[2]]))
  const jaw = group()
  skull.add(...ears, jaw)
  const legs = JOINTS.legs.flatMap(([x, y, z]) => [-1, 1].map((side) => group([side * x, y, z])))
  body.add(...legs)
  const tail = []
  let parent = torso
  for (let i = 0; i < JOINTS.tailLinks; i++) {
    const joint = group(i ? [0, 0, -JOINTS.tailStep] : minus(JOINTS.tail, JOINTS.torso))
    parent.add(joint)
    tail.push(joint)
    parent = joint
  }

  // ----- Furry skin -----
  const bones = { torso, head, jaw, ear0: ears[0], ear1: ears[1] }
  legs.forEach((leg, i) => { bones[`leg${i}`] = leg })
  tail.forEach((joint, i) => { bones[`tail${i}`] = joint })
  const geometry = sculptCat(Object.keys(bones), EYE)
  const fur = growFur(geometry)
  const skin = new THREE.SkinnedMesh(geometry, fur.material)
  skin.frustumCulled = false
  root.add(skin)
  root.updateMatrixWorld(true)
  skin.bind(new THREE.Skeleton(Object.values(bones)))
  if (fur.outline) {
    const edge = new THREE.SkinnedMesh(geometry, fur.outline)
    edge.frustumCulled = false
    root.add(edge)
    edge.bind(skin.skeleton, skin.bindMatrix)
  }

  // ----- Face -----
  const eyes = buildEyes(faceDepth)
  const eyeGroup = group([0, 0, 0.0012], ...eyes.meshes)
  skull.add(eyeGroup)

  const tip = onFace(0, -0.029, 0.001)
  tip.add(mesh(noseShape(), nose))
  skull.add(tip)
  const on = (x, y) => [x, y, faceDepth(x, y) + 0.0016]
  skull.add(line([on(0, -0.036), on(0, -0.041), on(0, -0.0455)], 0.0007, ink))
  for (const side of [-1, 1]) {
    for (const [y, rise, reach] of [[-0.034, 0.016, 0.075], [-0.04, 0.003, 0.082], [-0.046, -0.011, 0.074]]) {
      const [x0, y0, z0] = on(side * 0.024, y)
      skull.add(line([[x0, y0, z0 - 0.002], [x0 + side * reach * 0.5, y0 + rise * 0.8, z0 - 0.004], [x0 + side * reach, y0 + rise * 0.55 - 0.006, z0 - 0.026]], 0.00045, whisker))
    }
  }

  const { mouth, set: setMouth, shape: shapeMouth } = buildMouth(faceDepth, ink)
  skull.add(mouth)

  // Star clip, worn to one side by the ear
  const stars = [starShape(0.0195), starShape(0.0135)], starLook = starMaterial()
  const clip = onFace(0.054, 0.056, 0.0035)
  const clipStar = mesh(stars[0], starLook)
  clipStar.rotation.z = -0.3
  clipStar.scale.z = 0.6
  clip.add(clipStar)
  skull.add(clip)

  // Collar with a matching charm
  const collar = group([0, 0.06, 0.132])
  collar.rotation.x = 0.42
  const band = mesh(new THREE.TorusGeometry(0.0585, 0.0068, 12, 48), collarCloth)
  band.rotation.x = Math.PI / 2
  const charm = mesh(stars[1], starLook, [0, -0.018, 0.068])
  charm.rotation.x = -0.35
  collar.add(band, charm)
  torso.add(collar)

  // Invisible, generous touch area so that petting is easy.
  const touch = mesh(new THREE.BoxGeometry(0.24, 0.33, 0.3), new THREE.MeshBasicMaterial(), [0, 0.165, 0.02])
  touch.material.visible = false
  root.add(touch)

  function paint(look) {
    fur.paint(look)
    eyes.paint(look.eyes)
    collarCloth.color.set(look.collar)
  }
  const wearStar = (colors) => { for (const s of stars) paintStar(s, colors) }

  return { root, body, torso, head, skull, jaw, ears, eyes, setMouth, shapeMouth, legs, tail, touch, fur, paint, wearStar }
}
