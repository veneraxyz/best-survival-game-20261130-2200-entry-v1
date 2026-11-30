// The threat: grey wolves that own the night. They spawn at dusk at the
// world's edges, chase the survivor, and keep their distance from a lit
// campfire — so a fire is both light and a wall.
import { CONFIG } from './config.js';

export class Wolf {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.hp = CONFIG.wolfHp;
    this.maxHp = CONFIG.wolfHp;
    this.speed = CONFIG.wolfSpeed * (0.9 + Math.random() * 0.25);
    this.attackCooldown = 0;
    this.facing = -1;
    this.runPhase = Math.random() * Math.PI * 2;
    this.hurtFlash = 0;
    this.dying = false;
    this.deathTimer = 0;
  }

  get alive() {
    return this.hp > 0 && !this.dying;
  }

  takeDamage(amount) {
    this.hp -= amount;
    this.hurtFlash = 0.25;
    if (this.hp <= 0) {
      this.dying = true;
      this.deathTimer = 0.6;
    }
  }
}

/** Spawn the night's pack at the world's edges, away from the player. */
export function spawnNightPack(world, player, day) {
  const count = Math.min(2 + day, 6);
  const pack = [];
  for (let i = 0; i < count; i++) {
    let x;
    let y;
    let tries = 0;
    do {
      const edge = Math.floor(Math.random() * 4);
      if (edge === 0) { x = 60 + Math.random() * (CONFIG.worldWidth - 120); y = 60; }
      else if (edge === 1) { x = 60 + Math.random() * (CONFIG.worldWidth - 120); y = CONFIG.worldHeight - 60; }
      else if (edge === 2) { x = 60; y = 60 + Math.random() * (CONFIG.worldHeight - 120); }
      else { x = CONFIG.worldWidth - 60; y = 60 + Math.random() * (CONFIG.worldHeight - 120); }
      tries++;
    } while (Math.hypot(x - player.x, y - player.y) < 500 && tries < 12);
    pack.push(new Wolf(x, y));
  }
  return pack;
}

/** One wolf's step: chase, circle a campfire's light, or bite. */
export function updateWolf(wolf, dt, player, world) {
  if (wolf.dying) {
    wolf.deathTimer -= dt;
    return;
  }
  if (wolf.attackCooldown > 0) wolf.attackCooldown -= dt;
  if (wolf.hurtFlash > 0) wolf.hurtFlash -= dt;
  const dx = player.x - wolf.x;
  const dy = player.y - wolf.y;
  const dist = Math.hypot(dx, dy) || 1;
  const fireDist = world.nearestCampfireDist(wolf.x, wolf.y);
  wolf.runPhase += dt * 12;

  if (fireDist < CONFIG.wolfRepelRadius) {
    // A lit fire pushes the wolf back out to the edge of its light.
    const fx = wolf.x - nearestFireX(world, wolf);
    const fy = wolf.y - nearestFireY(world, wolf);
    const fl = Math.hypot(fx, fy) || 1;
    wolf.x += (fx / fl) * wolf.speed * 0.9 * dt;
    wolf.y += (fy / fl) * wolf.speed * 0.9 * dt;
    wolf.facing = fx >= 0 ? 1 : -1;
    return;
  }
  if (dist > CONFIG.wolfSenseRadius) {
    // Too far to see the survivor, close enough to smell the fire: lope in.
    wolf.x += (dx / dist) * wolf.speed * 0.6 * dt;
    wolf.y += (dy / dist) * wolf.speed * 0.6 * dt;
    wolf.facing = dx >= 0 ? 1 : -1;
    return;
  }
  if (dist < 30) {
    // Close enough to bite.
    wolf.facing = dx >= 0 ? 1 : -1;
    if (wolf.attackCooldown <= 0 && player.alive) {
      wolf.attackCooldown = CONFIG.wolfAttackCooldownSec;
      player.takeDamage(CONFIG.wolfDamage);
      return 'bite';
    }
    return null;
  }
  wolf.x += (dx / dist) * wolf.speed * dt;
  wolf.y += (dy / dist) * wolf.speed * dt;
  wolf.facing = dx >= 0 ? 1 : -1;
  return null;
}

function nearestFireX(world, wolf) {
  let best = null;
  let bestD = Infinity;
  for (const c of world.campfires) {
    const d = Math.hypot(c.x - wolf.x, c.y - wolf.y);
    if (d < bestD) { bestD = d; best = c; }
  }
  return best ? best.x : wolf.x + 1;
}

function nearestFireY(world, wolf) {
  let best = null;
  let bestD = Infinity;
  for (const c of world.campfires) {
    const d = Math.hypot(c.x - wolf.x, c.y - wolf.y);
    if (d < bestD) { bestD = d; best = c; }
  }
  return best ? best.y : wolf.y;
}
