#!/usr/bin/env python3
"""Build the ChinaLlama Games site from games.json + templates/.

Edit games.json (one entry per game: copy, accent colour, logo, screenshots,
Play URL) and the templates in templates/, then run:

    python3 build.py

This regenerates index.html and games/<slug>.html. The generated HTML is
committed/served as-is (GitHub Pages needs no build step).

Play links: set a game's "playHosted" to its hosted URL for deployment, or
leave it empty to use "playLocal" (a path relative to the site root, as used
on index.html; the build rewrites it correctly for pages in games/).
"""
import html
import json
import posixpath
import re
import struct
import sys
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent


def esc(text):
    return html.escape(str(text), quote=True)


def image_dims(path):
    """(width, height) for PNG/WebP/SVG files, or None. Stdlib only."""
    try:
        data = Path(path).read_bytes()[:64]
    except OSError:
        return None
    try:
        if data[:8] == b"\x89PNG\r\n\x1a\n":
            w, h = struct.unpack(">II", data[16:24])
            return w, h
        if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
            fourcc = data[12:16]
            if fourcc == b"VP8X":
                w = int.from_bytes(data[24:27], "little") + 1
                h = int.from_bytes(data[27:30], "little") + 1
                return w, h
            if fourcc == b"VP8 ":
                w = struct.unpack("<H", data[26:28])[0] & 0x3FFF
                h = struct.unpack("<H", data[28:30])[0] & 0x3FFF
                return w, h
            if fourcc == b"VP8L":
                bits = int.from_bytes(data[21:25], "little")
                return (bits & 0x3FFF) + 1, ((bits >> 14) & 0x3FFF) + 1
        if data[:1] == b"<":
            m = re.search(rb'viewBox="([\d.\s]+)"', data)
            if m:
                parts = m.group(1).split()
                return round(float(parts[2])), round(float(parts[3]))
    except Exception:
        return None
    return None


def dims_attr(rel_path):
    """width/height attributes for a root-relative asset path ('' if unknown)."""
    d = image_dims(ROOT / rel_path)
    return f' width="{d[0]}" height="{d[1]}"' if d else ""


def play_url(game, from_games_dir):
    """(href, is_external). playLocal is written relative to the site root."""
    hosted = (game.get("playHosted") or "").strip()
    if hosted:
        return hosted, True
    local = game.get("playLocal", "")
    if from_games_dir:
        return posixpath.normpath("../" + local), False
    return posixpath.normpath(local), False


def og_image(site, path, prefix):
    base = (site.get("siteUrl") or "").strip().rstrip("/")
    return f"{base}/{path}" if base else prefix + path


def chips_html(chips):
    return " ".join(f'<span class="chip">{esc(c)}</span>' for c in chips)


def ext_attrs(external):
    return ' target="_blank" rel="noopener"' if external else ""


def render(template, values):
    out = template
    for key, val in values.items():
        out = out.replace("%%" + key + "%%", val)
    leftover = re.findall(r"%%[A-Z_]+%%", out)
    if leftover:
        raise SystemExit(f"Unreplaced template tokens: {sorted(set(leftover))}")
    return out


def featured_html(game, site):
    url, external = play_url(game, from_games_dir=False)
    hero = game.get("heroScreenshot") or game["logo"]
    hero_alt = f"{game['title']} — screenshot"
    for shot in game.get("screenshots", []):
        if shot["src"] == hero:
            hero_alt = shot["alt"]
    return f"""<section class="featured" style="--accent: {esc(game['accent'])}; --reveal-delay: 2.55s" aria-label="Featured game: {esc(game['title'])}">
    <a class="featured-media" href="games/{esc(game['slug'])}.html" aria-label="{esc(game['title'])} — open its game page">
      <img src="{esc(hero)}" alt="{esc(hero_alt)}" draggable="false" fetchpriority="high"{dims_attr(hero)}>
    </a>
    <div class="featured-text">
      <p class="kicker">Featured game</p>
      <h2><a href="games/{esc(game['slug'])}.html">{esc(game['title'])}</a></h2>
      <p class="chips">{chips_html(game["chips"])}</p>
      <p class="featured-desc">{esc(game["cardDesc"])}</p>
      <p class="card-actions">
        <a class="play-btn small" href="{esc(url)}"{ext_attrs(external)} data-play-slug="{esc(game['slug'])}" data-play-title="{esc(game['title'])}">&#9654; Play now</a>
        <a class="details-link" href="games/{esc(game['slug'])}.html">About this game &#8594;</a>
      </p>
    </div>
  </section>"""


def card_html(game, delay):
    url, external = play_url(game, from_games_dir=False)
    stretch = " stretch" if game.get("logoFill") else ""
    name = game.get("shortTitle") or game["title"]
    return f"""<article class="game-item" style="--accent: {esc(game['accent'])}; --reveal-delay: {delay:.2f}s">
      <a class="game-btn{stretch}" href="games/{esc(game['slug'])}.html" aria-label="{esc(game['title'])} — open its game page">
        <img src="{esc(game['logo'])}" alt="{esc(game['logoAlt'])}" draggable="false" loading="lazy"{dims_attr(game['logo'])}>
      </a>
      <h3 class="game-name"><a href="games/{esc(game['slug'])}.html">{esc(name)}</a></h3>
      <p class="chips small">{chips_html(game["chips"])}</p>
      <p class="game-desc">{esc(game["cardDesc"])}</p>
      <p class="card-actions">
        <a class="mini-play" href="{esc(url)}"{ext_attrs(external)} data-play-slug="{esc(game['slug'])}" data-play-title="{esc(game['title'])}">&#9654; Play</a>
        <a class="details-link" href="games/{esc(game['slug'])}.html">Details &#8594;</a>
      </p>
    </article>"""


