// A cozy room, with the real sky and weather out of the window. Each piece of furniture is its own small function.
import * as THREE from 'three'
import { ball, blobShadow, flat, floorCircle, group, matte, mesh } from '../shapes.js'
import { makeBed } from '../bed.js'
import { createSky } from './sky.js'

const WALL_Z = -1.15
const WINDOW = { x: 0.1, y: 0.68, w: 1.2, h: 0.84 }

const box = (w, h, d, color, at) => mesh(new THREE.BoxGeometry(w, h, d), typeof color === 'string' ? matte(color) : color, at)
const tube = (top, bottom, h, color, at) => mesh(new THREE.CylinderGeometry(top, bottom, h, 32), matte(color), at)
const glowing = (color, strength = 1) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: strength })

// The same "random" numbers every time, so the room always looks the same.
function dice(seed) {
  return () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }
}

function picture(w, h, draw) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(c.getContext('2d'))
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

const softLight = picture(128, 128, (g) => {
  const fade = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  fade.addColorStop(0, 'rgba(255,255,255,1)')
  fade.addColorStop(0.35, 'rgba(255,255,255,.38)')
  fade.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = fade
  g.fillRect(0, 0, 128, 128)
})

function glow(color, size, at, opacity = 0.6) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({
    map: softLight, color, opacity, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
  }))
  s.scale.setScalar(size)
  s.position.set(...at)
  return s
}

// ---------- Room ----------

function floorAndWall() {
  const roll = dice(7)
  const planks = picture(1024, 1024, (g) => {
    for (let row = 0; row < 8; row++) {
      let x = -roll() * 400
      while (x < 1024) {
        const length = 380 + roll() * 240
        g.fillStyle = `hsl(${21 + roll() * 5} ${40 + roll() * 6}% ${42 + roll() * 7}%)`
        g.fillRect(x, row * 128, length, 128)
        g.fillStyle = 'rgba(60,28,20,.10)'
        for (let i = 0; i < 5; i++) g.fillRect(x, row * 128 + roll() * 128, length, 2)
        g.fillStyle = 'rgba(52,24,24,.5)'
        g.fillRect(x, row * 128, 3, 128)
        x += length
      }
      g.fillRect(0, row * 128, 1024, 3)
    }
  })
  planks.wrapS = planks.wrapT = THREE.RepeatWrapping
  planks.repeat.set(5, 5)
  const ground = mesh(new THREE.PlaneGeometry(8, 8), new THREE.MeshStandardMaterial({ map: planks, roughness: 0.8 }), [0, -0.006, 2.8])
  ground.rotation.x = -Math.PI / 2

  // The wall has a hole for the window.
  const s = new THREE.Shape([[-4, 0], [4, 0], [4, 3], [-4, 3]].map((p) => new THREE.Vector2(...p)))
  const { x, y, w, h } = WINDOW
  s.holes.push(new THREE.Path([[-1, -1], [-1, 1], [1, 1], [1, -1]]
    .map(([a, b]) => new THREE.Vector2(x + a * w / 2, y + b * h / 2))))
  return group([0, 0, 0], ground,
    mesh(new THREE.ShapeGeometry(s), matte('#8f6f86'), [0, 0, WALL_Z]),
    box(8, 0.07, 0.02, '#e9d3c4', [0, 0.03, WALL_Z + 0.01]))
}

function rug() {
  const g = group()
  for (const [radius, color, y] of [[0.86, '#e8c7a4', -0.0045], [0.80, '#86607f', -0.0035], [0.64, '#f3dcc0', -0.0025], [0.59, '#b58a98', -0.0015]]) {
    g.add(floorCircle(radius, matte(color), y))
  }
  const thread = matte('#e8c7a4')
  for (let i = 0; i < 90; i++) {
    const a = (i / 90) * Math.PI * 2
    const t = mesh(new THREE.BoxGeometry(0.05, 0.003, 0.007), thread, [Math.cos(a) * 0.88, -0.003, Math.sin(a) * 0.88])
    t.rotation.y = -a
    g.add(t)
  }
  return g
}

// ---------- Window ----------

function curtain(side) {
  const shape = new THREE.PlaneGeometry(0.36, 1.18, 48, 12)
  const p = shape.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), down = 0.59 - p.getY(i)
    p.setZ(i, Math.sin(x * 88) * 0.018)
    // Gathered in the middle by a tie
    const pinch = 1 - 0.5 * Math.exp(-(((down - 0.78) / 0.2) ** 2))
    p.setX(i, side * 0.18 + (x - side * 0.18) * pinch)
  }
  shape.computeVertexNormals()
  const cloth = new THREE.MeshStandardMaterial({ color: '#e9a58c', roughness: 0.95, side: THREE.DoubleSide })
  return group([WINDOW.x + side * (WINDOW.w / 2 + 0.06), 0.66, WALL_Z + 0.08],
    mesh(shape, cloth), box(0.2, 0.028, 0.06, '#f6dcae', [side * 0.09, -0.19, 0]))
}

