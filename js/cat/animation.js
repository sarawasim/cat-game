// Moves the kitten. Give it a pose each frame and it blends smoothly into it.
// Nothing here may jump: values either ease towards a goal or are added up frame by frame.
import { SIT_AFTER_SECONDS } from '../config.js'

const { sin, abs, exp, min, random, PI } = Math
const mix = (a, b, t) => a + (b - a) * t
const hump = (t) => sin(t * PI) ** 2          // 0 to 1 and back, with soft ends

const CROUCH_SECONDS = 0.75, HOP_SECONDS = 0.42

// poses: 'idle', 'walk', 'run', 'eat', 'petted', 'pounce'
export function createAnimator(cat) {
  let time = 0, stride = 0, tailSwing = 0, still = 0
  let blink = 2, twitch = 3, tiltTimer = 3, tiltGoal = 0
  let crouching = 0, hopping = -1             // seconds into each; -1 means not hopping
  const now = { sit: 0, pitch: 0, tilt: 0, lean: 0, crouch: 0, gait: 0, tailSpeed: 2.2, fold: 0 }

  return function animate(pose, dt, { pace, turning }) {
    time += dt
    const follow = (key, goal, rate) => { now[key] = mix(now[key], goal, 1 - exp(-rate * dt)) }

    // Steps match the real speed, including small steps when turning on the spot.
    const speed = pace + abs(turning) * 0.045
    follow('gait', min(1, speed / 0.28), 14)
    const gait = now.gait
    stride += dt * (5.5 + 14 * speed) * min(1, speed * 12)
    const bounce = sin(stride) ** 2 * gait

    // Sit down after standing still for a moment, or stay seated while being petted.
    still = pose === 'idle' && speed < 0.05 ? still + dt : 0
    follow('sit', still > SIT_AFTER_SECONDS || (pose === 'petted' && now.sit > 0.4) ? 1 : 0, 6)
    const sit = now.sit

    // Pouncing: crouch and wiggle, then hop. A hop always finishes once it has started.
    crouching = pose === 'pounce' && hopping < 0 ? crouching + dt : 0
    if (crouching > CROUCH_SECONDS) { crouching = 0; hopping = 0 }
    if (hopping >= 0) hopping += dt
    if (hopping > HOP_SECONDS) hopping = -1
    const hop = hopping >= 0 ? sin((hopping / HOP_SECONDS) * PI) : 0
    follow('crouch', crouching > 0 ? 1 : 0, 9)

    // Body, with a little squash and stretch
    cat.body.position.y = bounce * 0.01 + hop * 0.06 - now.crouch * 0.011
    cat.body.rotation.z = sin(stride) * 0.045 * gait
    cat.body.rotation.y = now.crouch * sin(time * 17) * 0.07
    const stretch = 1 + hop * 0.07 + bounce * 0.025 - now.crouch * 0.06 + sin(time * 2.2) * 0.012
    cat.body.scale.set(1 / Math.sqrt(stretch), stretch, 1 / Math.sqrt(stretch))

    follow('lean', pose === 'eat' ? 0.34 : 0, 6)
    cat.torso.rotation.x = -0.62 * sit + now.lean
    cat.torso.position.y = 0.085 - 0.017 * sit

    // Legs: front ones stay straight when sitting, back ones fold forwards.
    cat.legs.forEach((leg, i) => {
      const front = i < 2, side = i % 2 ? 1 : -1
      const step = sin(stride + (i === 0 || i === 3 ? 0 : PI)) * 0.58 * gait
      leg.rotation.x = front ? step - hop * 0.5 : mix(step + hop * 0.5, -1.15, sit)
      leg.rotation.y = front ? 0 : side * 0.35 * sit
      leg.position.z = front ? mix(0.052, 0.04, sit) : mix(-0.052, -0.035, sit)
      leg.position.y = mix(0.075, front ? 0.082 : 0.036, sit)
      leg.position.x = side * mix(0.042, front ? 0.03 : 0.058, sit)
      leg.scale.y = front ? mix(1, 1.09, sit) : 1
    })

    // Head: curious tilts when idle, nodding while eating, snuggling when petted
    tiltTimer -= dt
    if (tiltTimer < 0) {
      tiltTimer = 2 + random() * 3
      tiltGoal = tiltGoal ? 0 : (random() < 0.5 ? -1 : 1) * 0.24
    }
    let pitch = sin(time * 0.9) * 0.03, tilt = pose === 'idle' ? tiltGoal : 0
    if (pose === 'eat') pitch = 0.5 + sin(time * 10) * 0.11
    if (pose === 'petted') { pitch = -0.12; tilt = sin(time * 3.2) * 0.22 }
    if (pose === 'pounce') pitch = 0.15
    follow('pitch', pitch, 8)
    follow('tilt', tilt, 4.5)
    cat.head.rotation.set(now.pitch + sin(stride * 2) * 0.025 * gait - cat.torso.rotation.x * 0.96, 0, now.tilt)

    // Tail: up and curly when happy, wrapped low when sitting
    follow('tailSpeed', pose === 'pounce' ? 7 : 2.2 + 2.2 * gait, 4)
    tailSwing += dt * now.tailSpeed
    cat.tail.forEach((joint, i) => {
      const up = i === 0 ? 0.95 : i < 12 ? 0.045 : -0.11
      const down = i === 0 ? -0.45 : i < 6 ? 0.06 : 0.03
      joint.rotation.x = mix(up, down, sit * 0.55)
      joint.rotation.y = sin(tailSwing - i * 0.24) * 0.055 + sit * 0.05
    })

    // Ears twitch now and then, and fold back a little when petted.
    twitch -= dt
    if (twitch < -0.4) twitch = 2 + random() * 4
    follow('fold', pose === 'petted' ? 0.16 : 0, 8)
    cat.ears.forEach((ear, i) => {
      const flick = twitch < 0 && i === 0 ? hump((-twitch / 0.4) * 2) * 0.16 : 0
      ear.rotation.z = -(i ? 1 : -1) * (0.36 + now.fold + flick)
    })

    // Eyes blink, and turn into happy arcs when petted or eating.
    blink -= dt
    if (blink < -0.13) blink = 2 + random() * 3
    const happy = pose === 'petted' || pose === 'eat'
    cat.eyes.show(happy ? 'happy' : blink < 0 ? 'closed' : 'open')
  }
}
