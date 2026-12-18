// Everything that is easy to change lives here.

export const DEFAULT_NAME = 'Mochi'

// pattern: 'tabby', 'tuxedo', 'calico' or 'galaxy' (painted in cat/coat.js)
export const CATS = {
  Orange: { fur: '#f2a04e', light: '#fff3e0', marks: '#d9772b', eyes: '#6cc07a', collar: '#3fa7a0', pattern: 'tabby' },
  Grey:   { fur: '#9aa3b2', light: '#f3f5f8', marks: '#6d7686', eyes: '#f0b93f', collar: '#e2612f', pattern: 'tabby' },
  Black:  { fur: '#3d3947', light: '#fbf8f4', marks: '#3d3947', eyes: '#8fd05c', collar: '#e84a6b', pattern: 'tuxedo' },
  Calico: { fur: '#fffaf2', light: '#ffffff', marks: '#f0a04f', eyes: '#58aee0', collar: '#8d6cc9', pattern: 'calico' },
  Cocoa:  { fur: '#a87656', light: '#f7e4cd', marks: '#7b5038', eyes: '#63b8c9', collar: '#f2b632', pattern: 'tabby' },
  Galaxy: { fur: '#2f86b5', light: '#e2f6ff', marks: '#f08ab8', eyes: '#4fd8b4', collar: '#ffb85c', pattern: 'galaxy' },
}

// The star clip by the ear, with a matching charm on the collar. One colour, or several to blend.
export const STARS = {
  Gold:    ['#ffc93c'],
  Pink:    ['#ff7fae'],
  Mint:    ['#5fd6b0'],
  Blue:    ['#55aef5'],
  Lilac:   ['#b48cf2'],
  Rainbow: ['#ff6f7d', '#ffb347', '#ffe45e', '#62d992', '#58b4ff', '#b98cff'],
}

export const PURR_VOLUME = 0.02          // 0 is silent, 1 is loud
export const MEOW_VOLUME = 0.2

export const SIZES = [1, 1.6, 0.6]    // 1 is about the size of a real cat
export const WALK_SPEED = 0.35        // metres per second
export const CHASE_SPEED = 0.8
export const EATING_SECONDS = 4
export const SIT_AFTER_SECONDS = 1.5
export const CAMERA_HEIGHT = 1.1      // roughly how high a child holds an iPad, in metres
