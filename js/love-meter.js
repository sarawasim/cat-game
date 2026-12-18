// The heart bar. Petting fills it up, and when it is full there is a burst and a shower of hearts.
// Everything is drawn on top of the game, so it works in the room and in AR.
import { scatter } from './treasure.js'

// ---------- Easy things to change ----------
const PETS_TO_FILL = 25
const SECONDS_PER_PET = 0.32        // rubbing without stopping counts as one pet this often
const HIDE_AFTER = 2.5              // seconds without petting before the bar slips away
const BURST_HEARTS = 46             // hearts that fly out from the cat
const SHOWER_HEARTS = 90            // hearts that fall from the top
const CHIME_VOLUME = 0.05           // soft notes as it fills; 0 is silent
const COLORS = ['#ff5d7d', '#ff86a0', '#ffb3c4', '#ff7fae', '#ffd0da']
const SHOW_AFTER = 3                // pets in a row before the bar appears
const RESET_AFTER = 3               // seconds without petting before the bar empties
const COLLECT_AFTER = 1.6           // seconds after the shower starts that hearts to collect appear

// ---------- Drawing ----------

const HEART = 'M12 21s-7.6-4.9-9.7-9.3C.7 8.1 2.7 4.5 6.3 4.5c2.4 0 4.3 1.4 5.7 3.6 1.4-2.2 3.3-3.6 5.7-3.6 3.6 0 5.6 3.6 4 7.2C19.600 16.100 12 21 12 21z'

const STYLE = `
.love { position:fixed; left:50%; z-index:11; display:flex; align-items:center; width:min(330px, 74vw); height:30px; padding:5px;
  border-radius:20px; background:var(--glass, rgba(255,247,236,.28)); -webkit-backdrop-filter:blur(14px) saturate(1.4); backdrop-filter:blur(14px) saturate(1.4); box-shadow:inset 0 0 0 1.5px rgba(255,255,255,.55); pointer-events:none; opacity:0;
  transform:translate(-50%, -14px) scale(.7); transition:opacity .25s, transform .45s cubic-bezier(.3, 1.7, .5, 1); }
.love.on { opacity:1; transform:translate(-50%, 0) scale(1); }
.love.full { transform:translate(-50%, 0) scale(1.14); }
.love .track { flex:1; height:100%; margin-left:22px; border-radius:14px; background:#f7dbe0; overflow:hidden; }
.love .fill { height:100%; width:0; border-radius:14px; background:linear-gradient(#ff9db3, #ff5d7d); transition:width .7s linear; }
.love.full .fill { transition-duration:.2s; }
.love svg { position:absolute; left:-12px; width:50px; height:50px; overflow:visible; }
.love svg path { fill:#ff5d7d; stroke:var(--cream, #fff7ec); stroke-width:2.4; stroke-linejoin:round; paint-order:stroke; }
.love svg.beat { animation:love-beat .32s ease-out; }
@keyframes love-beat { 35% { transform:scale(1.3) rotate(-7deg); } }
.love-sky { position:fixed; inset:0; width:100%; height:100%; z-index:12; pointer-events:none; }`

function heartPictures() {
  const path = new Path2D(HEART)
  return COLORS.map((color) => {
    const c = document.createElement('canvas')
    c.width = c.height = 96
    const g = c.getContext('2d')
    g.scale(4, 4)
    g.fillStyle = color
    g.fill(path)
    g.fillStyle = 'rgba(255,255,255,.4)'
    g.beginPath()
    g.ellipse(6.6, 8.6, 2, 1.4, -0.6, 0, 7)
    g.fill()
    return c
  })
}

// ---------- Soft notes that climb as the bar fills ----------

let audio = null
function chime(step, delay = 0) {
  const Audio = window.AudioContext || window.webkitAudioContext
  if (!CHIME_VOLUME || !Audio) return
  audio ||= new Audio()
  audio.resume()
  const scale = [0, 2, 4, 7, 9], at = audio.currentTime + delay
  const note = audio.createOscillator(), volume = audio.createGain()
  note.type = 'sine'
  note.frequency.value = 392 * 2 ** ((scale[step % 5] + 12 * Math.floor(step / 5)) / 12)
  volume.gain.setValueAtTime(0, at)
  volume.gain.linearRampToValueAtTime(CHIME_VOLUME, at + 0.012)
  volume.gain.exponentialRampToValueAtTime(0.0001, at + 0.5)
  note.connect(volume).connect(audio.destination)
  note.start(at)
  note.stop(at + 0.55)
}

// ---------- The meter ----------

