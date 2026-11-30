// Emberwild's heart: the game loop, the title → playing → game-over states,
// the click that gathers, fights and builds, the night the wolves arrive,
// and the debug scenes the screenshots are taken from.
import { CONFIG } from './config.js';
import { World } from './world.js';
import { Player } from './player.js';
import { spawnNightPack, updateWolf } from './enemies.js';
import { Input } from './input.js';
import { SoundFX } from './audio.js';
import { Renderer, buildButtonRects, berrySlotRect } from './render.js';

export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.input = new Input(canvas);
    this.sound = new SoundFX();
    this.renderer = new Renderer();
    this.state = 'title';
    this.world = new World();
    this.player = new Player(this.world);
    this.wolves = [];
    this.score = 0;
    this.gathered = 0;
    this.wolvesSlain = 0;
    this.built = 0;
    this.camera = { x: 0, y: 0 };
    this.message = null;
    this.timeSec = 0;
    this.lastTs = 0;
    this.titlePan = 0;
  }

  reset(seed) {
    this.world = new World(seed);
    this.player = new Player(this.world);
    this.wolves = [];
    this.score = 0;
    this.gathered = 0;
    this.wolvesSlain = 0;
    this.built = 0;
    this.message = null;
  }

  start() {
    this.reset((Math.random() * 0x7fffffff) | 0);
    this.state = 'playing';
    this.showMessage('Day 1 — gather wood and stone before dark', 4);
  }

  showMessage(text, seconds = 3) {
    this.message = { text, timer: seconds };
  }

  // --- the loop -----------------------------------------------------------

  frame(ts) {
    const dt = Math.min(0.05, this.lastTs === 0 ? 0.016 : (ts - this.lastTs) / 1000);
    this.lastTs = ts;
    this.timeSec += dt;
    if (this.message && this.message.timer > 0) this.message.timer -= dt;
    if (this.state === 'title') this.updateTitle(dt);
    else if (this.state === 'playing') this.updatePlaying(dt);
    else this.updateGameOver(dt);
    this.updateCamera(dt);
    this.renderer.draw(this.ctx, this, this.timeSec);
    requestAnimationFrame((t) => this.frame(t));
  }

  updateCamera(dt) {
    const p = this.player;
    if (this.state === 'title') {
      this.titlePan += dt * 14;
      const cx = CONFIG.worldWidth / 2 + Math.sin(this.titlePan * 0.11) * 320;
      const cy = CONFIG.worldHeight / 2 + Math.cos(this.titlePan * 0.07) * 200;
      this.camera.x = Math.max(0, Math.min(CONFIG.worldWidth - CONFIG.canvasWidth, cx - CONFIG.canvasWidth / 2));
      this.camera.y = Math.max(0, Math.min(CONFIG.worldHeight - CONFIG.canvasHeight, cy - CONFIG.canvasHeight / 2));
      return;
    }
    const tx = Math.max(0, Math.min(CONFIG.worldWidth - CONFIG.canvasWidth, p.x - CONFIG.canvasWidth / 2));
    const ty = Math.max(0, Math.min(CONFIG.worldHeight - CONFIG.canvasHeight, p.y - CONFIG.canvasHeight / 2));
    this.camera.x += (tx - this.camera.x) * Math.min(1, dt * 6);
    this.camera.y += (ty - this.camera.y) * Math.min(1, dt * 6);
  }

  // --- states ---------------------------------------------------------------

  updateTitle() {
    for (const code of this.input.consumePressed()) {
      if (code === 'Enter' || code === 'Space') this.start();
    }
    for (const click of this.input.consumeClicks()) {
      this.sound.unlock();
      this.start();
    }
    this.world.update(0.016);
  }

  updateGameOver() {
    for (const code of this.input.consumePressed()) {
      if (code === 'KeyR' || code === 'Enter') this.start();
    }
    for (const click of this.input.consumeClicks()) this.start();
  }

  updatePlaying(dt) {
    const p = this.player;
    const w = this.world;

    for (const code of this.input.consumePressed()) {
      if (code === 'KeyQ') this.eatBerry();
      else if (code === 'Digit1') this.tryBuild('campfire');
      else if (code === 'Digit2') this.tryBuild('tent');
      else if (code === 'KeyM') {
        this.sound.muted = !this.sound.muted;
        this.showMessage(this.sound.muted ? 'Sound off' : 'Sound on', 1.5);
      } else if (code === 'Space') this.swingAt(p.x + p.facing * 60, p.y);
    }
    for (const click of this.input.consumeClicks()) {
      this.sound.unlock();
      this.handleClick(click.x, click.y);
    }

    p.moveWithKeys(this.input, dt);
    p.updateNeeds(dt, w);
    w.update(dt);
    const transition = w.advanceTime(dt);
    if (transition === 'dusk') this.beginNight();
    else if (transition === 'dawn') this.beginDay();

    for (let i = this.wolves.length - 1; i >= 0; i--) {
      const wolf = this.wolves[i];
      const result = updateWolf(wolf, dt, p, w);
      if (result === 'bite') this.sound.hurt();
      if (wolf.dying && wolf.deathTimer <= 0) {
        this.wolves.splice(i, 1);
        this.wolvesSlain += 1;
        this.score += CONFIG.scorePerWolf;
        w.floatText(wolf.x, wolf.y - 20, `+${CONFIG.scorePerWolf}  wolf down`, '#ffd23c');
        this.sound.wolfDie();
      }
    }
    if (!p.alive) {
      this.state = 'gameover';
      this.sound.gameOver();
    }
  }

  // --- day and night ---------------------------------------------------------

  beginNight() {
    this.wolves = spawnNightPack(this.world, this.player, this.world.day);
    this.showMessage(`Night falls — ${this.wolves.length} wolves are hunting`, 4);
    this.sound.dusk();
  }

  beginDay() {
    const fled = this.wolves.length;
    this.wolves = [];
    this.score += CONFIG.scorePerDay;
    this.showMessage(fled > 0 ? `Dawn — you survived the night (+${CONFIG.scorePerDay})` : `Day ${this.world.day} — the Hollow is quiet`, 4);
    this.sound.dawn();
  }

  // --- actions ---------------------------------------------------------------

  eatBerry() {
    if (this.player.eatBerry()) {
      this.sound.eat();
      this.world.floatText(this.player.x, this.player.y - 30, '+berries eaten', '#e0486b');
    } else {
      this.showMessage('No berries — pick a bush first', 2);
    }
  }

  tryBuild(kind) {
    const p = this.player;
    const w = this.world;
    const cost = w.buildCost(kind);
    const name = kind === 'campfire' ? 'Campfire' : 'Tent';
    if (!w.canAfford(kind, p.inventory)) {
      this.showMessage(`${name} needs ${cost.wood} wood and ${cost.stone} stone`, 2.5);
      return;
    }
    const bx = p.x + p.facing * 46;
    const by = p.y + 34;
    const placed = kind === 'campfire' ? w.placeCampfire(bx, by) : w.placeTent(bx, by);
    if (!placed) {
      this.showMessage(`No room for another ${name.toLowerCase()}`, 2.5);
      return;
    }
    p.inventory.wood -= cost.wood;
    p.inventory.stone -= cost.stone;
    this.built += 1;
    this.score += CONFIG.scorePerBuild;
    w.floatText(bx, by - 20, `${name} built!`, '#ffd23c');
    this.sound.build();
  }

  /** A click: a HUD button, a berry, or a swing at the world. */
  handleClick(sx, sy) {
    const p = this.player;
    for (const b of buildButtonRects()) {
      if (sx >= b.x && sx <= b.x + b.w && sy >= b.y && sy <= b.y + b.h) {
        this.tryBuild(b.kind);
        return;
      }
    }
    const slot = berrySlotRect();
    if (sx >= slot.x && sx <= slot.x + slot.w && sy >= slot.y && sy <= slot.y + slot.h) {
      this.eatBerry();
      return;
    }
    const wx = sx + this.camera.x;
    const wy = sy + this.camera.y;
    const dist = Math.hypot(wx - p.x, wy - p.y);
    if (dist <= CONFIG.attackRange + 48) this.swingAt(wx, wy);
    else p.moveTarget = { x: wx, y: wy };
  }

  /** One axe swing at a world point: wolf, resource, or thin air. */
  swingAt(wx, wy) {
    const p = this.player;
    if (!p.startSwing(wx, wy)) return;
    const w = this.world;
    let wolf = null;
    let wolfD = 70;
    for (const candidate of this.wolves) {
      if (candidate.dying) continue;
      const d = Math.hypot(candidate.x - wx, candidate.y - wy);
      if (d < wolfD) { wolfD = d; wolf = candidate; }
    }
    if (wolf && Math.hypot(wolf.x - p.x, wolf.y - p.y) <= CONFIG.attackRange + 40) {
      wolf.takeDamage(CONFIG.axeDamage);
      w.burst(wolf.x, wolf.y - 8, '#e0483c', 8);
      this.sound.chop();
      return;
    }
    const resource = w.nearestResource(wx, wy, 70);
    if (resource && Math.hypot(resource.x - p.x, resource.y - p.y) <= CONFIG.attackRange + 40) {
      const drop = w.hitResource(resource);
      if (drop.type === 'wood' || drop.type === 'stone' || drop.type === 'berries') {
        p.gather(drop.type, drop.amount);
        this.gathered += drop.amount;
        this.score += drop.amount * CONFIG.scorePerGather;
        w.floatText(resource.x, resource.y - 24, `+${drop.amount} ${drop.type}`, '#ffe9a8');
        this.sound.pickup();
      } else {
        this.sound.chop();
      }
      return;
    }
    this.sound.chop();
  }

  // --- screenshots -----------------------------------------------------------

  /** Set the game up as one of its best moments, for a real render. */
  debugScene(name) {
    const w = this.world;
    const p = this.player;
    this.state = 'playing';
    if (name === 'cover') {
      w.timeInCycle = CONFIG.dayLengthSec * 0.3;
      p.x = CONFIG.worldWidth / 2;
      p.y = CONFIG.worldHeight / 2 + 40;
      p.inventory = { wood: 14, stone: 9, berries: 6 };
      p.hp = 92;
      p.hunger = 78;
      w.campfires = [];
      w.tents = [];
      w.placeCampfire(p.x + 90, p.y + 60);
      w.placeTent(p.x - 130, p.y + 70);
      this.wolves = [];
      this.score = 340;
      this.gathered = 27;
      this.showMessage('', 0);
    } else if (name === 'night') {
      w.timeInCycle = CONFIG.dayLengthSec + 18;
      p.x = CONFIG.worldWidth / 2;
      p.y = CONFIG.worldHeight / 2;
      p.inventory = { wood: 7, stone: 4, berries: 3 };
      p.hp = 64;
      p.hunger = 52;
      w.campfires = [];
      w.tents = [];
      w.placeCampfire(p.x + 40, p.y + 50);
      this.wolves = spawnNightPack(w, p, 2);
      // Pull the pack in close so the threat is on screen.
      this.wolves.forEach((wolf, i) => {
        const a = (i / this.wolves.length) * Math.PI * 2;
        wolf.x = p.x + Math.cos(a) * 210;
        wolf.y = p.y + Math.sin(a) * 150;
      });
      this.score = 512;
      this.gathered = 41;
      this.showMessage('Night falls — 4 wolves are hunting', 30);
    } else if (name === 'gather') {
      w.timeInCycle = CONFIG.dayLengthSec * 0.55;
      w.campfires = [];
      w.tents = [];
      // Stand the player beside a tree and a berry bush, mid-swing.
      let tree = null;
      let bush = null;
      for (const t of w.trees) {
        if (Math.hypot(t.x - p.x, t.y - p.y) < 600) { tree = t; break; }
      }
      for (const b of w.bushes) {
        if (b.berries > 0 && Math.hypot(b.x - p.x, b.y - p.y) < 600) { bush = b; break; }
      }
      if (tree) {
        p.x = tree.x - 70;
        p.y = tree.y + 30;
        p.inventory = { wood: 6, stone: 5, berries: 2 };
        p.swingTimer = 0.14;
        p.swingAngle = Math.atan2(tree.y - p.y, tree.x - p.x);
      }
      if (bush) w.floatText(bush.x, bush.y - 24, 'berries here', '#e0486b');
      p.hp = 100;
      p.hunger = 88;
      this.wolves = [];
      this.score = 128;
      this.gathered = 12;
      this.showMessage('Chop the pine — 2 wood per tree', 30);
    } else if (name === 'gameover') {
      p.hp = 0;
      this.world.day = 3;
      this.score = 512;
      this.wolvesSlain = 2;
      this.gathered = 41;
      this.state = 'gameover';
    }
    this.updateCamera(1);
  }

  /** A small state summary for automated play-tests. */
  snapshot() {
    return {
      state: this.state,
      day: this.world.day,
      isNight: this.world.isNight(),
      daylight: +this.world.daylight().toFixed(3),
      hp: Math.round(this.player.hp),
      hunger: Math.round(this.player.hunger),
      inventory: { ...this.player.inventory },
      wolves: this.wolves.length,
      campfires: this.world.campfires.length,
      tents: this.world.tents.length,
      score: this.score,
      gathered: this.gathered,
      wolvesSlain: this.wolvesSlain,
    };
  }
}

// Boot: the canvas is the game, and the handle below is how a play-test or a
// screenshot script drives it (real renders, never a still image).
const canvas = document.getElementById('game');
const game = new Game(canvas);
window.__emberwild = game;
requestAnimationFrame((t) => game.frame(t));
