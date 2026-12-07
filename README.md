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

## Running it locally

It is a static site with no build step. Serve the folder with any static server, for example:

```
python -m http.server 5181
```

then open http://localhost:5181.

Game titles and artwork belong to their publishers.
