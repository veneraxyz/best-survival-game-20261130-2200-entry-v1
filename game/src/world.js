// The Hollow: the world itself — its trees, rocks and berry bushes, the
// campfires and tents the player builds, the day/night clock, the rain, and
// the particles and floating text that make a hit read instantly.
import { CONFIG } from './config.js';
import { mulberry32, randInt, randRange, smoothstep } from './random.js';

const CYCLE_SEC = CONFIG.dayLengthSec + CONFIG.nightLengthSec;
const DAY_FRACTION = CONFIG.dayLengthSec / CYCLE_SEC;

export class World {
  constructor(seed = 20261201) {
    this.seed = seed;
    this.rng = mulberry32(seed);
    this.trees = [];
    this.rocks = [];
    this.bushes = [];
    this.grass = [];
    this.flowers = [];
    this.clouds = [];
    this.campfires = [];
    this.tents = [];
    this.particles = [];
    this.floatTexts = [];
    this.timeInCycle = CONFIG.dayLengthSec * 0.22; // start mid-morning
    this.day = 1;
    this.rain = { active: false, timer: 0, nextCheck: 8 };
    this.generate();
  }

  generate() {
    const rng = this.rng;
    const cx = CONFIG.worldWidth / 2;
    const cy = CONFIG.worldHeight / 2;
    const farFromSpawn = (x, y) => Math.hypot(x - cx, y - cy) > 150;
    const scatter = (count, minEdge) => {
      const pts = [];
      let guard = 0;
      while (pts.length < count && guard++ < count * 40) {
        const x = randRange(rng, minEdge, CONFIG.worldWidth - minEdge);
        const y = randRange(rng, minEdge, CONFIG.worldHeight - minEdge);
        if (farFromSpawn(x, y)) pts.push({ x, y });
      }
      return pts;
    };
    for (const p of scatter(88, 40)) {
      this.trees.push({ kind: 'tree', x: p.x, y: p.y, hp: CONFIG.treeHits, maxHp: CONFIG.treeHits, sway: randRange(rng, 0, Math.PI * 2), size: randRange(rng, 0.85, 1.25) });
    }
    for (const p of scatter(46, 40)) {
      this.rocks.push({ kind: 'rock', x: p.x, y: p.y, hp: CONFIG.rockHits, maxHp: CONFIG.rockHits, size: randRange(rng, 0.8, 1.3) });
    }
    for (const p of scatter(24, 40)) {
      this.bushes.push({ kind: 'bush', x: p.x, y: p.y, berries: CONFIG.bushBerries, regrow: 0, size: randRange(rng, 0.9, 1.2) });
    }
    for (const p of scatter(280, 20)) {
      this.grass.push({ x: p.x, y: p.y, phase: randRange(rng, 0, Math.PI * 2), tone: randInt(rng, 0, 2) });
    }
    for (const p of scatter(64, 30)) {
      this.flowers.push({ x: p.x, y: p.y, color: ['#e8a2c0', '#f2d06b', '#c9b8f0'][randInt(rng, 0, 2)] });
    }
    for (let i = 0; i < 9; i++) {
      this.clouds.push({ x: randRange(rng, 0, CONFIG.worldWidth), y: randRange(rng, 40, 500), speed: randRange(rng, 6, 14), size: randRange(rng, 70, 150) });
    }
  }

  // --- the clock ----------------------------------------------------------

  /** 0..1 through the current day/night cycle; day occupies the first part. */
  get cycleT() {
    return this.timeInCycle / CYCLE_SEC;
  }

  isNight() {
    return this.cycleT >= DAY_FRACTION;
  }

  /** 1 at noon, ~0.12 at midnight: how much light the sun (or moon) gives. */
  daylight() {
    const t = this.cycleT;
    const duskStart = DAY_FRACTION - 0.05;
    const duskEnd = DAY_FRACTION + 0.05;
    const dawnStart = 0.94;
    const dawnEnd = 1.0;
    let light = 1;
    if (t >= duskStart && t < duskEnd) light = 1 - 0.88 * smoothstep(duskStart, duskEnd, t);
    else if (t >= duskEnd && t < dawnStart) light = 0.12;
    else if (t >= dawnStart) light = 0.12 + 0.88 * smoothstep(dawnStart, dawnEnd, t);
    if (this.rain.active) light *= 0.72;
    return light;
  }

  /** Advance the clock; returns 'dusk' / 'dawn' on the transition, else null. */
  advanceTime(dt) {
    const wasNight = this.isNight();
    this.timeInCycle += dt;
    if (this.timeInCycle >= CYCLE_SEC) {
      this.timeInCycle -= CYCLE_SEC;
      this.day += 1;
    }
    const nowNight = this.isNight();
    if (!wasNight && nowNight) return 'dusk';
    if (wasNight && !nowNight) return 'dawn';
    return null;
  }

  // --- gathering ----------------------------------------------------------

