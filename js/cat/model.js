// Builds the kitten out of soft, rounded shapes. Movement is in animation.js.
// Kitten proportions do the work: big head, low wide eyes, tiny nose, stubby legs.
import * as THREE from 'three'
import { ball, blobShadow, flat, group, matte, mesh } from '../shapes.js'
import { bodyCoat, headCoat } from './coat.js'
import { buildEyes } from './eyes.js'
import { paintStar, starMaterial, starShape } from './star.js'

const HEAD = { x: 0.115, y: 0.094, z: 0.095 }       // half-sizes

// The head is an egg shape with chubby cheeks.
const cheeks = (y) => 1 + 0.09 * Math.exp(-(((y + 0.35) / 0.45) ** 2))

function headShape() {
  const g = new THREE.SphereGeometry(1, 64, 48)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i), wide = cheeks(y)
    p.setXYZ(i, p.getX(i) * HEAD.x * wide, y * HEAD.y, p.getZ(i) * HEAD.z * wide)
  }
  g.computeVertexNormals()
  return g
}

// How far forward the face is at a point.
function faceDepth(x, y) {
  const ny = y / HEAD.y, wide = cheeks(ny), nx = x / (HEAD.x * wide)
  return Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny)) * HEAD.z * wide
}

// Puts something on the surface of the face, turned to face outwards.
function onFace(x, y, lift = 0, turn = 0.8) {
  const ny = y / HEAD.y, wide = cheeks(ny)
  const nx = x / (HEAD.x * wide)
  const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny))
  const g = group([x, y, nz * HEAD.z * wide + lift])
  g.rotation.order = 'YXZ'
  g.rotation.y = Math.atan2(nx / HEAD.x, nz / HEAD.z) * turn
  g.rotation.x = -Math.asin(ny) * turn * 0.8
  return g
}

function earShape(size, depth) {
  const s = new THREE.Shape()
  s.moveTo(-0.036 * size, -0.02)
  s.quadraticCurveTo(-0.034 * size, 0.03 * size, -0.007 * size, 0.056 * size)
  s.quadraticCurveTo(0, 0.063 * size, 0.007 * size, 0.056 * size)
  s.quadraticCurveTo(0.034 * size, 0.03 * size, 0.036 * size, -0.02)
  return new THREE.ExtrudeGeometry(s, {
    depth, bevelEnabled: true, bevelSize: 0.005, bevelThickness: 0.006, bevelSegments: 6, curveSegments: 16,
  })
}

const arc = (radius, thickness, angle) => new THREE.TorusGeometry(radius, thickness, 8, 24, angle)

