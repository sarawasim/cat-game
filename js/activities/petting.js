import { createLoveMeter } from '../love-meter.js'
import { setupTreasure } from '../treasure.js'
import { purr } from '../sound.js'

export function petting(game) {
  const love = createLoveMeter(game)
  setupTreasure()
  let timeLeft = 0, nextHeart = 0

  return {
    onPet: () => { timeLeft = 1.2; love.pet() },
    reset: () => { timeLeft = 0; purr(false); love.hide() },
    update(dt) {
      love.update(dt)
      timeLeft = Math.max(0, timeLeft - dt)
      purr(timeLeft > 0)
      if (!timeLeft) return null
      nextHeart -= dt
      if (nextHeart <= 0) { game.hearts.add(game.cat); nextHeart = 0.45 }
      return 'petted'
    },
  }
}
