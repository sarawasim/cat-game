// Food and milk. Tap the floor: a bowl appears, a box (or a carton) pours into it while the
// kitten sits and begs with big puppy eyes, and then she eats (or laps up the milk).
import * as THREE from 'three'
import { EATING_SECONDS, WALK_SPEED } from '../config.js'
import { ball, blobShadow, group, matte, mesh } from '../shapes.js'
import { sparkle } from '../sparkle.js'
import { pourSound } from '../pour-sound.js'
import { playClip } from '../clips.js'

// ---------- Easy things to change ----------
const POUR_SECONDS = 2.4
const POUR_HEIGHT = 0.38           // how high above the bowl the box pours from, in metres
const BOX_SIZE = 1.5               // how big the box and carton are; 1 is small
const KIBBLE_COLOR = '#8a5633'
const FOOD = { bowl: '#ff8fa3', box: '#ff9fb6', flap: '#ffd36e', star: '#ffc93c' }
const MILK = { bowl: '#8fd0f2', inside: '#d3ecf8', carton: '#ffffff', top: '#6fb8ec', band: '#6fb8ec', heart: '#ff7f9c' }

const KIBBLES = 26
const APPEAR = 0.35, TIP = 0.5, BACK = 0.45, AWAY = 0.3      // seconds
const DONE_POURING = APPEAR + TIP + POUR_SECONDS
const GONE = DONE_POURING + BACK + AWAY
const pop = (t) => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2   // overshoots a little, then settles
const smooth = (t) => t * t * (3 - 2 * t)
const clamp01 = (t) => Math.min(1, Math.max(0, t))

// ---------- Things to look at ----------

function starShape(r) {
  const s = new THREE.Shape()
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + (i * Math.PI) / 5, d = i % 2 ? r * 0.45 : r
    s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * d, Math.sin(a) * d)
  }
  return new THREE.ShapeGeometry(s)
}

function heartShape(r) {
  const s = new THREE.Shape()
  s.moveTo(0, -r)
  s.bezierCurveTo(-r * 1.6, 0, -r * 0.7, r * 1.25, 0, r * 0.45)
  s.bezierCurveTo(r * 0.7, r * 1.25, r * 1.6, 0, 0, -r)
  return new THREE.ShapeGeometry(s)
}

// The same little picture on the front and the back
function decal(geometry, color, at, depth) {
  return [1, -1].map((side) => {
    const m = mesh(geometry, matte(color), [at[0], at[1], side * (depth / 2 + 0.0006)])
    if (side < 0) m.rotation.y = Math.PI
    return m
  })
}

// A cereal-style box of kibble. Its pouring corner is at (0, 0, 0).
function makeBox(side) {
  const w = 0.075, h = 0.11, d = 0.04, x = side * w / 2
  return group([0, 0, 0],
    mesh(new THREE.BoxGeometry(w, h, d), matte(FOOD.box), [x, -h / 2, 0]),
    mesh(new THREE.BoxGeometry(w * 1.02, 0.014, d * 1.04), matte(FOOD.flap), [x, -0.007, 0]),
    ...decal(starShape(0.02), FOOD.star, [x, -h * 0.55], d))
}

// A milk carton with a pointy top. Its pouring corner is at (0, 0, 0).
function makeCarton(side) {
  const w = 0.058, h = 0.085, d = 0.058, x = side * w / 2
  const roof = new THREE.Shape()
  roof.moveTo(-w / 2, 0)
  roof.lineTo(w / 2, 0)
  roof.lineTo(0, 0.026)
  roof.closePath()
  const top = mesh(new THREE.ExtrudeGeometry(roof, { depth: d, bevelEnabled: false }), matte(MILK.top), [x, -0.016, -d / 2])
  return group([0, 0, 0],
    mesh(new THREE.BoxGeometry(w, h, d), matte(MILK.carton), [x, -0.016 - h / 2, 0]),
    top,
    mesh(new THREE.BoxGeometry(w * 1.01, 0.016, d * 1.01), matte(MILK.band), [x, -0.016 - h * 0.3, 0]),
    ...decal(heartShape(0.011), MILK.heart, [x, -0.016 - h * 0.62], d))
}