function windowView(weather) {
  const { x, y, w, h } = WINDOW
  const g = group([x, y, WALL_Z])
  const sky = createSky(w, h)
  g.add(sky.object)
  sky.set(weather.now())
  let check = 0

  const frame = '#f0dccb'
  for (const s of [-1, 1]) {
    g.add(box(0.04, h + 0.08, 0.06, frame, [s * (w / 2 + 0.01), 0, 0]))
    g.add(box(w + 0.06, 0.04, 0.06, frame, [0, s * (h / 2 + 0.01), 0]))
  }
  g.add(box(0.022, h, 0.03, frame), box(w, 0.022, 0.03, frame, [0, 0.12, 0]))
  g.add(box(w + 0.2, 0.03, 0.15, frame, [0, -h / 2 - 0.02, 0.06]))

  return {
    object: g,
    update(dt) {
      check -= dt
      if (check < 0) { check = 5; sky.set(weather.now()) }       // the time and weather, every few seconds
      sky.update(dt)
    },
  }
}

// ---------- Lights ----------

function lamp() {
  const g = group([1.02, 0, -0.86])
  g.add(tube(0.09, 0.1, 0.02, '#6b4436', [0, 0.01, 0]), tube(0.008, 0.008, 0.72, '#6b4436', [0, 0.37, 0]))
  const shade = mesh(new THREE.CylinderGeometry(0.095, 0.165, 0.2, 40, 1, true),
    new THREE.MeshStandardMaterial({ color: '#ffd9a0', emissive: '#ff9d4d', emissiveIntensity: 0.75, side: THREE.DoubleSide }), [0, 0.79, 0])
  g.add(shade, glow('#ffa45c', 1.3, [0, 0.76, -0.1], 0.26), blobShadow(0.36, 0.36))
  const light = new THREE.PointLight('#ffb070', 1.9, 5, 1.6)
  light.position.set(0, 0.72, 0.22)
  g.add(light)
  return g
}

// ---------- Furniture ----------

function book(w, h, d, color, at, turn = 0) {
  const g = group(at, box(w, h, d, color), box(w * 0.96, h * 0.72, d * 1.005, '#fbeedd', [0.004, 0, 0.002]))
  g.rotation.y = turn
  return g
}

function bookshelf() {
  const g = group([-1.12, 0, -0.98]), wood = '#84533f', roll = dice(19)
  for (const y of [0.02, 0.27, 0.52]) g.add(box(0.72, 0.028, 0.24, wood, [0, y, 0]))
  for (const x of [-0.35, 0.35]) g.add(box(0.028, 0.53, 0.24, wood, [x, 0.265, 0]))
  g.add(box(0.7, 0.5, 0.01, '#5d3936', [0, 0.27, -0.11]))
  const covers = ['#d96f5d', '#e9b45b', '#5f8f8b', '#f0d9b5', '#7d6aa5', '#c9556b', '#4f6f9b', '#93a86c']
  for (const y of [0.034, 0.284]) {
    for (let x = -0.32; x < (y < 0.1 ? 0.28 : 0.08);) {
      const w = 0.022 + roll() * 0.024, h = 0.14 + roll() * 0.06
      const spine = box(w - 0.002, h, 0.15, covers[(roll() * covers.length) | 0], [x + w / 2, y + h / 2, 0.02])
      spine.add(box(w, 0.006, 0.152, '#f7e3bf', [0, h * 0.28, 0]))
      g.add(spine)
      x += w
    }
  }
  // Yarn basket and a little framed paw print
  g.add(tube(0.07, 0.055, 0.07, '#d9a871', [0.21, 0.32, 0.02]))
  for (const [color, x, z] of [['#f08f9d', 0.185, 0.03], ['#7db8ae', 0.235, 0.01]]) g.add(ball(matte(color), [0.07, 0.07, 0.07], [x, 0.365, z]))
  const photo = group([0.2, 0.625, 0.02], box(0.16, 0.18, 0.012, '#f2d7a8'), box(0.13, 0.15, 0.014, '#fff6ea'))
  photo.add(ball(matte('#e58a86'), [0.055, 0.045, 0.006], [0, -0.02, 0.007]))
  for (const [x, y] of [[-0.033, 0.012], [-0.012, 0.03], [0.012, 0.03], [0.033, 0.012]]) photo.add(ball(matte('#e58a86'), [0.018, 0.022, 0.006], [x, y, 0.007]))
  photo.rotation.x = -0.12
  g.add(photo, blobShadow(0.95, 0.45))
  const leafy = trailingPlant()
  leafy.position.set(-0.16, 0.535, 0.01)
  g.add(leafy)
  return g
}

