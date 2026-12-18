// Moves the kitten. Give it a pose each frame and it blends smoothly into it.
// Nothing here may jump: values either ease towards a goal or are added up frame by frame.
import { Quaternion, Vector3 } from 'three'
import { SIT_AFTER_SECONDS } from '../config.js'
import { JAW_DROP } from './mouth.js'
import { JOINTS } from './sculpt.js'
import { createLicking } from './licking.js'

const { sin, abs, exp, min, random, PI } = Math
const mix = (a, b, t) => a + (b - a) * t
const DOWN = new Vector3(0, -1, 0), aim = new Vector3(), from = new Vector3(), parentTurn = new Quaternion(), reachTo = new Quaternion()
const hump = (t) => sin(t * PI) ** 2          // 0 to 1 and back, with soft ends

const CROUCH_SECONDS = 0.75, HOP_SECONDS = 0.42
const LEAP_EVERY = 1.3, LEAP_SECONDS = 0.55, LEAP_HEIGHT = 0.1     // jumping up at a toy that's too high

// ---------- Faces: easy to change ----------
// eyes: 'open', 'wide', 'tiny', 'pleading', 'hearts', 'stars', 'happy', 'closed', 'squeezed',
//       or [left, right] as seen on the screen.  smile: -1 to 1.  open: 0 to 1 (how wide the mouth is).
// width: below 1 makes a little round mouth.  tongue: 1 pokes it out.  tilt: head tilt.  ears: folds them back.
export const FACES = {
  wink:      { eyes: ['happy', 'open'], smile: 0.9, blush: 0.5, tilt: 0.14, seconds: 0.9 },
  tongue:    { smile: 0.6, tongue: 1, tilt: -0.08, seconds: 1.6 },
  hearts:    { eyes: 'hearts', smile: 0.1, open: 0.6, blush: 1, seconds: 2.2 },
  stars:     { eyes: 'stars', smile: 0.1, open: 0.72, blush: 0.3, seconds: 1.8 },
  surprised: { eyes: 'tiny', smile: 0, open: 0.42, width: 0.6, ears: -0.12, seconds: 0.8 },
  giggle:    { eyes: 'squeezed', smile: 0.2, open: 0.75, blush: 0.8, tilt: 0.1 },
  pleading:  { eyes: 'pleading', smile: -0.9, width: 0.72, blush: 0.5, tilt: 0.1, ears: 0.3 },
}
const SILLY_EVERY = [9, 18]      // while sitting, a wink or a cheeky tongue every 9 to 18 seconds
const LAPS_PER_SECOND = 3.2      // drinking milk
// Napping, curled up: how low she lies, how far she leans onto her side, and her head resting on her paws
const NAP = { low: 0.05, lean: 0, turn: 0, pitch: 0.05, tilt: 0.06, front: -1.4, back: -1.3, tail: -0.2, tailDown: 1.0 }
const ROLL = 2.75                // how far over she rolls onto her back, in radians (3.14 is upside down)
const ROLL_TIP = -0.25           // on her back, tips her so her hips rest on the floor and her head comes up
const ROLL_LIFT = 0.17           // lifts her so her back rests on the floor
const ROLL_TAIL = -1.0           // on her back, her tail lies out on the floor instead of curling into it
const ROLL_CHEST = 0.6           // curls her chest up, so her head isn't on the floor
const ROLL_HEAD = { turn: -1.0, tilt: -0.8, nod: 0.4 }      // turns her head to peek at you, upside down