function makeMeal(kind, side) {
  const isMilk = kind === 'milk'
  const bowl = group([0, 0, 0],
    isMilk
      ? mesh(new THREE.CylinderGeometry(0.068, 0.058, 0.024, 40), matte(MILK.bowl), [0, 0.012, 0])
      : mesh(new THREE.CylinderGeometry(0.058, 0.066, 0.03, 40), matte(FOOD.bowl), [0, 0.015, 0]),
      ball(matte(isMilk ? MILK.inside : '#fff3e6'), isMilk ? [0.118, 0.01, 0.118] : [0.108, 0.012, 0.108], [0, isMilk ? 0.024 : 0.03, 0]),
    blobShadow(0.2, 0.2))

  let contents
  if (isMilk) {
    // Milk is a white pool that spreads out as it pours, and shrinks as she drinks.
    const white = new THREE.MeshStandardMaterial({ color: '#fffefa', roughness: 0.35, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })
    const milk = mesh(new THREE.CircleGeometry(0.056, 48), white, [0, 0.0298, 0])
    milk.rotation.x = -Math.PI / 2
    bowl.add(milk)
    contents = (fill) => { milk.visible = fill > 0.02; milk.scale.setScalar(0.12 + 0.88 * Math.sqrt(fill)) }
  } else {
    const kibble = matte(KIBBLE_COLOR), pieces = []
    for (let i = 0; i < KIBBLES; i++) {
      const a = i * 2.4, r = 0.0078 * Math.sqrt(i)
      pieces.push(ball(kibble, [0.017, 0.013, 0.017], [Math.cos(a) * r, 0.038 - r * 0.1, Math.sin(a) * r]))
    }
    bowl.add(...pieces)
    // Fills from the middle outwards, and is eaten from the outside in.
    contents = (fill) => pieces.forEach((p, i) => { p.visible = i < fill * KIBBLES })
  }

  const pourer = group([0, POUR_HEIGHT, 0], isMilk ? makeCarton(side) : makeBox(side))
  bowl.add(pourer)

  // While pouring: falling kibble, or a stream of milk
  const falling = []
  const stream = mesh(new THREE.CylinderGeometry(0.0045, 0.006, 1, 12, 1, true), matte('#fffefa'), [0, 0, 0])
  stream.visible = false
  if (isMilk) bowl.add(stream)
  let nextPiece = 0

  function pour(dt, on) {
    if (isMilk) {
      stream.visible = on
      const top = POUR_HEIGHT, bottom = 0.029
      stream.scale.set(1 + Math.sin(performance.now() / 70) * 0.12, top - bottom, 1)
      stream.position.y = (top + bottom) / 2
      return
    }
    nextPiece -= dt
    if (on && nextPiece < 0) {
      nextPiece = 0.06
      const piece = ball(matte(KIBBLE_COLOR), [0.016, 0.012, 0.016], [0, POUR_HEIGHT - 0.01, 0])
      piece.userData.v = new THREE.Vector3((Math.random() - 0.5) * 0.06, 0, (Math.random() - 0.5) * 0.06)
      bowl.add(piece)
      falling.push(piece)
    }
    for (let i = falling.length - 1; i >= 0; i--) {
      const p = falling[i], v = p.userData.v
      v.y -= 2.6 * dt                                // cartoon gravity, slower than real
      p.position.addScaledVector(v, dt)
      p.rotation.x += dt * 9
      if (p.position.y < 0.04) { bowl.remove(p); falling.splice(i, 1) }
    }
  }

  // Plays the pouring for `t` seconds since the bowl appeared. Returns how full the bowl is.
  function play(t, dt) {
    const tilt = smooth(clamp01((t - APPEAR) / TIP)) - smooth(clamp01((t - DONE_POURING) / BACK))
    pourer.rotation.z = side * (isMilk ? 2.1 : 2.3) * tilt
    const size = t < APPEAR ? pop(clamp01(t / APPEAR)) : 1 - smooth(clamp01((t - DONE_POURING - BACK) / AWAY))
    pourer.scale.setScalar(Math.max(0.001, size) * BOX_SIZE)
    pourer.visible = t < GONE
    const pouring = t > APPEAR + TIP * 0.8 && t < DONE_POURING
    pour(dt, pouring)
    return clamp01((t - APPEAR - TIP * 0.6) / POUR_SECONDS)
  }

  contents(0)
  return { bowl, play, contents }
}