def shots_html(game):
    shots = game.get("screenshots", [])
    if not shots:
        return ""
    figs = []
    for shot in shots:
        figs.append(
            f"""<figure>
        <a class="shot" href="../{esc(shot['src'])}"><img src="../{esc(shot['src'])}" alt="{esc(shot['alt'])}" draggable="false" loading="lazy"{dims_attr(shot['src'])}></a>
        <figcaption>{esc(shot["caption"])}</figcaption>
      </figure>"""
        )
    return f"""<section class="shots" aria-label="Screenshots">
    <h3 class="shots-title">Screenshots</h3>
    <div class="shots-grid">
      {chr(10).join(figs)}
    </div>
  </section>"""


def game_page(game, nxt, site, year):
    url, external = play_url(game, from_games_dir=True)
    shots = game.get("screenshots", [])
    og_path = (shots[0]["src"] if shots else game["logo"])
    body = "\n".join(f"      <p>{p}</p>" for p in game["body"])
    feats = ""
    if game.get("features"):
        items = "\n".join(f"        <li>{esc(f)}</li>" for f in game["features"])
        feats = f"      <ul>\n{items}\n      </ul>"
    github = ""
    if game.get("github"):
        g = game["github"]
        github = f'<br>\n  <a class="github-link" href="{esc(g["url"])}" target="_blank" rel="noopener">{esc(g["label"])} &#8599;</a>'
    lightbox = ""
    if shots:
        lightbox = """<dialog class="lightbox" id="shotLightbox" aria-label="Screenshot viewer">
  <button type="button" class="lightbox-close" id="shotClose" aria-label="Close screenshot">&times;</button>
  <img id="shotImg" src="" alt="">
  <p id="shotCaption"></p>
</dialog>"""
    nxt_html = ""
    if nxt:
        nxt_html = f"""<nav class="next-game" aria-label="Next game">
  <a href="{esc(nxt['slug'])}.html">Next game: {esc(nxt.get('shortTitle') or nxt['title'])} &#8594;</a>
</nav>"""
    return render(
        (ROOT / "templates" / "game.html.tmpl").read_text(encoding="utf-8"),
        {
            "PAGE_TITLE": f"{esc(game['title'])} — {esc(site['title'])}",
            "OG_TITLE": esc(game["title"]),
            "META_DESC": esc(game["metaDescription"]),
            "OG_IMAGE": esc(og_image(site, og_path, "../")),
            "ACCENT": esc(game["accent"]),
            "LOGO": esc(game["logo"]),
            "LOGO_ALT": esc(game["logoAlt"]),
            "LOGO_DIMS": dims_attr(game["logo"]),
            "TITLE": esc(game["title"]),
            "CHIPS": chips_html(game["chips"]),
            "LEDE": esc(game["lede"]),
            "BODY": body,
            "FEATURES": feats,
            "PLAY_BTN": f'<a class="play-btn" id="play" href="{esc(url)}"{ext_attrs(external)} data-play-slug="{esc(game["slug"])}">&#9654; {esc(game["playLabel"])}</a>',
            "GITHUB_LINK": github,
            "SHOTS": shots_html(game),
            "LIGHTBOX": lightbox,
            "NEXT_GAME": nxt_html,
            "YEAR": str(year),
        },
    )


def main():
    data = json.loads((ROOT / "games.json").read_text(encoding="utf-8"))
    site, games = data["site"], data["games"]
    year = date.today().year

    slugs = [g["slug"] for g in games]
    if len(slugs) != len(set(slugs)):
        raise SystemExit("games.json: duplicate slugs")
    featured = [g for g in games if g.get("featured")]
    if len(featured) > 1:
        print("warning: more than one featured game — only the first is featured", file=sys.stderr)
    feat = featured[0] if featured else None
    grid = [g for g in games if g is not feat]

    (ROOT / "index.html").write_text(
        render(
            (ROOT / "templates" / "index.html.tmpl").read_text(encoding="utf-8"),
            {
                "SITE_TITLE": esc(site["title"]),
                "META_DESC": esc(site["description"]),
                "OG_IMAGE": esc(og_image(site, site.get("ogImage", ""), "")),
                "GITHUB_PROFILE": esc(site.get("githubProfile", "#")),
                "YEAR": str(year),
                "FEATURED": featured_html(feat, site) if feat else "",
                "CARDS": "\n".join(
                    card_html(g, 2.78 + i * 0.22) for i, g in enumerate(grid)
                ),
            },
        ),
        encoding="utf-8",
    )

    for i, game in enumerate(games):
        nxt = games[(i + 1) % len(games)] if len(games) > 1 else None
        page = ROOT / "games" / f"{game['slug']}.html"
        page.parent.mkdir(exist_ok=True)
        page.write_text(game_page(game, nxt, site, year), encoding="utf-8")
        if not game.get("playHosted") and game.get("playLocal"):
            target = (ROOT / game["playLocal"]).resolve()
            if not target.exists():
                print(f"warning: {game['slug']}: local play target not found: {target}", file=sys.stderr)
        for asset in [game["logo"]] + [s["src"] for s in game.get("screenshots", [])]:
            if not (ROOT / asset).exists():
                print(f"warning: {game['slug']}: asset not found: {asset}", file=sys.stderr)

    print(f"Built index.html + {len(games)} game page(s) from games.json")


if __name__ == "__main__":
    main()
