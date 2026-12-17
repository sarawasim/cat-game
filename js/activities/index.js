// The list of things the cat can do, most important first.
// To add a toy: copy laser.js, change it, then import it and add it here.
// Its toolbar button appears by itself.
//
// An activity is a function that receives the game and returns an object with:
//   button     { id, label, icon }  leave out for no toolbar button
//   hint       (name) => text shown while its button is selected
//   onTouch    (spot, isDown) => {} a finger on the floor while selected
//   onRelease  () => {}             the finger was lifted, or another button was picked
//   onPet      () => {}             the cat itself was touched
//   update     (dt) => pose or null the first activity to return a pose moves the cat
//   reset      () => {}             the cat was picked up; tidy away any toys
import { petting } from './petting.js'
import { laser } from './laser.js'
import { food, milk } from './food.js'
import { call } from './call.js'

export const ACTIVITIES = [petting, laser, food, milk, call]
export const BUTTON_ORDER = ['call', 'food', 'milk', 'laser']   // anything not listed goes at the end
