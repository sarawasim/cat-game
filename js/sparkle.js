// A quick twinkle around the cat's face, with a small bright chime. Used when a meal is finished.

// ---------- Easy things to change ----------
const SPARKLES = 18
const SECONDS = 1.3
const VOLUME = 0.05                 // 0 is silent
const NOTES = [784, 988, 1175, 1568]   // a little run upwards
const COLORS = ['#ffffff', '#ffe48a', '#ffd0da', '#ffc93c']

const random = (a, b) => a + Math.random() * (b - a)

let audio = null
function chime() {
  const Audio = window.AudioContext || window.webkitAudioContext
  if (!VOLUME || !Audio) return
  audio ||= new Audio()
  audio.resume()
  NOTES.forEach((pitch, i) => {
    const at = audio.currentTime + 0.02 + i * 0.085, length = i === NOTES.length - 1 ? 0.9 : 0.45
    const note = audio.createOscillator(), volume = audio.createGain()
    note.type = 'sine'
    note.frequency.value = pitch
    volume.gain.setValueAtTime(0, at)
    volume.gain.linearRampToValueAtTime(VOLUME, at + 0.01)
    volume.gain.exponentialRampToValueAtTime(0.0001, at + length)
    note.connect(volume).connect(audio.destination)
    note.start(at)
    note.stop(at + length + 0.05)
  })
}

// A soft four-pointed star
function star(g, x, y, r, turn) {
  g.beginPath()
  for (let i = 0; i < 4; i++) {
    const a = turn + (i * Math.PI) / 2, b = a + Math.PI / 2
    if (!i) g.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r)
    g.quadraticCurveTo(x, y, x + Math.cos(b) * r, y + Math.sin(b) * r)
  }
  g.fill()
}

export function sparkle({ cat, camera }) {
  chime()
  const sky = document.createElement('canvas'), g = sky.getContext('2d')
  sky.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:12;pointer-events:none'
  document.body.append(sky)

  const place = (height) => {
    const p = cat.root.position.clone()
    p.y += height * cat.size
    p.project(camera)
    return [((p.x + 1) / 2) * innerWidth, ((1 - p.y) / 2) * innerHeight]
  }
  const stars = Array.from({ length: SPARKLES }, (_, i) => ({
    angle: (i / SPARKLES) * Math.PI * 2 + random(-0.2, 0.2), far: random(0.6, 1.25), size: random(0.1, 0.3),
    wait: random(0, 0.45), life: random(0.45, 0.8), turn: random(-0.3, 0.3), color: COLORS[i % COLORS.length],
  }))

  let last = performance.now(), time = 0
  requestAnimationFrame(function frame(now) {
    time += Math.min(0.1, Math.max(0, now - last) / 1000)
    last = now
    if (time > SECONDS) { sky.remove(); return }
    const scale = Math.min(devicePixelRatio || 1, 2)
    sky.width = innerWidth * scale
    sky.height = innerHeight * scale
    g.scale(scale, scale)
    const [x, y] = place(0.2), reach = Math.max(40, y - place(0.4)[1])     // sized to the cat on the screen
    for (const s of stars) {
      const t = (time - s.wait) / s.life
      if (t <= 0 || t >= 1) continue
      const pop = Math.sin(t * Math.PI), far = reach * s.far * (0.75 + 0.35 * t)
      g.globalAlpha = Math.min(1, pop * 1.6)
      g.fillStyle = s.color
      g.shadowColor = '#ffd76a'
      g.shadowBlur = reach * 0.12
      star(g, x + Math.cos(s.angle) * far * 1.1, y + Math.sin(s.angle) * far * 0.85 - reach * 0.18 * t, reach * s.size * pop, s.turn + t * 0.8)
    }
    requestAnimationFrame(frame)
  })
}
