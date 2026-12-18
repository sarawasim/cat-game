// The camera button. It takes a picture of the game without the buttons, and shows it like an
// instant photo that can be saved. Works in the room and in AR. Photos never leave the device
// unless someone shares them.

// ---------- Easy things to change ----------
const FRAME = true                  // false saves the plain picture, without the white border
const SHUTTER_VOLUME = 0.12         // 0 is silent
const FONT = '"Chalkboard SE", "Marker Felt", "Comic Sans MS", ui-rounded, cursive'

const STYLE = `
.shutter { position:fixed; z-index:10; right:max(20px, env(safe-area-inset-right)); bottom:max(26px, env(safe-area-inset-bottom));
  width:80px; height:80px; padding:0; border-radius:50%; display:grid; place-items:center; background:var(--glass, rgba(255,247,236,.28)); -webkit-backdrop-filter:blur(14px) saturate(1.4); backdrop-filter:blur(14px) saturate(1.4); box-shadow:inset 0 0 0 1.5px rgba(255,255,255,.55);
  touch-action:manipulation; transition:transform .12s; }
.shutter:active { transform:scale(.88); }
.shutter span { width:62px; height:62px; border-radius:50%; display:grid; place-items:center; background:var(--accent, #86607f); color:#fff; }
.shutter svg { width:34px; height:34px; fill:none; stroke:currentColor; stroke-width:2.2; stroke-linejoin:round; }
@media (max-width:640px) { .shutter { right:16px; bottom:calc(max(20px, env(safe-area-inset-bottom)) + 100px); width:70px; height:70px; } .shutter span { width:54px; height:54px; } }
.flash { position:fixed; inset:0; z-index:29; background:#fff; pointer-events:none; animation:flash .45s ease-out forwards; }
@keyframes flash { to { opacity:0; } }
.photo { position:fixed; inset:0; z-index:30; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:24px;
  padding:20px; background:rgba(59,42,74,.62); touch-action:none; }
.photo img { display:block; max-width:min(86vw, 900px); max-height:68vh; max-height:68dvh; border-radius:6px; box-shadow:0 18px 50px rgba(30,15,40,.45);
  animation:develop .6s cubic-bezier(.3, 1.5, .5, 1); transform:rotate(-2deg); -webkit-touch-callout:default; }
@keyframes develop { from { transform:translateY(60px) rotate(8deg) scale(.6); opacity:0; } }
.photo div { display:flex; gap:14px; flex-wrap:wrap; justify-content:center; }
.photo button { min-width:150px; padding:16px 26px; border-radius:22px; font-size:20px; font-weight:800; background:var(--cream, #fff7ec); color:var(--ink, #3b2a4a); }
.photo button:first-child { background:var(--accent, #86607f); color:#fff; }
.photo p { margin:0; color:#fff; font-weight:700; font-size:17px; text-align:center; }`

let audio = null
function shutterSound() {
  const Audio = window.AudioContext || window.webkitAudioContext
  if (!SHUTTER_VOLUME || !Audio) return
  audio ||= new Audio()
  audio.resume()
  // Two soft clicks: open, close
  for (const [delay, pitch] of [[0, 2600], [0.09, 1800]]) {
    const at = audio.currentTime + delay, length = Math.floor(audio.sampleRate * 0.045)
    const buffer = audio.createBuffer(1, length, audio.sampleRate), data = buffer.getChannelData(0)
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 4
    const source = audio.createBufferSource(), tone = audio.createBiquadFilter(), volume = audio.createGain()
    source.buffer = buffer
    tone.type = 'bandpass'
    tone.frequency.value = pitch
    volume.gain.value = SHUTTER_VOLUME * 4
    source.connect(tone).connect(volume).connect(audio.destination)
    source.start(at)
  }
}

// Copies what is on the screen right now, hearts and sparkles included.
function copyScreen(view) {
  const c = document.createElement('canvas')
  c.width = view.width
  c.height = view.height
  const g = c.getContext('2d')
  g.drawImage(view, 0, 0)
  for (const extra of document.querySelectorAll('body > canvas')) {
    if (extra !== view && extra.width) g.drawImage(extra, 0, 0, c.width, c.height)
  }
  return c
}

