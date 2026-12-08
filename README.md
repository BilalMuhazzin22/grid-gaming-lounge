# GRID Gaming Lounge

Website for GRID Gaming Lounge, Mizaz Complex, near Railway Gate, Pandeshwar, Mangalore.
Five PS5 consoles and a steering simulator, booked over WhatsApp.

Live site: https://bilalmuhazzin22.github.io/grid-gaming-lounge/

## Editing the content

Everything the page says about the lounge lives in one file: [`js/config.js`](js/config.js).

- **Contact:** address, phone, WhatsApp number, Instagram, email
- **Hours:** one window per day, or a list of windows for a split day (Friday)
- **Rates:** PS5, GTA 6 and the steering simulator; the calculator, rate tables and FAQ read from these
- **Games:** the featured game and the collage. Covers go in `assets/games/`; set each game's `shape` to `landscape`, `portrait` or `square`
- **FAQ:** `{ps5.4P.1 hr}`-style tokens are filled in from the rates, `{games}` from the games list, `{address}` from the address

Edit the file, commit, and push; GitHub Pages republishes the site in about a minute.

## The scroll colour change

As you scroll, the whole page fades to the colour of the section in the middle of the screen
(`tones()` in `js/main.js`). A section with the class `dark` turns the page black, `tone-mid`
turns it grey (`--mid` in `css/styles.css`), and every other section is paper. To change which
section is grey, move the `tone-mid` class in `index.html`.

The reviews section is black, with two rows of giant faint text sliding sideways behind it as
you scroll (`marquee()` in `js/main.js`). The top row uses the Google rating and the bottom
row the game titles, both from `js/config.js`.

The flowing lines behind the page are `assets/contours.svg`, a seamless 1600px tile drawn
by `source/build_contours.py` (needs only numpy). Run `python source/build_contours.py 12`
with a different number for a new landscape; `LINES` and `BEND` at the top of the script set
how many lines there are and how much they wander. Their colour per tone is `--topo-c` in
`css/styles.css`.

## The 3D controller

The PS5-style controller in the hero was modelled in Blender. Its outlines (body, black centre,
touchpad, light bars) were measured from a front product photo, and the depth (swept-back grips,
triggers) follows the side and back views. No logos or button symbols are modelled.
Its source is in [`source/`](source/):

- `build_controller.py` builds the whole model from code (outlines, sculpted grips, buttons, sticks, materials)
- `controller.blend` is the editable Blender scene it produces
- the site uses `assets/3d/controller.glb` (Draco-compressed, ~220 KB) and `assets/3d/controller.webp`
  (a still shown when 3D is unavailable)

To change it, edit the script or the `.blend`, then rebuild and copy the outputs
(add `--views` to also render front, three-quarter, back and side check images):

```
"C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" --background --factory-startup --python source/build_controller.py -- source
copy source\controller.glb assets\3d\controller.glb
```

`js/controller3d.js` shows it with three.js: it drops in when the start lights go out, floats, and
tilts toward the mouse. The light-bar colour is the `data-light` attribute on the hero's
`[data-hero-3d]` element in `index.html` (GRID red `#ff2a14`; PS5 blue is `#2f5bff`).

## Running it locally

It is a static site with no build step. Serve the folder with any static server, for example:

```
python -m http.server 5181
```

then open http://localhost:5181.

Game titles and artwork belong to their publishers.