  nearestResource(x, y, maxDist) {
    let best = null;
    let bestD = maxDist;
    for (const list of [this.trees, this.rocks, this.bushes]) {
      for (const r of list) {
        if (r.kind === 'bush' && r.berries <= 0) continue;
        const d = Math.hypot(r.x - x, r.y - y);
        if (d < bestD) {
          bestD = d;
          best = r;
        }
      }
    }
    return best;
  }

  /** One axe swing on a resource. Returns the drop, or null when nothing was there. */
  hitResource(resource) {
    if (resource.kind === 'bush') {
      const got = resource.berries;
      resource.berries = 0;
      resource.regrow = CONFIG.bushRegrowSec;
      this.burst(resource.x, resource.y - 10, '#d94f6b', 8);
      return { type: 'berries', amount: got };
    }
    resource.hp -= 1;
    this.burst(resource.x, resource.y - 14, resource.kind === 'tree' ? '#8a6a3f' : '#9aa0a8', 7);
    if (resource.hp > 0) return { type: 'hit', amount: 0 };
    if (resource.kind === 'tree') {
      this.trees.splice(this.trees.indexOf(resource), 1);
      return { type: 'wood', amount: CONFIG.treeWood };
    }
    this.rocks.splice(this.rocks.indexOf(resource), 1);
    return { type: 'stone', amount: CONFIG.rockStone };
  }

  // --- building -----------------------------------------------------------

  canAfford(kind, inv) {
    const cost = kind === 'campfire' ? CONFIG.campfireCost : CONFIG.tentCost;
    return inv.wood >= cost.wood && inv.stone >= cost.stone;
  }

  buildCost(kind) {
    return kind === 'campfire' ? CONFIG.campfireCost : CONFIG.tentCost;
  }

  placeCampfire(x, y) {
    if (this.campfires.length >= CONFIG.maxCampfires) return false;
    this.campfires.push({ x, y, flame: Math.random() * Math.PI * 2 });
    this.burst(x, y, '#ff9a3c', 16);
    return true;
  }

  placeTent(x, y) {
    if (this.tents.length >= CONFIG.maxTents) return false;
    this.tents.push({ x, y });
    this.burst(x, y, '#c9a86a', 12);
    return true;
  }

  /** Distance to the nearest lit campfire, or Infinity when none is built. */
  nearestCampfireDist(x, y) {
    let best = Infinity;
    for (const c of this.campfires) best = Math.min(best, Math.hypot(c.x - x, c.y - y));
    return best;
  }

  nearestTentDist(x, y) {
    let best = Infinity;
    for (const t of this.tents) best = Math.min(best, Math.hypot(t.x - x, t.y - y));
    return best;
  }

  // --- particles, floating text, weather ----------------------------------

  burst(x, y, color, count) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 40 + Math.random() * 90;
      this.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 30, life: 0.5 + Math.random() * 0.3, maxLife: 0.8, color, size: 2 + Math.random() * 3 });
    }
  }

  floatText(x, y, text, color = '#ffe9a8') {
    this.floatTexts.push({ x, y, text, color, life: 1.1 });
  }

  ember(x, y) {
    this.particles.push({ x: x + (Math.random() - 0.5) * 14, y, vx: (Math.random() - 0.5) * 12, vy: -34 - Math.random() * 26, life: 0.7 + Math.random() * 0.5, maxLife: 1.2, color: Math.random() < 0.5 ? '#ff9a3c' : '#ffd23c', size: 1.5 + Math.random() * 2 });
  }

  update(dt) {
    for (const b of this.bushes) {
      if (b.berries <= 0) {
        b.regrow -= dt;
        if (b.regrow <= 0) b.berries = CONFIG.bushBerries;
      }
    }
    for (const c of this.clouds) {
      c.x += c.speed * dt;
      if (c.x - c.size > CONFIG.worldWidth) c.x = -c.size;
    }
    // Rain rolls in on some days and passes after a while.
    this.rain.nextCheck -= dt;
    if (this.rain.nextCheck <= 0) {
      this.rain.nextCheck = 6;
      if (!this.rain.active && !this.isNight() && Math.random() < 0.06) {
        this.rain.active = true;
        this.rain.timer = 22 + Math.random() * 18;
      }
    }
    if (this.rain.active) {
      this.rain.timer -= dt;
      if (this.rain.timer <= 0) this.rain.active = false;
      for (let i = 0; i < 3; i++) {
        this.particles.push({ x: Math.random() * CONFIG.worldWidth, y: -10, vx: -30, vy: 420, life: 0.9, maxLife: 0.9, color: '#9db8d8', size: 1.5, rain: true });
      }
    }
    for (const c of this.campfires) {
      if (Math.random() < dt * 22) this.ember(c.x, c.y - 6);
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (!p.rain) p.vy -= 12 * dt;
      if (p.life <= 0) this.particles.splice(i, 1);
    }
    for (let i = this.floatTexts.length - 1; i >= 0; i--) {
      const t = this.floatTexts[i];
      t.life -= dt;
      t.y -= 26 * dt;
      if (t.life <= 0) this.floatTexts.splice(i, 1);
    }
  }
}
