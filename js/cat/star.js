// A chunky little star the cat wears, in one colour or a blend of several.
import * as THREE from 'three'

export function starShape(radius, depth = radius * 0.35) {
  const s = new THREE.Shape(), corners = []
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? radius * 0.56 : radius
    corners.push(new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r))
  }
  // Round every corner a little.
  const between = (a, b, t) => a.clone().lerp(b, t)
  corners.forEach((c, i) => {
    const before = between(c, corners[(i + 9) % 10], 0.28), after = between(c, corners[(i + 1) % 10], 0.28)
    if (i) s.lineTo(before.x, before.y)
    else s.moveTo(before.x, before.y)
    s.quadraticCurveTo(c.x, c.y, after.x, after.y)
  })
  return new THREE.ExtrudeGeometry(s, {
    depth, curveSegments: 6, bevelEnabled: true, bevelSize: radius * 0.14, bevelThickness: radius * 0.16, bevelSegments: 5,
  })
}

export const starMaterial = () => new THREE.MeshStandardMaterial({
  vertexColors: true, roughness: 0.35, emissive: '#ffffff', emissiveIntensity: 0.06,
})

// Blends the colours around the star.
export function paintStar(geometry, colors) {
  const p = geometry.attributes.position, list = colors.map((c) => new THREE.Color(c))
  const out = new Float32Array(p.count * 3), mixed = new THREE.Color()
  for (let i = 0; i < p.count; i++) {
    const turn = ((Math.atan2(p.getX(i), p.getY(i)) / (Math.PI * 2) + 1) % 1) * list.length
    const k = Math.floor(turn) % list.length
    mixed.copy(list[k]).lerp(list[(k + 1) % list.length], turn % 1).toArray(out, i * 3)
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(out, 3))
}
