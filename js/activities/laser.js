import { CHASE_SPEED } from '../config.js'
import { ball, flat, floorCircle, group } from '../shapes.js'

function makeDot() {
  return group([0, 0, 0],
    ball(flat('#ff2a2a'), [0.03, 0.006, 0.03], [0, 0.004, 0]),
    floorCircle(0.035, flat('#ff2a2a', { transparent: true, opacity: 0.35, depthWrite: false })))
}

export function laser({ scene, cat }) {
  const dot = makeDot()
  let on = false

  const turnOff = () => { on = false; scene.remove(dot) }

  return {
    button: { id: 'laser', label: 'Laser', icon: '<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3"/>' },
    hint: (name) => `Drag your finger on the floor and ${name} will chase it!`,
    onTouch(spot) {
      on = true
      scene.add(dot)
      dot.position.copy(spot)
    },
    onRelease: turnOff,
    reset: turnOff,
    update(dt) {
      if (!on) return null
      return cat.walkTo(dot.position, { speed: CHASE_SPEED, stopAt: 0.2 }, dt) ? 'pounce' : 'run'
    },
  }
}
