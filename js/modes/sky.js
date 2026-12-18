// The view out of the window: the sky for the real time of day and weather (see weather.js),
// with the moon in tonight's phase, twinkling stars and shooting stars on clear nights,
// and a grey sky with rain, snow, fog or a thunderstorm.
import * as THREE from 'three'
import { flat, mesh } from '../shapes.js'

// ---------- Easy things to change ----------
// The sky's colours, from the top down to the rooftops
const SKY = {
  night: ['#20224f', '#51437f', '#a8648d', '#e79a83'],
  day: ['#5fa8e6', '#8cc6f0', '#c4e4f6', '#eaf4f6'],
  sunset: ['#4b4f9e', '#a36aa8', '#f6907c', '#ffc98a'],      // sunrise and sunset
  greyDay: ['#8796ab', '#a3afbf', '#c0c8d2', '#d6dade'],     // rainy or cloudy
  greyNight: ['#2a2940', '#3f3a56', '#5d4c66', '#7a5f6e'],
}
const STARS = 46
const SHOOTING_STARS = [6, 16]       // on clear nights, a shooting star every 6 to 16 seconds
const THUNDER_VOLUME = 0.12          // a soft, faraway rumble after each lightning flash; 0 is silent

const W = 1024, H = 716
const mixColor = (a, b, t) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), Math.min(1, Math.max(0, t))).getHexString()
const mixAll = (a, b, t) => a.map((c, i) => mixColor(c, b[i], t))

function dice(seed) {
  return () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }
}

function canvasTexture(w, h) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return { g: c.getContext('2d'), t }
}

// ---------- Thunder: a low, soft rumble made in code ----------
let audio = null
function thunder() {
  const Audio = window.AudioContext || window.webkitAudioContext
  if (!THUNDER_VOLUME || !Audio) return
  audio ||= new Audio()
  audio.resume()
  const seconds = 2.6, at = audio.currentTime + 0.5 + Math.random() * 0.8          // thunder comes a moment after the flash
  const sound = audio.createBuffer(1, audio.sampleRate * seconds, audio.sampleRate), d = sound.getChannelData(0)
  let low = 0
  for (let i = 0; i < d.length; i++) {
    low += (Math.random() * 2 - 1 - low) * 0.02                                     // deep and muffled
    const t = i / d.length
    d[i] = low * 6 * Math.min(1, t * 12) * (1 - t) ** 2 * (0.7 + 0.3 * Math.sin(t * 40))
  }
  const source = audio.createBufferSource(), filter = audio.createBiquadFilter(), volume = audio.createGain()
  source.buffer = sound
  filter.type = 'lowpass'
  filter.frequency.value = 260
  volume.gain.value = THUNDER_VOLUME
  source.connect(filter).connect(volume).connect(audio.destination)
  source.start(at)
}

// ---------- The moon, in its phase ----------
// phase: 0 new, 0.25 first quarter, 0.5 full, 0.75 last quarter
function moon(g, x, y, r, phase, alpha) {
  g.globalAlpha = alpha
  const halo = g.createRadialGradient(x, y, r * 0.6, x, y, r * 3.6)
  halo.addColorStop(0, `rgba(255,236,200,${0.5 * (1 - Math.abs(phase - 0.5) * 1.2)})`)
  halo.addColorStop(1, 'rgba(255,236,200,0)')
  g.fillStyle = halo
  g.fillRect(x - r * 4, y - r * 4, r * 8, r * 8)
  // The lit part only: a full moon with the shadow cut out of it
  const size = Math.ceil(r * 2 + 4), lit = document.createElement('canvas')
  lit.width = lit.height = size
  const m = lit.getContext('2d'), c = size / 2
  m.fillStyle = '#fff0cf'
  m.beginPath()
  m.arc(c, c, r, 0, Math.PI * 2)
  m.fill()
  const k = Math.cos(phase * Math.PI * 2), waxing = phase < 0.5
  m.globalCompositeOperation = 'destination-out'
  m.beginPath()
  if (waxing) {
    m.arc(c, c, r + 1, Math.PI / 2, Math.PI * 1.5)
    m.ellipse(c, c, Math.max(0.5, Math.abs(k) * r), r + 1, 0, Math.PI * 1.5, Math.PI / 2, k < 0)
  } else {
    m.arc(c, c, r + 1, Math.PI * 1.5, Math.PI / 2)
    m.ellipse(c, c, Math.max(0.5, Math.abs(k) * r), r + 1, 0, Math.PI / 2, Math.PI * 1.5, k < 0)
  }
  m.fill()
  g.drawImage(lit, x - c, y - c)
  g.globalAlpha = 1
}

