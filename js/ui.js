// The start screen, the hint at the top and the toolbar. No game rules in here.
import { CATS, DEFAULT_NAME, STARS } from './config.js'
import { load, save } from './storage.js'

const $ = (id) => document.getElementById(id)
const svg = (icon) => `<svg viewBox="0 0 24 24" aria-hidden="true">${icon}</svg>`

const SIZE_ICON = '<path d="M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7"/>'
const MOVE_ICON = '<path d="M4 12a8 8 0 108-8H6M9 1L6 4l3 3"/>'

const STAR_OUTLINE = 'M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4L2.8 9.5l6.4-.8z'

// A row of round buttons where one is chosen, remembered between visits.
function picker(id, options, fallback, decorate, onPick = () => {}) {
  let chosen = load(`cat-${id}`, fallback)
  if (!options[chosen]) chosen = fallback
  return {
    value: () => options[chosen],
    onPick: (f) => { onPick = f },
    build() {
      for (const [name, value] of Object.entries(options)) {
        const b = document.createElement('button')
        decorate(b, value)
        b.setAttribute('role', 'radio')
        b.setAttribute('aria-label', name)
        b.setAttribute('aria-checked', name === chosen)
        b.onclick = () => {
          chosen = name
          save(`cat-${id}`, name)
          for (const other of $(id).children) other.setAttribute('aria-checked', other === b)
          onPick(value)
        }
        $(id).append(b)
      }
    },
  }
}

const SWATCHES = {
  calico: (c) => `conic-gradient(${c.marks} 0 33%, #5a4a4a 0 60%, ${c.fur} 0)`,
  tuxedo: (c) => `linear-gradient(${c.fur} 62%, ${c.light} 0)`,
  galaxy: (c) => `radial-gradient(circle at 32% 34%, #fff 0 6%, transparent 8%), radial-gradient(circle at 68% 62%, #ffe9b0 0 7%, transparent 9%), linear-gradient(140deg, #1f5c94, ${c.fur} 50%, ${c.marks})`,
}
const cats = picker('furs', CATS, 'Orange', (b, look) => { b.style.background = SWATCHES[look.pattern]?.(look) ?? look.fur })
const stars = picker('stars', STARS, 'Gold', (b, colors) => {
  const stops = colors.map((c, i) => `<stop offset="${i / Math.max(1, colors.length - 1)}" stop-color="${c}"/>`).join('')
  b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><defs><linearGradient id="star${colors[0].slice(1)}">${stops}</linearGradient></defs>
    <path d="${STAR_OUTLINE}" fill="url(#star${colors[0].slice(1)})"/></svg>`
})

export const catLook = cats.value
export const starColors = stars.value
export const catName = () => $('name').value.trim() || DEFAULT_NAME

export function setupStartScreen({ onPickCat, onPickStar, onPlayAR, onPlayRoom }) {
  $('name').value = load('cat-name', DEFAULT_NAME)
  $('name').oninput = () => save('cat-name', $('name').value.trim())
  cats.onPick(onPickCat)
  stars.onPick(onPickStar)
  cats.build()
  stars.build()
  $('goAR').onclick = onPlayAR
  $('goRoom').onclick = onPlayRoom
}

export function showStarting() {
  $('goAR').disabled = true
  $('goAR').textContent = 'Getting ready…'
}

export const hideStartScreen = () => { $('start').hidden = true }

export function showError(message, { reload = false } = {}) {
  $('hint').hidden = $('bar').hidden = $('games').hidden = true
  $('error').textContent = message
  $('error').hidden = $('start').hidden = false
  $('goAR').textContent = 'Try again'
  $('goAR').disabled = false
  if (reload) $('goAR').onclick = $('goRoom').onclick = () => location.reload()
}

export function showHint(text) {
  if ($('hint').textContent !== text) $('hint').textContent = text
  $('hint').hidden = false
}

export function buildToolbar(game) {
  const add = (label, icon, onclick, where = 'bar') => {
    const b = document.createElement('button')
    b.innerHTML = svg(icon) + label
    b.onclick = onclick
    $(where).append(b)
    return b
  }
  $('bar').replaceChildren()
  $('games').replaceChildren()
  for (const { button } of game.tools) {
    add(button.label, button.icon, () => game.select(button.id), button.group === 'games' ? 'games' : 'bar').dataset.tool = button.id
  }
  add('Size', SIZE_ICON, () => game.nextSize()).id = 'size'
  add('Move', MOVE_ICON, () => game.pickUp()).id = 'move'
}

export function refresh(game, warning) {
  const name = catName()
  showHint(warning || (game.placed ? game.tool.hint(name) : `Point at the floor and tap to bring out ${name}.`))
  $('bar').hidden = $('games').hidden = !game.placed
  for (const b of document.querySelectorAll('[data-tool]')) {
    b.setAttribute('aria-pressed', b.dataset.tool === game.tool.button.id)
  }
}
