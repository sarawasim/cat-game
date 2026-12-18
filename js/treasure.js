// Treasure to collect. After the heart shower a few hearts land on the floor around her, and
// after a game a shower of stars leaves some behind. Tap one to collect it. The counts are kept on this device.
import { load, save } from './storage.js'

// ---------- Easy things to change ----------
const TO_COLLECT = 5                // how many land on the floor after a shower
const SPREAD = [0.16, 0.42]         // how far from her they land, in metres
const STAY_SECONDS = 9              // how long they wait to be tapped
const SHOWER_STARS = 50
const VOLUME = 0.07                 // the pop when you collect one; 0 is silent

const HEART = 'M12 21s-7.6-4.9-9.7-9.3C.7 8.1 2.7 4.5 6.3 4.5c2.4 0 4.3 1.4 5.7 3.6 1.4-2.2 3.3-3.6 5.7-3.6 3.6 0 5.6 3.6 4 7.2C19.600 16.100 12 21 12 21z'
const STAR = 'M12 2.2l3 6.2 6.8.9-5 4.7 1.3 6.8L12 17.6l-6.1 3.2 1.3-6.8-5-4.7 6.8-.9z'
const KINDS = {
  heart: { path: HEART, colors: ['#ff5d7d', '#ff86a0', '#ffb3c4', '#ff7fae'], saveAs: 'cat-hearts' },     // like the heart shower
  star: { path: STAR, colors: ['#ffd34d', '#ffc93c', '#ffe48a', '#ffb81f'], saveAs: 'cat-star-count' },
}
const GLOW = { heart: 'rgba(255, 160, 185, .85)', star: 'rgba(255, 236, 150, .95)'
}

const STYLE = `
.purse { position:fixed; z-index:10; left:max(14px, env(safe-area-inset-left)); top:50%; transform:translateY(-50%);
  display:flex; flex-direction:column; gap:10px; pointer-events:none; }
.purse div { display:flex; align-items:center; gap:6px; min-width:84px; padding:8px 14px 8px 8px; border-radius:26px;
  background:var(--glass, rgba(255,247,236,.28)); -webkit-backdrop-filter:blur(14px) saturate(1.4); backdrop-filter:blur(14px) saturate(1.4); box-shadow:inset 0 0 0 1.5px rgba(255,255,255,.55); font-weight:800; font-size:20px; color:var(--ink, #3a2a40); }
.purse div[hidden] { display:none; }
.purse svg { width:32px; height:32px; }
.purse .bump { animation:purse-bump .35s ease-out; }
@keyframes purse-bump { 40% { transform:scale(1.25); } }
.gem { position:fixed; z-index:9; width:56px; height:56px; margin:-52px 0 0 -28px; padding:0; border:0; background:none;
  cursor:pointer; touch-action:manipulation; }
.gem .fall { display:block; width:100%; height:100%; animation:gem-drop .8s cubic-bezier(.5, 0, .9, .6) both; }
.gem svg { position:relative; width:100%; height:100%; overflow:visible; animation:gem-bob 1.6s ease-in-out .8s infinite alternate; }
/* a soft glow behind it, and its shadow on the floor */
.gem .fall::before { content:''; position:absolute; inset:-55%; border-radius:50%; background:radial-gradient(closest-side, var(--glow) 0, transparent 100%);
  opacity:.9; animation:gem-glow 1.3s ease-in-out infinite alternate; }
.gem::after { content:''; position:absolute; left:18%; right:18%; bottom:-6px; height:9px; border-radius:50%; background:rgba(60,30,50,.22); filter:blur(2px); }
.gem.leaving { animation:gem-out .6s ease-in both; pointer-events:none; }
@keyframes gem-drop { 0% { transform:translateY(-55vh) rotate(-40deg); } 70% { transform:translateY(0) scale(1.15, .8); animation-timing-function:ease-out; }
  85% { transform:translateY(-16px) scale(.95, 1.08); animation-timing-function:ease-in; } 100% { transform:translateY(0); } }
@keyframes gem-out { to { transform:scale(0); opacity:0; } }
@keyframes gem-bob { from { transform:translateY(0) rotate(-6deg); } to { transform:translateY(-7px) rotate(6deg); } }
@keyframes gem-glow { from { transform:scale(.8); opacity:.6; } to { transform:scale(1.1); opacity:1; } }
.bit { position:fixed; z-index:13; width:10px; height:10px; margin:-5px 0 0 -5px; border-radius:50%; pointer-events:none; }
.star-sky { position:fixed; inset:0; width:100%; height:100%; z-index:12; pointer-events:none; }`

