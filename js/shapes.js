// Small helpers for building things out of simple 3D shapes.
import * as THREE from 'three'

const ballShape = new THREE.SphereGeometry(0.5, 40, 28)

export const matte = (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.85 })
export const flat = (color, extra = {}) => new THREE.MeshBasicMaterial({ color, ...extra })

export function mesh(geometry, material, [x, y, z] = [0, 0, 0], scale) {
  const m = new THREE.Mesh(geometry, material)
  m.position.set(x, y, z)
  if (scale) m.scale.set(...scale)
  return m
}

export const ball = (material, size, at) => mesh(ballShape, material, at, size)

export function group(at = [0, 0, 0], ...children) {
  const g = new THREE.Group()
  g.position.set(...at)
  if (children.length) g.add(...children)
  return g
}

export function floorCircle(radius, material, y = 0.003) {
  const m = mesh(new THREE.CircleGeometry(radius, 64), material, [0, y, 0])
  m.rotation.x = -Math.PI / 2
  return m
}

export function blobShadow(w, d) {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d')
  const fade = g.createRadialGradient(64, 64, 8, 64, 64, 64)
  fade.addColorStop(0, 'rgba(0,0,0,.42)')
  fade.addColorStop(1, 'rgba(0,0,0,0)')
  g.fillStyle = fade
  g.fillRect(0, 0, 128, 128)
  const m = mesh(new THREE.PlaneGeometry(w, d),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }), [0, 0.002, 0])
  m.rotation.x = -Math.PI / 2
  return m
}

export function addLights(scene) {
  scene.add(new THREE.HemisphereLight('#ffffff', '#f3ddcf', 2.5))
  const sun = new THREE.DirectionalLight('#fff4e0', 1.3)
  sun.position.set(1, 3, 2.5)
  scene.add(sun)
}
