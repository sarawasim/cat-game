// Wand toy: drag your finger to move a stick with a star dangling from a string.
// The star goes where your finger is. While it moves she watches it with starry eyes; held still up high she jumps at it;
// bring it down low and keep it still and she swats at it. When she catches it,
// she pulls it off the string and the game is over.
import * as THREE from 'three'
import { CHASE_SPEED, WALK_SPEED } from '../config.js'
import { group, matte, mesh } from '../shapes.js'
import { playClip } from '../clips.js'
import { celebration } from './celebrate.js'

// ---------- Easy things to change ----------
const STICK = '#86607f'
const STRING = '#fff6ec'
const TOY = '#ffd34d'
const RIBBONS = ['#ff9fb6', '#8fd0f2']
const STRING_LENGTH = 0.16
const HIGHEST = 0.6, LOWEST = 0.06 // how high and low the star can go, in metres
const REACH = 0.38                 // she swats at the star when it's lower than this
const SWING = 90, CALM = 14        // how springy the string is, and how quickly the swinging stops
const TOO_FAST = 0.3              // while the star moves faster than this (metres a second) she can only watch it
const CATCH_AFTER = [1.2, 3.5]     // she catches it after swatting for between this many seconds
const HOLD_SECONDS = 1.4           // showing off the toy in her mouth

const LINKS = 8
const up = new THREE.Vector3(0, 1, 0)

function starShape(r) {
  const s = new THREE.Shape()
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + (i * Math.PI) / 5, d = i % 2 ? r * 0.5 : r
    s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * d, Math.sin(a) * d)
  }
  const g = new THREE.ExtrudeGeometry(s, { depth: r * 0.25, bevelEnabled: true, bevelThickness: r * 0.22, bevelSize: r * 0.2, bevelSegments: 4 })
  g.center()
  return g
}

// A plush star with two ribbons. It hangs from its top point.
function makeStar() {
  const r = 0.03
  const star = mesh(starShape(r), matte(TOY), [0, -r * 1.05, 0])
  const toy = group([0, 0, 0], star)
  RIBBONS.forEach((color, i) => {
    const side = i ? 1 : -1
    const curve = new THREE.CatmullRomCurve3([[0, -r * 1.6, 0], [side * r * 0.4, -r * 2.3, 0.004], [side * r * 0.1, -r * 3.0, 0], [side * r * 0.5, -r * 3.6, 0.004]].map((p) => new THREE.Vector3(...p)))
    toy.add(mesh(new THREE.TubeGeometry(curve, 16, 0.0035, 6), matte(color)))
  })
  return toy
}

// A thin stretched cylinder between two points
function stretch(stick, a, b) {
  stick.position.lerpVectors(a, b, 0.5)
  stick.scale.set(1, a.distanceTo(b), 1)
  stick.quaternion.setFromUnitVectors(up, b.clone().sub(a).normalize())
}

