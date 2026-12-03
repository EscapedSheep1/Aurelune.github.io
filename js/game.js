import { createDeck, shuffle, RANK_VALUE } from "./cards.js";

/**
 * Klondike solitaire engine (Windows-style: draw 1, recycle stock).
 * Piles store card objects: { id, rank, suit, color, value, faceUp }.
 */
export class KlondikeGame {
  constructor() {
    this.stock = [];
    this.waste = [];
    this.foundations = [[], [], [], []]; // index 0..3, any suit per pile once started
    this.tableau = [[], [], [], [], [], [], []];
    this.moves = 0;
    this.history = [];
    this.won = false;
  }

  newGame(rng = Math.random) {
    const deck = shuffle(createDeck(), rng);
    this.stock = [];
    this.waste = [];
    this.foundations = [[], [], [], []];
    this.tableau = [[], [], [], [], [], [], []];
    this.moves = 0;
    this.history = [];
    this.won = false;

    let i = 0;
    for (let col = 0; col < 7; col++) {
      for (let n = 0; n <= col; n++) {
        const card = deck[i++];
        card.faceUp = n === col;
        this.tableau[col].push(card);
      }
    }
    while (i < deck.length) {
      const card = deck[i++];
      card.faceUp = false;
      this.stock.push(card);
    }
  }

  snapshot() {
    const clonePile = (pile) => pile.map((c) => ({ ...c }));
    return {
      stock: clonePile(this.stock),
      waste: clonePile(this.waste),
      foundations: this.foundations.map(clonePile),
      tableau: this.tableau.map(clonePile),
      moves: this.moves,
      won: this.won,
    };
  }

  restore(snap) {
    this.stock = snap.stock.map((c) => ({ ...c }));
    this.waste = snap.waste.map((c) => ({ ...c }));
    this.foundations = snap.foundations.map((p) => p.map((c) => ({ ...c })));
    this.tableau = snap.tableau.map((p) => p.map((c) => ({ ...c })));
    this.moves = snap.moves;
    this.won = snap.won;
  }

  pushHistory() {
    this.history.push(this.snapshot());
    if (this.history.length > 100) this.history.shift();
  }

  undo() {
    if (!this.history.length) return false;
    const snap = this.history.pop();
    this.restore(snap);
    return true;
  }

  findCard(cardId) {
    for (let i = 0; i < this.stock.length; i++) {
      if (this.stock[i].id === cardId) return { zone: "stock", pile: 0, index: i };
    }
    for (let i = 0; i < this.waste.length; i++) {
      if (this.waste[i].id === cardId) return { zone: "waste", pile: 0, index: i };
    }
    for (let p = 0; p < 4; p++) {
      for (let i = 0; i < this.foundations[p].length; i++) {
        if (this.foundations[p][i].id === cardId) return { zone: "foundation", pile: p, index: i };
      }
    }
    for (let p = 0; p < 7; p++) {
      for (let i = 0; i < this.tableau[p].length; i++) {
        if (this.tableau[p][i].id === cardId) return { zone: "tableau", pile: p, index: i };
      }
    }
    return null;
  }

  getPile(zone, pileIndex) {
    if (zone === "stock") return this.stock;
    if (zone === "waste") return this.waste;
    if (zone === "foundation") return this.foundations[pileIndex];
    if (zone === "tableau") return this.tableau[pileIndex];
    return null;
  }

  canDraw() {
    return this.stock.length > 0 || this.waste.length > 0;
  }

  draw() {
    if (!this.canDraw()) return { ok: false };
    this.pushHistory();

    if (this.stock.length === 0) {
      // Recycle waste → stock (face down)
      while (this.waste.length) {
        const c = this.waste.pop();
        c.faceUp = false;
        this.stock.push(c);
      }
      this.moves++;
      return { ok: true, type: "recycle" };
    }

    const card = this.stock.pop();
    card.faceUp = true;
    this.waste.push(card);
    this.moves++;
    return { ok: true, type: "draw", cardId: card.id };
  }

