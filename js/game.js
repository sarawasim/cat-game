// The rules of the game. It knows nothing about AR, buttons or screens:
// it is given a scene and a camera, and calls onChange when the screen should update.
import * as THREE from 'three'
import { ACTIVITIES, BUTTON_ORDER } from './activities/index.js'
import { SIZES } from './config.js'
import { Hearts } from './hearts.js'

const floor = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)
const raycaster = new THREE.Raycaster()
const REACH = 8     // metres

export class Game {
  // `limits` keeps toys and cat away from furniture: { x, back, front } in metres. Leave out for no limits.
  // `bed` is where her bed is in the room, { x, z }. Leave out and a bed appears next to her for naps.
  constructor({ scene, camera, canvas, cat, limits, bed, onChange }) {
    Object.assign(this, { scene, camera, canvas, cat, limits, bed, onChange })
    this.hearts = new Hearts(scene, camera)
    this.placed = false
    this.sizeIndex = 0
    this.pose = 'idle'
    cat.root.visible = false
    scene.add(cat.root)

    this.activities = ACTIVITIES.map((create) => create(this))
    const rank = ({ button }) => (BUTTON_ORDER.indexOf(button.id) + 1) || 99
    this.tools = this.activities.filter((a) => a.button).sort((a, b) => rank(a) - rank(b))
    this.tool = this.tools[0]
    this.listen()
  }

  // ----- Touch -----

  listen() {
    let finger = null
    this.canvas.addEventListener('pointerdown', (e) => {
      if (finger !== null) return
      finger = e.pointerId
      this.touched(e, true)
    })
    window.addEventListener('pointermove', (e) => { if (e.pointerId === finger) this.touched(e, false) })
    const lift = (e) => {
      if (e.pointerId !== finger) return
      finger = null
      this.cat.stroke(null)
      this.tool.onRelease?.()
    }
    window.addEventListener('pointerup', lift)
    window.addEventListener('pointercancel', lift)
  }

  touched(e, isDown) {
    const r = this.canvas.getBoundingClientRect()
    this.camera.updateMatrixWorld()
    raycaster.setFromCamera(new THREE.Vector2(
      ((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), this.camera)
    const hit = raycaster.ray.intersectPlane(floor, new THREE.Vector3())
    const spot = hit && hit.distanceTo(raycaster.ray.origin) < REACH ? hit : null
    if (spot && this.limits) {
      const { x, back, front } = this.limits
      spot.x = THREE.MathUtils.clamp(spot.x, -x, x)
      spot.z = THREE.MathUtils.clamp(spot.z, back, front)
    }

    if (!this.placed) {
      if (isDown && spot) this.place(spot)
      return
    }
    // Some toys may pass over the cat without petting it.
    if (!this.tool.button.overCat && raycaster.intersectObject(this.cat.touch).length) {
      this.cat.stroke(raycaster.ray)
      for (const a of this.activities) a.onPet?.()
    } else if (spot || this.tool.button.anywhere) {
      this.cat.stroke(null)
      this.tool.onTouch(spot, isDown, raycaster.ray)
    }
  }

  // ----- Things the buttons do -----

  place(spot) {
    const { root } = this.cat
    root.position.copy(spot)
    root.rotation.y = Math.atan2(this.camera.position.x - spot.x, this.camera.position.z - spot.z)
    this.cat.stop()
    root.visible = this.placed = true
    this.cat.meow()
    this.onChange()
  }

  pickUp() {
    for (const a of this.activities) a.reset?.()
    this.placed = this.cat.root.visible = false
    this.tool = this.tools[0]
    this.onChange()
  }

  select(id) {
    this.tool.onRelease?.()
    if (this.tool.button.id !== id) this.tool.leave?.()
    this.tool = this.tools.find((t) => t.button.id === id)
    this.tool.onSelect?.()
    this.onChange()
  }

  nextSize() {
    this.sizeIndex = (this.sizeIndex + 1) % SIZES.length
    this.cat.setSize(SIZES[this.sizeIndex])
  }

  // ----- Every frame -----

  update(seconds) {
    const dt = Math.min(seconds, 0.1)
    this.hearts.update(dt)
    if (!this.placed) return

    let pose = null
    for (const a of this.activities) if ((pose = a.update(dt))) break
    if (!pose) {
      pose = 'idle'
      this.cat.turnTowards(this.camera.position, dt, 2)
    }
    this.pose = pose
    this.cat.animate(pose, dt)
  }
}
