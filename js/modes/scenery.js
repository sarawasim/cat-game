// A cozy room on a rainy evening. Each piece of furniture is its own small function.
import * as THREE from 'three'
import { ball, blobShadow, flat, floorCircle, group, matte, mesh } from '../shapes.js'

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

function nightSky() {
  const roll = dice(42)
  return picture(1024, 716, (g) => {
    const sky = g.createLinearGradient(0, 0, 0, 716)
    for (const [at, color] of [[0, '#20224f'], [0.45, '#51437f'], [0.75, '#a8648d'], [1, '#e79a83']]) sky.addColorStop(at, color)
    g.fillStyle = sky
    g.fillRect(0, 0, 1024, 716)

    for (let i = 0; i < 70; i++) {
      g.fillStyle = `rgba(255,244,224,${0.25 + roll() * 0.6})`
      g.beginPath()
      g.arc(roll() * 1024, roll() * 330, 1 + roll() * 2, 0, 7)
      g.fill()
    }
    const halo = g.createRadialGradient(800, 150, 30, 800, 150, 190)
    halo.addColorStop(0, 'rgba(255,236,200,.5)')
    halo.addColorStop(1, 'rgba(255,236,200,0)')
    g.fillStyle = halo
    g.fillRect(560, 0, 464, 360)
    g.fillStyle = '#fff0cf'
    g.beginPath()
    g.arc(800, 150, 52, 0, 7)
    g.fill()

    // Mountains, then rows of rooftops with lit windows
    g.fillStyle = '#6b4c80'
    g.beginPath()
    g.moveTo(0, 480)
    for (const [x, y] of [[130, 380], [240, 440], [390, 340], [540, 450], [700, 370], [860, 450], [1024, 390], [1024, 716], [0, 716]]) g.lineTo(x, y)
    g.fill()
    for (const [color, base, lit] of [['#4c3a6c', 470, 0.3], ['#2f2850', 560, 0.45]]) {
      for (let x = -20; x < 1024;) {
        const w = 70 + roll() * 80, top = base + roll() * 90
        g.fillStyle = color
        g.fillRect(x, top, w + 1, 716)
        if (roll() > 0.5) {
          g.beginPath()
          g.moveTo(x - 5, top + 1)
          g.lineTo(x + w / 2, top - 34)
          g.lineTo(x + w + 5, top + 1)
          g.fill()
        }
        for (let wy = top + 18; wy < 700; wy += 32) for (let wx = x + 12; wx < x + w - 16; wx += 25) {
          if (roll() > lit) continue
          g.fillStyle = roll() > 0.3 ? '#ffd27d' : '#ff9f76'
          g.fillRect(wx, wy, 11, 15)
        }
        x += w
      }
    }
  })
}

function rainTexture(count, seed) {
  const roll = dice(seed)
  const t = picture(512, 512, (g) => {
    g.lineCap = 'round'
    for (let i = 0; i < count; i++) {
      const x = roll() * 512, y = roll() * 512, length = 14 + roll() * 34
      g.strokeStyle = `rgba(214,226,255,${0.2 + roll() * 0.4})`
      g.lineWidth = 1 + roll() * 1.2
      for (const wrap of [0, -512]) {
        g.beginPath()
        g.moveTo(x, y + wrap)
        g.lineTo(x - length * 0.1, y + wrap + length)
        g.stroke()
      }
    }
  })
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  return t
}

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

