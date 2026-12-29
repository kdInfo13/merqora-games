# Merqora Games

Static browser games. No build step, no dependencies, no accounts.

- `npm run dev` serves the site at http://localhost:8788
- `npm test` runs the game logic tests

## Cloudflare Pages settings

- Framework preset: None
- Build command: leave empty
- Build output directory: `public`
- Production branch: `main`

## Adding a game

1. Create `public/<game>/index.html` and its script.
2. Save and load only through `public/js/progress.js`, so progress can move to
   a database later without changing every game.
3. Add a card for it in `public/index.html`.