export function buildCat() {
  const mats = {
    fur: matte('#fff'), light: matte('#fff'), tip: matte('#fff'),
    head: matte('#fff'), body: matte('#fff'), ears: [matte('#fff'), matte('#fff')],
    collar: matte('#fff'),
    pink: matte('#ff9fae'), line: matte('#5b3a3c'),
    whisker: flat('#ffffff', { transparent: true, opacity: 0.85 }),
  }

  const root = group(), body = group()
  root.add(body, blobShadow(0.36, 0.42))

  // Torso: turns around the hips, so the cat can sit down.
  const torso = group([0, 0.085, -0.05])
  body.add(torso)
  const tummy = ball(mats.body, [0.145, 0.135, 0.205], [0, 0.015, 0.05])
  torso.add(tummy)

  // Head
  const head = group([0, 0.09, 0.115])
  torso.add(head)
  const skull = group([0, 0.062, 0.012], mesh(headShape(), mats.head))
  head.add(skull)

  const eyes = buildEyes(faceDepth)
  skull.add(...eyes.meshes)

  const ears = []
  for (const [i, side] of [-1, 1].entries()) {
    const ear = group([side * 0.068, 0.066, -0.012])
    ear.rotation.set(-0.12, side * 0.3, -side * 0.36)
    ear.add(mesh(earShape(1.08, 0.008), mats.ears[i]))
    ear.add(mesh(earShape(0.68, 0.002), mats.pink, [0, 0.002, 0.0135]))
    skull.add(ear)
    ears.push(ear)

    // Whiskers
    for (const [y, tilt] of [[-0.036, 0.1], [-0.048, -0.12]]) {
      const w = onFace(side * 0.078, y, 0.002, 0.5)
      const hair = mesh(new THREE.CylinderGeometry(0.0004, 0.0009, 0.05, 6), mats.whisker, [side * 0.022, 0, 0])
      hair.rotation.z = -side * (Math.PI / 2 - tilt)
      w.add(hair)
      skull.add(w)
    }
  }

  // Muzzle, button nose and a little "w" mouth
  const muzzle = group([0, -0.041, 0.09])
  muzzle.add(ball(mats.light, [0.04, 0.032, 0.028], [-0.0135, -0.002, 0]))
  muzzle.add(ball(mats.light, [0.04, 0.032, 0.028], [0.0135, -0.002, 0]))
  muzzle.add(ball(mats.pink, [0.0175, 0.0115, 0.011], [0, 0.0105, 0.012]))
  for (const side of [-1, 1]) {
    const smile = mesh(arc(0.0068, 0.0011, Math.PI), mats.line, [side * 0.0068, -0.0005, 0.0138])
    smile.rotation.z = Math.PI
    muzzle.add(smile)
  }
  skull.add(muzzle)

  // Star clip, worn to one side by the ear
  const stars = [starShape(0.021), starShape(0.0135)], starLook = starMaterial()
  const clip = onFace(0.064, 0.056, 0.003, 0.9)
  const clipStar = mesh(stars[0], starLook)
  clipStar.rotation.z = -0.3
  clip.add(clipStar)
  skull.add(clip)

  // Collar with a matching charm
  const collar = group([0, 0.072, 0.092])
  collar.rotation.x = 0.5
  const band = mesh(new THREE.TorusGeometry(0.046, 0.007, 12, 40), mats.collar)
  band.rotation.x = Math.PI / 2
  const charm = mesh(stars[1], starLook, [0, -0.017, 0.052])
  charm.rotation.x = -0.35
  collar.add(band, charm)
  torso.add(collar)

  // Legs hang from the hip. Order: front left, front right, back left, back right.
  const legShape = new THREE.CapsuleGeometry(0.0235, 0.035, 8, 20)
  const legs = []
  for (const z of [0.052, -0.052]) for (const side of [-1, 1]) {
    const hip = group([side * 0.042, 0.075, z],
      mesh(legShape, mats.fur, [0, -0.032, 0]),
      ball(mats.light, [0.054, 0.036, 0.066], [0, -0.057, 0.008]))
    body.add(hip)
    legs.push(hip)
  }

  // Tail: a chain of overlapping balls, fluffier towards the end.
  const tail = []
  let parent = group([0, 0.02, -0.045])
  torso.add(parent)
  const links = 22
  for (let i = 0; i < links; i++) {
    const joint = group([0, 0, i ? -0.0095 : 0])
    const along = i / (links - 1)
    const width = 0.026 + 0.018 * Math.sin(Math.min(1, along * 1.08) * Math.PI * 0.8)
    joint.add(ball(i > links - 6 ? mats.tip : mats.fur, [width, width, width], [0, 0, 0]))
    parent.add(joint)
    tail.push(joint)
    parent = joint
  }

  // Invisible, generous touch area so that petting is easy.
  const touch = mesh(new THREE.BoxGeometry(0.23, 0.3, 0.26), new THREE.MeshBasicMaterial(), [0, 0.15, 0.02])
  touch.material.visible = false
  root.add(touch)

  function paint(look) {
    mats.fur.color.set(look.fur)
    mats.light.color.set(look.light)
    mats.tip.color.set(look.pattern === 'calico' ? look.marks : look.light)
    mats.ears[0].color.set(look.pattern === 'calico' ? '#5a4a4a' : look.fur)
    mats.ears[1].color.set(look.pattern === 'calico' ? look.marks : look.fur)
    eyes.paint(look.eyes)
    mats.collar.color.set(look.collar)
    for (const [material, coat] of [[mats.head, headCoat], [mats.body, bodyCoat]]) {
      material.map?.dispose()
      material.map = coat(look)
      material.needsUpdate = true
    }
  }

  const wearStar = (colors) => { for (const s of stars) paintStar(s, colors) }

  return { root, body, torso, head, skull, ears, eyes, legs, tail, touch, paint, wearStar }
}