// ---------- The faraway view: sky, sun or moon, hills and rooftops ----------
function paintView(g, { light, glow, sun, kind, moon: phase }) {
  const grey = kind === 'clear' ? 0 : 0.9          // rain, snow, fog, storms and cloudy days: a grey sky, darker at night
  let colors = mixAll(SKY.night, SKY.day, light)
  colors = mixAll(colors, SKY.sunset, glow * 0.85 * (1 - grey))
  colors = mixAll(colors, mixAll(SKY.greyNight, SKY.greyDay, light), grey)
  const sky = g.createLinearGradient(0, 0, 0, H)
  colors.forEach((c, i) => sky.addColorStop([0, 0.45, 0.75, 1][i], c))
  g.fillStyle = sky
  g.fillRect(0, 0, W, H)

  // The sun, low and orange at sunrise and sunset, hidden on grey days
  const sunShows = kind === 'clear' ? light : 0
  if (sunShows > 0.02) {
    const x = 760, y = 470 - sun * 210, color = mixColor('#fff7dc', '#ffc27a', glow)
    const halo = g.createRadialGradient(x, y, 20, x, y, 220)
    halo.addColorStop(0, color + 'cc')
    halo.addColorStop(1, color + '00')
    g.globalAlpha = sunShows
    g.fillStyle = halo
    g.fillRect(x - 230, y - 230, 460, 460)
    g.fillStyle = color
    g.beginPath()
    g.arc(x, y, 46, 0, Math.PI * 2)
    g.fill()
    g.globalAlpha = 1
  }
  // The moon at night, unless it's a grey night
  const moonShows = kind === 'clear' ? 1 - light : 0
  if (moonShows > 0.02 && phase > 0.03 && phase < 0.97) moon(g, 740, 235, 48, phase, moonShows)

  // Hills, then rows of rooftops with windows that light up when it gets dark
  const roll = dice(42)
  for (let i = 0; i < 280; i++) roll()                       // the same rooftops as before
  g.fillStyle = mixColor(mixColor('#6b4c80', '#8e9fc2', light), '#9b6a90', glow * 0.5)
  g.beginPath()
  g.moveTo(0, 480)
  for (const [x, y] of [[130, 380], [240, 440], [390, 340], [540, 450], [700, 370], [860, 450], [1024, 390], [1024, 716], [0, 716]]) g.lineTo(x, y)
  g.fill()
  const dark = 1 - light
  for (const [night, day, base, lit] of [['#4c3a6c', '#7a86a8', 470, 0.3], ['#2f2850', '#5c6888', 560, 0.45]]) {
    for (let x = -20; x < W;) {
      const w = 70 + roll() * 80, top = base + roll() * 90
      g.fillStyle = mixColor(night, day, light)
      g.fillRect(x, top, w + 1, H)
      if (roll() > 0.5) {
        g.beginPath()
        g.moveTo(x - 5, top + 1)
        g.lineTo(x + w / 2, top - 34)
        g.lineTo(x + w + 5, top + 1)
        g.fill()
      }
      for (let wy = top + 18; wy < 700; wy += 32) for (let wx = x + 12; wx < x + w - 16; wx += 25) {
        if (roll() > lit) continue
        const warm = roll() > 0.3
        g.fillStyle = warm ? '#ffd27d' : '#ff9f76'
        g.globalAlpha = 0.12 + dark * 0.88
        g.fillRect(wx, wy, 11, 15)
        g.globalAlpha = 1
      }
      x += w
    }
  }
}

// ---------- Layers in front of the view ----------

function fallingTexture(count, seed, snow) {
  const { g, t } = canvasTexture(512, 512), roll = dice(seed)
  g.lineCap = 'round'
  for (let i = 0; i < count; i++) {
    const x = roll() * 512, y = roll() * 512
    for (const wrap of [0, -512]) {
      if (snow) {
        g.fillStyle = `rgba(255,255,255,${0.55 + roll() * 0.4})`
        g.beginPath()
        g.arc(x, y + wrap, 2 + roll() * 3.5, 0, Math.PI * 2)
        g.fill()
      } else {
        const length = 14 + roll() * 34
        g.strokeStyle = `rgba(214,226,255,${0.2 + roll() * 0.4})`
        g.lineWidth = 1 + roll() * 1.2
        g.beginPath()
        g.moveTo(x, y + wrap)
        g.lineTo(x - length * 0.1, y + wrap + length)
        g.stroke()
      }
    }
  }
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  return t
}

