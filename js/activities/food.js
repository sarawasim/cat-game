import * as THREE from 'three'
import { EATING_SECONDS, WALK_SPEED } from '../config.js'
import { ball, blobShadow, group, matte, mesh } from '../shapes.js'
import { sparkle } from '../sparkle.js'

function makeBowl() {
  const kibble = matte('#8a5633')
  const bowl = group([0, 0, 0],
    mesh(new THREE.CylinderGeometry(0.058, 0.066, 0.03, 40), matte('#ff8fa3'), [0, 0.015, 0]),
    ball(matte('#fff3e6'), [0.108, 0.012, 0.108], [0, 0.03, 0]),
    blobShadow(0.2, 0.2))
  for (let i = 0; i < 26; i++) {
    const a = i * 2.4, r = 0.0078 * Math.sqrt(i)
    bowl.add(ball(kibble, [0.017, 0.013, 0.017], [Math.cos(a) * r, 0.038 - r * 0.1, Math.sin(a) * r]))
  }
  return bowl
}

export function food({ scene, cat, hearts, camera }) {
  let bowl = null, timeLeft = 0

  const clear = () => { if (bowl) scene.remove(bowl); bowl = null }

  return {
    button: { id: 'food', label: 'Food', icon: '<path d="M3 12h18l-2 7H5zM7 8.5h.01M12 7h.01M17 8.5h.01"/>' },
    hint: () => 'Tap the floor to put down some food.',
    onTouch(spot, isDown) {
      if (!isDown) return
      clear()
      bowl = makeBowl()
      bowl.position.copy(spot)
      bowl.scale.setScalar(cat.size)
      scene.add(bowl)
      timeLeft = EATING_SECONDS
    },
    reset: clear,
    update(dt) {
      if (!bowl) return null
      if (!cat.walkTo(bowl.position, { speed: WALK_SPEED, stopAt: 0.2 }, dt)) return 'walk'
      timeLeft -= dt
      if (timeLeft > 0) return 'eat'
      clear()
      hearts.add(cat)
      sparkle({ cat, camera })
      cat.meow()
      return null
    },
  }
}
