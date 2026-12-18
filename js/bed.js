// A cozy square cat bed: a soft cushion with plush walls round the back and sides, open at the front,
// and a little blanket draped over the back. The open side is its front (+z): turn it to face you.
import * as THREE from 'three'
import { blobShadow, group, mesh } from './shapes.js'

// ---------- Easy things to change ----------
const WALL = '#f4eee9'              // fluffy white
const CUSHION = '#f3e0d6'              // a little warmer, so it shows against the white
const BLANKET = '#f4b6c4'
const BLANKET_LINES = '#fde3ea'       // its soft checked pattern
export const BED_HEIGHT = 0.045     // how high she lies when she's in it, in metres

const BACK = 0.19                    // how far back the back wall is
const fluffy = (color) => new THREE.MeshStandardMaterial({ color, roughness: 1 })

// A soft checked blanket, draped over the back wall: part of it hangs down inside onto the
// cushion and part hangs down outside.
function makeBlanket() {
  const picture = document.createElement('canvas')
  picture.width = picture.height = 128
  const g = picture.getContext('2d')
  g.fillStyle = BLANKET
  g.fillRect(0, 0, 128, 128)
  g.fillStyle = BLANKET_LINES
  g.globalAlpha = 0.55
  for (let i = 0; i < 4; i++) { g.fillRect(i * 32 + 12, 0, 8, 128); g.fillRect(0, i * 32 + 12, 128, 8) }
  const texture = new THREE.CanvasTexture(picture)
  texture.colorSpace = THREE.SRGBColorSpace

  const cloth = new THREE.PlaneGeometry(1, 1, 28, 28), p = cloth.attributes.position
  const wallTop = 0.09, wallRound = 0.066                      // the shape of the wall it lies over
  for (let i = 0; i < p.count; i++) {
    const along = p.getX(i) * 0.26, across = p.getY(i) * 0.3      // across: + is outside the bed
    const over = Math.abs(across) < wallRound
      ? wallTop + Math.sqrt(wallRound ** 2 - across ** 2)
      : wallTop - (Math.abs(across) - wallRound) * 1.3
    const y = Math.max(across < 0 ? 0.052 : 0.004, over) + 0.005 + Math.sin(along * 40 + across * 9) * 0.0025   // soft folds
    p.setXYZ(i, along, y, -(BACK + across))
  }
  cloth.computeVertexNormals()
  const blanket = new THREE.Mesh(cloth, new THREE.MeshStandardMaterial({ map: texture, roughness: 1, side: THREE.DoubleSide }))
  const holder = new THREE.Group()
  holder.add(blanket)
  return holder
}

export function makeBed() {
  // The cushion she lies on: a soft, puffy square
  const square = new THREE.Shape(), w = 0.2, d = 0.17, r = 0.06
  square.moveTo(-w + r, -d)
  square.lineTo(w - r, -d); square.quadraticCurveTo(w, -d, w, -d + r)
  square.lineTo(w, d - r); square.quadraticCurveTo(w, d, w - r, d)
  square.lineTo(-w + r, d); square.quadraticCurveTo(-w, d, -w, d - r)
  square.lineTo(-w, -d + r); square.quadraticCurveTo(-w, -d, -w + r, -d)
  const puffy = new THREE.ExtrudeGeometry(square, { depth: 0.02, bevelEnabled: true, bevelThickness: 0.016, bevelSize: 0.03, bevelSegments: 6, curveSegments: 10 })
  const cushion = mesh(puffy, fluffy(CUSHION), [0, 0.016, 0])
  cushion.rotation.x = -Math.PI / 2

  // One soft roll that wraps round the sides and back in a U, open at the front
  const side = 0.225, front = 0.1, corner = 0.09
  const path = new THREE.CurvePath()
  const at = (x, z) => new THREE.Vector3(x, 0.075 + 0.015 * Math.min(1, Math.max(0, (front - z) / (front + BACK))), z)
  path.add(new THREE.LineCurve3(at(-side, front), at(-side, -BACK + corner)))
  path.add(new THREE.QuadraticBezierCurve3(at(-side, -BACK + corner), at(-side, -BACK), at(-side + corner, -BACK)))
  path.add(new THREE.LineCurve3(at(-side + corner, -BACK), at(side - corner, -BACK)))
  path.add(new THREE.QuadraticBezierCurve3(at(side - corner, -BACK), at(side, -BACK), at(side, -BACK + corner)))
  path.add(new THREE.LineCurve3(at(side, -BACK + corner), at(side, front)))
  const wallLook = fluffy(WALL)
  const wall = mesh(new THREE.TubeGeometry(path, 120, 0.058, 24), wallLook)
  const ends = [at(-side, front), at(side, front)].map((p) => mesh(new THREE.SphereGeometry(0.058, 24, 16), wallLook, [p.x, p.y, p.z]))

  const blanket = makeBlanket()
  blanket.position.x = 0.06

  return group([0, 0, 0], cushion, wall, ...ends, blanket, blobShadow(0.62, 0.52))
}
