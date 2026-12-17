// Little hearts that float up from the cat.
import * as THREE from 'three'

const shape = new THREE.Shape()
shape.moveTo(0, -0.02)
shape.bezierCurveTo(-0.035, 0.005, -0.018, 0.03, 0, 0.013)
shape.bezierCurveTo(0.018, 0.03, 0.035, 0.005, 0, -0.02)
const geometry = new THREE.ShapeGeometry(shape)
const material = new THREE.MeshBasicMaterial({ color: '#ff5d7d', side: THREE.DoubleSide })
const LIFE = 1.5

export class Hearts {
  constructor(scene, camera) { Object.assign(this, { scene, camera, items: [] }) }

  add(cat) {
    const heart = new THREE.Mesh(geometry, material), { size } = cat
    heart.position.copy(cat.root.position)
      .add(new THREE.Vector3((Math.random() - 0.5) * 0.22 * size, 0.33 * size, 0))
    this.scene.add(heart)
    this.items.push({ heart, size, age: 0 })
  }

  update(dt) {
    this.items = this.items.filter((item) => {
      const { heart, size } = item
      item.age += dt
      heart.position.y += 0.15 * size * dt
      heart.scale.setScalar(Math.max(0.01, 1 - item.age / LIFE) * 1.3 * size)
      heart.quaternion.copy(this.camera.quaternion)
      if (item.age < LIFE) return true
      this.scene.remove(heart)
      return false
    })
  }
}
