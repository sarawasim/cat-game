// Sounds recorded, from the sounds folder. If one is missing or won't load,
// the game quietly uses its made-up sound instead (or no sound).

// ---------- Easy things to change ----------
// Set a sound to null to turn it off.
const CLIPS = {
  meow: 'sounds/meow.m4a',
  foodPour: 'sounds/foodPour.m4a',
  waterPour: 'sounds/waterPour.m4a',
  eatFood: 'sounds/eatFood.m4a',
  drinking: 'sounds/drinking.m4a',
  playing: 'sounds/playing.m4a',            // while chasing the laser
}
// 1 is as loud as the recording
const VOLUME = { meow: 1, foodPour: 2, waterPour: 4, eatFood: 1, drinking: 1, playing: 0.3 }

// Seconds of quiet before a looping sound plays again
const GAP = { eatFood: 0.6, drinking: 0, playing: 0, foodPour: 0, waterPour: 0 }

let ctx = null
const sounds = {}
const loading = {}

// Called once sound is allowed (after the first tap).
export function loadClips(audio) {
  ctx = audio
  for (const [name, file] of Object.entries(CLIPS)) {
    if (!file) continue
    loading[name] = fetch(file)
      .then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer() })
      .then((data) => new Promise((ok, fail) => ctx.decodeAudioData(data, ok, fail)))
      .then((buffer) => { sounds[name] = trimSilence(buffer); return true })
      .catch(() => { console.warn(`No ${file}, so using the made-up sound.`); return false })
  }
}

// Waits until a sound has loaded (at most 2 seconds). Gives true if it's there.
export function clipReady(name) {
  return Promise.race([loading[name] ?? false, new Promise((done) => setTimeout(done, 2000, false))])
}

// Plays a sound and returns something with stop(), or null if that sound isn't there.
//   loop: keep repeating until stop()      delay: wait this many seconds first
//   seconds: stop by itself after this long    rate: below 1 is lower, above 1 is higher
export function playClip(name, { loop = false, delay = 0, seconds = 0, rate = 1 } = {}) {
  const buffer = sounds[name]
  if (!ctx || !buffer) return null
  const source = ctx.createBufferSource(), volume = ctx.createGain()
  const start = ctx.currentTime + delay
  source.buffer = loop && GAP[name] ? withGap(buffer, GAP[name]) : buffer
  source.loop = loop
  source.playbackRate.value = rate
  volume.gain.setValueAtTime(0, start)
  volume.gain.linearRampToValueAtTime(VOLUME[name] ?? 1, start + 0.03)
  source.connect(volume).connect(ctx.destination)
  source.start(start)
  let stopped = false
  const stop = (at = ctx.currentTime) => {
    if (stopped) return
    stopped = true
    volume.gain.cancelScheduledValues(at)
    volume.gain.setTargetAtTime(0, at, 0.08)            // a quick fade, so it doesn't click
    source.stop(at + 0.4)
  }
  if (seconds) stop(start + seconds)
  return { stop: () => stop() }
}

// The sound followed by some quiet
function withGap(buffer, seconds) {
  const out = ctx.createBuffer(buffer.numberOfChannels, buffer.length + Math.floor(buffer.sampleRate * seconds), buffer.sampleRate)
  for (let c = 0; c < buffer.numberOfChannels; c++) out.copyToChannel(buffer.getChannelData(c), c)
  return out
}

// Recordings start and end with a bit of quiet. Cut it off so the sound starts straight away.
function trimSilence(buffer) {
  const d = buffer.getChannelData(0), rate = buffer.sampleRate
  let peak = 0
  for (const v of d) peak = Math.max(peak, Math.abs(v))
  const loud = (i) => Math.abs(d[i]) > peak * 0.05
  let start = 0, end = d.length - 1
  while (start < end && !loud(start)) start++
  while (end > start && !loud(end)) end--
  start = Math.max(0, start - Math.floor(rate * 0.02))
  end = Math.min(d.length, end + Math.floor(rate * 0.05))
  const out = ctx.createBuffer(buffer.numberOfChannels, end - start, rate)
  for (let c = 0; c < buffer.numberOfChannels; c++) out.copyToChannel(buffer.getChannelData(c).slice(start, end), c)
  return out
}
