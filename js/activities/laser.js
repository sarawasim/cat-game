import { CHASE_SPEED } from '../config.js'
import { ball, flat, floorCircle, group } from '../shapes.js'
import { playClip } from '../clips.js'

function makeDot() {
  return group([0, 0, 0],
    ball(flat('#ff2a2a'), [0.03, 0.006, 0.03], [0, 0.004, 0]),
    floorCircle(0.035, flat('#ff2a2a', { transparent: true, opacity: 0.35, depthWrite: false })))
}

export function laser({ scene, cat }) {
  const dot = makeDot()
  let on = false, close = false, playing = null

  const turnOff = () => { on = close = false; scene.remove(dot); playing?.stop(); playing = null }

  return {
    button: { id: 'laser', group: 'games', overCat: true, label: 'Laser', icon: '<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3"/>' },
    hint: (name) => `Drag your finger on the floor and ${name} will chase it!`,
    onTouch(spot) {
      if (!on) playing = playClip('playing', { loop: true })
      on = true
      scene.add(dot)
      dot.position.copy(spot)
    },
    onRelease: turnOff,
    reset: turnOff,
    update(dt) {
      if (!on) return null
      // Once close, it keeps pouncing until the dot has clearly moved away. Without this
      // margin it would flip between running and pouncing many times a second.
      const distance = dot.position.distanceTo(cat.root.position) / cat.size
      if (close) close = distance < 0.32
      if (close) {
        cat.turnTowards(dot.position, dt)
        return 'pounce'
      }
      close = cat.walkTo(dot.position, { speed: CHASE_SPEED, stopAt: 0.2 }, dt)
      return close ? 'pounce' : 'run'
    },
  }
}
