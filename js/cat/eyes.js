// Big anime-style eyes, painted on patches that follow the curve of the face.
import * as THREE from 'three'

export const EYE = { x: 0.051, y: -0.003, width: 0.083, height: 0.09 }   // where they sit and how big they are

const W = 368, H = 400
const CX = W / 2, CY = 212                 // middle of the eye on the canvas
const RX = 122, RY = 146                   // half-size of the eye on the canvas
const LINE = '#2a1a26'

const shade = (color, towards, amount) => `#${new THREE.Color(color).lerp(new THREE.Color(towards), amount).getHexString()}`

function oval(g, color, x, y, rx, ry, angle = 0) {
  g.fillStyle = color
  g.beginPath()
  g.ellipse(x, y, rx, ry, angle, 0, Math.PI * 2)
  g.fill()
}

function sparkle(g, x, y, r) {
  g.fillStyle = '#fff'
  g.beginPath()
  g.moveTo(x, y - r)
  for (const [px, py] of [[r, 0], [0, r], [-r, 0], [0, -r]]) g.quadraticCurveTo(x, y, x + px, y + py)
  g.fill()
}

// Upper lid: thin near the nose, thick on the outside, with two little lashes.
function lashes(g, side) {
  g.save()
  if (side < 0) { g.translate(W, 0); g.scale(-1, 1) }
  g.fillStyle = LINE
  g.beginPath()
  g.moveTo(CX - RX * 0.98, CY - 34)
  g.bezierCurveTo(CX - RX * 0.8, CY - RY * 1.16, CX + RX * 0.62, CY - RY * 1.32, CX + RX * 1.06, CY - 42)
  g.quadraticCurveTo(CX + RX * 1.22, CY - 50, CX + RX * 1.38, CY - 84)
  g.quadraticCurveTo(CX + RX * 1.36, CY - 22, CX + RX * 1.0, CY - 4)
  g.bezierCurveTo(CX + RX * 0.66, CY - RY * 0.98, CX - RX * 0.66, CY - RY * 1.0, CX - RX * 0.98, CY - 34)
  g.fill()
  g.beginPath()
  g.moveTo(CX + RX * 0.66, CY - RY * 0.86)
  g.quadraticCurveTo(CX + RX * 1.0, CY - RY * 0.98, CX + RX * 1.1, CY - RY * 1.24)
  g.quadraticCurveTo(CX + RX * 1.2, CY - RY * 0.86, CX + RX * 0.92, CY - RY * 0.56)
  g.fill()
  g.restore()
}

function drawOpen(g, color, side, { pupil = 1, symbol, shine = 1 } = {}) {
  g.save()
  g.beginPath()
  g.ellipse(CX, CY, RX, RY, 0, 0, Math.PI * 2)
  g.clip()
  g.fillStyle = '#fffdf9'
  g.fillRect(0, 0, W, H)

  // Iris: deep at the top, glowing at the bottom
  const ix = CX - side * 5, rx = RX * 0.93, ry = RY * 0.98
  oval(g, shade(color, LINE, 0.72), ix, CY, rx, ry)
  const iris = g.createLinearGradient(0, CY - ry, 0, CY + ry)
  iris.addColorStop(0, shade(color, '#241430', 0.78))
  iris.addColorStop(0.42, shade(color, '#241430', 0.22))
  iris.addColorStop(0.72, color)
  iris.addColorStop(1, shade(color, '#ffffff', 0.62))
  oval(g, iris, ix, CY, rx - 9, ry - 9)

  if (symbol) symbol(g, ix, CY + 4)
  else oval(g, shade(color, '#120a18', 0.9), ix, CY - 10 * pupil, 52 * pupil, 72 * pupil)

  // Soft light gathered at the bottom
  g.globalAlpha = 0.55
  oval(g, shade(color, '#ffffff', 0.72), ix, CY + 92, 60, 26)
  g.globalAlpha = 1

  // Shadow of the eyelid
  const lid = g.createLinearGradient(0, CY - RY, 0, CY - 30)
  lid.addColorStop(0, 'rgba(36,18,44,.6)')
  lid.addColorStop(1, 'rgba(36,18,44,0)')
  g.fillStyle = lid
  g.fillRect(0, 0, W, CY - 30)

  // Highlights: the light comes from the same side in both eyes
  oval(g, '#fff', ix - 38, CY - 58, 35 * shine, 43 * shine, 0.25)
  oval(g, '#fff', ix + 42, CY + 50, 17 * shine, 20 * shine, 0.2)
  sparkle(g, ix + 46, CY - 34, 19 * shine)
  oval(g, '#fff', ix - 40, CY + 66, 8 * shine, 9 * shine)
  if (shine > 1) { oval(g, '#fff', ix + 4, CY + 98, 34, 12); sparkle(g, ix - 66, CY + 18, 17) }   // welling up
  g.restore()

  g.strokeStyle = LINE
  g.lineCap = 'round'
  g.lineWidth = 7
  g.beginPath()
  g.ellipse(CX, CY, RX - 1, RY - 1, 0, Math.PI * 0.24, Math.PI * 0.76)
  g.stroke()
  lashes(g, side)
}

