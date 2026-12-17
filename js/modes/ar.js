// Real-room AR, using the free 8th Wall engine to follow the floor.
import * as THREE from 'three'
import { CAMERA_HEIGHT } from '../config.js'
import { addLights } from '../shapes.js'

const ENGINE = 'https://cdn.jsdelivr.net/npm/@8thwall/engine-binary@1.0.0/dist/xr.js'
const EXTRAS = 'https://cdn.jsdelivr.net/npm/@8thwall/xrextras@1.0.0/dist/xrextras.js'

const addScript = (src, data = {}) => new Promise((resolve, reject) => {
  const s = document.createElement('script')
  Object.assign(s, { src, async: true, crossOrigin: 'anonymous', onload: resolve, onerror: () => reject(new Error('load')) })
  Object.assign(s.dataset, data)
  document.head.append(s)
})

let loading = null
function loadEngine() {
  return loading ||= (() => {
    window.THREE = { ...THREE }     // the engine looks for three.js here
    const ready = new Promise((resolve) => {
      if (window.XR8) resolve()
      else addEventListener('xrloaded', resolve, { once: true })
    })
    return Promise.all([
      addScript(ENGINE, { preloadChunks: 'slam' }).then(() => ready), addScript(EXTRAS),
    ]).catch((e) => { loading = null; throw e })
  })()
}

// Starts the download early on tablets and phones, so that Play feels quick.
export function preloadAR() {
  if (matchMedia('(pointer: coarse)').matches && window.isSecureContext) loadEngine().catch(() => {})
}

// Asks for what AR needs. Must be called straight from a tap.
// Throws an error with a friendly message if AR can't be used.
export async function prepareAR() {
  if (!window.isSecureContext || !navigator.mediaDevices) {
    throw new Error('The camera only works when this page is opened from an https:// address.')
  }
  // Safari only shows its motion question right after a tap, so this comes first.
  if (window.DeviceMotionEvent?.requestPermission) {
    const answer = await DeviceMotionEvent.requestPermission().catch(() => 'denied')
    if (answer !== 'granted') {
      throw new Error('The game needs motion access to keep the cat on the floor. Close this tab, open it again and choose Allow.')
    }
  }
  await loadEngine().catch(() => {
    throw new Error('The AR part could not be downloaded. Check the internet connection and try again.')
  })
  const { XR8 } = window
  if (!XR8.XrDevice.isDeviceBrowserCompatible({ allowedDevices: XR8.XrConfig.device().MOBILE })) {
    throw new Error('AR needs an iPad, iPhone or Android phone. You can still play without the camera here.')
  }
}

export function runAR(canvas, { onReady, onFrame, onTracking, onError }) {
  const { XR8, XRExtras } = window
  const fail = (message) => { XR8.stop(); onError(message) }
  let last = 0

  XR8.XrController.configure({ scale: 'responsive', disableWorldTracking: false })
  XR8.addCameraPipelineModules([
    XR8.GlTextureRenderer.pipelineModule(),
    XR8.Threejs.pipelineModule(),
    XR8.XrController.pipelineModule(),
    XRExtras.FullWindowCanvas.pipelineModule(),
    {
      name: 'cat-game',
      onStart() {
        const { scene, camera } = XR8.Threejs.xrScene()
        addLights(scene)
        camera.position.set(0, CAMERA_HEIGHT, 0)
        XR8.XrController.updateCameraProjectionMatrix({ origin: camera.position, facing: camera.quaternion })
        last = performance.now()
        onReady({ scene, camera, canvas })
      },
      onUpdate() {
        const now = performance.now()
        onFrame((now - last) / 1000)
        last = now
      },
      onCameraStatusChange({ status }) {
        if (status === 'failed') fail('The camera could not start. Allow camera access for this page, then try again.')
      },
      onException(error) {
        console.error(error)
        fail('Something went wrong with AR. Try again, or play without the camera.')
      },
      listeners: [{
        event: 'reality.trackingstatus',
        process: ({ detail }) => onTracking(detail.status !== 'LIMITED' || detail.reason === 'INITIALIZING'),
      }],
    },
  ])
  XR8.run({ canvas, allowedDevices: XR8.XrConfig.device().MOBILE })
}