let ready = false
const counts = {}, pills = {}

// A heart or star in one of its colours, with a little shine, like the ones in the showers
function picture(kind, size, color = KINDS[kind].colors[0]) {
  const { path } = KINDS[kind]
  return `<svg viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true">
    <path d="${path}" fill="${color}"/>${kind === 'heart' ? '\n    <ellipse cx="8.2" cy="8.6" rx="2.1" ry="1.3" fill="#fff" opacity=".45" transform="rotate(-35 8.2 8.6)"/>' : ''}</svg>`
}
const anyColor = (kind) => KINDS[kind].colors[(Math.random() * KINDS[kind].colors.length) | 0]

// Sets up the counters on the left. Safe to call more than once.
export function setupTreasure() {
  if (ready) return
  ready = true
  const style = document.createElement('style')
  style.textContent = STYLE
  const purse = document.createElement('div')
  purse.className = 'purse'
  for (const kind of Object.keys(KINDS)) {
    counts[kind] = Number(load(KINDS[kind].saveAs, 0)) || 0
    const pill = document.createElement('div')
    pill.innerHTML = picture(kind, 32) + `<span>${counts[kind]}</span>`
    pill.hidden = !counts[kind]
    pill.setAttribute('aria-label', `${counts[kind]} ${kind}s`)
    purse.append(pill)
    pills[kind] = pill
  }
  document.head.append(style)
  document.body.append(purse)
}

// ---------- The pop ----------

let audio = null
function pop() {
  const Audio = window.AudioContext || window.webkitAudioContext
  if (!VOLUME || !Audio) return
  audio ||= new Audio()
  audio.resume()
  const at = audio.currentTime
  // A quick "bloop" that slides up, and then a tiny bright ting
  for (const [from, to, start, length, type] of [[420, 1250, 0, 0.13, 'sine'], [2093, 2093, 0.07, 0.3, 'triangle']]) {
    const note = audio.createOscillator(), volume = audio.createGain()
    note.type = type
    note.frequency.setValueAtTime(from, at + start)
    note.frequency.exponentialRampToValueAtTime(to, at + start + length * 0.6)
    volume.gain.setValueAtTime(0, at + start)
    volume.gain.linearRampToValueAtTime(VOLUME * (type === 'sine' ? 1 : 0.5), at + start + 0.01)
    volume.gain.exponentialRampToValueAtTime(0.0001, at + start + length)
    note.connect(volume).connect(audio.destination)
    note.start(at + start)
    note.stop(at + start + length + 0.05)
  }
}

function burst(x, y, colors) {
  for (let i = 0; i < 10; i++) {
    const bit = document.createElement('div'), a = (i / 10) * Math.PI * 2, far = 38 + Math.random() * 22
    bit.className = 'bit'
    bit.style.cssText = `left:${x}px; top:${y}px; background:${colors[i % 2]}`
    document.body.append(bit)
    bit.animate([{ transform: 'translate(0,0) scale(1)', opacity: 1 }, { transform: `translate(${Math.cos(a) * far}px,${Math.sin(a) * far}px) scale(0)`, opacity: 0 }],
      { duration: 450, easing: 'cubic-bezier(.2,.8,.4,1)' }).onfinish = () => bit.remove()
  }
}

function collect(kind, gem) {
  const box = gem.getBoundingClientRect(), x = box.left + box.width / 2, y = box.top + box.height / 2
  gem.remove()
  pop()
  burst(x, y, [gem.dataset.color, '#ffffff'])
  // A copy flies over to the counter
  const pill = pills[kind]
  pill.hidden = false
  const target = pill.querySelector('svg').getBoundingClientRect()
  const flyer = document.createElement('div')
  flyer.innerHTML = picture(kind, 64, gem.dataset.color)
  flyer.style.cssText = `position:fixed; z-index:13; left:${x - 32}px; top:${y - 32}px; pointer-events:none`
  document.body.append(flyer)
  const dx = target.left + target.width / 2 - x, dy = target.top + target.height / 2 - y
  flyer.animate([
    { transform: 'translate(0,0) scale(1.3)' },
    { transform: `translate(${dx * 0.4}px,${dy * 0.4 - 50}px) scale(1)`, offset: 0.45 },
    { transform: `translate(${dx}px,${dy}px) scale(.5)` },
  ], { duration: 650, easing: 'ease-in-out' }).onfinish = () => {
    flyer.remove()
    counts[kind]++
    save(KINDS[kind].saveAs, counts[kind])
    pill.querySelector('span').textContent = counts[kind]
    pill.setAttribute('aria-label', `${counts[kind]} ${kind}s`)
    pill.classList.remove('bump')
    void pill.offsetWidth
    pill.classList.add('bump')
  }
}

