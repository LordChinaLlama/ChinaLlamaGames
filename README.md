# ChinaLlama Games

The ChinaLlama Games website: black background, the tilted red/white logo,
big 3D-friendly grey buttons for every game, and a page per game.

- Click the logo at the top — it spins.
- Move your mouse around — the letters of "ChinaLlama Games" cast 3D
  shadows away from your mouse (your mouse is the light source).
- Click a game button to open its page, then **Play** to launch the game.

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
| `index.html` | The homepage: header, game buttons + descriptions, footer |
| `style.css` | All styling (shared by every page) |
| `script.js` | Logo spin + mouse-lit 3D title letters |
| `games/*.html` | One page per game, each with its **Play** button |
| `assets/` | Game logos: `win-the-white-house.webp`, `centroidz.png`, `halcyon.png`, `clicker-pinwheel.svg` (drawn to match the clicker game's in-game pinwheel), plus `chinalama-logo.png` cropped from CentroidZ's banner |

## Putting it on GitHub Pages

1. Push this `ChinaLlamaGames` folder as its own GitHub repo
   (e.g. `LordChinaLlama/ChinaLlamaGames`) and enable Pages from the
   repo's root on the main branch.
2. In each file in `games/`, replace the local Play-link `href` (marked
   `PLAY LINK` in the HTML comments) with that game's hosted/Pages URL —
   the local `../../` paths only work when the folders sit side by side
   on this machine.

## Halcyon link

Halcyon's Play button links to its official site, `h.sparkycraft.com`
(`https://h.sparkycraft.com/`); the repo `ddalcu/halcyon` is kept as a
secondary link under it. (When this was wired up, `h.sparkycraft.com`
resolved through Cloudflare but its origin timed out with a 522 —
the link is as given, the official site just needs to be up.)