// ---------- The activity ----------

function feeder(kind, button) {
  return function (game) {
    const { scene, cat, hearts, camera } = game
    let meal = null, time = 0, eaten = 0, sound = null, munching = null, begSpot = null, lookAt = null, eatSpot = null

    const clear = () => {
      if (meal) scene.remove(meal.bowl)
      meal = null
      sound?.stop()
      munching?.stop()
      sound = munching = null
    }

    const self = {
      button,
      hint: () => kind === 'milk' ? 'Tap the floor to pour some milk.' : 'Tap the floor to pour some food.',
      onTouch(spot, isDown) {
        if (!isDown) return
        for (const a of game.activities) if (a !== self && a.hasMeal?.()) a.reset()
        clear()
        // The box hangs on the side away from the kitten, so she can't bump into it.
        const facing = Math.atan2(camera.position.x - spot.x, camera.position.z - spot.z)
        const right = new THREE.Vector3(Math.cos(facing), 0, -Math.sin(facing))
        const side = cat.root.position.clone().sub(spot).dot(right) > 0 ? -1 : 1
        meal = makeMeal(kind, side)
        meal.bowl.position.copy(spot)
        meal.bowl.rotation.y = facing
        meal.bowl.scale.setScalar(cat.size)
        // She waits beside the bowl, on the other side from the box, half turned towards you.
        begSpot = spot.clone().addScaledVector(right, -side * 0.2 * cat.size)
        // She eats from behind the bowl, so she faces you.
        const away = spot.clone().sub(camera.position).setY(0).normalize()
        eatSpot = spot.clone().addScaledVector(away, (kind === 'milk' ? 0.17 : 0.2) * cat.size)
        lookAt = spot.clone().add(camera.position.clone().setY(0).sub(spot).setY(0).normalize().multiplyScalar(0.25 * cat.size))
        scene.add(meal.bowl)
        time = eaten = 0
        sound = pourSound(kind, APPEAR + TIP * 0.8, POUR_SECONDS)
      },
      hasMeal: () => !!meal,
      reset: clear,
      update(dt) {
        if (!meal) return null
        time += dt
        const poured = meal.play(time, dt)
        if (!eaten) meal.contents(poured)
        if (time < DONE_POURING + 0.2) {
          if (!cat.walkTo(begSpot, { speed: WALK_SPEED }, dt)) return 'walk'
          cat.turnTowards(lookAt, dt, 4)
          return 'beg'
        }
        if (!cat.walkTo(eatSpot, { speed: WALK_SPEED }, dt)) return 'walk'
        cat.turnTowards(meal.bowl.position, dt, 6)
        if (!eaten) munching = playClip(kind === 'milk' ? 'drinking' : 'eatFood', { loop: true })
        eaten += dt / EATING_SECONDS
        meal.contents(1 - eaten * 0.85)
        if (eaten < 1) return kind === 'milk' ? 'drink' : 'eat'
        clear()
        hearts.add(cat)
        sparkle({ cat, camera })
        cat.meow()
        return null
      },
    }
    return self
  }
}

export const food = feeder('food', { id: 'food', label: 'Food', icon: '<path d="M3 12h18l-2 7H5zM7 8.5h.01M12 7h.01M17 8.5h.01"/>' })
export const milk = feeder('milk', { id: 'milk', label: 'Milk', icon: '<path d="M8 3h8v3l2 3v12H6V9l2-3zM6 9h12"/>' })
