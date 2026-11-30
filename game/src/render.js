// Everything the eye sees: the Hollow's ground and weather, its trees and
// fires, the survivor and the wolves, the night's darkness with the firelight
// cut out of it, and the HUD — health, hunger, inventory and build buttons —
// drawn in the same hand-painted style as the world.
import { CONFIG } from './config.js';

const W = CONFIG.canvasWidth;
const H = CONFIG.canvasHeight;

// HUD layout, shared with main.js so clicks can hit the same rectangles.
export function buildButtonRects() {
  return [
    { kind: 'campfire', x: W - 218, y: H - 84, w: 100, h: 40 },
    { kind: 'tent', x: W - 108, y: H - 84, w: 100, h: 40 },
  ];
}
export function berrySlotRect() {
  return { x: W / 2 - 158, y: H - 52, w: 316, h: 44 };
}

export class Renderer {
  constructor() {
    this.lightCanvas = document.createElement('canvas');
    this.lightCanvas.width = W;
    this.lightCanvas.height = H;
    this.lightCtx = this.lightCanvas.getContext('2d');
  }

  draw(ctx, game, timeSec) {
    const { world, player } = game;
    const cam = game.camera;
    ctx.save();
    ctx.clearRect(0, 0, W, H);
    this.drawGround(ctx, world, cam);
    this.drawClouds(ctx, world, cam);
    this.drawResources(ctx, world, cam, timeSec);
    this.drawBuildings(ctx, world, cam, timeSec);
    this.drawWolves(ctx, game, cam, timeSec);
    this.drawPlayer(ctx, player, cam, timeSec);
    this.drawParticles(ctx, world, cam);
    this.drawFloatTexts(ctx, world, cam);
    if (world.isNight()) this.drawFireflies(ctx, cam, timeSec);
    this.drawLighting(ctx, world, player, cam);
    if (world.rain.active) this.drawRain(ctx, timeSec);
    ctx.restore();

    if (game.state === 'title') this.drawTitle(ctx, game, timeSec);
    else if (game.state === 'gameover') this.drawGameOver(ctx, game);
    else {
      this.drawHud(ctx, game);
      this.drawMessage(ctx, game);
      if (player.hurtFlash > 0) {
        ctx.fillStyle = `rgba(200, 30, 30, ${player.hurtFlash * 0.45})`;
        ctx.fillRect(0, 0, W, H);
      }
    }
  }

  // --- the world ----------------------------------------------------------