export function createLoveMeter({ cat, camera }) {
  const style = document.createElement('style')
  style.textContent = STYLE
  const bar = document.createElement('div')
  bar.className = 'love'
  bar.setAttribute('aria-hidden', 'true')
  bar.innerHTML = `<svg viewBox="0 0 24 24"><path d="${HEART}"/></svg><div class="track"><div class="fill"></div></div>`
  const sky = document.createElement('canvas')
  sky.className = 'love-sky'
  document.head.append(style)
  document.body.append(bar, sky)
  const icon = bar.querySelector('svg'), fill = bar.querySelector('.fill'), g = sky.getContext('2d')

  const pictures = heartPictures()
  let pets = 0, streak = 0, sincePet = 9, celebrating = 0, flying = []
  const random = (a, b) => a + Math.random() * (b - a)

  function heart(values) {
    flying.push({ picture: pictures[(Math.random() * pictures.length) | 0], age: 0, wait: 0, turn: random(-0.5, 0.5), spin: random(-2, 2), sway: random(0, 6.3), ...values })
  }

  // Where the cat's face is on the screen
  function catOnScreen() {
    const p = cat.root.position.clone()
    p.y += 0.24 * cat.size
    p.project(camera)
    return [(p.x + 1) / 2 * innerWidth, (1 - p.y) / 2 * innerHeight]
  }

  function celebrate() {
    celebrating = 1.1
    bar.classList.add('full')
    const [x, y] = catOnScreen(), unit = Math.min(innerWidth, innerHeight)
    for (let i = 0; i < BURST_HEARTS; i++) {
      const a = (i / BURST_HEARTS) * Math.PI * 2 + random(-0.1, 0.1), speed = unit * random(0.45, 1.15)
      heart({ x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed - unit * 0.35, size: unit * random(0.035, 0.085), life: random(1, 1.7), drag: 2.1, pull: unit * 0.9 })
    }
    for (let i = 0; i < SHOWER_HEARTS; i++) {
      heart({ x: random(0, innerWidth), y: -unit * 0.1, vx: 0, vy: innerHeight * random(0.28, 0.5), size: unit * random(0.03, 0.075), life: 6, wait: 0.35 + Math.random() * 2.6, drag: 0, pull: 0, floats: true })
    }
    for (let i = 0; i < 6; i++) chime(5 + i * 2, i * 0.075)
    setTimeout(() => scatter('heart', { cat, camera }), COLLECT_AFTER * 1000)
  }

  function draw(dt) {
    const scale = Math.min(devicePixelRatio || 1, 2), w = Math.round(innerWidth * scale), h = Math.round(innerHeight * scale)
    if (sky.width !== w || sky.height !== h) { sky.width = w; sky.height = h }
    g.setTransform(1, 0, 0, 1, 0, 0)
    g.clearRect(0, 0, w, h)
    flying = flying.filter((f) => {
      if (f.wait > 0) { f.wait -= dt; return true }
      f.age += dt
      f.vx -= f.vx * f.drag * dt
      f.vy += (f.pull - f.vy * f.drag) * dt
      f.x += (f.vx + (f.floats ? Math.sin(f.age * 2.2 + f.sway) * 38 : 0)) * dt
      f.y += f.vy * dt
      f.turn += (f.floats ? Math.cos(f.age * 2.2 + f.sway) * 0.7 : f.spin) * dt
      if (f.age > f.life || f.y > innerHeight + f.size) return false
      const grow = Math.min(1, f.age / 0.14), fade = Math.min(1, (f.life - f.age) / 0.45)
      g.globalAlpha = Math.max(0, fade)
      g.setTransform(scale, 0, 0, scale, f.x * scale, f.y * scale)
      g.rotate(f.turn)
      const s = f.size * grow * (1 + 0.25 * Math.sin(Math.PI * grow))
      g.drawImage(f.picture, -s / 2, -s / 2, s, s)
      return true
    })
    g.globalAlpha = 1
  }

  return {
    // Call whenever a finger rubs the cat
    pet() {
      if (celebrating > 0) return
      if (sincePet < SECONDS_PER_PET) return
      streak = sincePet > HIDE_AFTER ? 1 : streak + 1
      sincePet = 0
      pets++
      const hint = document.getElementById('hint')
      bar.style.top = `${(hint && !hint.hidden ? hint.getBoundingClientRect().bottom : 20) + 16}px`
      if (streak >= SHOW_AFTER || pets >= PETS_TO_FILL) bar.classList.add('on')
      fill.style.width = `${(Math.min(1, pets / PETS_TO_FILL)) * 100}%`
      icon.classList.remove('beat')
      void icon.getBoundingClientRect()         // lets the beat play again
      icon.classList.add('beat')
      if (pets >= PETS_TO_FILL) { pets = 0; celebrate() } else if (streak >= SHOW_AFTER) chime(Math.floor((pets / PETS_TO_FILL) * 10))
    },
    update(dt) {
      sincePet += dt
      if (pets && sincePet > RESET_AFTER) { pets = 0; fill.style.width = 0 }
      if (celebrating > 0) {
        celebrating -= dt
        if (celebrating <= 0) { bar.classList.remove('on', 'full'); setTimeout(() => { if (!pets) fill.style.width = 0 }, 300) }
      } else if (sincePet > HIDE_AFTER) bar.classList.remove('on')
      if (flying.length || sky.dataset.used) { draw(dt); sky.dataset.used = flying.length ? '1' : '' }
    },
    hide() { bar.classList.remove('on', 'full'); celebrating = 0 },
  }
}