// An instant-photo border with the cat's name and the date
function addFrame(picture, name) {
  const unit = Math.min(picture.width, picture.height), edge = Math.round(unit * 0.05), bottom = Math.round(unit * 0.17)
  const c = document.createElement('canvas')
  c.width = picture.width + edge * 2
  c.height = picture.height + edge + bottom
  const g = c.getContext('2d')
  g.fillStyle = '#fffdf8'
  g.fillRect(0, 0, c.width, c.height)
  g.drawImage(picture, edge, edge)
  const middle = edge + picture.height + bottom / 2
  g.textBaseline = 'middle'
  g.fillStyle = '#3b2a4a'
  g.font = `700 ${Math.round(unit * 0.075)}px ${FONT}`
  g.fillText(name, edge * 1.3, middle, c.width * 0.6)
  g.textAlign = 'right'
  g.fillStyle = '#9b8a9f'
  g.font = `${Math.round(unit * 0.04)}px ${FONT}`
  g.fillText(new Date().toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }), c.width - edge * 1.3, middle, c.width * 0.32)
  return c
}

export function addCamera(game, getName) {
  const style = document.createElement('style')
  style.textContent = STYLE
  document.head.append(style)

  const shutter = document.createElement('button')
  shutter.className = 'shutter'
  shutter.hidden = true
  shutter.setAttribute('aria-label', 'Take a picture')
  shutter.innerHTML = '<span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h3.200l1.600-2.500h6.400L16.800 8H20a1.500 1.500 0 011.500 1.500v8A1.500 1.500 0 0120 19H4a1.500 1.500 0 01-1.500-1.500v-8A1.500 1.500 0 014 8z"/><circle cx="12" cy="13" r="3.400"/></svg></span>'
  document.body.append(shutter)

  // The picture has to be copied right after a frame is drawn, because the browser wipes the
  // 3D canvas once it is on the screen. So join in with the game's own frame, and copy as it ends.
  let waiting = null
  const update = game.update.bind(game)
  game.update = (dt) => {
    update(dt)
    shutter.hidden = !game.placed
    if (!waiting) return
    const done = waiting
    waiting = null
    queueMicrotask(() => done(copyScreen(game.canvas)))
  }

  shutter.onclick = async () => {
    if (waiting || document.querySelector('.photo')) return
    shutterSound()
    const picture = await new Promise((resolve) => { waiting = resolve })
    const flash = document.createElement('div')
    flash.className = 'flash'
    flash.onanimationend = () => flash.remove()
    document.body.append(flash)
    const photo = FRAME ? addFrame(picture, getName()) : picture
    photo.toBlob((blob) => blob && show(blob, getName()), 'image/jpeg', 0.92)
  }
}

function show(blob, name) {
  const file = new File([blob], `${name.replace(/[^\p{L}\p{N} _-]/gu, '') || 'My cat'} ${new Date().toISOString().slice(0, 10)}.jpg`, { type: 'image/jpeg' })
  const url = URL.createObjectURL(blob)
  const page = document.createElement('div')
  page.className = 'photo'
  page.setAttribute('role', 'dialog')
  page.setAttribute('aria-label', 'Your picture')
  page.innerHTML = '<img alt=""><div><button>Save</button><button>Keep playing</button></div><p role="status" hidden></p>'
  const [save, close] = page.querySelectorAll('button'), note = page.querySelector('p')
  page.querySelector('img').src = url
  page.querySelector('img').alt = `A picture of ${name}`
  close.onclick = () => { page.remove(); URL.revokeObjectURL(url) }

  save.onclick = async () => {
    // Tablets and phones can only reach the photo library through the share menu.
    const touch = matchMedia('(pointer: coarse)').matches
    if (touch && navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file] }) } catch (e) {
        if (e.name === 'AbortError') return               // closed the menu without choosing
        note.textContent = 'Press and hold the picture to save it.'
        note.hidden = false
      }
      return
    }
    const link = document.createElement('a')
    link.href = url
    link.download = file.name
    link.click()
    note.textContent = 'Saved to your downloads.'
    note.hidden = false
  }
  document.body.append(page)
  close.focus({ preventScroll: true })
}
