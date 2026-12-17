// Sculpts the kitten as one smooth body, the way you would with clay: soft lumps that melt
// into each other. The result is a single mesh that bends with the bones.
import * as THREE from 'three'

const { sqrt, hypot, abs, min, max, exp, sin, PI } = Math
const CELL = 0.0046                         // detail of the mesh, in metres

// Where the joints are when the cat stands still.
export const JOINTS = {
  torso: [0, 0.112, -0.06],
  head: [0, 0.186, 0.078],                  // the neck
  skull: [0, 0.062, 0.012],                 // middle of the head, from the neck
  ear: [0.062, 0.062, -0.012],              // from the middle of the head
  legs: [[0.035, 0.1, 0.066], [0.042, 0.1, -0.066]],
  tail: [0, 0.13, -0.115],
  tailLinks: 22, tailStep: 0.0095,
}
export const HEAD = [0, JOINTS.head[1] + JOINTS.skull[1], JOINTS.head[2] + JOINTS.skull[2]]

// ---------- Clay ----------

const lump = (c, r) => (x, y, z) => {
  const a = (x - c[0]) / r[0], b = (y - c[1]) / r[1], d = (z - c[2]) / r[2]
  const k = hypot(a, b, d)
  return (k * (k - 1)) / (hypot(a / r[0], b / r[1], d / r[2]) + 1e-9)
}
const limb = (a, b, ra, rb) => {
  const v = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], vv = v[0] ** 2 + v[1] ** 2 + v[2] ** 2
  return (x, y, z) => {
    const px = x - a[0], py = y - a[1], pz = z - a[2]
    const t = min(1, max(0, (px * v[0] + py * v[1] + pz * v[2]) / vv))
    return hypot(px - v[0] * t, py - v[1] * t, pz - v[2] * t) - (ra + (rb - ra) * t)
  }
}
const melt = (a, b, k) => {
  const h = max(k - abs(a - b), 0) / k
  return min(a, b) - h * h * k * 0.25
}

const [, HY, HZ] = HEAD
const headParts = [
  [lump([0, HY + 0.004, HZ - 0.004], [0.1, 0.083, 0.087]), 0],
  [lump([-0.05, HY - 0.03, HZ + 0.018], [0.05, 0.042, 0.054]), 0.03],
  [lump([0.05, HY - 0.03, HZ + 0.018], [0.05, 0.042, 0.054]), 0.03],
  [limb([0, HY + 0.012, HZ + 0.074], [0, HY - 0.026, HZ + 0.085], 0.012, 0.011), 0.022],
  [lump([-0.0135, HY - 0.043, HZ + 0.079], [0.02, 0.0155, 0.02]), 0.013],
  [lump([0.0135, HY - 0.043, HZ + 0.079], [0.02, 0.0155, 0.02]), 0.013],
  [lump([0, HY - 0.057, HZ + 0.068], [0.018, 0.013, 0.02]), 0.012],
]
const headClay = (x, y, z) => {
  let d = 1
  for (const [part, k] of headParts) d = k ? melt(d, part(x, y, z), k) : part(x, y, z)
  return d
}

// How far forward the face is at a point, measured from the middle of the head.
export function faceDepth(x, y) {
  let z = 0.14
  for (let i = 0; i < 48; i++) {
    const d = headClay(x, HY + y, HZ + z)
    if (d < 0.0001) break
    z -= d * 0.7
    if (z < 0) return 0
  }
  return z
}