  /** Movable stack from tableau starting at index, or single waste/foundation top. */
  getMovableStack(loc) {
    if (!loc) return null;
    if (loc.zone === "waste") {
      if (loc.index !== this.waste.length - 1) return null;
      const card = this.waste[loc.index];
      return card?.faceUp ? [card] : null;
    }
    if (loc.zone === "foundation") {
      const pile = this.foundations[loc.pile];
      if (loc.index !== pile.length - 1) return null;
      const card = pile[loc.index];
      return card ? [card] : null;
    }
    if (loc.zone === "tableau") {
      const pile = this.tableau[loc.pile];
      if (loc.index < 0 || loc.index >= pile.length) return null;
      if (!pile[loc.index].faceUp) return null;
      const stack = pile.slice(loc.index);
      if (!this.isValidRun(stack)) return null;
      return stack;
    }
    return null;
  }

  isValidRun(stack) {
    for (let i = 1; i < stack.length; i++) {
      const a = stack[i - 1];
      const b = stack[i];
      if (a.color === b.color) return false;
      if (a.value !== b.value + 1) return false;
      if (!a.faceUp || !b.faceUp) return false;
    }
    return true;
  }

  canPlaceOnTableau(stack, destCol) {
    if (!stack?.length) return false;
    const dest = this.tableau[destCol];
    const moving = stack[0];
    if (dest.length === 0) return moving.rank === "K";
    const top = dest[dest.length - 1];
    if (!top.faceUp) return false;
    return top.color !== moving.color && top.value === moving.value + 1;
  }

  canPlaceOnFoundation(stack, destPile) {
    if (!stack || stack.length !== 1) return false;
    const card = stack[0];
    const dest = this.foundations[destPile];
    if (dest.length === 0) return card.rank === "A";
    const top = dest[dest.length - 1];
    return top.suit === card.suit && top.value + 1 === card.value;
  }

  /**
   * Attempt move of stack from source loc to destination { zone, pile }.
   */
  tryMove(fromLoc, toZone, toPile) {
    const stack = this.getMovableStack(fromLoc);
    if (!stack) return { ok: false, reason: "not-movable" };

    // Same pile no-op
    if (fromLoc.zone === toZone && fromLoc.pile === toPile) {
      return { ok: false, reason: "same-pile" };
    }

    let legal = false;
    if (toZone === "tableau") legal = this.canPlaceOnTableau(stack, toPile);
    else if (toZone === "foundation") legal = this.canPlaceOnFoundation(stack, toPile);
    else return { ok: false, reason: "bad-dest" };

    if (!legal) return { ok: false, reason: "illegal" };

    this.pushHistory();
    const movedIds = stack.map((c) => c.id);

    // Remove from source
    if (fromLoc.zone === "waste") {
      this.waste.pop();
    } else if (fromLoc.zone === "foundation") {
      this.foundations[fromLoc.pile].pop();
    } else if (fromLoc.zone === "tableau") {
      this.tableau[fromLoc.pile].splice(fromLoc.index);
      this.flipTopIfNeeded(fromLoc.pile);
    }

    // Add to dest
    const destPile = this.getPile(toZone, toPile);
    for (const c of stack) {
      destPile.push({ ...c, faceUp: true });
    }

    this.moves++;
    this.checkWin();
    return { ok: true, movedIds, flipped: this._lastFlipped || null };
  }

  flipTopIfNeeded(col) {
    this._lastFlipped = null;
    const pile = this.tableau[col];
    if (pile.length && !pile[pile.length - 1].faceUp) {
      pile[pile.length - 1].faceUp = true;
      this._lastFlipped = pile[pile.length - 1].id;
    }
  }

  /** Auto-move card to any legal foundation. */
  tryAutoFoundation(cardId) {
    const loc = this.findCard(cardId);
    if (!loc) return { ok: false };
    if (loc.zone === "stock") return { ok: false };
    const stack = this.getMovableStack(loc);
    if (!stack || stack.length !== 1) return { ok: false };

    for (let f = 0; f < 4; f++) {
      if (this.canPlaceOnFoundation(stack, f)) {
        return this.tryMove(loc, "foundation", f);
      }
    }
    return { ok: false, reason: "no-foundation" };
  }

  checkWin() {
    const total = this.foundations.reduce((n, p) => n + p.length, 0);
    this.won = total === 52;
    return this.won;
  }

  /** Hit-test helper: empty pile destinations for UI. */
  emptyTargets() {
    const targets = [];
    for (let i = 0; i < 7; i++) {
      if (this.tableau[i].length === 0) targets.push({ zone: "tableau", pile: i });
    }
    for (let i = 0; i < 4; i++) {
      if (this.foundations[i].length === 0) targets.push({ zone: "foundation", pile: i });
    }
    return targets;
  }
}

export { RANK_VALUE };
