// The cat as the rest of the game sees it: it can be painted, walked around and posed.
import { buildCat } from './model.js'
import { createAnimator } from './animation.js'

export class Cat {
  constructor(look, star) {
    const model = buildCat()
    this.root = model.root
    this.touch = model.touch
    this.paint = model.paint
    this.wearStar = model.wearStar
    this.animate = createAnimator(model)
    this.size = 1
    this.paint(look)
    this.wearStar(star)
  }

  setSize(size) {
    this.size = size
    this.root.scale.setScalar(size)
  }

  turnTowards({ x, z }, dt, rate) {
    const dx = x - this.root.position.x, dz = z - this.root.position.z
    if (Math.hypot(dx, dz) < 0.01) return
    const diff = Math.atan2(dx, dz) - this.root.rotation.y
    this.root.rotation.y += Math.atan2(Math.sin(diff), Math.cos(diff)) * Math.min(1, rate * dt)
  }

  // Takes a step towards a spot. Returns true on arrival.
  walkTo(spot, { speed, stopAt = 0.02 }, dt) {
    const p = this.root.position
    const dx = spot.x - p.x, dz = spot.z - p.z, distance = Math.hypot(dx, dz)
    this.turnTowards(spot, dt, 7)
    const left = distance - stopAt * this.size
    if (left <= 0.01) return true
    const step = Math.min(speed * this.size * dt, left) / distance
    p.x += dx * step
    p.z += dz * step
    return false
  }
}
