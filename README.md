# ChinaLlama Games

The ChinaLlama Games website: black background, the tilted red/white logo,
big 3D-friendly grey buttons for every game, and a page per game. The
homepage features one game in a wide hero panel (with a real gameplay
screenshot) and lists the rest as cards with a text title, genre chips, a
direct **Play** button, and a Details link. Each game page has accent-tinted
chips/bullets, a screenshot gallery with a click-to-expand lightbox, and a
"Next game" link.

- Click the logo at the top — it spins.
- Move your mouse around — the letters of "ChinaLlama Games" cast 3D
  shadows away from your mouse (your mouse is the light source).
- The entrance animation plays in full on every load (a few seconds —
  click or press a key to skip it; the footer's "Replay the intro"
  button restarts it anytime). Sound is synthesized live with WebAudio
  (no audio files): the logo whooshes and thuds, letters land on
  ascending pentatonic notes, and buttons pop — toggle it in the footer.
  Browsers require a user gesture before audio can start, so the full
  score reliably plays on replay/logo-click and after any first click.
- Secret: type **A-L-I-E-N** on the homepage and the site fades out, a
  ship flies in, and a little Asteroids game opens — waves of splitting
  rocks, a bonus saucer, synthesized laser/explosion sounds, and a
  Top-10 leaderboard (saved in `localStorage`) where you enter up to
  **4** initials. Esc quits back to the site.
- Clicking any **Play** button remembers the game — the homepage then
  offers a "Jump back into …" shortcut.

## Editing the site (games.json + build.py)

The HTML is **generated** — don't hand-edit `index.html` or `games/*.html`.
Everything game-specific lives in one place:

- **`games.json`** — one entry per game: title, card description, lede,
  body text, feature bullets, chips, accent colour (`accent`), logo,
  screenshots (`[{src, alt, caption}]`), featured flag, and the Play link:
  - `playHosted` — hosted URL (used when non-empty; opens in a new tab)
  - `playLocal` — path relative to the site root, used when unhosted
    (e.g. `"../CentroidZ/index.html"`); the build rewrites it correctly
    for pages inside `games/`
- **`templates/index.html.tmpl`** / **`templates/game.html.tmpl`** — page
  shells with `%%TOKEN%%` placeholders filled in by the build.
- **`build.py`** — stdlib-only generator (no dependencies).

After editing, rebuild and commit the generated HTML:

```bash
cd ChinaLlamaGames
python3 build.py
```

To add a game: add its logo/screenshots to `assets/` (screenshots in
`assets/shots/` as WebP), add an entry to `games.json`, run `build.py`.
Set `"featured": true` on at most one game for the hero panel.

## Run it locally

Open `index.html` in a browser, or serve the parent folder so the Play
buttons can reach the neighbouring game folders:

```bash
cd "/home/jabuk/Documents/Default Project"
python3 -m http.server 8020
# http://localhost:8020/ChinaLlamaGames/
```

(Win the White House is a Unity game — serve it the usual way, see
`~/WinTheWhiteHouse-Mod/AGENTS.md`, if the Play link doesn't load from a
plain file/static server.)

## Files

| File / folder | What |
| --- | --- |
| `games.json` | Single source of truth: every game's copy, colours, images and Play URL |
| `build.py` | Generates `index.html` + `games/*.html` from `games.json` + `templates/` |
| `templates/*.tmpl` | Page shells for the homepage and game pages |
| `index.html`, `games/*.html` | **Generated** output — do not hand-edit; rebuild instead |
| `style.css` | All styling (shared by every page), including the entrance animation |
| `script.js` | Logo spin, mouse-lit 3D title letters, last-played shortcut, screenshot lightbox |
| `assets/` | Game logos (`wtwh-logo.webp`, `centroidz.png`, `halcyon.webp`, `clicker-pinwheel.svg`, `chinalama-logo.png`) plus gameplay screenshots in `assets/shots/` |

## Putting it on GitHub Pages

1. In `games.json`, set each game's `playHosted` to its hosted/Pages URL
   (the local `playLocal` paths only work when the game folders sit side
   by side on this machine). Optionally set `site.siteUrl` to the site's
   URL so OpenGraph image tags become absolute.
2. Run `python3 build.py` and commit everything.
3. Push this `ChinaLlamaGames` folder as its own GitHub repo
   (e.g. `LordChinaLlama/ChinaLlamaGames`) and enable Pages from the
   repo's root on the main branch.

## Halcyon link

Halcyon's Play button links to its official site, `h.sparkycraft.com`
(`https://h.sparkycraft.com/`); the repo `ddalcu/halcyon` is kept as a
secondary link under it. At redesign time (Dec 2026) the official site
timed out and the GitHub repo returned 404, so Halcyon has no gameplay
screenshots yet — its `screenshots` list in `games.json` is empty (the
page shows its rusty-metal banner instead). Drop WebP screenshots into
`assets/shots/`, list them there, and rebuild when the site is reachable.

## Screenshots

Captured from the real games (headless Firefox via Playwright):
CentroidZ menu + question screen, Clicker mid-run, and for Win the White
House the campaign map and title screen (from the mod's test captures in
`~/wtwh-work/`). All converted to WebP (≈10–80 KB each).
