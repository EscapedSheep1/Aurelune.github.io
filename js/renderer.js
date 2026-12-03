import * as THREE from "three";

export const CARD_W = 1.0;
export const CARD_H = 1.5;
export const CARD_D = 0.04;

const TABLEAU_SPREAD = 0.32;
const FOUNDATION_Y = 2.35;
const TABLEAU_Y = 0.55;
const STOCK_X = -4.2;
const WASTE_X = -2.9;
const FOUNDATION_START_X = -0.4;
const TABLEAU_START_X = -3.3;
const COL_GAP = 1.15;

export class CardRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0a1024);
    this.scene.fog = new THREE.FogExp2(0x0c1430, 0.018);

    this.camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
    this.camera.position.set(0, -0.2, 11.5);
    this.camera.lookAt(0, 0.4, 0);

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;

    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();

    this.cardMeshes = new Map(); // cardId -> mesh
    this.pileMarkers = []; // invisible hit targets for empty piles
    this.textures = { faces: {}, back: null };
    this.materials = { faces: {}, back: null };

    this.animations = [];
    this.selectedIds = new Set();
    this.clock = new THREE.Clock();

    this._setupLights();
    this._setupTable();
    this._setupPileMarkers();
    this.resize();
  }

  _setupLights() {
    const ambient = new THREE.AmbientLight(0xc8d4ff, 0.45);
    this.scene.add(ambient);

    const key = new THREE.DirectionalLight(0xffe6c2, 1.05);
    key.position.set(3, 8, 10);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    this.scene.add(key);

    const fill = new THREE.DirectionalLight(0x7ec8ff, 0.4);
    fill.position.set(-5, 2, 4);
    this.scene.add(fill);

    const rim = new THREE.PointLight(0xd4a84b, 0.55, 24, 2);
    rim.position.set(0, 1.2, 4);
    this.scene.add(rim);
  }

  _setupTable() {
    const geo = new THREE.PlaneGeometry(16, 12);
    const canvas = document.createElement("canvas");
    canvas.width = 1024;
    canvas.height = 1024;
    const ctx = canvas.getContext("2d");

    // Midnight veil — deep indigo to teal, matching Aurelune card backs
    const base = ctx.createRadialGradient(520, 480, 40, 512, 512, 640);
    base.addColorStop(0, "#1a3a58");
    base.addColorStop(0.35, "#122848");
    base.addColorStop(0.7, "#0c1838");
    base.addColorStop(1, "#070e22");
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 1024, 1024);

    // Soft aurora wash
    const aurora = ctx.createLinearGradient(0, 200, 1024, 800);
    aurora.addColorStop(0, "rgba(40, 120, 140, 0)");
    aurora.addColorStop(0.4, "rgba(56, 150, 140, 0.18)");
    aurora.addColorStop(0.55, "rgba(90, 110, 180, 0.14)");
    aurora.addColorStop(1, "rgba(20, 40, 80, 0)");
    ctx.fillStyle = aurora;
    ctx.fillRect(0, 0, 1024, 1024);

    // Moonlit glow near center play area
    const moon = ctx.createRadialGradient(512, 420, 20, 512, 420, 280);
    moon.addColorStop(0, "rgba(212, 168, 75, 0.16)");
    moon.addColorStop(0.45, "rgba(140, 180, 220, 0.08)");
    moon.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = moon;
    ctx.fillRect(0, 0, 1024, 1024);

    // Stars / spark dust
    for (let i = 0; i < 220; i++) {
      const x = Math.random() * 1024;
      const y = Math.random() * 1024;
      const r = Math.random() * 1.6 + 0.4;
      const a = 0.25 + Math.random() * 0.55;
      ctx.fillStyle = `rgba(230, 220, 180, ${a})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Fine mist grain
    for (let i = 0; i < 5000; i++) {
      ctx.fillStyle = `rgba(180, 200, 255, ${Math.random() * 0.04})`;
      ctx.fillRect(Math.random() * 1024, Math.random() * 1024, 2, 2);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.88,
      metalness: 0.12,
    });
    const table = new THREE.Mesh(geo, mat);
    table.receiveShadow = true;
    table.position.z = -0.02;
    table.name = "table";
    this.scene.add(table);
    this.table = table;
  }

  _setupPileMarkers() {
    const geo = new THREE.PlaneGeometry(CARD_W * 1.05, CARD_H * 1.05);
    const mat = new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });

    const make = (zone, pile, x, y) => {
      const m = new THREE.Mesh(geo, mat.clone());
      m.position.set(x, y, 0.01);
      m.userData = { kind: "pile", zone, pile };
      this.scene.add(m);
      this.pileMarkers.push(m);
      return m;
    };

    make("stock", 0, STOCK_X, FOUNDATION_Y);
    make("waste", 0, WASTE_X, FOUNDATION_Y);
    for (let i = 0; i < 4; i++) {
      make("foundation", i, FOUNDATION_START_X + i * COL_GAP, FOUNDATION_Y);
    }
    for (let i = 0; i < 7; i++) {
      make("tableau", i, TABLEAU_START_X + i * COL_GAP, TABLEAU_Y);
    }

    // Visible empty slots (subtle outlines)
    this.slotOutlines = [];
    const edge = new THREE.EdgesGeometry(new THREE.PlaneGeometry(CARD_W, CARD_H));
    const lineMat = new THREE.LineBasicMaterial({
      color: 0xd4a84b,
      transparent: true,
      opacity: 0.28,
    });
    const outlinePositions = [
      [STOCK_X, FOUNDATION_Y],
      [WASTE_X, FOUNDATION_Y],
      ...[0, 1, 2, 3].map((i) => [FOUNDATION_START_X + i * COL_GAP, FOUNDATION_Y]),
      ...[0, 1, 2, 3, 4, 5, 6].map((i) => [TABLEAU_START_X + i * COL_GAP, TABLEAU_Y]),
    ];
    for (const [x, y] of outlinePositions) {
      const lines = new THREE.LineSegments(edge, lineMat.clone());
      lines.position.set(x, y, 0.005);
      this.scene.add(lines);
      this.slotOutlines.push(lines);
    }
  }

  async setCardArt(art) {
    for (const t of Object.values(this.textures.faces)) t?.dispose?.();
    this.textures.back?.dispose?.();
    for (const m of Object.values(this.materials.faces)) m?.dispose?.();
    this.materials.back?.dispose?.();

    this.textures.faces = {};
    this.materials.faces = {};

    const makeTex = (source) => {
      const tex =
        source instanceof HTMLCanvasElement
          ? new THREE.CanvasTexture(source)
          : new THREE.Texture(source);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.needsUpdate = true;
      tex.anisotropy = 4;
      return tex;
    };

    for (const [id, source] of Object.entries(art.faces)) {
      const tex = makeTex(source);
      this.textures.faces[id] = tex;
      this.materials.faces[id] = new THREE.MeshStandardMaterial({
        map: tex,
        roughness: 0.55,
        metalness: 0.05,
      });
    }

    const backTex = makeTex(art.back);
    this.textures.back = backTex;
    this.materials.back = new THREE.MeshStandardMaterial({
      map: backTex,
      roughness: 0.55,
      metalness: 0.05,
    });
  }

  createCardMesh(cardId) {
    if (this.cardMeshes.has(cardId)) return this.cardMeshes.get(cardId);

    const geo = new THREE.BoxGeometry(CARD_W, CARD_H, CARD_D);
    // Box face order: +x, -x, +y, -y, +z, -z
    // We orient so +z is face, -z is back. Rotate mesh for face-down.
    const edgeMat = new THREE.MeshStandardMaterial({ color: 0xf0e6d0, roughness: 0.6 });
    const faceMat = this.materials.faces[cardId] || new THREE.MeshStandardMaterial({ color: 0xffffff });
    const backMat = this.materials.back || new THREE.MeshStandardMaterial({ color: 0x0c3d28 });

    const materials = [
      edgeMat,
      edgeMat,
      edgeMat,
      edgeMat,
      faceMat, // front +z
      backMat, // back -z
    ];

    const mesh = new THREE.Mesh(geo, materials);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData = { kind: "card", cardId };
    mesh.position.set(0, 0, 20);
    this.scene.add(mesh);
    this.cardMeshes.set(cardId, mesh);
    return mesh;
  }

  ensureAllCards(cardIds) {
    for (const id of cardIds) this.createCardMesh(id);
  }

  pilePosition(zone, pile, index, pileLen) {
    let x = 0;
    let y = 0;
    let z = 0.02 + index * (CARD_D + 0.002);

    if (zone === "stock") {
      x = STOCK_X;
      y = FOUNDATION_Y;
      z = 0.02 + index * 0.012;
    } else if (zone === "waste") {
      x = WASTE_X + Math.min(index, 2) * 0.18;
      y = FOUNDATION_Y;
      z = 0.02 + index * (CARD_D + 0.002);
    } else if (zone === "foundation") {
      x = FOUNDATION_START_X + pile * COL_GAP;
      y = FOUNDATION_Y;
      z = 0.02 + index * (CARD_D + 0.002);
    } else if (zone === "tableau") {
      x = TABLEAU_START_X + pile * COL_GAP;
      y = TABLEAU_Y - index * TABLEAU_SPREAD;
      z = 0.02 + index * (CARD_D + 0.002);
    }

    return new THREE.Vector3(x, y, z);
  }

  faceRotation(faceUp) {
    // Face material is on +z. Face-up: rotation.y = 0. Face-down: y = PI.
    return faceUp ? 0 : Math.PI;
  }

  syncFromState(game, { animate = false, deal = false } = {}) {
    const placements = [];

    const place = (zone, pileIndex, pile) => {
      pile.forEach((card, index) => {
        placements.push({
          card,
          zone,
          pile: pileIndex,
          index,
          pileLen: pile.length,
          target: this.pilePosition(zone, pileIndex, index, pile.length),
          rotY: this.faceRotation(card.faceUp),
        });
      });
    };

    place("stock", 0, game.stock);
    place("waste", 0, game.waste);
    game.foundations.forEach((p, i) => place("foundation", i, p));
    game.tableau.forEach((p, i) => place("tableau", i, p));

    this.ensureAllCards(placements.map((p) => p.card.id));

    if (deal) {
      this._dealAnimate(placements);
      return;
    }

    for (const p of placements) {
      const mesh = this.cardMeshes.get(p.card.id);
      mesh.userData.zone = p.zone;
      mesh.userData.pile = p.pile;
      mesh.userData.index = p.index;

      if (animate) {
        this.animateTo(mesh, p.target, p.rotY, 0.28);
      } else {
        mesh.position.copy(p.target);
        mesh.rotation.set(0, p.rotY, 0);
        mesh.position.z = p.target.z + (this.selectedIds.has(p.card.id) ? 0.15 : 0);
      }
    }
  }

  _dealAnimate(placements) {
    // Start all in stock area stacked, then cascade out
    const start = new THREE.Vector3(STOCK_X, FOUNDATION_Y, 0.5);
    placements.forEach((p, i) => {
      const mesh = this.cardMeshes.get(p.card.id);
      mesh.position.copy(start);
      mesh.position.z += i * 0.01;
      mesh.rotation.set(0, Math.PI, 0);
      mesh.userData.zone = p.zone;
      mesh.userData.pile = p.pile;
      mesh.userData.index = p.index;
      const delay = i * 0.018;
      this.animateTo(mesh, p.target, p.rotY, 0.35, delay);
    });
  }

  animateTo(mesh, target, rotY, duration = 0.3, delay = 0) {
    // Cancel prior anims for this mesh
    this.animations = this.animations.filter((a) => a.mesh !== mesh);
    const fromPos = mesh.position.clone();
    const fromRot = mesh.rotation.y;
    // Shortest angle
    let toRot = rotY;
    let delta = toRot - fromRot;
    while (delta > Math.PI) delta -= Math.PI * 2;
    while (delta < -Math.PI) delta += Math.PI * 2;
    toRot = fromRot + delta;

    this.animations.push({
      mesh,
      fromPos,
      toPos: target.clone(),
      fromRot,
      toRot,
      duration,
      delay,
      elapsed: 0,
      arc: fromPos.distanceTo(target) > 0.5,
    });
  }

  setSelection(ids) {
    this.selectedIds = new Set(ids);
    for (const [id, mesh] of this.cardMeshes) {
      if (!this.animations.some((a) => a.mesh === mesh)) {
        // Lift selected slightly via offset applied in updateSelectionLift
      }
      mesh.scale.setScalar(this.selectedIds.has(id) ? 1.03 : 1);
    }
  }

  shake(mesh) {
    const base = mesh.position.clone();
    const start = performance.now();
    const tick = () => {
      const t = (performance.now() - start) / 280;
      if (t >= 1) {
        mesh.position.x = base.x;
        return;
      }
      mesh.position.x = base.x + Math.sin(t * Math.PI * 6) * 0.08 * (1 - t);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  celebrateWin() {
    let i = 0;
    for (const mesh of this.cardMeshes.values()) {
      const delay = i++ * 0.02;
      const target = mesh.position.clone();
      target.z += 0.8 + Math.random() * 0.4;
      this.animateTo(mesh, target, mesh.rotation.y + Math.PI * 2, 0.8, delay);
    }
  }

  hitTest(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    this.pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.camera);

    const cards = [...this.cardMeshes.values()];
    const cardHits = this.raycaster.intersectObjects(cards, false);
    if (cardHits.length) {
      // Among near-equal camera hits in a column, prefer the highest index (top of stack)
      const closestDist = cardHits[0].distance;
      const near = cardHits.filter((h) => h.distance - closestDist < 0.35);
      near.sort((a, b) => (b.object.userData.index || 0) - (a.object.userData.index || 0));
      const obj = near[0].object;
      return {
        kind: "card",
        cardId: obj.userData.cardId,
        zone: obj.userData.zone,
        pile: obj.userData.pile,
        index: obj.userData.index,
        mesh: obj,
      };
    }

    const pileHits = this.raycaster.intersectObjects(this.pileMarkers, false);
    if (pileHits.length) {
      const obj = pileHits[0].object;
      return {
        kind: "pile",
        zone: obj.userData.zone,
        pile: obj.userData.pile,
      };
    }
    return null;
  }

  resize() {
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  }

  update() {
    const dt = Math.min(this.clock.getDelta(), 0.05);
    const remaining = [];

    for (const a of this.animations) {
      if (a.delay > 0) {
        a.delay -= dt;
        remaining.push(a);
        continue;
      }
      a.elapsed += dt;
      const t = Math.min(1, a.elapsed / a.duration);
      const e = easeOutCubic(t);

      a.mesh.position.lerpVectors(a.fromPos, a.toPos, e);
      if (a.arc) {
        a.mesh.position.z += Math.sin(t * Math.PI) * 0.55;
      }
      a.mesh.rotation.y = a.fromRot + (a.toRot - a.fromRot) * e;

      if (t < 1) remaining.push(a);
      else {
        a.mesh.position.copy(a.toPos);
        a.mesh.rotation.y = a.toRot;
        if (this.selectedIds.has(a.mesh.userData.cardId)) {
          a.mesh.position.z += 0.15;
        }
      }
    }
    this.animations = remaining;

    // Selection lift for idle cards
    for (const [id, mesh] of this.cardMeshes) {
      if (this.animations.some((a) => a.mesh === mesh)) continue;
      const selected = this.selectedIds.has(id);
      const baseZ = this.pilePosition(
        mesh.userData.zone || "stock",
        mesh.userData.pile || 0,
        mesh.userData.index || 0,
        1
      ).z;
      // Don't fight unknown layout — only nudge if selected flag
      if (selected && mesh.position.z < baseZ + 0.12) {
        mesh.position.z = baseZ + 0.15;
      }
    }

    this.renderer.render(this.scene, this.camera);
  }

  get busy() {
    return this.animations.length > 0;
  }
}

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}