const clay = [
  { bone: 'torso', k: 0, d: lump([0, 0.128, 0.052], [0.055, 0.062, 0.062]) },
  { bone: 'torso', k: 0.04, d: lump([0, 0.12, -0.005], [0.058, 0.057, 0.086]) },
  { bone: 'torso', k: 0.04, d: lump([0, 0.124, -0.062], [0.055, 0.059, 0.06]) },
  { bone: 'torso', k: 0.035, d: limb([0, 0.15, 0.06], [0, 0.192, 0.076], 0.044, 0.04) },
  { bone: 'head', k: 0.03, d: headClay },
]
for (const [i, side] of [-1, 1].entries()) {
  const f = side * JOINTS.legs[0][0], b = side * JOINTS.legs[1][0]
  clay.push(
    { bone: `leg${i}`, k: 0.022, d: limb([f, 0.105, 0.062], [f, 0.022, 0.066], 0.0215, 0.0145) },
    { bone: `leg${i}`, k: 0.01, d: lump([f, 0.0135, 0.076], [0.019, 0.0125, 0.026]) },
    { bone: `leg${i + 2}`, k: 0.024, d: lump([b, 0.092, -0.06], [0.025, 0.043, 0.039]) },
    { bone: `leg${i + 2}`, k: 0.016, d: limb([b, 0.068, -0.062], [b, 0.04, -0.084], 0.02, 0.0135) },
    { bone: `leg${i + 2}`, k: 0.012, d: limb([b, 0.04, -0.084], [b, 0.015, -0.07], 0.0135, 0.013) },
    { bone: `leg${i + 2}`, k: 0.01, d: lump([b, 0.0135, -0.056], [0.019, 0.0125, 0.029]) })
}
const TAIL_END = JOINTS.tail[2] - JOINTS.tailLinks * JOINTS.tailStep
clay.push({ bone: 'tail', k: 0.018, d: limb([0, JOINTS.tail[1], JOINTS.tail[2] + 0.01], [0, JOINTS.tail[1], TAIL_END], 0.0135, 0.0085) })

function field(x, y, z) {
  let d = 1
  for (const part of clay) d = part.k ? melt(d, part.d(x, y, z), part.k) : part.d(x, y, z)
  return d
}

function slope(x, y, z, e = 0.0012) {
  const v = [field(x + e, y, z) - field(x - e, y, z), field(x, y + e, z) - field(x, y - e, z), field(x, y, z + e) - field(x, y, z - e)]
  const l = hypot(...v) || 1
  return v.map((n) => n / l)
}

// ---------- Turning clay into triangles (surface nets) ----------

function skin() {
  const low = [-0.13, -0.006, TAIL_END - 0.02], high = [0.13, 0.352, 0.212]
  const [nx, ny, nz] = low.map((l, i) => Math.ceil((high[i] - l) / CELL) + 1)
  const at = (i, j, k) => i + nx * (j + ny * k)
  const values = new Float32Array(nx * ny * nz).fill(1)
  const B = 6                               // look at big blocks first and skip the empty ones
  for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) {
    const mid = field(low[0] + (i + B / 2) * CELL, low[1] + (j + B / 2) * CELL, low[2] + (k + B / 2) * CELL)
    if (abs(mid) > B * CELL * 1.5) {
      if (mid < 0) for (let c = k; c < min(nz, k + B); c++) for (let b = j; b < min(ny, j + B); b++) for (let a = i; a < min(nx, i + B); a++) values[at(a, b, c)] = -1
      continue
    }
    for (let c = k; c < min(nz, k + B); c++) for (let b = j; b < min(ny, j + B); b++) for (let a = i; a < min(nx, i + B); a++) {
      values[at(a, b, c)] = field(low[0] + a * CELL, low[1] + b * CELL, low[2] + c * CELL)
    }
  }

  const points = [], faces = [], index = new Int32Array(nx * ny * nz).fill(-1)
  const corner = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]]
  const edges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]]
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const v = corner.map(([a, b, c]) => values[at(i + a, j + b, k + c)])
    let sum = [0, 0, 0], n = 0
    for (const [a, b] of edges) {
      if ((v[a] < 0) === (v[b] < 0)) continue
      const t = v[a] / (v[a] - v[b])
      sum = sum.map((s, d) => s + corner[a][d] + (corner[b][d] - corner[a][d]) * t)
      n++
    }
    if (!n) continue
    let p = sum.map((s, d) => low[d] + ([i, j, k][d] + s / n) * CELL)
    for (let r = 0; r < 2; r++) {           // settle exactly on the surface
      const d = field(...p), g = slope(...p)
      p = p.map((c, a) => c - g[a] * d * 0.9)
    }
    index[at(i, j, k)] = points.push(p) - 1
  }
  const quad = (a, b, c, d, flip) => {
    if (min(a, b, c, d) < 0) return
    faces.push(...(flip ? [a, b, c, a, c, d] : [a, c, b, a, d, c]))
  }
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const inside = values[at(i, j, k)] < 0
    if (inside !== values[at(i + 1, j, k)] < 0) quad(index[at(i, j - 1, k - 1)], index[at(i, j, k - 1)], index[at(i, j, k)], index[at(i, j - 1, k)], inside)
    if (inside !== values[at(i, j + 1, k)] < 0) quad(index[at(i - 1, j, k - 1)], index[at(i - 1, j, k)], index[at(i, j, k)], index[at(i, j, k - 1)], inside)
    if (inside !== values[at(i, j, k + 1)] < 0) quad(index[at(i - 1, j - 1, k)], index[at(i, j - 1, k)], index[at(i, j, k)], index[at(i - 1, j, k)], inside)
  }
  return { points, faces }
}

