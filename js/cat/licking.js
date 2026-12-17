// Every so often, a sitting cat lifts a paw and licks it clean.
// It is added on top of the normal animation, after everything else has been posed.
import { ball, group, matte } from '../shapes.js'
import { JAW_DROP } from './mouth.js'

const FIRST_WAIT = [5, 9]         // seconds of sitting before the first time
const NEXT_WAIT = [14, 26]        // seconds between one time and the next
const SECONDS = 4.4               // how long one wash lasts
const LICK = 0.62                 // seconds for each lick

const between = ([a, b]) => a + Math.random() * (b - a)
const mix = (a, b, t) => a + (b - a) * t

export function createLicking(cat) {
  let wait = between(FIRST_WAIT), time = -1, amount = 0

  const tongue = group([0, -0.0525, 0.1035], ball(matte('#f58a98'), [0.0125, 0.0045, 0.03], [0, 0, 0.004]))
  tongue.visible = false
  cat.skull.add(tongue)

  // Returns true while the cat is washing.
  function lick(dt, isResting) {
    if (!isResting) { time = -1; wait = Math.max(wait, FIRST_WAIT[0]) }
    else if (time < 0) { wait -= dt; if (wait < 0) time = 0 }
    if (time >= 0) time += dt
    if (time > SECONDS) { time = -1; wait = between(NEXT_WAIT) }

    const goal = time >= 0 && time < SECONDS - 0.5 ? 1 : 0
    amount += (goal - amount) * (1 - Math.exp(-(isResting ? 6 : 14) * dt))
    if (amount < 0.01) { amount = 0; tongue.visible = false; return false }

    // Each lick: the tongue reaches down to the paw, then the head sweeps up along it.
    const beat = (Math.max(0, time) / LICK) % 1
    const sweep = Math.sin(beat * Math.PI * 2)
    const out = amount > 0.85 ? Math.max(0, Math.sin(beat * Math.PI * 2 + 0.9)) : 0

    const paw = cat.legs[1]
    paw.rotation.x = mix(paw.rotation.x, -1.93 + sweep * 0.04, amount)
    paw.rotation.y = mix(paw.rotation.y, 0, amount)
    paw.rotation.z = mix(0, -0.2, amount)
    paw.position.y = mix(paw.position.y, 0.112, amount)
    paw.position.z = mix(paw.position.z, 0.062, amount)
    paw.scale.y = mix(paw.scale.y, 1, amount)

    cat.head.rotation.x += amount * (0.4 - sweep * 0.085)
    cat.head.rotation.y = amount * 0.12
    cat.head.rotation.z = mix(cat.head.rotation.z, -0.16, amount)

    const open = amount * (0.2 + 0.22 * out)
    cat.setMouth(0.2, open)
    cat.jaw.position.y = -JAW_DROP * open
    tongue.visible = out > 0.05
    tongue.scale.set(1, 1, 0.15 + out * 0.8)
    tongue.position.y = -0.0505 - 0.004 * open
    tongue.rotation.x = 0.62 - out * 0.45
    if (amount > 0.6) cat.eyes.show('closed')
    return true
  }

  lick.now = () => { wait = 0 }     // handy for testing
  return lick
}
