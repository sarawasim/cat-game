// The cozy 3D room: the backdrop of the start screen, and play without a camera.
// The furniture is in scenery.js.
import * as THREE from 'three'
import { BED, buildCozyRoom, ROOM_LIMITS } from './scenery.js'

export function createRoom(canvas, onFrame) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true })
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
  const scene = new THREE.Scene()
  scene.background = new THREE.Color('#6d5570')
  const camera = new THREE.PerspectiveCamera(45, 1, 0.01, 50)

  // Evening light: soft and warm overall, with cool moonlight from the window behind
  scene.add(new THREE.HemisphereLight('#fff0e8', '#c9a09a', 2.05))
  const front = new THREE.DirectionalLight('#fff0d8', 1.45)
  front.position.set(1.4, 1.8, 2.4)
  const moon = new THREE.DirectionalLight('#9aa4ff', 1.1)
  moon.position.set(-0.8, 1.6, -2)
  scene.add(front, moon)

  const updateScenery = buildCozyRoom(scene)
  let running = true, closeUp = true

  function frameView() {
    if (!running) return
    renderer.setSize(innerWidth, innerHeight, false)
    camera.aspect = innerWidth / innerHeight
    if (closeUp) {
      camera.position.set(0.22, 0.27, 1.2)
      camera.lookAt(0, 0.185, 0)
      // Shift the picture up so that the cat sits above the start card.
      camera.setViewOffset(innerWidth, innerHeight, 0, innerHeight * 0.2, innerWidth, innerHeight)
    } else {
      camera.position.set(0, 0.62, 1.62)
      camera.lookAt(0, 0.25, 0)
      camera.clearViewOffset()
    }
    camera.updateProjectionMatrix()
  }
  addEventListener('resize', frameView)
  frameView()

  let last = performance.now()
  requestAnimationFrame(function frame(now) {
    if (!running) return
    const dt = Math.min(0.1, Math.max(0, now - last) / 1000)
    last = now
    onFrame(dt)
    updateScenery(dt)
    renderer.render(scene, camera)
    requestAnimationFrame(frame)
  })

  return {
    scene, camera, canvas, limits: ROOM_LIMITS, bed: BED,
    showWholeRoom() { closeUp = false; frameView() },
    stop() {
      running = false
      removeEventListener('resize', frameView)
      renderer.dispose()
    },
  }
}