// ---------- Ears: a thin, cupped triangle with rounded edges ----------

function ear(side) {
  const U = 14, V = 14, points = [], normals = [], inner = [], faces = []
  const tilt = new THREE.Euler(-0.1, side * 0.42, -side * 0.34)
  const place = (v, base) => {
    v.applyEuler(tilt)
    if (base) v.add(new THREE.Vector3(HEAD[0] + side * JOINTS.ear[0], HEAD[1] + JOINTS.ear[1], HEAD[2] + JOINTS.ear[2]))
    return v
  }
  const shape = (u, v, front) => {
    const wide = 0.05 * (1 - v) ** 0.66 * (1 + 0.1 * sin(v * PI))
    const cup = (1 - u * u) * (0.024 * (1 - v) + 0.004)
    const rim = sqrt(max(0, 1 - u ** 6)) * sqrt(max(0, 1 - v ** 8))
    return new THREE.Vector3(u * wide, -0.022 + v * 0.09, -cup - (front ? 0 : 0.0045 * rim) - v * v * 0.008)
  }
  for (const front of [true, false]) {
    const start = points.length
    for (let j = 0; j <= V; j++) for (let i = 0; i <= U; i++) {
      const u = (i / U) * 2 - 1, v = (j / V) * 0.985, e = 0.01
      const n = shape(min(1, u + e), v, front).sub(shape(max(-1, u - e), v, front))
        .cross(shape(u, min(0.99, v + e), front).sub(shape(u, max(0, v - e), front))).normalize()
      if (!front) n.negate()
      points.push(place(shape(u, v, front), true).toArray())
      normals.push(place(n, false).toArray())
      inner.push(front ? min(1, max(0, (1 - abs(u)) * 4.5)) * min(1, max(0, (0.97 - v) * 7)) : 0)
    }
    for (let j = 0; j < V; j++) for (let i = 0; i < U; i++) {
      const a = start + j * (U + 1) + i, b = a + 1, c = a + U + 1, d = c + 1
      faces.push(...(front ? [a, b, d, a, d, c] : [a, d, b, a, c, d]))
    }
  }
  return { points, normals, inner, faces }
}

// ---------- Fur length and direction, and which bones move each point ----------

const smooth = (a, b, v) => { const t = min(1, max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t) }

