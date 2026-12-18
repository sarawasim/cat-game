// Purrs and meows. The meow is a recording if it's there (see clips.js), or made in code.

import { MEOW_VOLUME, PURR_VOLUME } from './config.js'
import { clipReady, loadClips, playClip } from './clips.js'

let ctx = null
let purrVolume = null

// Browsers only allow sound after a tap, so call this from a button.
export function startSound() {
  const Audio = window.AudioContext || window.webkitAudioContext
  if (ctx || !Audio) return
  ctx = new Audio()
  ctx.resume()
  loadClips(ctx)

  const source = ctx.createBufferSource()
  source.buffer = purrBuffer()
  source.loop = true
  purrVolume = ctx.createGain()
  purrVolume.gain.value = 0
  source.connect(purrVolume).connect(ctx.destination)
  source.start()
}

// Soft noise that pulses 25 times a second and swells like breathing.
function purrBuffer() {
  const seconds = 2, rate = ctx.sampleRate
  const buffer = ctx.createBuffer(1, rate * seconds, rate)
  const out = buffer.getChannelData(0)
  let smooth = 0
  for (let i = 0; i < out.length; i++) {
    const t = i / rate
    smooth += (Math.random() * 2 - 1 - smooth) * 0.06
    const pulse = (0.5 + 0.5 * Math.sin(2 * Math.PI * 25 * t)) ** 2
    out[i] = smooth * pulse * (0.65 - 0.35 * Math.cos(2 * Math.PI * t / seconds)) * 2.2
  }
  return buffer
}

export function purr(on) {
  if (ctx) purrVolume.gain.setTargetAtTime(on ? PURR_VOLUME : 0, ctx.currentTime, 0.15)
}

// Short and high, like a kitten.
export function meow() {
  if (!ctx) return
  // The very first meow can come before her recording has loaded, so wait for it.
  clipReady('meow').then((ready) => {
    if (!ready || !playClip('meow', { rate: 0.95 + Math.random() * 0.15 })) madeUpMeow()     // a little different each time
  })
}

function madeUpMeow() {   // a little different each time
  const now = ctx.currentTime, pitch = 1.25 + Math.random() * 0.25
  const voice = ctx.createOscillator(), mouth = ctx.createBiquadFilter(), volume = ctx.createGain()
  voice.type = 'sawtooth'
  voice.frequency.setValueAtTime(520 * pitch, now)
  voice.frequency.linearRampToValueAtTime(760 * pitch, now + 0.12)
  voice.frequency.linearRampToValueAtTime(460 * pitch, now + 0.42)
  mouth.type = 'bandpass'
  mouth.Q.value = 3
  mouth.frequency.setValueAtTime(900, now)
  mouth.frequency.linearRampToValueAtTime(2300, now + 0.16)
  mouth.frequency.linearRampToValueAtTime(800, now + 0.42)
  volume.gain.setValueAtTime(0, now)
  volume.gain.linearRampToValueAtTime(MEOW_VOLUME, now + 0.06)
  volume.gain.linearRampToValueAtTime(0, now + 0.45)
  voice.connect(mouth).connect(volume).connect(ctx.destination)
  voice.start(now)
  voice.stop(now + 0.5)
}