// ---------- Showers ----------

// Drops some treasure onto the floor around the kitten, a few at a time, to be tapped.
const lying = []          // { gem, spot, camera }: where each one is on the floor
export function scatter(kind, { cat, camera }, count = TO_COLLECT) {
  setupTreasure()
  const toYou = Math.atan2(camera.position.x - cat.root.position.x, camera.position.z - cat.root.position.z)
  for (let i = 0; i < count; i++) {
    setTimeout(() => {
      const gem = document.createElement('button')
      gem.className = 'gem'
      gem.setAttribute('aria-label', `Collect the ${kind}`)
      gem.dataset.color = anyColor(kind)
      gem.style.setProperty('--glow', GLOW[kind])
      gem.innerHTML = `<span class="fall">${picture(kind, 56, gem.dataset.color)}</span>`
      gem.querySelector('svg').style.animationDelay = `${0.8 - Math.random() * 1.6}s`
      // In front of her and to the sides, where you can see them, spread out
      const a = toYou + ((i + 0.5) / count - 0.5) * 3.4 + (Math.random() - 0.5) * 0.4
      const far = (SPREAD[0] + Math.random() * (SPREAD[1] - SPREAD[0])) * cat.size
      const spot = cat.root.position.clone()
      spot.x += Math.sin(a) * far
      spot.z += Math.cos(a) * far
      spot.y = 0
      gem.addEventListener('pointerdown', (e) => { e.stopPropagation(); collect(kind, gem) }, { once: true })
      document.body.append(gem)
      lying.push({ gem, spot, camera })
      follow()
      setTimeout(() => { if (gem.isConnected) { gem.classList.add('leaving'); setTimeout(() => gem.remove(), 650) } }, STAY_SECONDS * 1000)
    }, i * 170)
  }
}

// Keeps each one on its spot on the floor, even when the camera moves in AR
let following = false
function follow() {
  if (following) return
  following = true
  requestAnimationFrame(function frame() {
    for (let i = lying.length - 1; i >= 0; i--) {
      const { gem, spot, camera } = lying[i]
      if (!gem.isConnected) { lying.splice(i, 1); continue }
      const p = spot.clone().project(camera)
      gem.style.visibility = p.z < 1 ? '' : 'hidden'
      gem.style.left = `${((p.x + 1) / 2) * innerWidth}px`
      gem.style.top = `${((1 - p.y) / 2) * innerHeight}px`
    }
    if (lying.length) requestAnimationFrame(frame)
    else following = false
  })
}

// Stars fall from the top, and some of them stay behind to be collected.
export function starShower(where) {
  setupTreasure()
  const sky = document.createElement('canvas'), g = sky.getContext('2d')
  sky.className = 'star-sky'
  document.body.append(sky)
  const arts = KINDS.star.colors.map((color) => {
    const art = new Image()
    art.src = 'data:image/svg+xml,' + encodeURIComponent(picture('star', 96, color).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" '))
    return art
  })
  const unit = Math.min(innerWidth, innerHeight)
  const stars = Array.from({ length: SHOWER_STARS }, () => ({
    x: Math.random() * innerWidth, y: -unit * 0.1, fall: innerHeight * (0.3 + Math.random() * 0.25),
    art: arts[(Math.random() * arts.length) | 0], wait: Math.random() * 1.8, size: unit * (0.03 + Math.random() * 0.045), turn: Math.random() * 6, spin: (Math.random() - 0.5) * 3,
  }))
  let last = performance.now(), time = 0
  requestAnimationFrame(function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000)
    last = now
    time += dt
    const scale = Math.min(devicePixelRatio || 1, 2)
    sky.width = innerWidth * scale
    sky.height = innerHeight * scale
    let falling = 0
    for (const s of stars) {
      if (time < s.wait) { falling++; continue }
      s.y += s.fall * dt
      s.turn += s.spin * dt
      if (s.y > innerHeight + s.size) continue
      falling++
      g.setTransform(scale, 0, 0, scale, s.x * scale, s.y * scale)
      g.rotate(s.turn)
      if (s.art.complete) g.drawImage(s.art, -s.size / 2, -s.size / 2, s.size, s.size)
    }
    if (falling) requestAnimationFrame(frame)
    else sky.remove()
  })
  setTimeout(() => scatter('star', where), 900)
}