// A cute four-pointed sparkle, or a soft round dot
function starPicture(sparkle) {
  const { g, t } = canvasTexture(64, 64)
  const soft = g.createRadialGradient(32, 32, 0, 32, 32, 32)
  soft.addColorStop(0, 'rgba(255,250,232,1)')
  soft.addColorStop(sparkle ? 0.12 : 0.25, 'rgba(255,246,220,.9)')
  soft.addColorStop(1, 'rgba(255,240,210,0)')
  g.fillStyle = soft
  if (sparkle) {
    g.beginPath()
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2, b = a + Math.PI / 2
      if (!i) g.moveTo(32 + Math.cos(a) * 32, 32 + Math.sin(a) * 32)
      g.quadraticCurveTo(32, 32, 32 + Math.cos(b) * 32, 32 + Math.sin(b) * 32)
    }
    g.fill()
  } else g.fillRect(0, 0, 64, 64)
  return t
}

// ---------- Everything together ----------

export function createSky(width, height) {
  const group = new THREE.Group()
  const view = canvasTexture(W, H)
  group.add(mesh(new THREE.PlaneGeometry(width * 1.7, height * 1.7), flat('#fff', { map: view.t, fog: false }), [0, 0.02, -0.5]))

  // Twinkling stars, in front of the faraway sky
  const roll = dice(9), pictures = [starPicture(true), starPicture(false)]
  const stars = Array.from({ length: STARS }, (_, i) => {
    const sparkle = i < 11
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: pictures[sparkle ? 0 : 1], transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }))
    s.position.set((roll() - 0.5) * width * 1.5, 0.02 + roll() * height * 0.5, -0.46)
    s.userData = { size: sparkle ? 0.03 + roll() * 0.02 : 0.009 + roll() * 0.008, speed: 0.8 + roll() * 2.2, phase: roll() * 6.3, sparkle }
    group.add(s)
    return s
  })

  const layer = (map, z, scale = 1) => {
    const m = mesh(new THREE.PlaneGeometry(width * 1.45 * scale, height * 1.45 * scale), flat('#fff', { map, transparent: true, depthWrite: false, fog: false }), [0, 0, z])
    group.add(m)
    return m
  }
  const rain = [[110, 3, 1.1, 1.5, -0.3], [60, 11, 0.8, 2.1, -0.08]].map(([count, seed, zoom, speed, z]) => {
    const map = fallingTexture(count, seed, false)
    map.repeat.set(width / zoom, height / zoom)
    return { m: layer(map, z), map, speed }
  })
  const snow = [[70, 5, 1.0, 0.16, -0.3], [40, 13, 0.7, 0.24, -0.08]].map(([count, seed, zoom, speed, z]) => {
    const map = fallingTexture(count, seed, true)
    map.repeat.set(width / zoom, height / zoom)
    return { m: layer(map, z), map, speed }
  })
  // Fog: a soft haze that thickens lower down, and wisps of mist drifting slowly by
  const fogPicture = canvasTexture(4, 256)
  const haze = fogPicture.g.createLinearGradient(0, 0, 0, 256)
  haze.addColorStop(0, 'rgba(232,228,238,.25)')
  haze.addColorStop(0.6, 'rgba(232,228,238,.5)')
  haze.addColorStop(1, 'rgba(232,228,238,.72)')
  fogPicture.g.fillStyle = haze
  fogPicture.g.fillRect(0, 0, 4, 256)
  const fog = layer(fogPicture.t, -0.2)
  const wisps = canvasTexture(1024, 512), drift = dice(21)
  for (let i = 0; i < 14; i++) {
    const y = 120 + drift() * 360, x = drift() * 1024, w = 260 + drift() * 380, h = 26 + drift() * 40
    for (const wrap of [-1024, 0, 1024]) {
      const wisp = wisps.g.createRadialGradient(x + wrap, y, 0, x + wrap, y, w / 2)
      wisp.addColorStop(0, 'rgba(245,242,250,.55)')
      wisp.addColorStop(1, 'rgba(245,242,250,0)')
      wisps.g.fillStyle = wisp
      wisps.g.save()
      wisps.g.translate(x + wrap, y)
      wisps.g.scale(1, h / w)
      wisps.g.translate(-(x + wrap), -y)
      wisps.g.beginPath()
      wisps.g.arc(x + wrap, y, w / 2, 0, Math.PI * 2)
      wisps.g.fill()
      wisps.g.restore()
    }
  }
  wisps.t.wrapS = THREE.RepeatWrapping
  const mist = layer(wisps.t, -0.15)
  const flash = mesh(new THREE.PlaneGeometry(width * 1.7, height * 1.7), flat('#fff', { transparent: true, opacity: 0, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }), [0, 0, -0.44])
  group.add(flash)

  // A shooting star: a bright streak with a fading tail
  const streak = canvasTexture(256, 16)
  const tail = streak.g.createLinearGradient(0, 0, 256, 0)
  tail.addColorStop(0, 'rgba(255,245,220,0)')
  tail.addColorStop(0.85, 'rgba(255,245,220,.7)')
  tail.addColorStop(1, 'rgba(255,255,255,1)')
  streak.g.fillStyle = tail
  streak.g.beginPath()
  streak.g.moveTo(0, 8); streak.g.lineTo(250, 5); streak.g.arc(250, 8, 3, -Math.PI / 2, Math.PI / 2); streak.g.lineTo(0, 8)
  streak.g.fill()
  const shooter = mesh(new THREE.PlaneGeometry(0.36, 0.024), flat('#fff', { map: streak.t, transparent: true, opacity: 0, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }), [0, 0, -0.45])
  group.add(shooter)
  let shooting = -1, nextShooter = 4
  const from = new THREE.Vector2(), way = new THREE.Vector2()

  let looks = null, painted = '', time = 0, nextFlash = 3, flashing = 0

  return {
    object: group,
    // Call with the sky from weather.js. Cheap to call often: it only repaints when something changes.
    set(sky) {
      looks = sky
      const key = [sky.light, sky.glow, sky.sun, sky.clouds, sky.moon].map((v) => Math.round(v * 50)).join() + sky.kind
      if (key === painted) return
      painted = key
      paintView(view.g, sky)
      view.t.needsUpdate = true
    },
    update(dt) {
      if (!looks) return
      time += dt
      const { light, kind } = looks
      const wet = kind === 'rain' || kind === 'storm'
      // Stars come out on clear nights
      const starry = kind === 'clear' ? 1 - light : 0
      for (const s of stars) {
        const { size, speed, phase, sparkle } = s.userData
        const twinkle = 0.55 + 0.45 * Math.sin(time * speed + phase)
        s.material.opacity = starry * twinkle
        s.scale.setScalar(size * (sparkle ? 0.75 + 0.35 * twinkle : 1))
        s.material.rotation = sparkle ? Math.sin(time * 0.3 + phase) * 0.3 : 0
      }
      // Now and then on a clear night, a shooting star across the sky
      nextShooter -= dt
      if (shooting < 0 && nextShooter < 0 && starry > 0.5) {
        nextShooter = SHOOTING_STARS[0] + Math.random() * (SHOOTING_STARS[1] - SHOOTING_STARS[0])
        shooting = 0
        from.set((Math.random() - 0.2) * width * 0.9, height * (0.2 + Math.random() * 0.3))
        way.set(-(0.7 + Math.random() * 0.5), -(0.25 + Math.random() * 0.25)).normalize()
        shooter.rotation.z = Math.atan2(way.y, way.x) + Math.PI
      }
      if (shooting >= 0) {
        shooting += dt / 0.9
        const t = Math.min(1, shooting)
        shooter.position.set(from.x + way.x * t * width * 0.6, from.y + way.y * t * width * 0.6, -0.45)
        shooter.material.opacity = Math.sin(t * Math.PI) * starry
        if (shooting >= 1) { shooting = -1; shooter.material.opacity = 0 }
      }
      for (const r of rain) { r.m.visible = wet; r.map.offset.y = (r.map.offset.y + r.speed * (kind === 'storm' ? 1.5 : 1) * dt) % 1 }
      for (const s of snow) {
        s.m.visible = kind === 'snow'
        s.map.offset.y = (s.map.offset.y + s.speed * dt) % 1
        s.map.offset.x = Math.sin(time * 0.6 + s.speed * 9) * 0.03
      }
      fog.visible = mist.visible = kind === 'fog'
      mist.material.map.offset.x = (mist.material.map.offset.x + 0.006 * dt) % 1
      // Lightning now and then in a thunderstorm: two quick flashes
      nextFlash -= dt
      if (kind === 'storm' && nextFlash < 0) { nextFlash = 6 + Math.random() * 8; flashing = 0.45; thunder() }
      flashing = Math.max(0, flashing - dt)
      flash.material.opacity = flashing > 0 ? (flashing > 0.3 || (flashing > 0.08 && flashing < 0.18) ? 0.75 : 0) : 0
    },
  }
}
