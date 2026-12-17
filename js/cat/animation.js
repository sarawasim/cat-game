// Moves the kitten. Give it a pose each frame and it blends smoothly into it.
// Nothing here may jump: values either ease towards a goal or are added up frame by frame.
import { SIT_AFTER_SECONDS } from '../config.js'
import { JAW_DROP } from './mouth.js'
import { JOINTS } from './sculpt.js'
import { createLicking } from './licking.js'

const { sin, abs, exp, min, random, PI } = Math
const mix = (a, b, t) => a + (b - a) * t
const hump = (t) => sin(t * PI) ** 2          // 0 to 1 and back, with soft ends

const CROUCH_SECONDS = 0.75, HOP_SECONDS = 0.42

// poses: 'idle', 'walk', 'run', 'eat', 'petted', 'pounce'
export function createAnimator(cat) {
  let time = 0, stride = 0, tailSwing = 0, still = 0
  let blink = 2, twitch = 3, tiltTimer = 3, tiltGoal = 0
  let crouching = 0, hopping = -1             // seconds into each; -1 means not hopping
  const now = { sit: 0, pitch: 0, tilt: 0, lean: 0, crouch: 0, gait: 0, tailSpeed: 2.2, fold: 0, smile: 0.3, open: 0, blush: 0 }
  let joy = 0, speaking = 0, yawning = -1, yawnTimer = 9, chew = 0, before = 'idle'
  const lick = createLicking(cat)

  function animate(pose, dt, { pace, turning }) {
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
    cat.torso.rotation.x = -0.6 * sit + now.lean
    cat.torso.position.y = JOINTS.torso[1] - 0.04 * sit

    // Legs: front ones stay straight when sitting, back ones fold forwards.
    cat.legs.forEach((leg, i) => {
      const front = i < 2, side = i % 2 ? 1 : -1
      const step = sin(stride + (i === 0 || i === 3 ? 0 : PI)) * 0.58 * gait
      leg.rotation.x = front ? step - hop * 0.5 : mix(step + hop * 0.5, -1.15, sit)
      const [x, y, z] = JOINTS.legs[front ? 0 : 1]
      leg.rotation.y = front ? 0 : side * 0.3 * sit
      leg.position.x = side * mix(x, front ? 0.029 : 0.05, sit)
      leg.position.y = mix(y, front ? 0.116 : 0.058, sit)
      leg.position.z = mix(z, front ? 0.05 : -0.062, sit)
      leg.scale.y = front ? mix(1, 1.16, sit) : 1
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
      const down = i === 0 ? 0.62 : i < 13 ? 0.085 : 0.16
      joint.rotation.x = mix(up, down, sit)
      joint.rotation.y = sin(tailSwing - i * 0.24) * 0.055 + sit * (i < 7 ? -0.2 : 0)
    })

    // Ears twitch now and then, and fold back a little when petted.
    twitch -= dt
    if (twitch < -0.4) twitch = 2 + random() * 4
    follow('fold', pose === 'petted' ? 0.16 : 0, 8)
    cat.ears.forEach((ear, i) => {
      const flick = twitch < 0 && i === 0 ? hump((-twitch / 0.4) * 2) * 0.16 : 0
      ear.rotation.z = -(i ? 1 : -1) * (now.fold + flick)
    })

    showFeelings(pose, dt, follow, hop)
    if (lick(dt, pose === 'idle' && now.sit > 0.95 && yawning < 0)) yawnTimer = 5
  }

  // ---------- Face ----------
  function showFeelings(pose, dt, follow, hop) {
    // Joy lasts a moment: after a hop, and after a good meal.
    if (hop > 0.1) joy = 0.5
    if (before === 'eat' && pose !== 'eat') joy = 1.1
    before = pose
    joy -= dt
    speaking -= dt

    // Yawns when it has been sitting around for a while
    if (pose !== 'idle' || now.sit < 0.9) { yawning = -1; yawnTimer = 8 + random() * 8 }
    yawnTimer -= dt
    if (yawnTimer < 0 && yawning < 0) { yawning = 0; yawnTimer = 14 + random() * 14 }
    if (yawning >= 0) yawning += dt
    if (yawning > 1.7) yawning = -1
    const yawn = yawning >= 0 ? hump(yawning / 1.7) : 0

    chew += dt * 10                                        // in time with the nodding head
    let smile = 0.3, open = 0, blush = 0, eyes = 'open'
    if (pose === 'walk') smile = 0.5
    if (pose === 'run') { smile = 0.1; open = 0.8; eyes = 'wide' }
    if (pose === 'pounce') { smile = 0.4; eyes = 'wide' }  // concentrating on the toy
    if (pose === 'petted') { smile = 1; blush = 1; eyes = 'happy' }   // a closed, contented smile
    if (pose === 'eat') { smile = 0.1; blush = 0.6; eyes = 'closed'; open = 0.41 + 0.41 * sin(chew) }
    if (joy > 0) { smile = 0.1; open = 0.72; blush = 0.7; eyes = 'closed' }   // like the yawn, but smaller
    if (speaking > 0) { smile = 0.1; open = 0.8 }
    if (yawn > 0.02) { smile = 0.1; open = yawn * 1.15; if (yawn > 0.3) eyes = 'closed' }

    follow('smile', smile, 10)
    follow('open', open, pose === 'eat' ? 30 : 17)
    follow('blush', blush, 3)
    cat.setMouth(now.smile, now.open)
    cat.jaw.position.y = -JAW_DROP * now.open
    cat.fur.blush(now.blush)

    blink -= dt
    if (blink < -0.13) blink = 2 + random() * 3
    cat.eyes.show(blink < 0 && eyes !== 'happy' ? 'closed' : eyes)
  }

  animate.speak = () => { speaking = 0.34 }                // opens its mouth for a meow
  animate.yawn = () => { yawning = 0 }
  return animate
}