export function wand(game) {
  const { scene, cat, camera } = game
  const party = celebration({ cat, camera })
  const stick = mesh(new THREE.CylinderGeometry(0.0055, 0.008, 1, 10), matte(STICK))
  const strings = Array.from({ length: LINKS }, () => mesh(new THREE.CylinderGeometry(0.0012, 0.0012, 1, 5), matte(STRING)))
  const toy = makeStar()
  const all = group([0, 0, 0], stick, ...strings, toy)
  const tip = new THREE.Vector3(), goal = new THREE.Vector3(), sheet = new THREE.Plane()
  const points = Array.from({ length: LINKS + 1 }, () => new THREE.Vector3())
  const hanging = new THREE.Vector3(), moving = new THREE.Vector3()        // where the star is, and how it's moving
  let out = false, state = 'play', swatting = 0, speed = 0, catchAt = 0, time = 0, nextBat = 0, sound = null

  const putAway = () => {
    scene.remove(all)
    out = false
    cat.gaze = null
    party.stop()
    sound?.stop()
    sound = null
  }

  // The end of the stick goes just above where the star should be.
  const aim = (star) => goal.copy(star).addScaledVector(up, STRING_LENGTH * cat.size)

  const start = (star) => {
    tip.copy(aim(star))
    hanging.copy(star)
    moving.set(0, 0, 0)
    toy.scale.setScalar(cat.size * 1.2)
    toy.rotation.set(0, 0, 0)
    scene.add(all)
    out = true
    state = 'play'
    swatting = time = speed = 0
    catchAt = CATCH_AFTER[0] + Math.random() * (CATCH_AFTER[1] - CATCH_AFTER[0])
  }

  // The star hangs below the end of the stick on a springy string: it trails behind a little
  // when you move, swings a bit, and soon settles when you stop.
  function swing(dt, attached) {
    const length = STRING_LENGTH * cat.size
    if (attached) {
      const rest = tip.clone().addScaledVector(up, -length)
      moving.addScaledVector(rest.sub(hanging), SWING * dt).multiplyScalar(Math.exp(-CALM * dt))
      hanging.addScaledVector(moving, dt)
      const reach = hanging.clone().sub(tip)
      if (reach.length() > length * 1.08) hanging.copy(tip).addScaledVector(reach.normalize(), length * 1.08)
    }
    // A snapped string just hangs down, a bit shorter
    const end = attached ? hanging : tip.clone().addScaledVector(up, -length * 0.6)
    const slack = Math.max(0, length - tip.distanceTo(end)) * 0.6
    points.forEach((p, i) => {
      const t = i / LINKS
      p.lerpVectors(tip, end, t).addScaledVector(up, -slack * 4 * t * (1 - t))
    })
    strings.forEach((s, i) => stretch(s, points[i], points[i + 1]))
  }

  const self = {
    button: { id: 'wand', group: 'games', overCat: true, anywhere: true, label: 'Wand', icon: '<path d="M3 21L15 5"/><path d="M15 5c3 1.5 4.5 4 4 7.5"/><path d="M19 13.6l1 2 2.1.3-1.5 1.5.4 2.1-2-1-1.9 1 .4-2.1-1.5-1.5 2.1-.3z"/>' },
    hint: (name) => `Wiggle the star for ${name}, then hold it low and still so she can catch it!`,
    onTouch(spot, isDown, ray) {
      // The star moves on an upright sheet through the kitten, facing you, right under your finger.
      if (isDown || !out) sheet.setFromNormalAndCoplanarPoint(camera.position.clone().sub(cat.root.position).setY(0).normalize(), cat.root.position)
      const star = ray.intersectPlane(sheet, new THREE.Vector3())
      if (!star) return
      star.y = THREE.MathUtils.clamp(star.y, LOWEST * cat.size, HIGHEST * cat.size)
      if (game.limits) {
        const { x, back, front } = game.limits
        star.x = THREE.MathUtils.clamp(star.x, -x, x)
        star.z = THREE.MathUtils.clamp(star.z, back, front)
      }
      if (!out || (isDown && state === 'over')) { start(star); sound = null }
      if (state === 'play') aim(star)
    },
    reset: putAway,
    leave: putAway,
    update(dt) {
      if (game.tool !== self) { if (out) putAway(); return null }
      if (!out) return null
      time += dt

      // ----- The wand and the string -----
      tip.lerp(goal, 1 - Math.exp(-20 * dt))
      const towardsYou = camera.position.clone().sub(tip).setY(0).normalize()
      const right = new THREE.Vector3().crossVectors(up, towardsYou)
      const handle = tip.clone().addScaledVector(towardsYou, 0.45 * cat.size).addScaledVector(up, 0.22 * cat.size).addScaledVector(right, -0.15 * cat.size)
      stretch(stick, handle, tip)
      swing(dt, state === 'play')
      const star = toy.position
      if (state === 'play') {
        speed = moving.length() / cat.size
        star.copy(hanging)
        toy.rotation.y = Math.atan2(towardsYou.x, towardsYou.z)
        toy.rotation.z = Math.sin(time * 2.3) * 0.2
      }

      const pose = party.update(dt)
      if (pose) return pose
      if (state === 'over') { cat.gaze = null; return null }

      // ----- Caught it! She shows it off in her mouth, then puts it down. -----
      if (state === 'hold') {
        star.copy(cat.head.localToWorld(new THREE.Vector3(0, 0.03, 0.105)))
        toy.rotation.z = Math.sin(time * 6) * 0.15
        cat.turnTowards(camera.position, dt, 4)
        if (time < HOLD_SECONDS) return 'hold'
        state = 'over'
        star.copy(cat.root.position).addScaledVector(towardsYou, 0.14 * cat.size).setY(0.03 * cat.size)
        toy.rotation.set(-Math.PI / 2, 0, 0.4)
        cat.gaze = null
        party.start()
        return party.update(dt)
      }

      // ----- Playing -----
      const below = star.clone().setY(0)
      const away = below.distanceTo(cat.root.position) / cat.size
      if (away > 0.26) {
        cat.gaze = null
        swatting = 0
        cat.walkTo(below, { speed: away > 0.6 ? CHASE_SPEED : WALK_SPEED, stopAt: 0.17 }, dt)
        return away > 0.6 ? 'run' : 'walk'
      }
      cat.turnTowards(below, dt, 6)
      cat.gaze = star
      if (speed > TOO_FAST) { swatting = Math.max(0, swatting - dt); return 'watch' }
      // Too high to catch, but held still: she jumps up and paws at it
      if (star.y / cat.size > REACH) { swatting = Math.max(0, swatting - dt); return 'leap' }

      // Batting at it knocks the star about.
      swatting += dt
      nextBat -= dt
      if (nextBat < 0) {
        nextBat = 0.35 + Math.random() * 0.2
        moving.add(new THREE.Vector3(Math.random() - 0.5, 0.4, Math.random() - 0.5).multiplyScalar(0.25 * cat.size))
      }
      if (!sound) sound = playClip('playing', { seconds: 1.5 })
      if (swatting < catchAt) return 'swat'
      state = 'hold'
      time = 0
      return 'hold'
    },
  }
  return self
}
