// Emberwild tuning constants — one place for every number the game balances on.
export const CONFIG = {
  canvasWidth: 960,
  canvasHeight: 600,
  worldWidth: 2400,
  worldHeight: 1800,

  // A full day is 100 s of light and 55 s of dark; wolves own the dark.
  dayLengthSec: 100,
  nightLengthSec: 55,

  playerSpeed: 178,
  playerRadius: 16,
  attackRange: 82,
  attackCooldownSec: 0.38,
  axeDamage: 26,

  treeHits: 3,
  treeWood: 2,
  rockHits: 4,
  rockStone: 2,
  bushBerries: 3,
  bushRegrowSec: 35,

  campfireCost: { wood: 5, stone: 3 },
  tentCost: { wood: 8, stone: 2 },
  campfireLightRadius: 275,
  campfireHealRadius: 175,
  campfireHealPerSec: 2,
  tentHealRadius: 175,
  tentHealPerSec: 4,
  wolfRepelRadius: 255,
  maxCampfires: 3,
  maxTents: 2,

  wolfHp: 52,
  wolfSpeed: 134,
  wolfDamage: 8,
  wolfAttackCooldownSec: 0.9,
  wolfSenseRadius: 430,

  hungerDrainDayPerSec: 0.42,
  hungerDrainNightPerSec: 0.66,
  starveDamagePerSec: 2.5,
  berryHunger: 26,
  berryHeal: 6,

  // Score: a day survived is worth far more than anything gathered.
  scorePerDay: 100,
  scorePerGather: 2,
  scorePerWolf: 25,
  scorePerBuild: 10,
};
