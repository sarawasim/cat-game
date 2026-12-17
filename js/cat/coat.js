// Paints the fur: stripes, patches, pale muzzle and pink cheeks.
// On these canvases the middle of the cat's front is at x = 256 and its back is at x = 768.
import * as THREE from 'three'

const W = 1024, H = 512, FRONT = 256, BACK = 768

function canvasTexture(draw) {
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  draw(c.getContext('2d'))
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}

function oval(g, color, x, y, rx, ry, angle = 0) {
  g.fillStyle = color
  g.beginPath()
  g.ellipse(x, y, rx, ry, angle, 0, Math.PI * 2)
  g.fill()
}

// A soft spot that works in every browser, including Safari.
function glow(g, color, x, y, rx, ry, core = 0.78) {
  g.save()
  g.translate(x, y)
  g.scale(rx, ry)
  const fade = g.createRadialGradient(0, 0, 0, 0, 0, 1)
  fade.addColorStop(0, color)
  fade.addColorStop(core, color)
  fade.addColorStop(1, color + '00')
  g.fillStyle = fade
  g.fillRect(-1, -1, 2, 2)
  g.restore()
}

function stripe(g, color, points, width) {
  g.strokeStyle = color
  g.lineWidth = width
  g.lineCap = 'round'
  g.beginPath()
  g.moveTo(points[0], points[1])
  g.quadraticCurveTo(...points.slice(2))
  g.stroke()
}

// Deep space: clouds of colour with a scatter of tiny stars.
function galaxy(g, { fur, marks }) {
  const sky = g.createLinearGradient(0, 0, 0, H)
  sky.addColorStop(0, '#1f5c94')
  sky.addColorStop(0.55, fur)
  sky.addColorStop(1, '#4fb3c9')
  g.fillStyle = sky
  g.fillRect(0, 0, W, H)
  let seed = 23
  const roll = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }
  g.globalAlpha = 0.5
  for (const [x, y, rx, ry, color] of [[90, 190, 130, 90, marks], [430, 150, 120, 80, '#5fe0d0'], [640, 250, 150, 100, marks], [850, 140, 150, 90, '#5fe0d0'], [BACK, 330, 170, 80, marks]]) {
    glow(g, color, x, y, rx, ry, 0.1)
  }
  g.globalAlpha = 1
  for (let i = 0; i < 130; i++) {
    const x = roll() * W, y = 50 + roll() * 380, r = 1.6 + roll() * 2.6
    oval(g, ['#ffffff', '#ffe9b0', '#c9e8ff'][i % 3], x, y, r, r)
  }
  g.fillStyle = '#fff6d8'
  for (const [x, y, r] of [[80, 250, 17], [432, 215, 15], [560, 170, 20], [690, 300, 16], [800, 180, 22], [930, 260, 17], [980, 120, 14]]) {
    g.beginPath()
    g.moveTo(x, y - r)
    for (const [px, py] of [[r, 0], [0, r], [-r, 0], [0, -r]]) g.quadraticCurveTo(x, y, x + px, y + py)
    g.fill()
  }
}

export const headCoat = ({ fur, light, marks, pattern }) => canvasTexture((g) => {
  g.fillStyle = fur
  g.fillRect(0, 0, W, H)

  if (pattern === 'galaxy') galaxy(g, { fur, marks })
  if (pattern === 'calico') {
    oval(g, marks, FRONT + 105, 130, 92, 105, 0.3)
    oval(g, '#5a4a4a', FRONT - 150, 95, 75, 80, -0.3)
    oval(g, marks, BACK, 150, 120, 90)
  }
  if (pattern === 'tabby') {
    stripe(g, marks, [FRONT, 92, FRONT, 120, FRONT, 152], 17)
    for (const s of [-1, 1]) {
      stripe(g, marks, [FRONT + s * 42, 98, FRONT + s * 36, 122, FRONT + s * 30, 143], 15)
      stripe(g, marks, [FRONT + s * 205, 262, FRONT + s * 170, 262, FRONT + s * 148, 272], 14)
      stripe(g, marks, [FRONT + s * 205, 304, FRONT + s * 172, 306, FRONT + s * 152, 318], 14)
    }
    for (const y of [120, 170, 220]) stripe(g, marks, [BACK - 110, y, BACK, y + 26, BACK + 110, y], 16)
  }

  // Pale muzzle, with a thin blaze up the nose for the tuxedo cat
  glow(g, light, FRONT, 356, 92, 74)
  if (pattern === 'tuxedo') glow(g, light, FRONT, 250, 22, 125)

  // Rosy cheeks
  for (const s of [-1, 1]) glow(g, '#ff9a8f', FRONT + s * 138, 338, 32, 22, 0.25)
})

export const bodyCoat = ({ fur, light, marks, pattern }) => canvasTexture((g) => {
  g.fillStyle = fur
  g.fillRect(0, 0, W, H)
  if (pattern === 'galaxy') galaxy(g, { fur, marks })
  if (pattern === 'calico') {
    oval(g, marks, BACK + 70, 130, 130, 110)
    oval(g, '#5a4a4a', BACK - 190, 210, 95, 85)
  }
  if (pattern === 'tabby') {
    for (const s of [-1, 1]) for (const x of [150, 215, 280, 345]) {
      stripe(g, marks, [FRONT + s * x, 90, FRONT + s * (x + 12), 170, FRONT + s * x, 235], 18)
    }
  }
  // Pale chest and tummy
  glow(g, light, FRONT, 270, 98, 180)
  g.fillStyle = light
  g.fillRect(0, 440, W, 72)
})
