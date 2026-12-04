
"use strict";

// ==========================================
// ULTRA SPACE SHOOTER
// MAIN GAME ENGINE
// ==========================================

const SAVE_KEY = "ULTRA_SPACE_SHOOTER_FINAL";

const DEFAULT_GAME = {
  coins: 1000,
  diamonds: 25,
  wins: 0,
  dailyWins: 0,
  bestLevel: 1,
  completedLevels: [],
  freeSpinDate: "",
  loginDate: "",
  dailyDate: "",
  rotation: 0,
  owned: [],
  boosts: {
    shield: 0,
    rocket: 0,
    life: 0,
    laser: 0
  },
  missionClaims: {},
  equippedShip: "default"
};

function loadGame() {
  try {
    const saved = JSON.parse(localStorage.getItem(SAVE_KEY));
    if (!saved || typeof saved !== "object") {
      return structuredClone(DEFAULT_GAME);
    }

    return {
      ...structuredClone(DEFAULT_GAME),
      ...saved,
      boosts: {
        ...DEFAULT_GAME.boosts,
        ...(saved.boosts || {})
      },
      completedLevels: saved.completedLevels || [],
      owned: saved.owned || [],
      missionClaims: saved.missionClaims || {}
    };
  } catch {
    return structuredClone(DEFAULT_GAME);
  }
}

let game = loadGame();

function saveGame() {
  localStorage.setItem(SAVE_KEY, JSON.stringify(game));
  updateUI();
}

