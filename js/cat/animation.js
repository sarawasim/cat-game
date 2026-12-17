// Moves the kitten. Give it a pose each frame and it blends smoothly into it.
import { SIT_AFTER_SECONDS } from '../config.js'

const { sin, abs, min, PI } = Math
const mix = (a, b, t) => a + (b - a) * t

// poses: 'idle', 'walk', 'run', 'eat', 'petted', 'pounce'
export function createAnimator(cat) {
  let time = 0, stride = 0, still = 0, blink = 2, twitch = 3, tiltTimer = 3, tiltGoal = 0
  const now = { sit: 0, pitch: 0, tilt: 0, lean: 0, crouch: 0 }

  return function animate(pose, dt) {
    time += dt
    const follow = (key, goal, rate) => { now[key] = mix(now[key], goal, min(1, dt * rate)) }
    const moving = pose === 'walk' || pose === 'run'
    const bounce = moving ? abs(sin(stride)) : 0
    stride += dt * (pose === 'run' ? 17 : 11)

    // Sit down after standing still for a moment, or while being petted.
    still = pose === 'idle' ? still + dt : 0
    follow('sit', still > SIT_AFTER_SECONDS || (pose === 'petted' && now.sit > 0.4) ? 1 : 0, 6)
    const sit = now.sit

    // Pouncing: crouch, wiggle, then hop.
    const beat = (time * 1.1) % 1
    const wiggling = pose === 'pounce' && beat < 0.55
    const hop = pose === 'pounce' && !wiggling ? sin(((beat - 0.55) / 0.45) * PI) : 0
    follow('crouch', wiggling ? 1 : 0, 14)

    // Body, with a little squash and stretch
    const breathe = sin(time * 2.2) * 0.012
    cat.body.position.y = bounce * 0.011 + hop * 0.085 - now.crouch * 0.012
    cat.body.rotation.z = moving ? sin(stride) * 0.05 : 0
    cat.body.rotation.y = now.crouch * sin(time * 24) * 0.09
    const stretch = 1 + hop * 0.1 + bounce * 0.03 - now.crouch * 0.07 + breathe
    cat.body.scale.set(1 / Math.sqrt(stretch), stretch, 1 / Math.sqrt(stretch))

    follow('lean', pose === 'eat' ? 0.34 : 0, 7)
    cat.torso.rotation.x = -0.62 * sit + now.lean
    cat.torso.position.y = 0.085 - 0.017 * sit

    // Legs: front ones stay straight when sitting, back ones fold forwards.
    cat.legs.forEach((leg, i) => {
      const front = i < 2, side = i % 2 ? 1 : -1
      const step = moving ? sin(stride + (i === 0 || i === 3 ? 0 : PI)) * 0.6 : 0
      leg.rotation.x = mix(leg.rotation.x, front ? step : mix(step, -1.15, sit), min(1, dt * 16))
      leg.rotation.y = front ? 0 : side * 0.35 * sit
      leg.position.z = front ? mix(0.052, 0.04, sit) : mix(-0.052, -0.035, sit)
      leg.position.y = mix(0.075, front ? 0.082 : 0.036, sit)
      leg.position.x = side * mix(0.042, front ? 0.03 : 0.058, sit)
      leg.scale.y = front ? mix(1, 1.09, sit) : 1
    })

    // Head: curious tilts when idle, nodding while eating, snuggling when petted
    tiltTimer -= dt
    if (tiltTimer < 0) {
      tiltTimer = 2 + Math.random() * 3
      tiltGoal = tiltGoal ? 0 : (Math.random() < 0.5 ? -1 : 1) * 0.24
    }
    let pitch = sin(time * 0.9) * 0.03, tilt = pose === 'idle' ? tiltGoal : 0
    if (pose === 'eat') pitch = 0.5 + sin(time * 11) * 0.09
    if (pose === 'petted') { pitch = -0.12; tilt = sin(time * 3.2) * 0.2 }
    if (pose === 'pounce') pitch = 0.15
    if (moving) pitch = 0.04 + sin(stride * 2) * 0.03
    follow('pitch', pitch, 9)
    follow('tilt', tilt, 5)
    cat.head.rotation.set(now.pitch - cat.torso.rotation.x * 0.96, 0, now.tilt)

    // Tail: up and curly when happy, wrapped low when sitting
    const speed = pose === 'pounce' ? 9 : moving ? 4 : 2.2
    cat.tail.forEach((joint, i) => {
      const up = i === 0 ? 0.95 : i < 12 ? 0.045 : -0.11
      const down = i === 0 ? -0.45 : i < 6 ? 0.06 : 0.03
      joint.rotation.x = mix(up, down, sit * 0.55)
      joint.rotation.y = sin(time * speed - i * 0.24) * 0.055 + sit * 0.05
    })

    // Ears twitch now and then, and fold back a little when petted.
    twitch -= dt
    if (twitch < -0.3) twitch = 2 + Math.random() * 4
    cat.ears.forEach((ear, i) => {
      const side = i ? 1 : -1
      const flick = twitch < 0 && i === 0 ? sin(twitch * 40) * 0.14 : 0
      ear.rotation.z = -side * (0.36 + (pose === 'petted' ? 0.16 : 0)) + flick
    })

    // Eyes blink, and turn into happy arcs when petted or eating.
    blink -= dt
    if (blink < -0.13) blink = 2 + Math.random() * 3
    const happy = pose === 'petted' || pose === 'eat'
    cat.eyes.show(happy ? 'happy' : blink < 0 ? 'closed' : 'open')
  }
}