// poses: 'idle', 'walk', 'run', 'eat', 'drink', 'beg', 'petted', 'pounce',
//        'roll' (on her back), 'watch' (a toy), 'swat' (up on her back legs), 'hold' (a toy in her mouth), 'proud',
//        'sleep' (curled up), 'leap' (jumping up and pawing at a toy that's too high)
export function createAnimator(cat) {
  let time = 0, stride = 0, tailSwing = 0, still = 0
  let blink = 2, twitch = 3, tiltTimer = 3, tiltGoal = 0
  let crouching = 0, hopping = -1             // seconds into each; -1 means not hopping
  const now = { sit: 0, pitch: 0, tilt: 0, lean: 0, crouch: 0, gait: 0, tailSpeed: 2.2, fold: 0, smile: 0.3, open: 0, blush: 0 }
  let joy = 0, speaking = 0, yawning = -1, yawnTimer = 9, chew = 0, before = 'idle'
  let feeling = null, feelingLeft = 0, sillyTimer = 12, pettedFor = 0, leapTime = 0
  Object.assign(now, { width: 1, tongue: 0, faceTilt: 0, earsBack: 0, roll: 0, rear: 0, nap: 0 })
  const SITTING = ['beg', 'watch', 'hold', 'proud']
  const lick = createLicking(cat)

  const lastReach = new Vector3()
  function animate(pose, dt, { pace, turning, lookUp = 0, reachFor = null }) {
    if (reachFor) lastReach.copy(reachFor)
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
    follow('sit', still > SIT_AFTER_SECONDS || SITTING.includes(pose) || (pose === 'petted' && now.sit > 0.4) ? 1 : 0, 6)
    const sit = now.sit
    follow('roll', pose === 'roll' ? 1 : 0, 3.5)
    follow('rear', pose === 'swat' || pose === 'leap' ? 1 : 0, 7)
    leapTime = pose === 'leap' ? leapTime + dt : 0
    const leapAt = (leapTime % LEAP_EVERY) / LEAP_SECONDS, leap = leapAt < 1 ? sin(leapAt * PI) : 0
    follow('nap', pose === 'sleep' ? 1 : 0, 2.2)
    const roll = now.roll, rear = now.rear, nap = now.nap

    // Pouncing: crouch and wiggle, then hop. A hop always finishes once it has started.
    crouching = pose === 'pounce' && hopping < 0 ? crouching + dt : 0
    if (crouching > CROUCH_SECONDS) { crouching = 0; hopping = 0 }
    if (hopping >= 0) hopping += dt
    if (hopping > HOP_SECONDS) hopping = -1
    const hop = hopping >= 0 ? sin((hopping / HOP_SECONDS) * PI) : 0
    follow('crouch', crouching > 0 ? 1 : 0, 9)

    // Body, with a little squash and stretch
    cat.body.position.y = bounce * 0.01 + hop * 0.06 - now.crouch * 0.011 + roll * ROLL_LIFT + rear * 0.012 + leap * LEAP_HEIGHT - nap * NAP.low
    cat.body.rotation.z = sin(stride) * 0.045 * gait + roll * (ROLL + sin(time * 3) * 0.08) + nap * NAP.lean
    cat.body.rotation.y = now.crouch * sin(time * 17) * 0.07
    cat.body.rotation.x = roll * ROLL_TIP                       // on her back: hips down, head up off the floor
    const stretch = 1 + hop * 0.07 + bounce * 0.025 - now.crouch * 0.06 + sin(time * 2.2) * 0.012 + nap * sin(time * 1.5) * 0.02   // slow, sleepy breaths
    cat.body.scale.set(1 / Math.sqrt(stretch), stretch, 1 / Math.sqrt(stretch))

    follow('lean', pose === 'eat' ? 0.34 : pose === 'drink' ? 0.45 : 0, 6)
    cat.torso.rotation.x = -0.6 * sit + now.lean - 0.5 * rear + roll * ROLL_CHEST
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
      // Curled up asleep, paws tucked in
      leg.rotation.x = mix(leg.rotation.x, front ? NAP.front : NAP.back, nap)
      // Batting at a toy: up on her back legs, or lying on her back
      const bat = sin(time * 13 + (side > 0 ? PI : 0))
      if (front) leg.rotation.x = mix(leg.rotation.x, -2.4 + bat * 0.55 - leap * 0.5, rear)
      else leg.rotation.x += leap * 0.6                                 // back legs push off
      if (front) leg.rotation.z = 0                                    // straight again after batting the yarn
      if (front && roll > 0.01) {
        // On her back, both front paws reach for the toy, batting at it in turn.
        leg.parent.updateWorldMatrix(true, false)
        leg.parent.getWorldQuaternion(parentTurn).invert()
        aim.copy(lastReach).sub(leg.getWorldPosition(from))
        aim.y += sin(time * 7 + (side > 0 ? PI : 0)) * 0.03 * cat.root.scale.y
        reachTo.setFromUnitVectors(DOWN, aim.normalize()).premultiply(parentTurn)
        leg.quaternion.slerp(reachTo, roll)
        leg.scale.y = mix(leg.scale.y, 1.2, roll)                        // a little longer, to reach the yarn
      }
      else leg.rotation.x = mix(leg.rotation.x, -0.5 + sin(time * 5 + side) * 0.3, roll)
    })

    // Head: curious tilts when idle, nodding while eating, snuggling when petted
    tiltTimer -= dt
    if (tiltTimer < 0) {
      tiltTimer = 2 + random() * 3
      tiltGoal = tiltGoal ? 0 : (random() < 0.5 ? -1 : 1) * 0.24
    }
    let pitch = sin(time * 0.9) * 0.03, tilt = pose === 'idle' ? tiltGoal : 0
    if (pose === 'eat') pitch = 0.5 + sin(time * 10) * 0.11
    if (pose === 'drink') pitch = 0.78 + sin(time * LAPS_PER_SECOND * 2 * PI) * 0.035
    if (pose === 'beg') { pitch = -0.42; tilt = 0.12 + sin(time * 1.6) * 0.05 }   // looking up at the box
    if (pose === 'petted') { pitch = -0.12; tilt = sin(time * 3.2) * 0.22 }
    if (pose === 'pounce') pitch = 0.15
    if (pose === 'watch' || pose === 'swat' || pose === 'leap') { pitch = -Math.max(-0.4, Math.min(1, lookUp)) * 0.9; tilt = sin(time * 2.1) * 0.12 }
    if (pose === 'hold') { pitch = -0.1; tilt = 0.15 }
    if (pose === 'proud') { pitch = -0.08; tilt = 0.3 }
    if (pose === 'sleep') { pitch = NAP.pitch + sin(time * 1.5) * 0.02; tilt = NAP.tilt }
    follow('pitch', pitch, 8)
    follow('tilt', tilt + now.faceTilt, 4.5)
    cat.head.rotation.set(now.pitch + sin(stride * 2) * 0.025 * gait - cat.torso.rotation.x * 0.96 + roll * ROLL_HEAD.nod, roll * ROLL_HEAD.turn + nap * NAP.turn, now.tilt + roll * ROLL_HEAD.tilt)

    // Tail: up and curly when happy, wrapped low when sitting
    follow('tailSpeed', pose === 'pounce' ? 7 : 2.2 + 2.2 * gait, 4)
    tailSwing += dt * now.tailSpeed
    cat.tail.forEach((joint, i) => {
      const up = i === 0 ? 0.95 : i < 12 ? 0.045 : -0.11
      const down = i === 0 ? 0.62 : i < 13 ? 0.085 : 0.16
      joint.rotation.x = mix(mix(up, down, sit), i === 0 ? ROLL_TAIL : 0, roll)    // lies out along the floor on her back
      joint.rotation.y = sin(tailSwing - i * 0.24) * 0.055 * (1 - nap) + sit * (i < 7 ? -0.2 : 0) + nap * NAP.tail   // wrapped around her when asleep
      if (nap > 0.01) joint.rotation.x = mix(joint.rotation.x, i === 0 ? NAP.tailDown : 0.01, nap)
    })

    // Ears twitch now and then, and fold back a little when petted.
    twitch -= dt
    if (twitch < -0.4) twitch = 2 + random() * 4
    follow('fold', (pose === 'petted' ? 0.16 : 0) + now.earsBack, 8)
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
    if ((before === 'eat' || before === 'drink') && pose !== before) joy = 1.1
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

    // Heart eyes after a good long petting
    if (pose === 'petted') pettedFor += dt
    else { if (pettedFor > 1.5) feel('hearts'); pettedFor = 0 }

    // Now and then, while sitting quietly: a wink or a cheeky tongue
    sillyTimer -= dt
    if (pose !== 'idle' || now.sit < 0.9 || yawning >= 0) sillyTimer = Math.max(sillyTimer, 4)
    if (sillyTimer < 0) { feel(random() < 0.5 ? 'wink' : 'tongue'); sillyTimer = SILLY_EVERY[0] + random() * (SILLY_EVERY[1] - SILLY_EVERY[0]) }
    feelingLeft -= dt
    if (feelingLeft < 0) feeling = null

    chew += dt * 10                                        // in time with the nodding head
    let face = { smile: 0.3, eyes: 'open' }
    if (pose === 'walk') face = { smile: 0.5, eyes: 'open' }
    if (pose === 'run') face = { smile: 0.1, open: 0.8, eyes: 'wide' }
    if (pose === 'pounce') face = { smile: 0.4, eyes: 'wide' }   // concentrating on the toy
    if (pose === 'petted') face = { smile: 1, blush: 1, eyes: 'happy' }     // a closed, contented smile
    if (pose === 'beg') face = FACES.pleading
    if (pose === 'watch') face = FACES.stars
    if (pose === 'swat') face = { smile: 0.3, open: 0.5, eyes: 'wide' }
    if (pose === 'leap') face = { smile: 0.3, open: 0.65, eyes: 'wide' }
    if (pose === 'roll') face = { smile: 0.2, open: 0.6, blush: 0.8, eyes: 'happy' }
    if (pose === 'hold') face = { smile: 0.8, blush: 0.8, eyes: 'happy' }
    if (pose === 'proud') face = { ...FACES.wink, tilt: 0 }
    if (pose === 'sleep') face = { smile: 0.4, blush: 0.4, eyes: 'closed' }
    if (pose === 'eat') face = { smile: 0.1, blush: 0.6, eyes: 'closed', open: 0.41 + 0.41 * sin(chew) }
    if (pose === 'drink') {
      const lap = abs(sin(time * LAPS_PER_SECOND * PI))
      face = { smile: 0.2, blush: 0.6, eyes: 'closed', open: 0.24 + 0.14 * lap, tongue: 0.6 + 2.1 * lap }
    }
    if (feeling && !['eat', 'drink', 'petted', 'proud', 'roll', 'hold', 'sleep'].includes(pose)) face = FACES[feeling]
    if (joy > 0) face = { smile: 0.1, open: 0.72, blush: 0.7, eyes: 'closed' }   // like the yawn, but smaller
    if (speaking > 0) face = { ...face, smile: 0.1, open: 0.8, tongue: 0, width: 1 }
    if (yawn > 0.02) face = { smile: 0.1, open: yawn * 1.15, eyes: yawn > 0.3 ? 'closed' : face.eyes }

    const fast = pose === 'eat' || pose === 'drink'
    follow('smile', face.smile ?? 0.3, 10)
    follow('open', face.open ?? 0, fast ? 30 : 17)
    follow('blush', face.blush ?? 0, 3)
    follow('width', face.width ?? 1, 12)
    follow('tongue', face.tongue ?? 0, fast ? 30 : 14)
    follow('faceTilt', face.tilt ?? 0, 5)
    follow('earsBack', face.ears ?? 0, 8)
    cat.setMouth(now.smile, now.open)
    cat.shapeMouth(now.width, now.tongue)
    cat.jaw.position.y = -JAW_DROP * now.open
    cat.fur.blush(now.blush)

    // Blinks, but only with plain open eyes
    blink -= dt
    if (blink < -0.13) blink = 2 + random() * 3
    const [left, right] = Array.isArray(face.eyes) ? face.eyes : [face.eyes ?? 'open', face.eyes ?? 'open']
    const blinks = (look) => ['open', 'wide', 'tiny', 'pleading'].includes(look)
    cat.eyes.show(blink < 0 && blinks(left) ? 'closed' : left, blink < 0 && blinks(right) ? 'closed' : right)
  }

  // Shows one of the FACES for a moment
  function feel(name, seconds = FACES[name].seconds ?? 1.5) {
    feeling = name
    feelingLeft = seconds
  }

  animate.speak = () => { speaking = 0.34 }                // opens its mouth for a meow
  animate.yawn = () => { yawning = 0 }
  animate.feel = feel
  return animate
}
