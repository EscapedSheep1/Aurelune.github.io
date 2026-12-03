import { loadCardArt } from "./cards.js";
import { KlondikeGame } from "./game.js";
import { CardRenderer } from "./renderer.js";
import { AmbientMusic } from "./music.js";

const canvas = document.getElementById("game-canvas");
const moveEl = document.getElementById("move-count");
const timerEl = document.getElementById("timer");
const btnNew = document.getElementById("btn-new");
const btnUndo = document.getElementById("btn-undo");
const btnMusic = document.getElementById("btn-music");
const winBanner = document.getElementById("win-banner");
const winDetail = document.getElementById("win-detail");
const btnWinNew = document.getElementById("btn-win-new");

const game = new KlondikeGame();
const view = new CardRenderer(canvas);
const music = new AmbientMusic();

function updateMusicButton() {
  btnMusic.setAttribute("aria-pressed", music.playing ? "true" : "false");
  btnMusic.textContent = music.playing ? "Music On" : "Music";
}

async function ensureMusic() {
  if (music.playing) {
    updateMusicButton();
    return;
  }
  // unlock() must run in the user-gesture call stack
  music.unlock();
  const ok = await music.start();
  updateMusicButton();
  if (!ok) console.warn("Aurelune: could not start music");
}

let selection = null; // { loc, stackIds }
let timerSeconds = 0;
let timerStarted = false;
let timerInterval = null;
let lastClick = { id: null, time: 0 };

function formatTime(sec) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

function updateHud() {
  moveEl.textContent = `Moves: ${game.moves}`;
  timerEl.textContent = `Time: ${formatTime(timerSeconds)}`;
  btnUndo.disabled = game.history.length === 0;
}

function startTimer() {
  if (timerStarted) return;
  timerStarted = true;
  timerInterval = setInterval(() => {
    timerSeconds++;
    timerEl.textContent = `Time: ${formatTime(timerSeconds)}`;
  }, 1000);
}

function resetTimer() {
  timerStarted = false;
  timerSeconds = 0;
  if (timerInterval) clearInterval(timerInterval);
  timerInterval = null;
}

function clearSelection() {
  selection = null;
  view.setSelection([]);
}

function selectStack(loc) {
  const stack = game.getMovableStack(loc);
  if (!stack) {
    clearSelection();
    return false;
  }
  selection = {
    loc,
    stackIds: stack.map((c) => c.id),
  };
  view.setSelection(selection.stackIds);
  return true;
}

function showWin() {
  winDetail.textContent = `Finished in ${formatTime(timerSeconds)} with ${game.moves} moves.`;
  winBanner.classList.remove("hidden");
  view.celebrateWin();
}

function hideWin() {
  winBanner.classList.add("hidden");
}

async function dealNewGame() {
  hideWin();
  clearSelection();
  resetTimer();
  game.newGame();
  view.syncFromState(game, { deal: true });
  updateHud();
}

function applyMoveResult(result) {
  if (!result.ok) return false;
  startTimer();
  clearSelection();
  view.syncFromState(game, { animate: true });
  updateHud();
  if (game.won) {
    setTimeout(showWin, 400);
  }
  return true;
}

function attemptMoveTo(zone, pile) {
  if (!selection) return false;
  const result = game.tryMove(selection.loc, zone, pile);
  if (!result.ok) {
    if (result.reason === "illegal" || result.reason === "bad-dest") {
      const mesh = view.cardMeshes.get(selection.stackIds[0]);
      if (mesh) view.shake(mesh);
    }
    return false;
  }
  return applyMoveResult(result);
}

function resolveDestination(hit) {
  if (!hit) return null;
  if (hit.kind === "pile") {
    if (hit.zone === "stock" || hit.zone === "waste") return null;
    return { zone: hit.zone, pile: hit.pile };
  }
  if (hit.kind === "card") {
    if (hit.zone === "stock") return null;
    // Moving onto a card means that card's pile
    if (hit.zone === "waste") return null;
    return { zone: hit.zone, pile: hit.pile };
  }
  return null;
}

