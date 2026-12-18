// When a game is over: she sits up facing you, winks with a head tilt, and sparkles,
// and a shower of stars leaves some behind to collect.
import { sparkle } from '../sparkle.js'
import { starShower } from '../treasure.js'

// ---------- Easy things to change ----------
const SECONDS = 2.4

export function celebration({ cat, camera }) {
  let left = 0
  return {
    start() {
      left = SECONDS
      sparkle({ cat, camera })
      starShower({ cat, camera })
    },
    stop() { left = 0 },
    // Gives the pose while celebrating, or null once it's over.
    update(dt) {
      if (left <= 0) return null
      left -= dt
      cat.turnTowards(camera.position, dt, 4)
      return 'proud'
    },
  }
}
