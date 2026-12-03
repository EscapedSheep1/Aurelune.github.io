# Aurelune

A mystical, whimsical 3D Klondike solitaire game built with HTML5 and Three.js. Point-and-click play with an original fairy-tale card deck.

**Play online:** [escapedsheep1.github.io/Aurelune.github.io](https://escapedsheep1.github.io/Aurelune.github.io/)

## Play locally

ES modules need a static server (`file://` will not load).

**Windows (no Node required):**

```powershell
powershell -ExecutionPolicy Bypass -File .\serve.ps1
```

Then open http://127.0.0.1:3456/

**Or with Node:**

```bash
npx --yes serve .
```

## Controls

- **Click stock** — draw one card (or recycle waste when stock is empty)
- **Click a face-up card** — select it (and any valid run on the tableau)
- **Click a destination** — move the selection
- **Double-click** — auto-move a single card to a foundation when legal
- **New Game** / **Undo** — toolbar (`N` / `Ctrl+Z`)
- **Esc** — clear selection

## Rules

Classic Klondike: 7 tableau columns, build down by alternating color; foundations build Ace→King by suit; empty tableau accepts Kings only; draw 1 from stock.

## Card art

The full 52-card deck plus back live in `assets/cards/`, mapped by `assets/manifest.json`.

- **Aces & face cards** — original mystical watercolor illustrations
- **Pip cards (2–10)** — generated parchment faces with gold borders (`scripts/generate-pip-cards.ps1`)

To regenerate pip cards:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\generate-pip-cards.ps1
```

## Project layout

```
index.html
css/style.css
js/main.js
js/game.js
js/cards.js
js/renderer.js
assets/manifest.json
assets/cards/
scripts/generate-pip-cards.ps1
serve.ps1
```