function heart(g, x, y) {
  const r = 78
  g.fillStyle = '#ff4f78'
  g.beginPath()
  g.moveTo(x, y + r * 0.95)
  g.bezierCurveTo(x - r * 1.65, y - r * 0.1, x - r * 0.75, y - r * 1.25, x, y - r * 0.42)
  g.bezierCurveTo(x + r * 0.75, y - r * 1.25, x + r * 1.65, y - r * 0.1, x, y + r * 0.95)
  g.fill()
}

function bigStar(g, x, y) {
  g.fillStyle = '#ffe066'
  g.strokeStyle = '#ffe066'
  g.lineJoin = 'round'
  g.lineWidth = 16
  g.beginPath()
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 37 : 76
    g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r)
  }
  g.closePath()
  g.fill()
  g.stroke()
}

// Squeezed shut with laughter: a ">" and a "<"
function drawSqueezed(g, side) {
  g.strokeStyle = LINE
  g.lineCap = g.lineJoin = 'round'
  g.lineWidth = 23
  g.beginPath()
  g.moveTo(CX + side * 80, CY - 62)
  g.quadraticCurveTo(CX - side * 10, CY - 10, CX - side * 74, CY + 12)
  g.quadraticCurveTo(CX - side * 6, CY + 26, CX + side * 78, CY + 74)
  g.stroke()
}

function drawCurve(g, bend) {
  g.strokeStyle = LINE
  g.lineCap = 'round'
  g.lineWidth = 21
  g.beginPath()
  g.moveTo(CX - 98, CY + 34)
  g.quadraticCurveTo(CX, CY + 34 + bend, CX + 98, CY + 34)
  g.stroke()
}

// Every way the eyes can look, apart from closed, happy and squeezed
const LOOKS = {
  open: {},
  wide: { pupil: 1.42 },                          // excited
  tiny: { pupil: 0.5, shine: 0.75 },              // surprised
  pleading: { pupil: 1.6, shine: 1.28 },          // big puppy eyes
  hearts: { symbol: heart, shine: 0.7 },
  stars: { symbol: bigStar, shine: 0.7 },
}

function texture(draw) {
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  draw(c.getContext('2d'))
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

// `surface(x, y)` gives the depth of the face at a point.
export function buildEyes(surface) {
  const eyes = [-1, 1].map((side) => {
    const shape = new THREE.PlaneGeometry(EYE.width, EYE.height, 20, 20)
    const p = shape.attributes.position
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) + side * EYE.x, y = p.getY(i) + EYE.y
      p.setXYZ(i, x, y, surface(x, y) + 0.0012)
    }
    const layer = (draw) => new THREE.Mesh(shape, new THREE.MeshBasicMaterial({
      ...(draw && { map: texture(draw) }), transparent: true, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    }))
    const closed = layer((g) => drawCurve(g, 74)), happy = layer((g) => drawCurve(g, -150)), squeezed = layer((g) => drawSqueezed(g, side))
    const colored = Object.fromEntries(Object.keys(LOOKS).map((name) => [name, layer()]))
    return { side, colored, all: { ...colored, closed, happy, squeezed } }
  })
  let color = '#888888'

  // Looks are only painted the first time they are needed.
  function paintLook(eye, name) {
    const m = eye.colored[name].material
    m.map?.dispose()
    m.map = texture((g) => drawOpen(g, color, eye.side, LOOKS[name]))
    m.needsUpdate = true
  }

  return {
    meshes: eyes.flatMap((e) => Object.values(e.all)),
    // Shows one look on both eyes, or a different one on each (as seen on the screen: left, right)
    show(left, right = left) {
      eyes.forEach((e, i) => {
        const which = i ? right : left
        if (e.colored[which] && !e.colored[which].material.map) paintLook(e, which)
        for (const name in e.all) e.all[name].visible = name === which
      })
    },
    paint(newColor) {
      color = newColor
      for (const e of eyes) for (const name in e.colored) if (e.colored[name].material.map) paintLook(e, name)
    },
  }
}
