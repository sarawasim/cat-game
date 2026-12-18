# Starlight Cats

A small AR cat game for the browser. There is nothing to build or install.

## Run it

- On your computer: run `python3 -m http.server` in this folder, then open http://localhost:8000
  (opening `index.html` by double-clicking won't work, because browsers block modules from local files).
- On an iPad: put this whole folder on GitHub Pages and open the link in Safari.

## Where things are

| File | What it does |
|---|---|
| `js/config.js` | Names, colours, speeds, sizes and volume |
| `js/main.js` | Connects everything |
| `js/game.js` | Rules: touch, placing the cat, choosing what it does |
| `js/activities/` | One file for each thing the cat can do |
| `js/cat/sculpt.js` | The cat's shape, and where its fur is long or short |
| `js/cat/fur.js` | Fluffiness and fur softness |
| `js/cat/coat.js` | Stripes and patches |
| `js/cat/model.js` | Puts it together: bones, fur, nose, whiskers, collar, star |
| `js/cat/eyes.js` | Eye size, position and sparkle |
| `js/cat/mouth.js` | Mouth, fangs and tongue |
| `js/cat/star.js` | The star clip and collar charm |
| `js/cat/animation.js` | How it moves, and its expressions (`showFeelings`) |
| `js/modes/room.js` | Playing without the camera: view and lighting |
| `js/modes/scenery.js` | The cozy room: window, rain, lamp, books, plants |
| `js/modes/ar.js` | Playing in your room |
| `js/ui.js`, `css/style.css` | Start screen, hint and toolbar |
| `js/sound.js`, `js/hearts.js`, `js/shapes.js`, `js/storage.js` | Helpers |

## Add a cat

Copy a line in `CATS` in `js/config.js` and change the colours. Its button appears by itself.

## Add a star colour

Add a line to `STARS` in `js/config.js`, with one colour or several to blend.

## Add a toy

Copy `js/activities/laser.js`, change it, then add it to `ACTIVITIES` in `js/activities/index.js`.
That file explains the functions a toy can have. Its toolbar button appears by itself.

## Credits

Floor tracking: 8th Wall XR Engine, © 2026 Niantic Spatial, Inc., under the
[XR Engine License Agreement](https://github.com/8thwall/engine/blob/main/LICENSE), provided as is without warranties.
3D: three.js (MIT).