function today() {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth()+1}-${d.getDate()}`;
}

function resetDaily() {
  if (game.dailyDate !== today()) {
    game.dailyDate = today();
    game.dailyWins = 0;
    game.missionClaims = {};
  }
}

function notify(message) {
  const toast = document.getElementById("toast");
  toast.textContent = message;
  toast.classList.add("show");

  clearTimeout(notify.timer);
  notify.timer = setTimeout(() => {
    toast.classList.remove("show");
  }, 2600);
}

// ==========================================
// PAGE NAVIGATION
// ==========================================

function showPage(page) {
  if (battle.running && page !== "battle") {
    stopBattle();
  }

  document.querySelectorAll(".page").forEach(el => {
    el.classList.remove("active");
  });

  const target = document.getElementById(page);
  if (!target) return;

  target.classList.add("active");

  document.querySelectorAll(".nav-btn").forEach(btn => {
    btn.classList.toggle("active", btn.dataset.page === page);
  });

  window.scrollTo({ top: 0, behavior: "smooth" });
}

// ==========================================
// INTERFACE
// ==========================================

function updateUI() {
  resetDaily();

  const set = (id, value) => {
    const el = document.getElementById(id);
    if (el) el.textContent = value;
  };

  set("coins", game.coins);
  set("diamonds", game.diamonds);
  set("totalWins", game.wins);
  set("bestLevel", game.bestLevel);
  set("playerLevel", game.bestLevel);
  set("eventWins", game.dailyWins);

  set("profileLevel", game.bestLevel);
  set("profileWins", game.wins);
  set("profileBest", game.bestLevel);
  set("profileCoins", game.coins);
  set("profileDiamonds", game.diamonds);

  const progress = Math.min(100, game.bestLevel / 30 * 100);
  document.getElementById("progressFill").style.width =
    progress + "%";

  set("progressText", `${game.completedLevels.length} / 30`);

  set(
    "masterStatus",
    game.bestLevel >= 10
      ? "MASTER MODE UNLOCKED!"
      : "Unlock at Level 10"
  );

  renderInventory();
  renderLevels();
  renderMissions();
}

function renderInventory() {
  const container = document.getElementById("inventory");

  const items = [
    ["🛡️", "Shields", game.boosts.shield],
    ["🚀", "Rockets", game.boosts.rocket],
    ["❤️", "Lives", game.boosts.life],
    ["⚡", "Lasers", game.boosts.laser]
  ];

  container.innerHTML = items.map(item => `
    <div class="inventory-item">
      ${item[0]} ${item[1]}: <b>${item[2]}</b>
    </div>
  `).join("");
}

// ==========================================
// LEVEL SYSTEM
// ==========================================

function renderLevels() {
  const map = document.getElementById("levelMap");
  map.innerHTML = "";

  for (let i = 1; i <= 30; i++) {
    const unlocked = i <= game.bestLevel;
    const completed = game.completedLevels.includes(i);
    const boss = i % 5 === 0;

    const node = document.createElement("div");
    node.className = "level-node";

    const button = document.createElement("button");

    button.className =
      "level-button " +
      (completed ? "completed " : "") +
      (!unlocked ? "locked " : "") +
      (i >= 10 ? "master " : "");

    button.disabled = !unlocked;

    button.innerHTML = `
      <span>${completed ? "🏆" : !unlocked ? "🔒" : boss ? "👹" : "🚀"}</span>
      <strong>LEVEL ${i}</strong>
      <small>${boss ? "BOSS" : i >= 10 ? "MASTER" : "MISSION"}</small>
    `;

    button.onclick = () => startLevel(i);

    node.appendChild(button);
    map.appendChild(node);
  }
}

let selectedLevel = 1;
let masterMode = false;

function startLevel(level) {
  if (!Number.isInteger(level) || level < 1 || level > 30) return;

  if (level > game.bestLevel) {
    notify("Complete the previous level first!");
    return;
  }

  selectedLevel = level;
  masterMode = false;

  startBattle(level);
}

function openMaster() {
  const modal = document.getElementById("masterModal");

  document.getElementById("masterMessage").textContent =
    game.bestLevel >= 10
      ? "You have unlocked Master Mode! Prepare for stronger enemies."
      : `You need Level 10. Your current best level is ${game.bestLevel}.`;

  modal.classList.add("show");
}

function closeMaster() {
  document.getElementById("masterModal").classList.remove("show");
}

function startMaster() {
  if (game.bestLevel < 10) {
    notify("MASTER MODE LOCKED! REACH LEVEL 10.");
    return;
  }

  closeMaster();
  masterMode = true;
  selectedLevel = Math.min(game.bestLevel, 30);
  startBattle(selectedLevel, true);
}

// ==========================================
// DAILY EVENTS
// ==========================================

const missions = [
  {
    id: "win2",
    title: "ROOKIE WARRIOR",
    description: "Win 2 missions today.",
    target: 2,
    type: "wins",
    reward: "200 Coins",
    rewardType: "coins",
    amount: 200
  },
  {
    id: "win5",
    title: "SPACE FIGHTER",
    description: "Win 5 missions today.",
    target: 5,
    type: "wins",
    reward: "5 Diamonds",
    rewardType: "diamonds",
    amount: 5
  },
  {
    id: "win10",
    title: "GALAXY HERO",
    description: "Win 10 missions today.",
    target: 10,
    type: "wins",
    reward: "3 Rockets",
    rewardType: "rocket",
    amount: 3
  },
  {
    id: "level3",
    title: "PLANET EXPLORER",
    description: "Reach Level 3.",
    target: 3,
    type: "level",
    reward: "10 Diamonds",
    rewardType: "diamonds",
    amount: 10
  }
];

function renderMissions() {
  const container = document.getElementById("missions");

  container.innerHTML = missions.map(m => {
    const progress = m.type === "wins"
      ? Math.min(game.dailyWins, m.target)
      : Math.min(game.bestLevel, m.target);

    const claimed = !!game.missionClaims[m.id];
    const completed = progress >= m.target;

    return `
      <div class="mission-card ${claimed ? "done" : ""}">
        <h3>${m.title}</h3>
        <p>${m.description}</p>
        <p>Progress: ${progress}/${m.target}</p>
        <p>🎁 Reward: ${m.reward}</p>
        <button
          ${!completed || claimed ? "disabled" : ""}
          onclick="claimMission('${m.id}')">
          ${claimed ? "CLAIMED ✓" : completed ? "CLAIM REWARD" : "IN PROGRESS"}
        </button>
      </div>
    `;
  }).join("");
}

function claimMission(id) {
  const m = missions.find(x => x.id === id);
  if (!m || game.missionClaims[id]) return;

  const progress = m.type === "wins"
    ? game.dailyWins
    : game.bestLevel;

  if (progress < m.target) {
    notify("Complete the mission first!");
    return;
  }

  game.missionClaims[id] = true;
  giveReward(m.rewardType, m.amount);
  saveGame();

  notify("🎁 REWARD SUCCESSFULLY COLLECTED!");
}

function giveReward(type, amount) {
  if (type === "coins") game.coins += amount;
  else if (type === "diamonds") game.diamonds += amount;
  else game.boosts[type] = (game.boosts[type] || 0) + amount;
}

function claimLoginGift() {
  if (game.loginDate === today()) {
    notify("You already collected today's login gift.");
    return;
  }

  game.loginDate = today();
  game.coins += 150;
  game.diamonds += 2;

  saveGame();
  notify("🎉 150 COINS + 2 DIAMONDS!");
}

// ==========================================
// SPIN WHEEL
// ==========================================

const prizes = [
  { icon:"💎", name:"10 Diamonds", type:"diamonds", amount:10 },
  { icon:"🪙", name:"300 Coins", type:"coins", amount:300 },
  { icon:"🚀", name:"2 Rockets", type:"rocket", amount:2 },
  { icon:"🛡️", name:"2 Shields", type:"shield", amount:2 },
  { icon:"❤️", name:"1 Extra Life", type:"life", amount:1 },
  { icon:"⚡", name:"2 Lasers", type:"laser", amount:2 },
  { icon:"🔥", name:"500 Coins", type:"coins", amount:500 },
  { icon:"💎", name:"5 Diamonds", type:"diamonds", amount:5 }
];

let spinning = false;

function openWheel() {
  document.getElementById("wheelModal").classList.add("show");
  document.getElementById("spinButton").disabled = spinning ||
    game.freeSpinDate === today();

  document.getElementById("spinButton").textContent =
    game.freeSpinDate === today()
      ? "COME BACK TOMORROW"
      : "SPIN WHEEL";
}

function closeWheel() {
  document.getElementById("wheelModal").classList.remove("show");
}

function spinWheel() {
  if (spinning || game.freeSpinDate === today()) {
    notify("Your free spin is not available yet.");
    return;
  }

  spinning = true;

  const index = Math.floor(Math.random() * prizes.length);
  const prize = prizes[index];

  const wheel = document.getElementById("wheel");
  const button = document.getElementById("spinButton");
  const message = document.getElementById("spinMessage");

  button.disabled = true;
  button.textContent = "SPINNING...";

  const current = game.rotation % 360;
  const target = (360 - (index * 45 + 22.5) + 360) % 360;

  game.rotation += 1800 + ((target - current + 360) % 360);
  wheel.style.transform = `rotate(${game.rotation}deg)`;

  setTimeout(() => {
    giveReward(prize.type, prize.amount);
    game.freeSpinDate = today();

    saveGame();

    message.textContent = `🎉 YOU WON ${prize.name}!`;
    button.textContent = "COME BACK TOMORROW";
    button.disabled = true;

    spinning = false;
    notify(`YOU WON ${prize.name}!`);
  }, 5100);
}

// ==========================================
// SHOP
// ==========================================

const shopItems = [
  {
    id:"shield",
    icon:"🛡️",
    name:"ENERGY SHIELD",
    description:"Protect your spaceship from one collision.",
    price:200,
    currency:"coins",
    type:"boost"
  },
  {
    id:"rocket",
    icon:"🚀",
    name:"SUPER ROCKET",
    description:"Fire a powerful rocket attack.",
    price:300,
    currency:"coins",
    type:"boost"
  },
  {
    id:"laser",
    icon:"⚡",
    name:"LASER UPGRADE",
    description:"Increase your weapon strength.",
    price:5,
    currency:"diamonds",
    type:"boost"
  },
  {
    id:"life",
    icon:"❤️",
    name:"EXTRA LIFE",
    description:"Gain one extra collision protection.",
    price:250,
    currency:"coins",
    type:"boost"
  },
  {
    id:"goldship",
    icon:"🛸",
    name:"GOLDEN SHIP",
    description:"Unlock a golden spaceship skin.",
    price:30,
    currency:"diamonds",
    type:"ship"
  },
  {
    id:"darkship",
    icon:"🌌",
    name:"GALAXY SHIP",
    description:"Unlock the legendary galaxy skin.",
    price:50,
    currency:"diamonds",
    type:"ship"
  }
];

function renderShop() {
  const container = document.getElementById("shopItems");

  container.innerHTML = shopItems.map(item => {
    const owned = item.type === "ship" &&
      game.owned.includes(item.id);

    return `
      <div class="shop-item">
        <div class="shop-icon">${item.icon}</div>
        <h3>${item.name}</h3>
        <p>${item.description}</p>
        <p>${item.currency === "coins" ? "🪙" : "💎"} ${item.price}</p>
        <button
          ${owned ? "disabled" : ""}
          onclick="buyItem('${item.id}')">
          ${owned ? "OWNED ✓" : "BUY NOW"}
        </button>
      </div>
    `;
  }).join("");
}

function buyItem(id) {
  const item = shopItems.find(x => x.id === id);
  if (!item) return;

  if (item.type === "ship" && game.owned.includes(id)) {
    notify("You already own this ship.");
    return;
  }

  if (game[item.currency] < item.price) {
    notify("NOT ENOUGH " + item.currency.toUpperCase());
    return;
  }

  game[item.currency] -= item.price;

  if (item.type === "ship") {
    game.owned.push(id);
  } else {
    game.boosts[id]++;
  }

  saveGame();
  renderShop();
  notify(item.name + " PURCHASED!");
}

// ==========================================
// ACTUAL SHOOTING ENGINE
// ==========================================

const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const battle = {
  running: false,
  frame: 0,
  level: 1,
  score: 0,
  target: 100,
  health: 100,
  shields: 0,
  bullets: [],
  enemies: [],
  enemyBullets: [],
  particles: [],
  stars: [],
  boss: null,
  bossLevel: false,
  lastShot: 0,
  keys: {},
  moveDirection: 0,
  firing: false,
  spawnTimer: 0,
  spawnInterval: 75,
  damage: 1,
  player: {
    x: 425,
    y: 500,
    width: 50,
    height: 48,
    speed: 6
  }
};

let animationId = null;
let resultTimer = null;

function resizeCanvas() {
  // Keep game coordinates fixed for reliable controls.
  canvas.width = 900;
  canvas.height = 600;
}

resizeCanvas();

for (let i = 0; i < 100; i++) {
  battle.stars.push({
    x: Math.random() * 900,
    y: Math.random() * 600,
    size: Math.random() * 2 + 1,
    speed: Math.random() * 2 + .5
  });
}

function startBattle(level, isMaster = false) {
  if (battle.running) stopBattle();

  clearTimeout(resultTimer);

  battle.level = level;
  battle.running = true;
  battle.frame = 0;
  battle.score = 0;
  battle.health = 100;
  battle.shields = game.boosts.shield;
  battle.bullets = [];
  battle.enemies = [];
  battle.enemyBullets = [];
  battle.particles = [];
  battle.boss = null;
  battle.lastShot = 0;
  battle.spawnTimer = 0;
  battle.moveDirection = 0;
  battle.firing = false;

  battle.damage = 1 + Math.min(3, game.boosts.laser);

  battle.bossLevel = level % 5 === 0 || isMaster;

  battle.target = isMaster
    ? 250 + level * 25
    : 100 + level * 20;

  battle.spawnInterval = Math.max(25, 75 - level * 2);

  battle.player.x = 425;
  battle.player.y = 500;

  // Consume equipped consumables when the mission begins.
  game.boosts.shield = 0;
  if (game.boosts.life > 0) {
    battle.health += 30;
    game.boosts.life--;
  }

  document.getElementById("battleTitle").textContent =
    battle.bossLevel
      ? `👹 ${isMaster ? "MASTER BOSS" : "BOSS LEVEL " + level}`
      : `🚀 LEVEL ${level}`;

  showPage("battle");
  updateBattleStats();

  // A boss appears after a few regular enemies.
  battleLoop();
}

function stopBattle() {
  battle.running = false;
  battle.firing = false;
  battle.moveDirection = 0;
  battle.keys = {};

  if (animationId !== null) {
    cancelAnimationFrame(animationId);
    animationId = null;
  }
}

function exitBattle() {
  stopBattle();
  showPage("levels");
  notify("Mission paused. Your rewards were not changed.");
}

function updateBattleStats() {
  document.getElementById("score").textContent = battle.score;
  document.getElementById("health").textContent =
    Math.max(0, battle.health);
  document.getElementById("battleShields").textContent =
    battle.shields;
  document.getElementById("enemiesLeft").textContent =
    battle.enemies.length + (battle.boss ? 1 : 0);
}

function drawBackground() {
  const gradient = ctx.createLinearGradient(0, 0, 0, 600);
  gradient.addColorStop(0, "#080d27");
  gradient.addColorStop(1, "#020511");

  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 900, 600);

  battle.stars.forEach(star => {
    star.y += star.speed;

    if (star.y > 600) {
      star.y = 0;
      star.x = Math.random() * 900;
    }

    ctx.fillStyle = "#c4eaff";
    ctx.globalAlpha = .4 + star.size / 4;
    ctx.fillRect(star.x, star.y, star.size, star.size);
  });

  ctx.globalAlpha = 1;
}

function drawShip() {
  const p = battle.player;

  // Engine flame
  ctx.fillStyle = "#ff9b24";
  ctx.beginPath();
  ctx.moveTo(p.x + 12, p.y + 33);
  ctx.lineTo(p.x + 25, p.y + 57 + Math.random() * 8);
  ctx.lineTo(p.x + 38, p.y + 33);
  ctx.fill();

  // Ship body
  ctx.fillStyle = game.equippedShip === "goldship"
    ? "#ffd34f"
    : game.equippedShip === "darkship"
      ? "#a66bff"
      : "#d9f7ff";

  ctx.beginPath();
  ctx.moveTo(p.x + 25, p.y);
  ctx.lineTo(p.x + 48, p.y + 43);
  ctx.lineTo(p.x + 25, p.y + 34);
  ctx.lineTo(p.x + 2, p.y + 43);
  ctx.closePath();
  ctx.fill();

  // Cockpit
  ctx.fillStyle = "#00dfff";
  ctx.beginPath();
  ctx.ellipse(p.x + 25, p.y + 21, 7, 11, 0, 0, Math.PI * 2);
  ctx.fill();

  if (battle.shields > 0) {
    ctx.strokeStyle = "#00eaff";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x + 25, p.y + 25, 38, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawBullets() {
  battle.bullets.forEach(b => {
    ctx.fillStyle = b.rocket ? "#ff6b2c" : "#00eeff";
    ctx.shadowBlur = 12;
    ctx.shadowColor = ctx.fillStyle;
    ctx.fillRect(b.x, b.y, b.width, b.height);
    ctx.shadowBlur = 0;
  });

  battle.enemyBullets.forEach(b => {
    ctx.fillStyle = "#ff405e";
    ctx.fillRect(b.x, b.y, b.width, b.height);
  });
}

function shoot() {
  if (!battle.running) return;

  const now = performance.now();
  if (now - battle.lastShot < 180) return;

  battle.lastShot = now;

  const p = battle.player;
  const extra = Math.min(2, game.boosts.laser);

  battle.bullets.push({
    x: p.x + 22,
    y: p.y - 10,
    width: 6,
    height: 20,
    speed: 11,
    damage: battle.damage
  });

  if (extra >= 1) {
    battle.bullets.push({
      x: p.x + 4,
      y: p.y + 10,
      width: 5,
      height: 17,
      speed: 11,
      damage: battle.damage
    });
  }

  if (extra >= 2) {
    battle.bullets.push({
      x: p.x + 42,
      y: p.y + 10,
      width: 5,
      height: 17,
      speed: 11,
      damage: battle.damage
    });
  }

  // Rocket boost fires a heavy projectile.
  if (game.boosts.rocket > 0 && Math.random() < .12) {
    game.boosts.rocket--;

    battle.bullets.push({
      x: p.x + 17,
      y: p.y - 10,
      width: 16,
      height: 28,
      speed: 14,
      damage: 6,
      rocket: true
    });

    updateUI();
  }
}

function spawnEnemy() {
  const bossNow = battle.bossLevel &&
    !battle.boss &&
    battle.score >= 40;

  if (bossNow) {
    createBoss();
    return;
  }

  const isStrong = Math.random() < .18 + battle.level * .008;

  battle.enemies.push({
    x: 25 + Math.random() * 800,
    y: -45,
    width: isStrong ? 47 : 36,
    height: isStrong ? 47 : 36,
    hp: isStrong ? 2 + Math.floor(battle.level / 5) : 1,
    maxHp: isStrong ? 2 + Math.floor(battle.level / 5) : 1,
    speed: 1.3 + Math.random() * 1.3 + battle.level * .09,
    shootTimer: 80 + Math.random() * 130,
    strong: isStrong
  });
}

function createBoss() {
  battle.boss = {
    x: 340,
    y: 55,
    width: 220,
    height: 115,
    hp: 25 + battle.level * 5,
    maxHp: 25 + battle.level * 5,
    speed: 2.3,
    direction: 1,
    shootTimer: 60
  };

  notify("⚠️ WARNING! BOSS APPROACHING!");
}

function drawEnemies() {
  battle.enemies.forEach(e => {
    ctx.font = "34px Arial";
    ctx.textAlign = "center";
    ctx.fillText(e.strong ? "👾" : "👽", e.x + 18, e.y + 32);

    if (e.strong) {
      ctx.fillStyle = "#ff3c58";
      ctx.fillRect(e.x, e.y - 7, e.width, 4);
      ctx.fillStyle = "#55ed94";
      ctx.fillRect(e.x, e.y - 7, e.width * e.hp / e.maxHp, 4);
    }
  });

  const boss = battle.boss;

  if (boss) {
    ctx.save();
    ctx.shadowBlur = 25;
    ctx.shadowColor = "#ff2d70";
    ctx.font = "95px Arial";
    ctx.textAlign = "center";
    ctx.fillText("👹", boss.x + boss.width / 2, boss.y + 90);
    ctx.restore();

    ctx.fillStyle = "#3c1029";
    ctx.fillRect(200, 15, 500, 13);

    ctx.fillStyle = "#ff2e68";
    ctx.fillRect(200, 15, 500 * boss.hp / boss.maxHp, 13);

    ctx.strokeStyle = "#ffb0c8";
    ctx.strokeRect(200, 15, 500, 13);
  }
}

function addExplosion(x, y, color = "#ffae35") {
  for (let i = 0; i < 13; i++) {
    battle.particles.push({
      x, y,
      vx: (Math.random() - .5) * 7,
      vy: (Math.random() - .5) * 7,
      life: 30 + Math.random() * 15,
      color
    });
  }
}

function drawParticles() {
  battle.particles.forEach(p => {
    p.x += p.vx;
    p.y += p.vy;
    p.life--;

    ctx.globalAlpha = Math.max(0, p.life / 40);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x, p.y, 5, 5);
  });

  ctx.globalAlpha = 1;
  battle.particles = battle.particles.filter(p => p.life > 0);
}

function damagePlayer(amount) {
  if (battle.shields > 0) {
    battle.shields--;
    notify("🛡️ SHIELD BLOCKED THE ATTACK!");
  } else {
    battle.health -= amount;
    addExplosion(
      battle.player.x + 25,
      battle.player.y + 20,
      "#ff4455"
    );
  }

  if (battle.health <= 0) {
    finishBattle(false);
  }
}

function moveEnemies() {
  battle.enemies.forEach(e => {
    e.y += e.speed;

    e.shootTimer--;

    if (e.shootTimer <= 0) {
      battle.enemyBullets.push({
        x: e.x + 18,
        y: e.y + 35,
        width: 6,
        height: 13,
        speed: 4 + battle.level * .08
      });

      e.shootTimer = 110 + Math.random() * 100;
    }

    const p = battle.player;

    if (
      e.x < p.x + p.width &&
      e.x + e.width > p.x &&
      e.y < p.y + p.height &&
      e.y + e.height > p.y
    ) {
      e.hp = 0;
      damagePlayer(20);
    }

    if (e.y > 600) {
      e.hp = 0;
      damagePlayer(10);
    }
  });

  battle.enemies = battle.enemies.filter(e => e.hp > 0);

  if (battle.boss) {
    const boss = battle.boss;

    boss.x += boss.speed * boss.direction;

    if (boss.x < 5 || boss.x + boss.width > 895) {
      boss.direction *= -1;
    }

    boss.shootTimer--;

    if (boss.shootTimer <= 0) {
      for (let i = -1; i <= 1; i++) {
        battle.enemyBullets.push({
          x: boss.x + boss.width / 2 + i * 55,
          y: boss.y + 90,
          width: 9,
          height: 17,
          speed: 5 + battle.level * .08
        });
      }

      boss.shootTimer = 55;
    }
  }
}

function moveBullets() {
  battle.bullets.forEach(b => b.y -= b.speed);
  battle.enemyBullets.forEach(b => b.y += b.speed);

  battle.bullets = battle.bullets.filter(b => b.y > -35);
  battle.enemyBullets = battle.enemyBullets.filter(b => b.y < 620);

  // Player shots versus ordinary enemies.
  battle.bullets.forEach(b => {
    battle.enemies.forEach(e => {
      if (
        b.x < e.x + e.width &&
        b.x + b.width > e.x &&
        b.y < e.y + e.height &&
        b.y + b.height > e.y
      ) {
        e.hp -= b.damage;
        b.dead = true;

        if (e.hp <= 0 && !e.rewarded) {
          e.rewarded = true;
          battle.score += e.strong ? 30 : 10;

          addExplosion(e.x + 18, e.y + 18);
        }
      }
    });

    if (battle.boss) {
      const boss = battle.boss;

      if (
        b.x < boss.x + boss.width &&
        b.x + b.width > boss.x &&
        b.y < boss.y + boss.height &&
        b.y + b.height > boss.y
      ) {
        boss.hp -= b.damage;
        b.dead = true;

        if (boss.hp <= 0) {
          addExplosion(
            boss.x + boss.width / 2,
            boss.y + 60,
            "#d65cff"
          );

          battle.score += 150;
          battle.boss = null;
          notify("👑 BOSS DEFEATED!");
        }
      }
    }
  });

  battle.bullets = battle.bullets.filter(b => !b.dead);

  // Enemy bullets versus player.
  battle.enemyBullets.forEach(b => {
    const p = battle.player;

    if (
      b.x < p.x + p.width &&
      b.x + b.width > p.x &&
      b.y < p.y + p.height &&
      b.y + b.height > p.y
    ) {
      b.dead = true;
      damagePlayer(12);
    }
  });

  battle.enemyBullets = battle.enemyBullets.filter(b => !b.dead);
}

function battleLoop() {
  if (!battle.running) return;

  battle.frame++;

  drawBackground();

  const p = battle.player;

  if (battle.keys.ArrowLeft || battle.keys.a || battle.moveDirection < 0) {
    p.x -= p.speed;
  }

  if (battle.keys.ArrowRight || battle.keys.d || battle.moveDirection > 0) {
    p.x += p.speed;
  }

  p.x = Math.max(0, Math.min(850, p.x));

  if (battle.firing || battle.keys.Space) {
    shoot();
  }

  if (battle.frame % battle.spawnInterval === 0 &&
      (!battle.boss || !battle.bossLevel)) {
    spawnEnemy();
  }

  if (battle.bossLevel && !battle.boss &&
      battle.score >= 40) {
    createBoss();
  }

  drawShip();
  moveBullets();
  moveEnemies();
  drawBullets();
  drawEnemies();
  drawParticles();

  updateBattleStats();

  if (battle.health <= 0) {
    finishBattle(false);
    return;
  }

  const regularEnemiesGone = battle.enemies.length === 0;
  const bossGone = !battle.boss;

  if (
    battle.score >= battle.target &&
    regularEnemiesGone &&
    bossGone
  ) {
    finishBattle(true);
    return;
  }

  animationId = requestAnimationFrame(battleLoop);
}

// ==========================================
// MISSION RESULTS
// ==========================================

function finishBattle(won) {
  if (!battle.running) return;

  stopBattle();

  const modal = document.getElementById("resultModal");

  if (won) {
    const firstWin = !game.completedLevels.includes(battle.level);

    game.wins++;
    game.dailyWins++;

    const coinReward = 100 + battle.level * 20;
    game.coins += coinReward;

    if (firstWin) {
      game.completedLevels.push(battle.level);
      game.diamonds += battle.level % 5 === 0 ? 10 : 2;

      if (battle.level >= game.bestLevel) {
        game.bestLevel = Math.min(30, battle.level + 1);
      }
    }

    if (masterMode) {
      game.diamonds += 5;
    }

    game.boosts.laser = Math.min(3, game.boosts.laser);

    saveGame();

    document.getElementById("resultIcon").textContent = "🏆";
    document.getElementById("resultTitle").textContent = "VICTORY!";
    document.getElementById("resultMessage").textContent =
      `You defeated the enemies! You earned ${coinReward} coins` +
      (firstWin ? " and bonus diamonds!" : "!");
  } else {
    document.getElementById("resultIcon").textContent = "💥";
    document.getElementById("resultTitle").textContent = "MISSION FAILED";
    document.getElementById("resultMessage").textContent =
      "Your spaceship was destroyed. Try again, Commander!";
  }

  modal.classList.add("show");
}

function closeResult() {
  document.getElementById("resultModal").classList.remove("show");
  showPage("levels");
}

// ==========================================
// KEYBOARD CONTROLS
// ==========================================

document.addEventListener("keydown", e => {
  if (e.code === "Space" && battle.running) {
    e.preventDefault();
    battle.keys.Space = true;
  }

  if (["ArrowLeft", "ArrowRight", "Space"].includes(e.code)) {
    if (battle.running) e.preventDefault();
  }

  battle.keys[e.key] = true;
  battle.keys[e.key.toLowerCase()] = true;
});

document.addEventListener("keyup", e => {
  battle.keys[e.key] = false;
  battle.keys[e.key.toLowerCase()] = false;

  if (e.code === "Space") {
    battle.keys.Space = false;
  }
});

// ==========================================
// MOBILE CONTROLS
// ==========================================

function holdButton(id, callbackDown, callbackUp) {
  const button = document.getElementById(id);

  button.addEventListener("pointerdown", e => {
    e.preventDefault();
    button.setPointerCapture(e.pointerId);
    callbackDown();
  });

  button.addEventListener("pointerup", callbackUp);
  button.addEventListener("pointercancel", callbackUp);
  button.addEventListener("lostpointercapture", callbackUp);
}

holdButton(
  "leftBtn",
  () => battle.moveDirection = -1,
  () => {
    if (battle.moveDirection === -1) battle.moveDirection = 0;
  }
);

holdButton(
  "rightBtn",
  () => battle.moveDirection = 1,
  () => {
    if (battle.moveDirection === 1) battle.moveDirection = 0;
  }
);

holdButton(
  "fireBtn",
  () => battle.firing = true,
  () => battle.firing = false
);

// ==========================================
// RESET
// ==========================================

function resetGame() {
  if (!confirm("Are you sure? This will delete your progress.")) return;

  stopBattle();
  clearTimeout(resultTimer);
  clearTimeout(notify.timer);

  game = structuredClone(DEFAULT_GAME);
  localStorage.removeItem(SAVE_KEY);

  document.getElementById("wheel").style.transform = "rotate(0deg)";
  document.getElementById("spinMessage").textContent = "Good luck, Commander!";
  document.getElementById("spinButton").disabled = false;

  renderShop();
  saveGame();
  showPage("home");

  notify("GAME RESET SUCCESSFULLY!");
}

// ==========================================
// START GAME
// ==========================================

renderShop();
updateUI();
showPage("home");
