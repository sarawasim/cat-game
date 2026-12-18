// Pouring sounds: recordings if they're there (see clips.js), or soft made-up ones.
import { playClip } from './clips.js'

// ---------- Easy things to change ----------
const VOLUME = 0.05                 // 0 is silent

let audio = null

// Starts `delay` seconds from now and lasts `seconds`. Returns something with stop().
export function pourSound(kind, delay, seconds) {
  const recorded = playClip(kind === 'milk' ? 'waterPour' : 'foodPour', { loop: true, delay, seconds })
  if (recorded) return recorded
  const Audio = window.AudioContext || window.webkitAudioContext
  if (!VOLUME || !Audio) return { stop() {} }
  audio ||= new Audio()
  audio.resume()
  const start = audio.currentTime + delay, out = audio.createGain()
  out.connect(audio.destination)
  const sources = []

  // A short burst of soft noise
  const noise = (length) => {
    const b = audio.createBuffer(1, Math.ceil(audio.sampleRate * length), audio.sampleRate)
    const d = b.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3
    return b
  }

  if (kind === 'milk') {
    // A gentle, wobbling trickle
    const src = audio.createBufferSource(), filter = audio.createBiquadFilter()
    const b = audio.createBuffer(1, audio.sampleRate * seconds, audio.sampleRate), d = b.getChannelData(0)
    let smooth = 0
    for (let i = 0; i < d.length; i++) { smooth += (Math.random() * 2 - 1 - smooth) * 0.2; d[i] = smooth }
    src.buffer = b
    filter.type = 'bandpass'
    filter.Q.value = 1.4
    filter.frequency.value = 700
    for (let t = 0; t < seconds; t += 0.12) filter.frequency.setValueAtTime(550 + Math.random() * 500, start + t)
    out.gain.setValueAtTime(0, start)
    out.gain.linearRampToValueAtTime(VOLUME * 1.6, start + 0.15)
    out.gain.setValueAtTime(VOLUME * 1.6, start + seconds - 0.3)
    out.gain.linearRampToValueAtTime(0, start + seconds)
    src.connect(filter).connect(out)
    src.start(start)
    sources.push(src)
  } else {
    // Lots of tiny taps, like kibble landing
    const tap = noise(0.03)
    out.gain.value = VOLUME
    for (let t = 0; t < seconds; t += 0.035 + Math.random() * 0.05) {
      const src = audio.createBufferSource(), filter = audio.createBiquadFilter(), v = audio.createGain()
      src.buffer = tap
      filter.type = 'bandpass'
      filter.frequency.value = 2200 + Math.random() * 2500
      filter.Q.value = 2
      v.gain.value = 0.4 + Math.random() * 0.6
      src.connect(filter).connect(v).connect(out)
      src.start(start + t)
      sources.push(src)
    }
  }
  return { stop() { out.gain.cancelScheduledValues(audio.currentTime); out.gain.setValueAtTime(0, audio.currentTime) } }
}
