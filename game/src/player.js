// The survivor: movement, the axe swing, hunger and health, and the small
// inventory bar — wood, stone and berries — that every other system spends.
import { CONFIG } from './config.js';

export class Player {
  constructor(world) {
    this.x = CONFIG.worldWidth / 2;
    this.y = CONFIG.worldHeight / 2;
    this.hp = 100;
    this.maxHp = 100;
    this.hunger = 100;
    this.maxHunger = 100;
    this.inventory = { wood: 0, stone: 0, berries: 0 };
    this.facing = 1; // 1 right, -1 left
    this.moving = false;
    this.swingTimer = 0; // counts down from the swing's length while the axe is out
    this.swingAngle = 0;
    this.attackCooldown = 0;
    this.moveTarget = null; // {x, y} the player walks to after a far click
    this.stepPhase = 0;
    this.hurtFlash = 0;
    this.world = world;
  }

  get alive() {
    return this.hp > 0;
  }

  /** Keyboard movement; a held key cancels any click-to-walk target. */
  moveWithKeys(input, dt) {
    let dx = 0;
    let dy = 0;
    if (input.isDown('KeyA') || input.isDown('ArrowLeft')) dx -= 1;
    if (input.isDown('KeyD') || input.isDown('ArrowRight')) dx += 1;
    if (input.isDown('KeyW') || input.isDown('ArrowUp')) dy -= 1;
    if (input.isDown('KeyS') || input.isDown('ArrowDown')) dy += 1;
    if (dx !== 0 || dy !== 0) {
      this.moveTarget = null;
      const len = Math.hypot(dx, dy);
      this.x += (dx / len) * CONFIG.playerSpeed * dt;
      this.y += (dy / len) * CONFIG.playerSpeed * dt;
      if (dx !== 0) this.facing = dx > 0 ? 1 : -1;
      this.moving = true;
    } else if (this.moveTarget) {
      const d = Math.hypot(this.moveTarget.x - this.x, this.moveTarget.y - this.y);
      if (d < 8) {
        this.moveTarget = null;
        this.moving = false;
      } else {
        this.x += ((this.moveTarget.x - this.x) / d) * CONFIG.playerSpeed * dt;
        this.y += ((this.moveTarget.y - this.y) / d) * CONFIG.playerSpeed * dt;
        this.facing = this.moveTarget.x >= this.x ? 1 : -1;
        this.moving = true;
      }
    } else {
      this.moving = false;
    }
    this.x = Math.max(24, Math.min(CONFIG.worldWidth - 24, this.x));
    this.y = Math.max(24, Math.min(CONFIG.worldHeight - 24, this.y));
    if (this.moving) this.stepPhase += dt * 11;
  }

  /** One axe swing: returns true when the swing actually started. */
  startSwing(targetX, targetY) {
    if (this.attackCooldown > 0 || this.swingTimer > 0) return false;
    this.swingTimer = 0.28;
    this.attackCooldown = CONFIG.attackCooldownSec;
    this.swingAngle = Math.atan2(targetY - this.y, targetX - this.x);
    if (Math.abs(Math.cos(this.swingAngle)) > 0.2) this.facing = Math.cos(this.swingAngle) >= 0 ? 1 : -1;
    return true;
  }

  /** Hunger drains; a campfire or tent nearby heals; starving hurts. */
  updateNeeds(dt, world) {
    const drain = world.isNight() ? CONFIG.hungerDrainNightPerSec : CONFIG.hungerDrainDayPerSec;
    this.hunger = Math.max(0, this.hunger - drain * dt);
    if (this.hunger <= 0) this.hp = Math.max(0, this.hp - CONFIG.starveDamagePerSec * dt);
    const nearFire = world.nearestCampfireDist(this.x, this.y) < CONFIG.campfireHealRadius;
    const nearTent = world.nearestTentDist(this.x, this.y) < CONFIG.tentHealRadius;
    if (nearFire) this.hp = Math.min(this.maxHp, this.hp + CONFIG.campfireHealPerSec * dt);
    if (nearTent) this.hp = Math.min(this.maxHp, this.hp + CONFIG.tentHealPerSec * dt);
    if (this.swingTimer > 0) this.swingTimer -= dt;
    if (this.attackCooldown > 0) this.attackCooldown -= dt;
    if (this.hurtFlash > 0) this.hurtFlash -= dt;
  }

  /** Eat one berry: hunger back, a little health. Returns false with none held. */
  eatBerry() {
    if (this.inventory.berries <= 0) return false;
    this.inventory.berries -= 1;
    this.hunger = Math.min(this.maxHunger, this.hunger + CONFIG.berryHunger);
    this.hp = Math.min(this.maxHp, this.hp + CONFIG.berryHeal);
    return true;
  }

  takeDamage(amount) {
    this.hp = Math.max(0, this.hp - amount);
    this.hurtFlash = 0.35;
  }

  gather(type, amount) {
    if (type === 'wood') this.inventory.wood += amount;
    else if (type === 'stone') this.inventory.stone += amount;
    else if (type === 'berries') this.inventory.berries += amount;
  }
}