function leafShape(length, width) {
  const s = new THREE.Shape()
  s.moveTo(0, 0)
  s.bezierCurveTo(width, length * 0.25, width * 0.8, length * 0.75, 0, length)
  s.bezierCurveTo(-width * 0.8, length * 0.75, -width, length * 0.25, 0, 0)
  const g = new THREE.ShapeGeometry(s, 14), p = g.attributes.position
  for (let i = 0; i < p.count; i++) p.setZ(i, Math.abs(p.getX(i)) * 0.35 - (p.getY(i) ** 2) * 0.9)
  g.computeVertexNormals()
  return g
}
const leafy = (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.75, side: THREE.DoubleSide })

function trailingPlant() {
  const g = group([0, 0, 0], tube(0.06, 0.045, 0.09, '#f3e4d3', [0, 0.045, 0])), roll = dice(5)
  const leaf = leafShape(0.07, 0.034), greens = [leafy('#5c9a78'), leafy('#78b487')]
  for (let i = 0; i < 46; i++) {
    const strand = i % 5, down = i < 20 ? 0 : (i - 20) / 26
    const a = i < 20 ? roll() * 6.28 : 0.5 + strand * 0.55
    const r = i < 20 ? 0.02 + roll() * 0.06 : 0.1
    const l = mesh(leaf, greens[i % 2], [Math.cos(a) * r, 0.1 + (i < 20 ? roll() * 0.07 : 0) - down * 0.34, Math.sin(a) * r + (i < 20 ? 0 : 0.04)])
    l.rotation.set(i < 20 ? roll() - 0.2 : 2.5, roll() * 6, i < 20 ? (roll() - 0.5) * 1.6 : (roll() - 0.5) * 1.4)
    g.add(l)
  }
  return g
}

function bigPlant() {
  const g = group([1.55, 0, -0.75], tube(0.13, 0.1, 0.2, '#d9785f', [0, 0.1, 0]), tube(0.118, 0.118, 0.01, '#4d3230', [0, 0.196, 0]))
  const leaf = leafShape(0.4, 0.1), greens = [leafy('#4c8a6c'), leafy('#67a67d'), leafy('#3f7762')]
  for (let i = 0; i < 13; i++) {
    const l = mesh(leaf, greens[i % 3], [0, 0.19, 0])
    l.rotation.order = 'YXZ'
    l.rotation.set(0.12 + (i % 4) * 0.2, i * 2.4, 0)
    l.scale.setScalar(0.85 + (i % 3) * 0.2)
    g.add(l)
  }
  g.add(blobShadow(0.5, 0.5))
  return g
}

function teaCorner() {
  const g = group([0.62, 0, -0.84])
  g.add(book(0.26, 0.035, 0.19, '#5f8f8b', [0, 0.018, 0], 0.15), book(0.24, 0.03, 0.17, '#e9b45b', [0.005, 0.051, 0], -0.1),
    book(0.21, 0.032, 0.16, '#c9556b', [-0.01, 0.082, 0], 0.3), blobShadow(0.42, 0.34))
  g.add(tube(0.036, 0.031, 0.07, '#fff3e2', [0, 0.134, 0]), tube(0.032, 0.032, 0.003, '#8a5036', [0, 0.168, 0]))
  const handle = mesh(new THREE.TorusGeometry(0.02, 0.005, 10, 24), matte('#fff3e2'), [0.042, 0.135, 0])
  g.add(handle)
  const steam = [0, 1, 2].map(() => { const s = glow('#fff1e2', 0.09, [0, 0.2, 0], 0); g.add(s); return s })
  return {
    object: g,
    update(dt, time) {
      steam.forEach((s, i) => {
        const rise = (time * 0.28 + i / 3) % 1
        s.position.set(Math.sin(time + i * 2) * 0.012, 0.19 + rise * 0.16, 0)
        s.material.opacity = Math.sin(rise * Math.PI) * 0.22
        s.scale.setScalar(0.06 + rise * 0.07)
      })
    },
  }
}

// ---------- Everything together ----------

export function buildCozyRoom(scene, weather) {
  const bed = makeBed()
  bed.position.set(BED.x, 0, BED.z)
  bed.rotation.y = Math.atan2(-BED.x, 1.6 - BED.z)       // open side facing you
  const moving = [windowView(weather), teaCorner()]
  scene.add(floorAndWall(), rug(), lamp(), bookshelf(), bigPlant(),
    bed,
    ...moving.map((m) => m.object))

  let time = 0
  return (dt) => { time += dt; for (const m of moving) m.update(dt, time) }
}

// Where the cat bed is, for naps
export const BED = { x: -0.42, z: -0.66 }

// Where toys and the cat can go without bumping into furniture.
export const ROOM_LIMITS = { x: 0.95, back: -0.5, front: 0.75 }
