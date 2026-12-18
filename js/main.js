// Connects the screen, the game and the two ways to play.
import { Cat } from './cat/index.js'
import { Game } from './game.js'
import { prepareAR, preloadAR, runAR } from './modes/ar.js'
import { createRoom } from './modes/room.js'
import { addCamera } from './photo.js'
import { startSound } from './sound.js'
import * as ui from './ui.js'

const cat = new Cat(ui.catLook(), ui.starColors())
let game = null
let warning = ''

const room = createRoom(document.getElementById('view'), (dt) => {
  if (game) game.update(dt)
  else cat.animate('idle', dt)
})
room.scene.add(cat.root)
cat.root.rotation.y = 0.15

function beginGame({ scene, camera, canvas, limits, bed }) {
  game = new Game({ scene, camera, canvas, cat, limits, bed, onChange: () => ui.refresh(game, warning) })
  ui.buildToolbar(game)
  ui.refresh(game, warning)
  addCamera(game, ui.catName)
  window.game = game      // handy for trying things in the browser console
}

function playRoom() {
  startSound()
  room.askForPlace()            // for the real weather out of the window; Vancouver if she says no
  ui.hideStartScreen()
  room.showWholeRoom()
  beginGame(room)
  game.place({ x: 0, y: 0, z: 0 })
}

async function playAR() {
  startSound()
  ui.showStarting()
  try { await prepareAR() } catch (e) { ui.showError(e.message); return }

  // The AR engine needs a canvas of its own.
  room.stop()
  const canvas = room.canvas.cloneNode()
  room.canvas.replaceWith(canvas)
  ui.hideStartScreen()
  ui.showHint('Starting the camera…')

  runAR(canvas, {
    onReady: beginGame,
    onFrame: (dt) => game?.update(dt),
    onTracking(isGood) {
      warning = isGood ? '' : 'Move slowly and point at the floor.'
      if (game) ui.refresh(game, warning)
    },
    onError: (message) => ui.showError(message, { reload: true }),
  })
}

ui.setupStartScreen({
  onPickCat: (look) => cat.paint(look),
  onPickStar: (colors) => cat.wearStar(colors),
  onPlayAR: playAR,
  onPlayRoom: playRoom,
})
preloadAR()

// Stop pinch-zoom and double-tap zoom on iPhone/iPad (Safari ignores user-scalable=no)
for (const type of ['gesturestart', 'gesturechange', 'gestureend']) {
  document.addEventListener(type, (e) => e.preventDefault(), { passive: false })
}
document.addEventListener('touchmove', (e) => {
  if (e.touches.length > 1) e.preventDefault()
}, { passive: false })
let lastTap = 0
document.addEventListener('touchend', (e) => {
  const now = Date.now()
  if (now - lastTap < 300 && !e.target.closest('input, textarea')) e.preventDefault()
  lastTap = now
}, { passive: false })
