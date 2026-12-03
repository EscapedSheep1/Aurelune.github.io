export const SUITS = ["S", "H", "D", "C"];
export const RANKS = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];

export const SUIT_SYMBOL = { S: "♠", H: "♥", D: "♦", C: "♣" };
export const SUIT_COLOR = { S: "black", H: "red", D: "red", C: "black" };
export const SUIT_HEX = { S: "#1a1a1a", H: "#c62828", D: "#c62828", C: "#1a1a1a" };

export const RANK_VALUE = Object.fromEntries(RANKS.map((r, i) => [r, i + 1]));

export function cardId(rank, suit) {
  return `${rank}${suit}`;
}

export function parseCardId(id) {
  const suit = id.slice(-1);
  const rank = id.slice(0, -1);
  return { rank, suit, id, color: SUIT_COLOR[suit], value: RANK_VALUE[rank] };
}

export function createDeck() {
  const deck = [];
  for (const suit of SUITS) {
    for (const rank of RANKS) {
      deck.push({
        id: cardId(rank, suit),
        rank,
        suit,
        color: SUIT_COLOR[suit],
        value: RANK_VALUE[rank],
        faceUp: false,
      });
    }
  }
  return deck;
}

export function shuffle(deck, rng = Math.random) {
  const a = deck.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const TEX_W = 256;
const TEX_H = 384;

function roundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawPlaceholderFace(rank, suit) {
  const canvas = document.createElement("canvas");
  canvas.width = TEX_W;
  canvas.height = TEX_H;
  const ctx = canvas.getContext("2d");
  const color = SUIT_HEX[suit];
  const symbol = SUIT_SYMBOL[suit];

  ctx.fillStyle = "#f7f0e0";
  roundedRect(ctx, 0, 0, TEX_W, TEX_H, 18);
  ctx.fill();

  ctx.strokeStyle = "rgba(0,0,0,0.12)";
  ctx.lineWidth = 4;
  roundedRect(ctx, 8, 8, TEX_W - 16, TEX_H - 16, 14);
  ctx.stroke();

  ctx.fillStyle = color;
  ctx.font = "bold 48px Georgia, serif";
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText(rank, 22, 22);
  ctx.font = "40px Georgia, serif";
  ctx.fillText(symbol, 22, 74);

  ctx.textAlign = "right";
  ctx.textBaseline = "bottom";
  ctx.font = "bold 48px Georgia, serif";
  ctx.fillText(rank, TEX_W - 22, TEX_H - 22);
  ctx.font = "40px Georgia, serif";
  ctx.fillText(symbol, TEX_W - 22, TEX_H - 74);

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "120px Georgia, serif";
  ctx.globalAlpha = 0.9;
  ctx.fillText(symbol, TEX_W / 2, TEX_H / 2 - 10);
  ctx.globalAlpha = 1;

  ctx.fillStyle = "rgba(26, 18, 8, 0.35)";
  ctx.font = "600 14px 'Source Sans 3', sans-serif";
  ctx.fillText("Aurelune", TEX_W / 2, TEX_H - 36);

  return canvas;
}

function drawPlaceholderBack() {
  const canvas = document.createElement("canvas");
  canvas.width = TEX_W;
  canvas.height = TEX_H;
  const ctx = canvas.getContext("2d");

  ctx.fillStyle = "#0c3d28";
  roundedRect(ctx, 0, 0, TEX_W, TEX_H, 18);
  ctx.fill();

  const grad = ctx.createLinearGradient(0, 0, TEX_W, TEX_H);
  grad.addColorStop(0, "#145c3a");
  grad.addColorStop(1, "#0a2e1e");
  ctx.fillStyle = grad;
  roundedRect(ctx, 12, 12, TEX_W - 24, TEX_H - 24, 12);
  ctx.fill();

  ctx.strokeStyle = "#d4a84b";
  ctx.lineWidth = 5;
  roundedRect(ctx, 22, 22, TEX_W - 44, TEX_H - 44, 10);
  ctx.stroke();

  ctx.fillStyle = "#d4a84b";
  ctx.font = "bold 36px Cinzel, Georgia, serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("Aurelune", TEX_W / 2, TEX_H / 2);

  return canvas;
}

async function tryLoadImage(url) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

/**
 * Load face/back canvases or images. Uses assets/cards/* when present,
 * otherwise canvas placeholders so the game is playable without art.
 */
export async function loadCardArt(manifest) {
  const faces = {};
  const base = "assets/cards/";

  const backPath = base + (manifest.back || "back.png");
  let back = await tryLoadImage(backPath);
  if (!back) back = drawPlaceholderBack();

  for (const suit of SUITS) {
    for (const rank of RANKS) {
      const id = cardId(rank, suit);
      const file = manifest.cards?.[id] || `${id}.png`;
      let art = await tryLoadImage(base + file);
      if (!art) art = drawPlaceholderFace(rank, suit);
      faces[id] = art;
    }
  }

  return { faces, back };
}
