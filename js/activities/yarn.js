// Yarn: tap the floor to throw a ball of yarn there. She chases it, pounces,
// then rolls onto her back and bats it about with her paws.
import * as THREE from 'three'
import { CHASE_SPEED } from '../config.js'
import { ball, blobShadow, group, matte, mesh } from '../shapes.js'
import { playClip } from '../clips.js'
import { celebration } from './celebrate.js'

// ---------- Easy things to change ----------
const COLOR = '#c58bd6'
const THREAD = '#e3b6ef'
const SIZE = 0.07                  // across, in metres
const FLY_SECONDS = 0.55           // in the air after a throw
const ROLL_ON = 0.45               // how fast it keeps rolling after it lands, in metres per second
const PLAY_SECONDS = 3.5           // on her back, playing with it

const POUNCE_SECONDS = 1.17        // the crouch and hop in animation.js
const up = new THREE.Vector3(0, 1, 0)

function makeYarn() {
  const r = SIZE / 2, thread = matte(THREAD)
  const yarn = group([0, 0, 0], ball(matte(COLOR), [SIZE, SIZE, SIZE]))
  // Wound threads going round and round
  for (let i = 0; i < 7; i++) {
    const loop = mesh(new THREE.TorusGeometry(r * 1.01, r * 0.07, 6, 40), thread)
    loop.rotation.set(i * 1.3, i * 0.7, i * 2.1)
    yarn.add(loop)
  }
  // A loose end
  const end = new THREE.CatmullRomCurve3([[0, r, 0], [r * 0.6, r * 1.4, r * 0.3], [r * 1.6, r * 1.2, r * 0.9], [r * 2.4, r * 0.4, r * 0.6]].map((p) => new THREE.Vector3(...p)))
  yarn.add(mesh(new THREE.TubeGeometry(end, 16, r * 0.07, 6), thread))
  return yarn
}

export function yarn(game) {
  const { scene, cat, camera } = game
  const spinner = makeYarn()
  const shadow = blobShadow(SIZE * 1.6, SIZE * 1.6)
  const toy = group([0, 0, 0], spinner)
  const party = celebration({ cat, camera })
  let thrown = false, state = 'chase', time = 0, sound = null
  const from = new THREE.Vector3(), to = new THREE.Vector3(), velocity = new THREE.Vector3()

  const putAway = () => {
    cat.reach = null
    scene.remove(toy, shadow)
    thrown = false
    state = 'chase'
    sound?.stop()
    sound = null
    party.stop()
  }

  // Rolling turns the ball about the axis that's sideways to the way it's going.
  const spin = (move) => {
    const axis = new THREE.Vector3().crossVectors(up, move)
    const length = axis.length()
    if (length > 1e-6) spinner.rotateOnWorldAxis(axis.divideScalar(length), (move.length() / (SIZE / 2 * cat.size)))
  }

  const self = {
    button: { id: 'yarn', group: 'games', overCat: true, label: 'Yarn', icon: '<circle cx="11" cy="12" r="7.5"/><path d="M4.5 9.5c4 .5 9 2.5 12 6.5M6 16.5c2-4 6-7.5 11-7.5M18.5 12.5c1.5 3 2.5 5 3 7.5"/>' },
    hint: (name) => `Tap the floor to throw the yarn for ${name}!`,
    onTouch(spot, isDown) {
      if (!isDown) return
      // Thrown from near you, in an arc
      const towardsYou = camera.position.clone().sub(spot).setY(0).normalize()
      from.copy(spot).addScaledVector(towardsYou, 0.6 * cat.size).addScaledVector(up, 0.45 * cat.size)
      to.copy(spot).addScaledVector(up, SIZE / 2 * cat.size)
      velocity.copy(towardsYou).multiplyScalar(-ROLL_ON * cat.size)
      toy.scale.setScalar(cat.size)
      shadow.scale.setScalar(cat.size)
      scene.add(toy, shadow)
      thrown = true
      state = 'fly'
      time = 0
      sound?.stop()
      sound = null
      party.stop()
    },
    reset: putAway,
    leave: putAway,
    update(dt) {
      if (game.tool !== self) { if (thrown) putAway(); return null }
      if (!thrown) return null
      time += dt

      // ----- The yarn -----
      const before = toy.position.clone()
      if (state === 'fly') {
        const t = Math.min(1, time / FLY_SECONDS)
        toy.position.lerpVectors(from, to, t).addScaledVector(up, Math.sin(t * Math.PI) * 0.12 * cat.size)
        spinner.rotation.x += dt * 9
        if (t >= 1) state = 'chase'
      } else if (state !== 'play') {
        toy.position.addScaledVector(velocity, dt)
        velocity.multiplyScalar(Math.exp(-2.2 * dt))
        if (game.limits) {
          const { x, back, front } = game.limits
          if (Math.abs(toy.position.x) > x) { toy.position.x = Math.sign(toy.position.x) * x; velocity.x *= -0.6 }
          if (toy.position.z < back || toy.position.z > front) { toy.position.z = THREE.MathUtils.clamp(toy.position.z, back, front); velocity.z *= -0.6 }
        }
        spin(toy.position.clone().sub(before))
      }
      shadow.position.set(toy.position.x, 0, toy.position.z)

      const pose = party.update(dt)
      if (pose) return pose

      // ----- The kitten -----
      const floor = toy.position.clone().setY(0)
      if (state === 'fly' || state === 'chase') {
        cat.walkTo(floor, { speed: CHASE_SPEED, stopAt: 0.17 }, dt)
        const close = floor.distanceTo(cat.root.position) < 0.22 * cat.size
        if (state === 'chase' && close && velocity.length() < 0.12 * cat.size) { state = 'pounce'; time = 0 }
        return 'run'
      }
      if (state === 'pounce') {
        cat.turnTowards(floor, dt)
        if (time < POUNCE_SECONDS) return 'pounce'
        state = 'play'
        time = 0
        velocity.set(0, 0, 0)
        sound = playClip('playing', { loop: true })
      }
      if (state === 'play') {
        // Lies side-on to you, so you can see her tummy, with the yarn in her paws
        const toYou = Math.atan2(camera.position.x - cat.root.position.x, camera.position.z - cat.root.position.z) - Math.PI / 2
        cat.turnTowards(cat.root.position.clone().add(new THREE.Vector3(Math.sin(toYou), 0, Math.cos(toYou))), dt, 6)
        // Above her tummy where you can see it, bobbing as she bats it. Her paws reach for it.
        const paws = cat.root.localToWorld(new THREE.Vector3(0.08, 0.19 + Math.sin(time * 7) * 0.012, 0.05 + Math.sin(time * 3.5) * 0.015))
        cat.reach = toy.position
        toy.position.lerp(paws, 1 - Math.exp(-10 * dt))
        spinner.rotation.y += dt * 3
        spinner.rotation.x += Math.sin(time * 7) * dt * 4
        if (time < PLAY_SECONDS) return 'roll'
        // Done: the yarn drops next to her, and she's proud of herself.
        sound?.stop()
        sound = null
        // The yarn rolls out of her paws, away from her, so she can get up
        cat.reach = null
        const out = camera.position.clone().sub(cat.root.position).setY(0).normalize()
        toy.position.copy(cat.root.position).addScaledVector(out, 0.24 * cat.size).setY(SIZE / 2 * cat.size)
        velocity.copy(out).multiplyScalar(0.3 * cat.size)
        state = 'done'
        party.start()
        return party.update(dt)
      }
      return null
    },
  }
  return self
}
