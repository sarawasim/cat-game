// Nap: she walks over to her bed, curls up and goes to sleep, with little z's floating up.
// Touching anything, or picking another button, wakes her up.
import * as THREE from 'three'
import { WALK_SPEED } from '../config.js'
import { BED_HEIGHT, makeBed } from '../bed.js'

// ---------- Easy things to change ----------
const Z_EVERY = 1.1                 // seconds between each floating z
const Z_COLOR = '#ffffff'

const STYLE = `
.zz { position:fixed; z-index:9; pointer-events:none; font-weight:800; color:${Z_COLOR};
  text-shadow:0 0 10px rgba(150,110,200,.9), 0 0 3px rgba(90,60,130,.7); animation:zz-up 2.6s ease-out forwards; }
@keyframes zz-up { 0% { transform:translate(0,0) scale(.5); opacity:0; } 15% { opacity:1; } 65% { opacity:1; }
  100% { transform:translate(var(--drift), -110px) scale(1.25) rotate(-12deg); opacity:0; } }`

export function nap(game) {
  const { scene, cat, camera } = game
  const style = document.createElement('style')
  style.textContent = STYLE
  document.head.append(style)
  let state = 'awake', bed = null, nextZ = 0, zs = 0
  const spot = new THREE.Vector3(), door = new THREE.Vector3(), corner = new THREE.Vector3()

  const wake = () => {
    if (state === 'awake') return
    state = 'awake'
    if (bed) { scene.remove(bed); bed = null; cat.root.position.y = 0 }    // in AR the bed goes away
  }

  // A little z drifting up from her head
  function floatZ() {
    const head = cat.head.localToWorld(new THREE.Vector3(0.04, 0.09, 0.04)).project(camera)
    if (head.z > 1) return
    const z = document.createElement('div')
    z.className = 'zz'
    z.textContent = 'z'
    const size = 22 + (zs++ % 3) * 8
    z.style.cssText = `left:${((head.x + 1) / 2) * innerWidth}px; top:${((1 - head.y) / 2) * innerHeight}px; font-size:${size}px; --drift:${20 + Math.random() * 30}px`
    document.body.append(z)
    setTimeout(() => z.remove(), 2700)
  }

  const self = {
    button: { id: 'nap', label: 'Nap', icon: '<path d="M20 14.5A8 8 0 119.5 4a6.5 6.5 0 0010.5 10.5z"/>' },
    hint: (name) => (state === 'asleep' ? `Shh… ${name} is asleep. Touch anything to wake her up.` : `${name} is going to her bed for a nap.`),
    onSelect() {
      if (state !== 'awake') return
      state = 'going'
      if (game.bed) spot.set(game.bed.x, 0, game.bed.z)
      else {
        // In AR there's no room, so a bed appears next to her, on the side nearer to you.
        const toYou = camera.position.clone().sub(cat.root.position).setY(0).normalize()
        const across = new THREE.Vector3(toYou.z, 0, -toYou.x)
        spot.copy(cat.root.position).addScaledVector(across, 0.3 * cat.size).addScaledVector(toYou, 0.1 * cat.size).setY(0)
        bed = makeBed()
        bed.position.copy(spot)
        bed.rotation.y = Math.atan2(toYou.x, toYou.z)       // open side facing you
        bed.scale.setScalar(cat.size)
        scene.add(bed)
      }
      // The bed is open on the side facing you: she walks round to there, then steps in.
      const front = camera.position.clone().sub(spot).setY(0).normalize()
      door.copy(spot).addScaledVector(front, 0.34 * cat.size)
      // If she's beside or behind the bed, she goes round the side first, not through the wall.
      const across = new THREE.Vector3(front.z, 0, -front.x), from = cat.root.position.clone().sub(spot).setY(0)
      if (from.dot(front) < 0.12 * cat.size) {
        corner.copy(spot).addScaledVector(across, Math.sign(from.dot(across) || 1) * 0.38 * cat.size).addScaledVector(front, 0.12 * cat.size)
        state = 'around'
      }
      if (from.length() < 0.2 * cat.size) state = 'in'
    },
    onTouch(spot, isDown) { if (isDown && state !== 'awake') { wake(); game.select(game.tools[0].button.id) } },
    onPet() { if (state === 'asleep') { wake(); game.select(game.tools[0].button.id) } },
    leave: wake,
    reset: wake,
    update(dt) {
      if (state === 'awake') {
        // Awake: she stays up on the cushion while she's in the bed, and steps down once she's out
        if (cat.root.position.y > 0) {
          const inBed = game.bed && Math.hypot(cat.root.position.x - spot.x, cat.root.position.z - spot.z) < 0.2 * cat.size
          const goal = inBed ? BED_HEIGHT * cat.size : 0
          cat.root.position.y += (goal - cat.root.position.y) * (1 - Math.exp(-10 * dt))
          if (cat.root.position.y < 0.0005) cat.root.position.y = 0
        }
        return null
      }
      if (state === 'around') {
        if (!cat.walkTo(corner, { speed: WALK_SPEED }, dt)) return 'walk'
        state = 'going'
      }
      if (state === 'going') {
        if (!cat.walkTo(door, { speed: WALK_SPEED }, dt)) return 'walk'
        state = 'in'
      }
      if (state === 'in') {
        cat.root.position.y += (BED_HEIGHT * cat.size - cat.root.position.y) * (1 - Math.exp(-8 * dt))
        if (!cat.walkTo(spot, { speed: WALK_SPEED * 0.6 }, dt)) return 'walk'
        state = 'asleep'
        nextZ = 1.5
        game.onChange()
      }
      // Curled up in the middle of the bed, facing you
      cat.root.position.y += (BED_HEIGHT * cat.size - cat.root.position.y) * (1 - Math.exp(-6 * dt))
      cat.turnTowards(camera.position, dt, 3)
      nextZ -= dt
      if (nextZ < 0) { nextZ = Z_EVERY; floatZ() }
      return 'sleep'
    },
  }
  return self
}
