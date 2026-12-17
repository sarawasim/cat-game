import { WALK_SPEED } from '../config.js'
import { meow } from '../sound.js'

export function call({ cat }) {
  let target = null

  return {
    button: { id: 'call', label: 'Call', icon: '<path d="M12 3v9M12 21a2 2 0 100-4 2 2 0 000 4zM8 8l4 4 4-4"/>' },
    hint: (name) => `Tap the floor to call ${name}. Rub ${name} to hear a purr!`,
    onTouch(spot, isDown) { if (isDown) { target = spot; meow() } },
    reset: () => { target = null },
    update(dt) {
      if (!target) return null
      if (!cat.walkTo(target, { speed: WALK_SPEED }, dt)) return 'walk'
      target = null
      return null
    },
  }
}
