// The cat as the rest of the game sees it: it can be painted, walked around and posed.
import { buildCat } from './model.js'
import { createAnimator } from './animation.js'
import { meow } from '../sound.js'

const MAX_TURN = 5.5    // radians per second
const ease = (rate, dt) => 1 - Math.exp(-rate * dt)
const clamp = (v, low, high) => Math.min(high, Math.max(low, v))

export class Cat {
  constructor(look, star) {
    const model = buildCat()
    this.root = model.root
    this.touch = model.touch
    this.paint = model.paint
    this.wearStar = model.wearStar
    this.animator = createAnimator(model)
    this.fur = model.fur
    this.body = model.body
    this.head = model.head
    this.legs = model.legs
    this.gaze = null                    // a point it looks up at, for the 'watch' and 'swat' poses
    this.reach = null                   // a point its front paws reach for, lying on its back
    this.height = model.body.position.y
    this.stroked = false
    this.size = 1
    this.velocity = { x: 0, z: 0 }      // how it is moving now, for a size 1 cat
    this.turning = 0                    // how fast it is turning now
    this.walked = this.turned = false
    this.paint(look)
    this.wearStar(star)
  }

  setSize(size) {
    this.size = size
    this.root.scale.setScalar(size)
  }

  // Shows a face for a moment: 'wink', 'tongue', 'hearts', 'stars', 'surprised' (see FACES in animation.js)
  feel(name) {
    this.animator.feel(name)
  }

  meow() {
    meow()
    this.animator.speak()
  }

  stop() {
    this.velocity.x = this.velocity.z = this.turning = 0
  }

  // Flattens the fur along a line from the screen, where a finger is. Call with nothing to let go.
  stroke(ray) {
    this.stroked = !!ray
    if (!ray) return
    this.root.updateMatrixWorld()
    const from = this.root.worldToLocal(ray.origin.clone())
    const to = this.root.worldToLocal(ray.origin.clone().add(ray.direction))
    this.fur.touch(from, to.sub(from).normalize())
  }

  // Turns gradually. Returns how far it still has to turn, in radians.
  turnTowards({ x, z }, dt, rate = 5) {
    const dx = x - this.root.position.x, dz = z - this.root.position.z
    // A spot right under its paws has no clear direction, so don't spin around.
    if (Math.hypot(dx, dz) < 0.06 * this.size) return 0
    let left = Math.atan2(dx, dz) - this.root.rotation.y
    left = Math.atan2(Math.sin(left), Math.cos(left))
    this.turning += (clamp(left * rate, -MAX_TURN, MAX_TURN) - this.turning) * ease(18, dt)
    this.turned = true
    return left
  }

  // Heads for a spot, with momentum, so it never starts or stops dead. Returns true on arrival.
  walkTo(spot, { speed, stopAt = 0.02 }, dt) {
    const p = this.root.position
    const dx = spot.x - p.x, dz = spot.z - p.z, distance = Math.hypot(dx, dz)
    const toTurn = this.turnTowards(spot, dt)
    const left = distance - stopAt * this.size
    if (left <= 0.01) return true

    const facing = Math.max(0, Math.cos(toTurn))                          // turn first, then go
    const slowing = clamp(left / (speed * 0.3 * this.size), 0.2, 1)
    const pace = speed * slowing * (0.12 + 0.88 * facing ** 2)
    this.steer((dx / distance) * pace, (dz / distance) * pace, ease(9, dt))
    this.walked = true
    return false
  }

  steer(x, z, amount) {
    this.velocity.x += (x - this.velocity.x) * amount
    this.velocity.z += (z - this.velocity.z) * amount
  }

  // Call once a frame, after any walking or turning.
  animate(pose, dt) {
    if (!this.walked) this.steer(0, 0, ease(12, dt))
    if (!this.turned) this.turning -= this.turning * ease(14, dt)
    this.walked = this.turned = false
    const { root, velocity, turning, size } = this
    root.rotation.y += turning * dt
    root.position.x += velocity.x * size * dt
    root.position.z += velocity.z * size * dt
    let lookUp = 0
    if (this.gaze) {
      const away = Math.hypot(this.gaze.x - root.position.x, this.gaze.z - root.position.z)
      lookUp = Math.atan2(this.gaze.y - root.position.y - 0.26 * size, Math.max(away, 0.02))
    }
    this.animator(pose, dt, { pace: Math.hypot(velocity.x, velocity.z), turning, lookUp, reachFor: this.reach })

    // Tell the fur how the cat is moving, seen from the cat's own point of view.
    const sin = Math.sin(root.rotation.y), cos = Math.cos(root.rotation.y)
    const rising = dt > 0 ? (this.body.position.y - this.height) / dt : 0
    this.height = this.body.position.y
    this.fur.move(dt, {
      speed: { x: velocity.x * cos - velocity.z * sin, y: rising, z: velocity.x * sin + velocity.z * cos },
      turning,
      touched: this.stroked,
    })
  }
}