function onPointerDown(e) {
  if (view.busy && !game.won) return;
  if (winBanner && !winBanner.classList.contains("hidden")) return;

  const hit = view.hitTest(e.clientX, e.clientY);
  if (!hit) {
    clearSelection();
    return;
  }

  // Stock click → draw / recycle
  if (
    (hit.kind === "pile" && hit.zone === "stock") ||
    (hit.kind === "card" && hit.zone === "stock")
  ) {
    clearSelection();
    const result = game.draw();
    if (result.ok) {
      startTimer();
      view.syncFromState(game, { animate: true });
      updateHud();
    }
    return;
  }

  // Double-click auto-foundation
  const now = performance.now();
  if (
    hit.kind === "card" &&
    hit.cardId === lastClick.id &&
    now - lastClick.time < 350
  ) {
    lastClick = { id: null, time: 0 };
    const loc = game.findCard(hit.cardId);
    if (loc && (loc.zone === "waste" || loc.zone === "tableau")) {
      // Only top of movable / single for foundation
      const stack = game.getMovableStack(loc);
      if (stack?.length === 1) {
        const result = game.tryAutoFoundation(hit.cardId);
        if (result.ok) {
          applyMoveResult(result);
          return;
        }
      }
    }
  }
  lastClick = { id: hit.kind === "card" ? hit.cardId : null, time: now };

  // If we have a selection, try to move to destination
  if (selection) {
    // Clicking same stack deselects
    if (hit.kind === "card" && selection.stackIds.includes(hit.cardId)) {
      clearSelection();
      return;
    }

    const dest = resolveDestination(hit);
    if (dest) {
      const moved = attemptMoveTo(dest.zone, dest.pile);
      if (moved) return;
    }
  }

  // Select a new stack
  if (hit.kind === "card") {
    let found = game.findCard(hit.cardId);
    // Waste fan: always act on the top waste card
    if (found?.zone === "waste" && found.index !== game.waste.length - 1) {
      found = {
        zone: "waste",
        pile: 0,
        index: game.waste.length - 1,
      };
    }
    if (found) selectStack(found);
    return;
  }

  // Empty tableau/foundation with selection
  if (hit.kind === "pile" && selection) {
    if (hit.zone === "tableau" || hit.zone === "foundation") {
      attemptMoveTo(hit.zone, hit.pile);
    }
  }
}

btnNew.addEventListener("click", () => {
  ensureMusic();
  dealNewGame();
});

btnWinNew.addEventListener("click", () => {
  ensureMusic();
  dealNewGame();
});

btnUndo.addEventListener("click", () => {
  if (!game.undo()) return;
  clearSelection();
  hideWin();
  view.syncFromState(game, { animate: true });
  updateHud();
});

btnMusic.addEventListener("click", async () => {
  music.unlock();
  await music.toggle();
  updateMusicButton();
});

canvas.addEventListener("pointerdown", (e) => {
  // Unlock synchronously on the gesture, then start
  if (!music.playing) music.unlock();
  ensureMusic();
  onPointerDown(e);
});

window.addEventListener("resize", () => view.resize());

window.addEventListener("keydown", (e) => {
  if (e.key === "n" || e.key === "N") dealNewGame();
  if ((e.ctrlKey || e.metaKey) && e.key === "z") {
    e.preventDefault();
    btnUndo.click();
  }
  if (e.key === "Escape") clearSelection();
});

function silenceMusic() {
  if (music.playing) music.stop();
  updateMusicButton();
}

// Stop audio when the tab is hidden, closed, or navigated away
document.addEventListener("visibilitychange", () => {
  if (document.hidden) silenceMusic();
});
window.addEventListener("pagehide", silenceMusic);
window.addEventListener("beforeunload", silenceMusic);

function loop() {
  view.update();
  requestAnimationFrame(loop);
}

async function boot() {
  let manifest = { back: "back.png", cards: {} };
  try {
    const res = await fetch("assets/manifest.json");
    if (res.ok) manifest = await res.json();
  } catch {
    /* placeholders */
  }

  const art = await loadCardArt(manifest);
  await view.setCardArt(art);

  // Pre-create meshes for full deck ids from art
  view.ensureAllCards(Object.keys(art.faces));

  await dealNewGame();
  loop();
}

boot().catch((err) => {
  console.error(err);
  document.body.insertAdjacentHTML(
    "beforeend",
    `<p style="position:fixed;left:1rem;bottom:1rem;color:#f88">Failed to start: ${err.message}</p>`
  );
});

// Dev helpers for console / automated checks
window.Aurelune = {
  get game() {
    return game;
  },
  get view() {
    return view;
  },
  get music() {
    return music;
  },
  dealNewGame,
  clearSelection,
  draw() {
    const result = game.draw();
    if (result.ok) {
      startTimer();
      view.syncFromState(game, { animate: true });
      updateHud();
    }
    return result;
  },
};