// `boneNames` lists the bones in order. `eye` is where the eyes are, so fur stays out of them.
export function sculptCat(boneNames, eye) {
  const boneAt = Object.fromEntries(boneNames.map((n, i) => [n, i]))
  const { points, faces } = skin()
  const normals = points.map((p) => slope(...p))
  const inner = points.map(() => 0), earOf = points.map(() => -1)
  for (const [i, side] of [-1, 1].entries()) {
    const e = ear(side), start = points.length
    points.push(...e.points)
    normals.push(...e.normals)
    inner.push(...e.inner)
    earOf.push(...e.points.map(() => i))
    faces.push(...e.faces.map((f) => f + start))
  }

  const N = points.length
  const skinIndex = new Uint16Array(N * 4), skinWeight = new Float32Array(N * 4)
  const comb = new Float32Array(N * 3), fur = new Float32Array(N), region = new Float32Array(N * 4)

  points.forEach(([x, y, z], i) => {
    const n = normals[i], pull = {}
    const hx = x - HEAD[0], hy = y - HEAD[1], hz = z - HEAD[2]
    if (earOf[i] >= 0) {
      const up = smooth(0.045, 0.075, hy)
      pull[`ear${earOf[i]}`] = up
      pull.head = 1 - up
    } else {
      for (const part of clay) {
        const w = exp(-max(0, part.d(x, y, z)) / 0.0075)
        pull[part.bone] = max(pull[part.bone] || 0, w)
      }
    }
    const jaw = earOf[i] >= 0 ? 0 : smooth(-0.044, -0.056, hy) * smooth(0.03, 0.065, hz) * smooth(0.06, 0.03, abs(hx))
    if (jaw > 0) {
      pull.jaw = (pull.head || 0) * jaw
      pull.head -= pull.jaw
    }
    const total = Object.values(pull).reduce((a, b) => a + b, 0)
    const share = (name) => (pull[name] || 0) / total
    const head = share('head') + share('jaw') + share('ear0') + share('ear1'), tail = share('tail')
    const leg = share('leg0') + share('leg1') + share('leg2') + share('leg3')

    // Along the tail, blend between neighbouring links.
    const weights = Object.entries(pull).filter(([b]) => b !== 'tail').map(([b, w]) => [boneAt[b], w / total])
    if (tail > 0.001) {
      const t = min(JOINTS.tailLinks - 1.001, max(0, (JOINTS.tail[2] - z) / JOINTS.tailStep - 0.5)), link = Math.floor(t)
      weights.push([boneAt[`tail${link}`], tail * (1 - t + link)], [boneAt[`tail${link + 1}`], tail * (t - link)])
    }
    weights.sort((a, b) => b[1] - a[1])
    const kept = weights.slice(0, 4), keptSum = kept.reduce((a, [, w]) => a + w, 0)
    kept.forEach(([b, w], j) => { skinIndex[i * 4 + j] = b; skinWeight[i * 4 + j] = w / keptSum })

    // Direction: away from the nose, back along the body, down the legs, along the tail
    const fromNose = [hx * 1.2, hy + 0.02, (hz - 0.1) * 0.9], l = hypot(...fromNose) || 1
    const body = 1 - head - tail - leg
    let c = [0, 1, 2].map((a) => (head * fromNose[a]) / l + body * [0, -0.45, -0.9][a] + leg * [0, -1, -0.1][a] + tail * [0, 0, -1][a])
    if (earOf[i] >= 0) c = [0, 1, -0.1]
    const along = c[0] * n[0] + c[1] * n[1] + c[2] * n[2]
    c = c.map((v, a) => v - along * n[a])
    const cl = hypot(...c) || 1
    comb.set(c.map((v) => v / cl), i * 3)

    // Length: velvety face and paws, fluffy cheeks, chest and tail
    const face = smooth(0.02, 0.075, hz)
    const cheeks = smooth(0.055, 0.1, abs(hx)) * smooth(0.02, -0.03, hy)
    const headFur = (0.006 + cheeks * 0.013) * (1 - face * 0.6)
    const chest = smooth(0.05, 0.11, z) * smooth(0.05, 0.1, y)
    const bodyFur = 0.0085 + chest * 0.0125
    const legFur = 0.003 + 0.004 * smooth(0.025, 0.085, y)
    const tailFur = 0.018 * (0.55 + 0.45 * sin(min(1, max(0, (JOINTS.tail[2] - z) / 0.2)) * PI * 0.8))
    let length = head * headFur + body * bodyFur + leg * legFur + tail * tailFur
    if (earOf[i] >= 0) length = inner[i] > 0.1 ? 0.0012 + 0.011 * smooth(0.085, 0.055, hy) : 0.0028

    // Bare around the eyes, nose and mouth
    if (hz > 0.02 && earOf[i] < 0) {
      const e = hypot((abs(hx) - eye.x) / (eye.width * 0.5), (hy - eye.y) / (eye.height * 0.5))
      length *= 0.03 + 0.97 * smooth(0.8, 1.2, e)
      length *= 0.1 + 0.9 * smooth(0.006, 0.026, hypot(hx, (hy + 0.04) * 0.9, (hz - 0.1) * 0.6))
    }
    length *= smooth(0.0, 0.014, y) * 0.8 + 0.2
    fur[i] = length
    region.set([head, leg, tail, inner[i]], i * 4)
  })

  const g = new THREE.InstancedBufferGeometry()
  const set = (name, data, size) => g.setAttribute(name, new THREE.BufferAttribute(data, size))
  set('position', new Float32Array(points.flat()), 3)
  set('normal', new Float32Array(normals.flat()), 3)
  set('skinIndex', skinIndex, 4)
  set('skinWeight', skinWeight, 4)
  set('comb', comb, 3)
  set('furLength', fur, 1)
  set('region', region, 4)
  g.setIndex(faces)
  return g
}
