// The list of things the cat can do, most important first.
// To add a toy: copy laser.js, change it, then import it and add it here.
// Its toolbar button appears by itself.
//
// An activity is a function that receives the game and returns an object with:
//   button     { id, label, icon }  leave out for no toolbar button. Add group: 'games' to put it
//              on the games bar on the right, and overCat: true so touching the cat doesn't pet her
//   hint       (name) => text shown while its button is selected
//   onTouch    (spot, isDown, ray) => {} a finger on the floor while selected (anywhere on the
//              screen if the button has anywhere: true; then spot may be null)
//   onRelease  () => {}             the finger was lifted, or another button was picked
//   onPet      () => {}             the cat itself was touched
//   update     (dt) => pose or null the first activity to return a pose moves the cat
//   onSelect   () => {}             its button was picked
//   leave      () => {}             another button was picked
//   reset      () => {}             the cat was picked up; tidy away any toys
import { petting } from './petting.js'
import { laser } from './laser.js'
import { yarn } from './yarn.js'
import { wand } from './wand.js'
import { food, milk } from './food.js'
import { call } from './call.js'
import { nap } from './nap.js'

export const ACTIVITIES = [petting, nap, laser, yarn, wand, food, milk, call]
export const BUTTON_ORDER = ['call', 'food', 'milk', 'nap', 'laser', 'yarn', 'wand']   // anything not listed goes at the end