function windowView() {
  const { x, y, w, h } = WINDOW
  const g = group([x, y, WALL_Z])
  const outside = flat('#fff', { map: nightSky(), fog: false })
  g.add(mesh(new THREE.PlaneGeometry(w * 1.7, h * 1.7), outside, [0, 0.02, -0.5]))

  const rain = [[110, 3, 1.1, 1.5, -0.3], [60, 11, 0.8, 2.1, -0.08]].map(([count, seed, zoom, speed, z]) => {
    const map = rainTexture(count, seed)
    map.repeat.set(w / zoom, h / zoom)
    g.add(mesh(new THREE.PlaneGeometry(w * 1.4, h * 1.4), flat('#fff', { map, transparent: true, depthWrite: false, fog: false }), [0, 0, z]))
    return { map, speed }
  })

  const frame = '#f0dccb'
  for (const s of [-1, 1]) {
    g.add(box(0.04, h + 0.08, 0.06, frame, [s * (w / 2 + 0.01), 0, 0]))
    g.add(box(w + 0.06, 0.04, 0.06, frame, [0, s * (h / 2 + 0.01), 0]))
  }
  g.add(box(0.022, h, 0.03, frame), box(w, 0.022, 0.03, frame, [0, 0.12, 0]))
  g.add(box(w + 0.2, 0.03, 0.15, frame, [0, -h / 2 - 0.02, 0.06]))

  return { object: g, update(dt) { for (const r of rain) r.map.offset.y = (r.map.offset.y + r.speed * dt) % 1 } }
}

// ---------- Lights ----------

function fairyLights() {
  const g = group([0, 0, WALL_Z + 0.16]), bulbs = []
  const colors = ['#ffd58a', '#ffb07c', '#ffe7b8', '#ff9c94']
  const points = []
  for (let i = 0; i <= 96; i++) {
    const x = -2.4 + (4.8 * i) / 96
    points.push(new THREE.Vector3(x, 1.0 - 0.09 * Math.abs(Math.sin((x + 0.1) * Math.PI / 0.8)), 0))
  }
  g.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 160, 0.0025, 5), matte('#4a3348')))
  for (let i = 2; i < 96; i += 4) {
    const { x, y } = points[i], color = colors[(i / 2) % 4 | 0]
    g.add(ball(flat(color, { fog: false, transparent: true, depthWrite: false }), [0.022, 0.03, 0.022], [x, y - 0.017, 0]))
    const halo = glow(color, 0.16, [x, y - 0.017, 0])
    bulbs.push(halo)
    g.add(halo)
  }
  return {
    object: g,
    update(dt, time) {
      bulbs.forEach((b, i) => {
        const wave = 0.45 + 0.3 * Math.sin(time * (1.4 + (i % 5) * 0.35) + i * 1.9)
        const sparkle = 0.5 * Math.max(0, Math.sin(time * 0.9 + i * 2.7)) ** 12
        b.material.opacity = wave + sparkle
      })
    },
  }
}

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

function cushion(color, trim, at, size, tilt = 0) {
  const shape = new THREE.SphereGeometry(0.5, 40, 24), p = shape.attributes.position
  const square = (v) => Math.sign(v) * Math.abs(v * 2) ** 0.62 * 0.5
  for (let i = 0; i < p.count; i++) p.setXYZ(i, square(p.getX(i)), p.getY(i), square(p.getZ(i)))
  shape.computeVertexNormals()
  const c = mesh(shape, matte(color), [0, 0, 0], [size, size * 0.36, size])
  const g = group(at, c, ball(matte(trim), [0.03, 0.02, 0.03], [0, size * 0.18, 0]))
  g.rotation.set(tilt, 0.4, 0)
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

export function buildCozyRoom(scene) {
  const moving = [windowView(), fairyLights(), teaCorner()]
  scene.add(floorAndWall(), rug(), lamp(), bookshelf(), bigPlant(),
    cushion('#7fa8a2', '#f3dcc0', [-0.5, 0.07, -0.86], 0.4), cushion('#e8b36a', '#fff0d8', [-0.43, 0.2, -0.95], 0.31, 0.35),
    ...moving.map((m) => m.object))

  let time = 0
  return (dt) => { time += dt; for (const m of moving) m.update(dt, time) }
}

// Where toys and the cat can go without bumping into furniture.
export const ROOM_LIMITS = { x: 0.95, back: -0.5, front: 0.75 }