  drawGround(ctx, world, cam) {
    const light = world.daylight();
    const day = [74, 110, 56];
    const night = [22, 34, 44];
    const mix = (a, b) => Math.round(a + (b - a) * (1 - light));
    ctx.fillStyle = `rgb(${mix(day[0], night[0])}, ${mix(day[1], night[1])}, ${mix(day[2], night[2])})`;
    ctx.fillRect(0, 0, W, H);
    // Soft darker patches so the grass is not a flat sheet.
    ctx.save();
    ctx.translate(-cam.x, -cam.y);
    for (const g of world.grass) {
      if (g.x < cam.x - 20 || g.x > cam.x + W + 20 || g.y < cam.y - 20 || g.y > cam.y + H + 20) continue;
      ctx.strokeStyle = ['rgba(30, 60, 25, 0.5)', 'rgba(90, 130, 60, 0.45)', 'rgba(50, 90, 40, 0.5)'][g.tone];
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(g.x, g.y);
      ctx.lineTo(g.x + 3, g.y - 7);
      ctx.moveTo(g.x + 5, g.y);
      ctx.lineTo(g.x + 7, g.y - 6);
      ctx.stroke();
    }
    for (const f of world.flowers) {
      if (f.x < cam.x - 10 || f.x > cam.x + W + 10 || f.y < cam.y - 10 || f.y > cam.y + H + 10) continue;
      ctx.fillStyle = f.color;
      ctx.beginPath();
      ctx.arc(f.x, f.y, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    // The world's edge: a ring of dark pines hems the Hollow in.
    ctx.strokeStyle = 'rgba(16, 30, 20, 0.9)';
    ctx.lineWidth = 26;
    ctx.strokeRect(13, 13, CONFIG.worldWidth - 26, CONFIG.worldHeight - 26);
    ctx.restore();
  }

  drawClouds(ctx, world, cam) {
    ctx.save();
    ctx.translate(-cam.x, -cam.y);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    for (const c of world.clouds) {
      ctx.beginPath();
      ctx.ellipse(c.x, c.y, c.size, c.size * 0.36, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  inView(cam, x, y, pad = 80) {
    return x > cam.x - pad && x < cam.x + W + pad && y > cam.y - pad && y < cam.y + H + pad;
  }

  drawResources(ctx, world, cam, t) {
    ctx.save();
    ctx.translate(-cam.x, -cam.y);
    for (const b of world.bushes) {
      if (!this.inView(cam, b.x, b.y)) continue;
      ctx.fillStyle = '#2f6b2f';
      ctx.beginPath(); ctx.arc(b.x - 8, b.y, 13 * b.size, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(b.x + 8, b.y - 2, 12 * b.size, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#3f8a3f';
      ctx.beginPath(); ctx.arc(b.x, b.y - 8, 11 * b.size, 0, Math.PI * 2); ctx.fill();
      if (b.berries > 0) {
        ctx.fillStyle = '#e0486b';
        for (let i = 0; i < b.berries; i++) {
          const a = (i / Math.max(1, b.berries)) * Math.PI * 2;
          ctx.beginPath(); ctx.arc(b.x + Math.cos(a) * 9, b.y - 4 + Math.sin(a) * 6, 3.4, 0, Math.PI * 2); ctx.fill();
        }
      }
    }
    for (const r of world.rocks) {
      if (!this.inView(cam, r.x, r.y)) continue;
      const s = r.size;
      ctx.fillStyle = '#7d838c';
      ctx.beginPath();
      ctx.moveTo(r.x - 18 * s, r.y + 8); ctx.lineTo(r.x - 10 * s, r.y - 14 * s);
      ctx.lineTo(r.x + 8 * s, r.y - 16 * s); ctx.lineTo(r.x + 18 * s, r.y + 6);
      ctx.lineTo(r.x + 6 * s, r.y + 12); ctx.lineTo(r.x - 8 * s, r.y + 12);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#9aa0a8';
      ctx.beginPath();
      ctx.moveTo(r.x - 10 * s, r.y - 14 * s); ctx.lineTo(r.x + 8 * s, r.y - 16 * s);
      ctx.lineTo(r.x + 2 * s, r.y - 4 * s); ctx.closePath(); ctx.fill();
      if (r.hp < r.maxHp) this.drawHpPips(ctx, r.x, r.y - 24 * s, r.hp, r.maxHp);
    }
    for (const tr of world.trees) {
      if (!this.inView(cam, tr.x, tr.y)) continue;
      const s = tr.size;
      const sway = Math.sin(t * 0.9 + tr.sway) * 2.5;
      ctx.fillStyle = '#5a3d24';
      ctx.fillRect(tr.x - 4 * s, tr.y - 6, 8 * s, 20);
      ctx.fillStyle = '#2c5a26';
      ctx.beginPath(); ctx.arc(tr.x + sway, tr.y - 26 * s, 22 * s, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#3a7031';
      ctx.beginPath(); ctx.arc(tr.x - 10 * s + sway, tr.y - 14 * s, 14 * s, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(tr.x + 11 * s + sway, tr.y - 16 * s, 13 * s, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#4c8a3e';
      ctx.beginPath(); ctx.arc(tr.x + sway, tr.y - 34 * s, 11 * s, 0, Math.PI * 2); ctx.fill();
      if (tr.hp < tr.maxHp) this.drawHpPips(ctx, tr.x, tr.y - 52 * s, tr.hp, tr.maxHp);
    }
    ctx.restore();
  }

  drawHpPips(ctx, x, y, hp, maxHp) {
    for (let i = 0; i < maxHp; i++) {
      ctx.fillStyle = i < hp ? '#ffd23c' : 'rgba(0,0,0,0.4)';
      ctx.beginPath(); ctx.arc(x - (maxHp - 1) * 5 + i * 10, y, 3.6, 0, Math.PI * 2); ctx.fill();
    }
  }

  drawBuildings(ctx, world, cam, t) {
    ctx.save();
    ctx.translate(-cam.x, -cam.y);
    for (const tent of world.tents) {
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.beginPath(); ctx.ellipse(tent.x, tent.y + 14, 34, 8, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#8a6a3f';
      ctx.beginPath();
      ctx.moveTo(tent.x - 32, tent.y + 12); ctx.lineTo(tent.x, tent.y - 30); ctx.lineTo(tent.x + 32, tent.y + 12);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#a8844f';
      ctx.beginPath();
      ctx.moveTo(tent.x - 22, tent.y + 12); ctx.lineTo(tent.x, tent.y - 20); ctx.lineTo(tent.x + 22, tent.y + 12);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffca6a';
      ctx.beginPath();
      ctx.moveTo(tent.x - 9, tent.y + 12); ctx.lineTo(tent.x, tent.y - 8); ctx.lineTo(tent.x + 9, tent.y + 12);
      ctx.closePath(); ctx.fill();
    }
    for (const fire of world.campfires) {
      const flick = Math.sin(t * 9 + fire.flame) * 2 + Math.sin(t * 23 + fire.flame * 2) * 1.2;
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.beginPath(); ctx.ellipse(fire.x, fire.y + 10, 26, 7, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#8d8d94';
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2;
        ctx.beginPath(); ctx.arc(fire.x + Math.cos(a) * 17, fire.y + Math.sin(a) * 9, 4.5, 0, Math.PI * 2); ctx.fill();
      }
      ctx.strokeStyle = '#6b4423';
      ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(fire.x - 12, fire.y + 4); ctx.lineTo(fire.x + 12, fire.y - 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(fire.x + 12, fire.y + 4); ctx.lineTo(fire.x - 12, fire.y - 2); ctx.stroke();
      ctx.fillStyle = '#ff7a1a';
      ctx.beginPath();
      ctx.moveTo(fire.x - 10, fire.y + 2);
      ctx.quadraticCurveTo(fire.x - 8, fire.y - 20 - flick, fire.x, fire.y - 26 - flick);
      ctx.quadraticCurveTo(fire.x + 8, fire.y - 20 - flick, fire.x + 10, fire.y + 2);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffd23c';
      ctx.beginPath();
      ctx.moveTo(fire.x - 5, fire.y + 2);
      ctx.quadraticCurveTo(fire.x - 3, fire.y - 12 - flick, fire.x, fire.y - 15 - flick);
      ctx.quadraticCurveTo(fire.x + 3, fire.y - 12 - flick, fire.x + 5, fire.y + 2);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }

  drawWolves(ctx, game, cam, t) {
    const { world } = game;
    ctx.save();
    ctx.translate(-cam.x, -cam.y);
    for (const w of game.wolves) {
      if (!this.inView(cam, w.x, w.y)) continue;
      const bob = Math.sin(w.runPhase) * 2;
      const flash = w.hurtFlash > 0;
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.beginPath(); ctx.ellipse(w.x, w.y + 12, 22, 6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = flash ? '#e8e8e8' : '#6f7680';
      // Tail, body, head: a grey quadruped the eye tells apart from the survivor.
      ctx.beginPath();
      ctx.moveTo(w.x - w.facing * 20, w.y - 2);
      ctx.lineTo(w.x - w.facing * 32, w.y - 8 + bob);
      ctx.lineTo(w.x - w.facing * 28, w.y + 2);
      ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.ellipse(w.x, w.y + bob * 0.4, 22, 11, 0, 0, Math.PI * 2); ctx.fill();
      const hx = w.x + w.facing * 22;
      ctx.beginPath(); ctx.arc(hx, w.y - 6 + bob * 0.4, 10, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(hx - 6, w.y - 13); ctx.lineTo(hx - 3, w.y - 21); ctx.lineTo(hx + 1, w.y - 13); ctx.closePath(); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(hx + 3, w.y - 13); ctx.lineTo(hx + 7, w.y - 21); ctx.lineTo(hx + 10, w.y - 12); ctx.closePath(); ctx.fill();
      // Snout and red night eyes.
      ctx.fillStyle = flash ? '#e8e8e8' : '#565d66';
      ctx.beginPath(); ctx.arc(hx + w.facing * 9, w.y - 4 + bob * 0.4, 4.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = world.isNight() ? '#ff3b30' : '#1c1c1c';
      ctx.beginPath(); ctx.arc(hx + w.facing * 3, w.y - 9 + bob * 0.4, 1.8, 0, Math.PI * 2); ctx.fill();
      // Legs, mid-stride.
      ctx.strokeStyle = flash ? '#e8e8e8' : '#565d66';
      ctx.lineWidth = 3.5;
      for (let i = 0; i < 4; i++) {
        const lx = w.x - 14 + i * 9;
        const swing = Math.sin(w.runPhase + i * Math.PI) * 4;
        ctx.beginPath(); ctx.moveTo(lx, w.y + 6); ctx.lineTo(lx + swing, w.y + 14); ctx.stroke();
      }
      if (w.hp < w.maxHp && !w.dying) {
        ctx.fillStyle = 'rgba(0,0,0,0.55)';
        ctx.fillRect(w.x - 18, w.y - 30, 36, 5);
        ctx.fillStyle = '#e0483c';
        ctx.fillRect(w.x - 18, w.y - 30, 36 * (w.hp / w.maxHp), 5);
      }
      if (w.dying) {
        ctx.globalAlpha = Math.max(0, w.deathTimer / 0.6);
        ctx.fillStyle = '#c9c9c9';
        ctx.beginPath(); ctx.ellipse(w.x, w.y + 8, 20, 6, 0, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
      }
    }
    ctx.restore();
  }

  drawPlayer(ctx, player, cam, t) {
    ctx.save();
    ctx.translate(player.x - cam.x, player.y - cam.y);
    const bob = player.moving ? Math.abs(Math.sin(player.stepPhase)) * 2.5 : Math.sin(t * 2) * 0.8;
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath(); ctx.ellipse(0, 14, 15, 5, 0, 0, Math.PI * 2); ctx.fill();
    const flash = player.hurtFlash > 0;
    // Legs.
    ctx.strokeStyle = '#3a2a1a';
    ctx.lineWidth = 5;
    const legSwing = player.moving ? Math.sin(player.stepPhase) * 6 : 0;
    ctx.beginPath(); ctx.moveTo(-4, 2); ctx.lineTo(-4 + legSwing, 14); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(4, 2); ctx.lineTo(4 - legSwing, 14); ctx.stroke();
    // Cloak body, teal so the survivor reads against the green.
    ctx.fillStyle = flash ? '#f2f2f2' : '#2e7d6b';
    ctx.beginPath();
    ctx.moveTo(-11, 12); ctx.quadraticCurveTo(-13, -8, 0, -10 - bob);
    ctx.quadraticCurveTo(13, -8, 11, 12); ctx.closePath(); ctx.fill();
    // Backpack.
    ctx.fillStyle = flash ? '#e8e8e8' : '#8a6a3f';
    ctx.fillRect(-player.facing * 11 - 4, -6 - bob, 8, 10);
    // Hooded head.
    ctx.fillStyle = flash ? '#ffffff' : '#e8c39a';
    ctx.beginPath(); ctx.arc(0, -16 - bob, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = flash ? '#f2f2f2' : '#256b5c';
    ctx.beginPath(); ctx.arc(0, -18 - bob, 10, Math.PI, 0); ctx.fill();
    ctx.fillRect(-10, -19 - bob, 20, 4);
    // The axe, mid-swing when the timer runs.
    if (player.swingTimer > 0) {
      const k = 1 - player.swingTimer / 0.28; // 0..1 through the swing
      const a = player.swingAngle - 1.4 + k * 2.4;
      const hx = Math.cos(a) * 24;
      const hy = Math.sin(a) * 24 - 6 - bob;
      ctx.strokeStyle = '#6b4423';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(player.facing * 6, -4 - bob); ctx.lineTo(hx, hy); ctx.stroke();
      ctx.fillStyle = '#c9ced6';
      ctx.beginPath(); ctx.arc(hx, hy, 6, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  drawParticles(ctx, world, cam) {
    ctx.save();
    ctx.translate(-cam.x, -cam.y);
    for (const p of world.particles) {
      if (p.rain) {
        ctx.strokeStyle = 'rgba(157, 184, 216, 0.55)';
        ctx.lineWidth = p.size;
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - 3, p.y + 14); ctx.stroke();
      } else {
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  drawFloatTexts(ctx, world, cam) {
    ctx.save();
    ctx.translate(-cam.x, -cam.y);
    ctx.font = 'bold 15px Georgia, serif';
    ctx.textAlign = 'center';
    for (const ft of world.floatTexts) {
      ctx.globalAlpha = Math.min(1, ft.life);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  drawFireflies(ctx, cam, t) {
    ctx.save();
    for (let i = 0; i < 26; i++) {
      const x = ((i * 197.3 + Math.sin(t * 0.4 + i) * 40) % (W + 80) + W + 80) % (W + 80) - 40;
      const y = ((i * 89.7 + Math.cos(t * 0.3 + i * 2) * 30) % (H + 80) + H + 80) % (H + 80) - 40;
      ctx.globalAlpha = 0.25 + 0.45 * Math.abs(Math.sin(t * 1.7 + i));
      ctx.fillStyle = '#d8ff7a';
      ctx.beginPath(); ctx.arc(x, y, 2, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  // --- light ---------------------------------------------------------------

  drawLighting(ctx, world, player, cam) {
    const light = world.daylight();
    if (light > 0.97) return;
    const lc = this.lightCtx;
    lc.clearRect(0, 0, W, H);
    lc.globalCompositeOperation = 'source-over';
    const darkness = Math.round((1 - light) * 235);
    lc.fillStyle = `rgba(7, 10, 32, ${darkness / 255})`;
    lc.fillRect(0, 0, W, H);
    lc.globalCompositeOperation = 'destination-out';
    const punch = (sx, sy, radius, strength) => {
      const g = lc.createRadialGradient(sx, sy, 10, sx, sy, radius);
      g.addColorStop(0, `rgba(0,0,0,${strength})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      lc.fillStyle = g;
      lc.beginPath(); lc.arc(sx, sy, radius, 0, Math.PI * 2); lc.fill();
    };
    for (const fire of world.campfires) {
      punch(fire.x - cam.x, fire.y - cam.y, CONFIG.campfireLightRadius, 0.96);
    }
    punch(player.x - cam.x, player.y - cam.y, 120, 0.55);
    ctx.drawImage(this.lightCanvas, 0, 0);
  }

  drawRain(ctx, t) {
    ctx.save();
    ctx.strokeStyle = 'rgba(157, 184, 216, 0.4)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 70; i++) {
      const x = ((i * 137.5 + t * 60) % (W + 40)) - 20;
      const y = ((i * 211.3 + t * 430) % (H + 40)) - 20;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 4, y + 18); ctx.stroke();
    }
    ctx.restore();
  }

  // --- HUD and screens ------------------------------------------------------

  bar(ctx, x, y, w, h, frac, fill, label) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
    ctx.fillStyle = '#222';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = fill;
    ctx.fillRect(x, y, Math.max(0, w * frac), h);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 11px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.fillText(label, x + 6, y + h - 4);
  }

  drawHud(ctx, game) {
    const { world, player } = game;
    ctx.save();
    // Top-left: day, clock, health, hunger.
    ctx.fillStyle = 'rgba(10, 14, 10, 0.62)';
    ctx.fillRect(8, 8, 292, 76);
    ctx.strokeStyle = 'rgba(232, 217, 168, 0.5)';
    ctx.strokeRect(8.5, 8.5, 292, 76);
    ctx.fillStyle = '#e8d9a8';
    ctx.font = 'bold 17px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.fillText(`DAY ${world.day}`, 18, 30);
    const cycle = world.cycleT;
    const dayFrac = CONFIG.dayLengthSec / (CONFIG.dayLengthSec + CONFIG.nightLengthSec);
    ctx.fillStyle = '#3a2f22';
    ctx.fillRect(96, 17, 150, 10);
    ctx.fillStyle = cycle < dayFrac ? '#ffd23c' : '#5a6a9a';
    ctx.fillRect(96, 17, 150 * Math.min(1, cycle / dayFrac), 10);
    ctx.fillStyle = cycle < dayFrac ? '#ffd23c' : '#8fa3d8';
    ctx.beginPath(); ctx.arc(258, 22, 7, 0, Math.PI * 2); ctx.fill();
    if (cycle >= dayFrac) {
      ctx.fillStyle = '#0c1030';
      ctx.beginPath(); ctx.arc(255, 20, 6, 0, Math.PI * 2); ctx.fill();
    }
    this.bar(ctx, 18, 38, 272, 14, player.hp / player.maxHp, player.hp < 30 ? '#d93a2b' : '#58b368', `HP ${Math.ceil(player.hp)}`);
    this.bar(ctx, 18, 56, 272, 12, player.hunger / player.maxHunger, '#e08a2e', `HUNGER ${Math.ceil(player.hunger)}`);
    if (player.hunger <= 0) {
      ctx.fillStyle = '#ff5a3c';
      ctx.font = 'bold 12px Georgia, serif';
      ctx.fillText('STARVING!', 18, 80);
    }
    // Top-right: score.
    ctx.fillStyle = 'rgba(10, 14, 10, 0.62)';
    ctx.fillRect(W - 168, 8, 160, 52);
    ctx.strokeStyle = 'rgba(232, 217, 168, 0.5)';
    ctx.strokeRect(W - 167.5, 8.5, 160, 52);
    ctx.fillStyle = '#e8d9a8';
    ctx.font = 'bold 16px Georgia, serif';
    ctx.textAlign = 'right';
    ctx.fillText(`SCORE ${game.score}`, W - 20, 30);
    ctx.font = '13px Georgia, serif';
    ctx.fillStyle = '#b9a888';
    ctx.fillText(`Wolves slain ${game.wolvesSlain} · Gathered ${game.gathered}`, W - 20, 50);
    // Bottom: inventory bar.
    const slot = berrySlotRect();
    ctx.fillStyle = 'rgba(10, 14, 10, 0.66)';
    ctx.fillRect(slot.x, slot.y, slot.w, slot.h);
    ctx.strokeStyle = 'rgba(232, 217, 168, 0.5)';
    ctx.strokeRect(slot.x + 0.5, slot.y + 0.5, slot.w, slot.h);
    ctx.font = 'bold 14px Georgia, serif';
    ctx.textAlign = 'center';
    const items = [
      { label: 'WOOD', n: player.inventory.wood, color: '#c9a86a' },
      { label: 'STONE', n: player.inventory.stone, color: '#9aa0a8' },
      { label: 'BERRIES', n: player.inventory.berries, color: '#e0486b' },
    ];
    items.forEach((it, i) => {
      const x = slot.x + 46 + i * 96;
      ctx.fillStyle = it.color;
      ctx.beginPath(); ctx.arc(x - 30, slot.y + 15, 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#f2e8c8';
      ctx.textAlign = 'left';
      ctx.fillText(`${it.label} ${it.n}`, x - 20, slot.y + 20);
    });
    ctx.fillStyle = '#b9a888';
    ctx.font = '11px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('click berries or press Q to eat', slot.x + slot.w / 2, slot.y + slot.h - 7);
    // Bottom-right: build buttons.
    for (const b of buildButtonRects()) {
      const cost = b.kind === 'campfire' ? CONFIG.campfireCost : CONFIG.tentCost;
      const afford = b.kind === 'campfire' ? game.world.canAfford('campfire', player.inventory) : game.world.canAfford('tent', player.inventory);
      ctx.fillStyle = afford ? 'rgba(46, 90, 60, 0.85)' : 'rgba(40, 40, 40, 0.8)';
      ctx.fillRect(b.x, b.y, b.w, b.h);
      ctx.strokeStyle = afford ? '#e8d9a8' : '#666';
      ctx.strokeRect(b.x + 0.5, b.y + 0.5, b.w, b.h);
      ctx.fillStyle = afford ? '#ffe9a8' : '#999';
      ctx.font = 'bold 12px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText(b.kind === 'campfire' ? 'Campfire [1]' : 'Tent [2]', b.x + b.w / 2, b.y + 16);
      ctx.font = '11px Georgia, serif';
      ctx.fillText(`${cost.wood} wood · ${cost.stone} stone`, b.x + b.w / 2, b.y + 32);
    }
    // Bottom-left: controls reminder.
    ctx.fillStyle = 'rgba(10, 14, 10, 0.55)';
    ctx.fillRect(8, H - 34, 250, 26);
    ctx.fillStyle = '#b9a888';
    ctx.font = '12px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.fillText('Click: gather / fight · Space: swing', 16, H - 16);
    ctx.restore();
  }

  drawMessage(ctx, game) {
    if (!game.message || game.message.timer <= 0) return;
    ctx.save();
    ctx.globalAlpha = Math.min(1, game.message.timer);
    ctx.font = 'bold 19px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    const w = ctx.measureText(game.message.text).width + 36;
    ctx.fillRect(W / 2 - w / 2, 96, w, 34);
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText(game.message.text, W / 2, 119);
    ctx.restore();
  }

  drawTitle(ctx, game, t) {
    ctx.save();
    ctx.fillStyle = 'rgba(8, 12, 8, 0.55)';
    ctx.fillRect(0, 0, W, H);
    const bob = Math.sin(t * 1.4) * 4;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffb347';
    ctx.font = 'bold 64px Georgia, serif';
    ctx.fillText('EMBERWILD', W / 2, 190 + bob);
    ctx.fillStyle = '#e8d9a8';
    ctx.font = 'italic 22px Georgia, serif';
    ctx.fillText('Survive the Hollow — one fire at a time', W / 2, 228 + bob);
    ctx.fillStyle = '#f2e8c8';
    ctx.font = '16px Georgia, serif';
    const lines = [
      'Gather wood and stone by day. Pick berries to stay fed.',
      'Build a campfire before dark — its light keeps the wolves away.',
      'Wolves hunt at night. Your axe is your argument.',
      '',
      'WASD / arrows — move      Click — gather & fight',
      'Q — eat a berry      1 — campfire      2 — tent      Space — swing',
    ];
    lines.forEach((line, i) => ctx.fillText(line, W / 2, 292 + i * 26));
    ctx.fillStyle = Math.floor(t * 2) % 2 === 0 ? '#ffe9a8' : '#c9a86a';
    ctx.font = 'bold 20px Georgia, serif';
    ctx.fillText('Press ENTER or click to begin', W / 2, 480);
    ctx.restore();
  }

  drawGameOver(ctx, game) {
    ctx.save();
    ctx.fillStyle = 'rgba(10, 4, 4, 0.72)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#e0483c';
    ctx.font = 'bold 52px Georgia, serif';
    ctx.fillText('THE HOLLOW CLAIMS YOU', W / 2, 200);
    ctx.fillStyle = '#f2e8c8';
    ctx.font = '20px Georgia, serif';
    ctx.fillText(`You survived ${game.world.day - 1} ${game.world.day - 1 === 1 ? 'day' : 'days'} in the Hollow.`, W / 2, 252);
    ctx.fillText(`Score ${game.score}  ·  Wolves slain ${game.wolvesSlain}  ·  Gathered ${game.gathered}`, W / 2, 286);
    ctx.fillStyle = '#b9a888';
    ctx.font = '16px Georgia, serif';
    ctx.fillText('The fire is out. The wolves move on. The Hollow waits for the next survivor.', W / 2, 330);
    ctx.fillStyle = '#ffe9a8';
    ctx.font = 'bold 20px Georgia, serif';
    ctx.fillText('Press R to try again', W / 2, 420);
    ctx.restore();
  }
}
