// A mouth that can smile, chew, meow and laugh, with little fangs and a tongue.
// `smile` lifts the corners and `open` drops the jaw; both go from 0 to 1.
import * as THREE from 'three'
import { flat, group, matte } from '../shapes.js'

const COLUMNS = 24, ROWS = 8
const DROP = 0.0235                  // how far the mouth opens, in metres
export const JAW_DROP = 0.0145       // how far the chin moves down with it
const CURVE = { w: 0.0025, corners: 0.0028 }   // how wavy the lip is, and how far a smile lifts the corners
const FANG = { at: 0.5, length: 0.0048, width: 0.0038 }

const mix = (a, b, t) => a + (b - a) * t
const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t) }

// The upper lip is a soft "w". u goes from -1 (one corner) to 1 (the other).
function lip(u, smile) {
  const a = Math.abs(u), half = mix(0.0178, 0.019, smile)
  const dip = Math.sin(Math.min(1, a / 0.82) * Math.PI) * CURVE.w
  return [u * half, -0.0455 - dip + a ** 3 * mix(-0.0004, CURVE.corners, smile)]
}

function insideTexture() {
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const g = c.getContext('2d')
  const dark = g.createLinearGradient(0, 0, 0, 256)
  dark.addColorStop(0, '#4a1526')
  dark.addColorStop(1, '#8c2f42')
  g.fillStyle = dark
  g.fillRect(0, 0, 256, 256)
  const tongue = g.createRadialGradient(128, 215, 10, 128, 235, 130)
  tongue.addColorStop(0, '#ffa3ae')
  tongue.addColorStop(1, '#ef7486')
  g.fillStyle = tongue
  g.beginPath()
  g.ellipse(128, 262, 88, 138, 0, 0, 7)
  g.fill()
  g.strokeStyle = 'rgba(190,60,85,.5)'
  g.lineWidth = 5
  g.lineCap = 'round'
  g.beginPath()
  g.moveTo(128, 168)
  g.lineTo(128, 240)
  g.stroke()
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

export function buildMouth(faceDepth, ink) {
  // Where the surface is once the chin has dropped
  const depth = (x, y, open) => faceDepth(x, y + JAW_DROP * open * smooth(-0.046, -0.056, y)) + 0.0017

  // Work out both ends of each movement once, and only blend between them afterwards.
  const shapes = [0, 1].map((smile) => [0, 1].map((open) => {
    const spots = []
    for (let j = 0; j <= ROWS; j++) for (let i = 0; i <= COLUMNS; i++) {
      const u = (i / COLUMNS) * 2 - 1, [x, y] = lip(u, smile)
      const low = y - DROP * open * (1 - u * u) ** 0.62 * (j / ROWS)
      const inwards = x * (1 - 0.1 * open * (j / ROWS))
      spots.push(inwards, low, depth(inwards, low, open))
    }
    return spots
  }))

  const inside = new THREE.PlaneGeometry(1, 1, COLUMNS, ROWS)
  const hole = new THREE.Mesh(inside, flat('#fff', { map: insideTexture(), polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }))

  // A round line that follows a row of points on the mouth
  const makeLine = (thickness) => {
    const sides = 6, g = new THREE.CylinderGeometry(thickness, thickness, 1, sides, COLUMNS, true)
    return { mesh: new THREE.Mesh(g, ink), g, sides, thickness }
  }
  const drawLine = ({ g, sides, thickness }, points) => {
    const p = g.attributes.position
    for (let i = 0; i <= COLUMNS; i++) {
      const [x, y, z] = points(i), [ax, ay] = points(Math.max(0, i - 1)), [bx, by] = points(Math.min(COLUMNS, i + 1))
      const l = Math.hypot(bx - ax, by - ay) || 1, nx = -(by - ay) / l, ny = (bx - ax) / l
      const taper = thickness * (0.45 + 0.55 * Math.sin(Math.PI * Math.min(1, Math.min(i, COLUMNS - i) / 4 + 0.15) / 2))
      for (let s = 0; s <= sides; s++) {
        const a = (s / sides) * Math.PI * 2, r = Math.cos(a) * taper
        p.setXYZ(i * (sides + 1) + s, x + nx * r, y + ny * r, z + Math.sin(a) * taper)
      }
    }
    p.needsUpdate = true
  }
  const upper = makeLine(0.00085), lower = makeLine(0.0008)

  const fangs = [-1, 1].map((side) => {
    const s = new THREE.ConeGeometry(FANG.width / 2, FANG.length, 14)
    s.translate(0, -FANG.length / 2 + 0.0006, 0)
    s.scale(1, 1, 0.6)
    s.rotateX(Math.PI)
    s.translate(0, -FANG.length + 0.0012, 0)
    const m = new THREE.Mesh(s, matte('#fffdf6'))
    m.material.emissive.set('#8a8478')
    m.userData.u = side * FANG.at
    return m
  })

  for (const m of [hole, upper.mesh, lower.mesh]) m.frustumCulled = false
  const mouth = group([0, 0, 0], hole, upper.mesh, lower.mesh, ...fangs)
  let last = [-1, -1]

  function set(smile, open) {
    if (Math.abs(smile - last[0]) + Math.abs(open - last[1]) < 0.002) return
    last = [smile, open]
    const p = inside.attributes.position.array
    for (let i = 0; i < p.length; i++) {
      p[i] = mix(mix(shapes[0][0][i], shapes[0][1][i], open), mix(shapes[1][0][i], shapes[1][1][i], open), smile)
    }
    // The bottom lip is a plain curve, so smooth out the "w" as soon as it opens.
    const plain = smooth(0, 0.18, open)
    for (let j = 1; j <= ROWS; j++) for (let i = 0; i <= COLUMNS; i++) {
      const u = (i / COLUMNS) * 2 - 1
      p[(j * (COLUMNS + 1) + i) * 3 + 1] += Math.sin(Math.min(1, Math.abs(u) / 0.82) * Math.PI) * CURVE.w * plain * (j / ROWS)
    }
    inside.attributes.position.needsUpdate = true
    const row = (j) => (i) => { const k = (j * (COLUMNS + 1) + i) * 3; return [p[k], p[k + 1], p[k + 2]] }
    drawLine(upper, row(0))
    drawLine(lower, row(ROWS))
    hole.visible = lower.mesh.visible = open > 0.03
    for (const f of fangs) {
      const [x, y, z] = row(0)(Math.round(((f.userData.u + 1) / 2) * COLUMNS))
      f.position.set(x, y, z + 0.0006)
      f.scale.setScalar(Math.max(0.001, smooth(0.12, 0.5, open)))
      f.visible = open > 0.12
    }
  }
  set(0, 0)
  // A tongue that pokes out: 1 for a cheeky little tongue, more to lap up milk.
  const tongue = new THREE.Mesh(new THREE.SphereGeometry(0.5, 24, 16), matte('#f58a98'))
  tongue.rotation.x = 0.35
  mouth.add(tongue)
  const TOP = -0.0458, LENGTH = 0.0175

  // `width` squeezes the mouth, for a little round "oh!"
  function shape(width, tongueOut) {
    mouth.scale.x = width
    tongue.visible = tongueOut > 0.04
    const length = LENGTH * tongueOut, y = TOP - length / 2
    tongue.scale.set(0.0135 * Math.min(1, 0.6 + tongueOut * 0.4), length, 0.0065)
    tongue.position.set(0, y, depth(0, y, 0) + 0.0008 + 0.002 * Math.max(0, tongueOut - 1))
  }
  shape(1, 0)

  return { mouth, set, shape }
}
