/* ============================================
   FRONTLINE FURY — Portrait Reels Shooter
   Canvas: 405×720 (9:16)
   ============================================ */

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');

const W = 405;
const H = 720;

const UI = {
  healthBar: document.getElementById('health-bar'),
  scoreDisplay: document.getElementById('score-display'),
  comboDisplay: document.getElementById('combo-display'),
  comboCount: document.getElementById('combo-count'),
  streakBanner: document.getElementById('streak-banner'),
  startScreen: document.getElementById('start-screen'),
  gameoverScreen: document.getElementById('gameover-screen'),
  finalScore: document.getElementById('final-score'),
  finalKills: document.getElementById('final-kills'),
  finalStreak: document.getElementById('final-streak'),
  startBtn: document.getElementById('start-btn'),
  restartBtn: document.getElementById('restart-btn'),
};

const CFG = {
  playerSpeed: 4,
  playerRadius: 16,
  playerMaxHealth: 100,
  playerY: H * 0.82,
  bulletSpeed: 14,
  bulletDamage: 35,
  fireRate: 120,
  fireRateBoost: 70,
  enemyHealth: 40,
  enemySpeed: 1.6,
  enemyRadius: 14,
  enemyDamage: 8,
  touchCooldown: 500,
  spawnBaseInterval: 700,
  spawnMinInterval: 280,
  scorePerKill: 100,
  comboWindow: 1800,
  slowMoDuration: 600,
  slowMoScale: 0.35,
};

let running = false;
let lastTime = 0;
let lastShot = 0;
let shakeAmount = 0;
let timeScale = 1;
let slowMoTimer = 0;
let mouseDown = false;
let pointerX = W / 2;
let pointerY = H / 2;
let audioCtx = null;

const player = { x: W / 2, y: CFG.playerY, angle: 0, health: 100, touchCooldown: 0 };
const bullets = [];
const enemies = [];
const particles = [];
const floatTexts = [];
const obstacles = [];
const ambientFires = [];

let score = 0;
let totalKills = 0;
let combo = 0;
let bestStreak = 0;
let comboTimer = 0;
let spawnTimer = 0;
let gameTime = 0;
let audioEngine = null;

/* ============================================
   AUDIO
   ============================================ */
function createAudio() {
  return {
    init() {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === 'suspended') audioCtx.resume();
    },

    gunshot() {
      if (!audioCtx) return;
      const t = audioCtx.currentTime;
      const buf = audioCtx.createBuffer(1, audioCtx.sampleRate * 0.06, audioCtx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
      const src = audioCtx.createBufferSource();
      src.buffer = buf;
      const g = audioCtx.createGain();
      g.gain.setValueAtTime(0.55, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
      const f = audioCtx.createBiquadFilter();
      f.type = 'highpass';
      f.frequency.value = 600;
      src.connect(f);
      f.connect(g);
      g.connect(audioCtx.destination);
      src.start(t);

      const osc = audioCtx.createOscillator();
      const g2 = audioCtx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(220, t);
      osc.frequency.exponentialRampToValueAtTime(80, t + 0.05);
      g2.gain.setValueAtTime(0.2, t);
      g2.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
      osc.connect(g2);
      g2.connect(audioCtx.destination);
      osc.start(t);
      osc.stop(t + 0.05);
    },

    hitMarker() {
      if (!audioCtx) return;
      const t = audioCtx.currentTime;
      const osc = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, t);
      osc.frequency.exponentialRampToValueAtTime(440, t + 0.08);
      g.gain.setValueAtTime(0.35, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
      osc.connect(g);
      g.connect(audioCtx.destination);
      osc.start(t);
      osc.stop(t + 0.1);
    },

    explosion() {
      if (!audioCtx) return;
      const t = audioCtx.currentTime;
      const buf = audioCtx.createBuffer(1, audioCtx.sampleRate * 0.2, audioCtx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
      const src = audioCtx.createBufferSource();
      src.buffer = buf;
      const g = audioCtx.createGain();
      g.gain.setValueAtTime(0.4, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
      src.connect(g);
      g.connect(audioCtx.destination);
      src.start(t);
    },

    streakCallout(level) {
      if (!audioCtx) return;
      const t = audioCtx.currentTime;
      const notes = {
        3: [523, 659],
        5: [523, 659, 784],
        10: [392, 523, 659, 784],
        15: [440, 554, 659, 880],
        20: [523, 659, 784, 1047],
      };
      const seq = notes[level] || notes[5];
      seq.forEach((freq, i) => {
        const osc = audioCtx.createOscillator();
        const g = audioCtx.createGain();
        osc.type = 'square';
        osc.frequency.value = freq;
        const start = t + i * 0.08;
        g.gain.setValueAtTime(0.18, start);
        g.gain.exponentialRampToValueAtTime(0.001, start + 0.15);
        osc.connect(g);
        g.connect(audioCtx.destination);
        osc.start(start);
        osc.stop(start + 0.15);
      });
    },
  };
}

/* ============================================
   SETUP
   ============================================ */
function initWorld() {
  obstacles.length = 0;
  ambientFires.length = 0;

  const obsData = [
    { x: 20, y: H * 0.55, w: 50, h: 50, type: 'crate' },
    { x: W - 70, y: H * 0.5, w: 50, h: 50, type: 'crate' },
    { x: 60, y: H * 0.35, w: 70, h: 28, type: 'sandbag' },
    { x: W - 130, y: H * 0.38, w: 70, h: 28, type: 'sandbag' },
    { x: W / 2 - 20, y: H * 0.6, w: 40, h: 40, type: 'barrel' },
    { x: 30, y: H * 0.68, w: 55, h: 28, type: 'sandbag' },
    { x: W - 85, y: H * 0.65, w: 55, h: 28, type: 'sandbag' },
  ];
  obsData.forEach(o => obstacles.push(o));

  ambientFires.push(
    { x: 15, y: H - 30, r: 18, phase: 0 },
    { x: W - 15, y: H - 40, r: 15, phase: 1.5 },
    { x: W / 2, y: 20, r: 12, phase: 3 },
  );
}

function resetGame() {
  player.x = W / 2;
  player.y = CFG.playerY;
  player.health = CFG.playerMaxHealth;
  player.touchCooldown = 0;
  bullets.length = 0;
  enemies.length = 0;
  particles.length = 0;
  floatTexts.length = 0;
  score = 0;
  totalKills = 0;
  combo = 0;
  comboTimer = 0;
  bestStreak = 0;
  spawnTimer = 0;
  gameTime = 0;
  shakeAmount = 0;
  timeScale = 1;
  slowMoTimer = 0;
  initWorld();
  updateHUD();
  hideCombo();
}

function startGame() {
  UI.startScreen.classList.add('hidden');
  UI.gameoverScreen.classList.add('hidden');
  audioEngine = createAudio();
  audioEngine.init();
  resetGame();
  running = true;
  lastTime = performance.now();
  requestAnimationFrame(gameLoop);
}

function gameOver() {
  running = false;
  UI.finalScore.textContent = score;
  UI.finalKills.textContent = totalKills;
  UI.finalStreak.textContent = bestStreak;
  UI.gameoverScreen.classList.remove('hidden');
}

/* ============================================
   SPAWNING — Non-stop action
   ============================================ */
function getSpawnInterval() {
  const ramp = Math.min(gameTime / 60000, 1);
  return CFG.spawnBaseInterval - (CFG.spawnBaseInterval - CFG.spawnMinInterval) * ramp;
}

function spawnEnemy() {
  const edge = Math.random();
  let x, y;
  if (edge < 0.5) {
    x = 20 + Math.random() * (W - 40);
    y = -20;
  } else if (edge < 0.75) {
    x = -20;
    y = 40 + Math.random() * (H * 0.5);
  } else {
    x = W + 20;
    y = 40 + Math.random() * (H * 0.5);
  }

  const speed = CFG.enemySpeed + gameTime / 30000 + Math.random() * 0.5;
  enemies.push({
    x, y,
    speed,
    health: CFG.enemyHealth,
    maxHealth: CFG.enemyHealth,
    radius: CFG.enemyRadius,
    angle: 0,
    flash: 0,
    dead: false,
    deathTimer: 0,
    vx: 0,
    vy: 0,
    spin: 0,
  });
}

function updateSpawning(dt) {
  spawnTimer -= dt;
  if (spawnTimer <= 0) {
    spawnEnemy();
    if (gameTime > 15000 && Math.random() > 0.5) spawnEnemy();
    if (gameTime > 30000 && Math.random() > 0.6) spawnEnemy();
    spawnTimer = getSpawnInterval() * (0.7 + Math.random() * 0.6);
  }
}

/* ============================================
   COMBAT
   ============================================ */
function getNearestEnemy() {
  let nearest = null;
  let minDist = Infinity;
  for (const e of enemies) {
    if (e.dead) continue;
    const d = Math.hypot(e.x - player.x, e.y - player.y);
    if (d < minDist) {
      minDist = d;
      nearest = e;
    }
  }
  return nearest;
}

function getAimAngle() {
  const nearest = getNearestEnemy();
  if (nearest) {
    const d = Math.hypot(nearest.x - player.x, nearest.y - player.y);
    if (d < 350) {
      return Math.atan2(nearest.y - player.y, nearest.x - player.x);
    }
  }
  return Math.atan2(pointerY - player.y, pointerX - player.x);
}

function shoot() {
  const now = performance.now();
  const rate = mouseDown ? CFG.fireRateBoost : CFG.fireRate;
  if (now - lastShot < rate) return;
  lastShot = now;

  const gunLen = CFG.playerRadius + 10;
  const bx = player.x + Math.cos(player.angle) * gunLen;
  const by = player.y + Math.sin(player.angle) * gunLen;

  bullets.push({
    x: bx, y: by,
    vx: Math.cos(player.angle) * CFG.bulletSpeed,
    vy: Math.sin(player.angle) * CFG.bulletSpeed,
    life: 60,
    trail: [],
  });

  muzzleFlash(bx, by, player.angle);
  shakeAmount = Math.max(shakeAmount, 4);
  audioEngine.gunshot();
}

function muzzleFlash(x, y, angle) {
  for (let i = 0; i < 10; i++) {
    const a = angle + (Math.random() - 0.5) * 1;
    particles.push({
      x, y,
      vx: Math.cos(a) * (3 + Math.random() * 5),
      vy: Math.sin(a) * (3 + Math.random() * 5),
      life: 6 + Math.random() * 8,
      maxLife: 14,
      color: Math.random() > 0.4 ? '#ffff00' : '#ff8800',
      size: 3 + Math.random() * 4,
      type: 'flash',
    });
  }
}

function killEnemy(e, bulletAngle) {
  e.dead = true;
  e.deathTimer = 30;
  const kb = 6 + Math.random() * 4;
  e.vx = Math.cos(bulletAngle) * kb;
  e.vy = Math.sin(bulletAngle) * kb;
  e.spin = (Math.random() - 0.5) * 0.4;

  deathExplosion(e.x, e.y, bulletAngle);
  shakeAmount = Math.max(shakeAmount, 10);

  totalKills++;
  combo++;
  comboTimer = CFG.comboWindow;
  if (combo > bestStreak) bestStreak = combo;

  const pts = CFG.scorePerKill * (1 + Math.floor(combo / 3) * 0.5);
  score += Math.floor(pts);

  floatTexts.push({
    x: e.x, y: e.y - 10,
    text: `+${Math.floor(pts)}`,
    life: 40,
    color: '#ffd700',
    size: 18 + Math.min(combo, 10),
  });

  audioEngine.hitMarker();
  audioEngine.explosion();
  updateHUD();
  updateComboUI();

  if (combo === 3 || combo === 5 || combo === 10 || combo === 15 || combo === 20) {
    showStreakBanner(combo);
    audioEngine.streakCallout(combo);
    triggerSlowMo(combo >= 10 ? 800 : 500);
  } else if (combo >= 7) {
    triggerSlowMo(400);
  }
}

function deathExplosion(x, y, angle) {
  for (let i = 0; i < 35; i++) {
    const a = angle + (Math.random() - 0.5) * 2.5;
    const speed = 2 + Math.random() * 8;
    particles.push({
      x, y,
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed,
      life: 15 + Math.random() * 30,
      maxLife: 45,
      color: ['#ff0000', '#cc0000', '#ff3333', '#880000'][Math.floor(Math.random() * 4)],
      size: 2 + Math.random() * 5,
      type: 'blood',
    });
  }
  for (let i = 0; i < 8; i++) {
    const a = Math.random() * Math.PI * 2;
    particles.push({
      x, y,
      vx: Math.cos(a) * (1 + Math.random() * 3),
      vy: Math.sin(a) * (1 + Math.random() * 3),
      life: 20 + Math.random() * 15,
      maxLife: 35,
      color: '#444',
      size: 4 + Math.random() * 5,
      type: 'smoke',
    });
  }
  for (let i = 0; i < 5; i++) {
    particles.push({
      x, y,
      vx: (Math.random() - 0.5) * 6,
      vy: (Math.random() - 0.5) * 6,
      life: 10,
      maxLife: 10,
      color: '#ffaa00',
      size: 6,
      type: 'flash',
    });
  }
}

function triggerSlowMo(duration) {
  slowMoTimer = duration;
  timeScale = CFG.slowMoScale;
}

function countNearbyEnemies(radius) {
  let count = 0;
  for (const e of enemies) {
    if (!e.dead && Math.hypot(e.x - player.x, e.y - player.y) < radius) count++;
  }
  return count;
}

/* ============================================
   COMBO UI
   ============================================ */
function updateComboUI() {
  if (combo >= 2) {
    UI.comboDisplay.classList.remove('hidden');
    UI.comboCount.textContent = combo;
  } else {
    hideCombo();
  }
}

function hideCombo() {
  UI.comboDisplay.classList.add('hidden');
}

function showStreakBanner(n) {
  const labels = {
    3: '3 KILL STREAK!',
    5: '5 KILL STREAK!',
    10: '10 KILLS! 🔥',
    15: 'UNSTOPPABLE!',
    20: 'GOD MODE!',
  };
  UI.streakBanner.textContent = typeof n === 'string' ? n : (labels[n] || `${n} KILLS!`);
  UI.streakBanner.classList.remove('hidden');
  UI.streakBanner.style.animation = 'none';
  void UI.streakBanner.offsetWidth;
  UI.streakBanner.style.animation = '';
  setTimeout(() => UI.streakBanner.classList.add('hidden'), 1200);
}

function updateHUD() {
  const pct = (player.health / CFG.playerMaxHealth) * 100;
  UI.healthBar.style.width = pct + '%';
  UI.healthBar.classList.toggle('low', player.health <= 30);
  UI.scoreDisplay.textContent = score;
  UI.scoreDisplay.classList.remove('bump');
  void UI.scoreDisplay.offsetWidth;
  UI.scoreDisplay.classList.add('bump');
}

/* ============================================
   COLLISION
   ============================================ */
function circleRect(cx, cy, cr, rx, ry, rw, rh) {
  const nx = Math.max(rx, Math.min(cx, rx + rw));
  const ny = Math.max(ry, Math.min(cy, ry + rh));
  return Math.hypot(cx - nx, cy - ny) < cr;
}

function resolveObstacle(ent, r) {
  for (const o of obstacles) {
    if (circleRect(ent.x, ent.y, r, o.x, o.y, o.w, o.h)) {
      const cx = o.x + o.w / 2;
      const cy = o.y + o.h / 2;
      const dx = ent.x - cx;
      const dy = ent.y - cy;
      const dist = Math.hypot(dx, dy) || 1;
      const push = r * 0.3;
      ent.x += (dx / dist) * push;
      ent.y += (dy / dist) * push;
    }
  }
}

function checkCollisions() {
  for (let bi = bullets.length - 1; bi >= 0; bi--) {
    const b = bullets[bi];
    let removed = false;

    for (const o of obstacles) {
      if (circleRect(b.x, b.y, 3, o.x, o.y, o.w, o.h)) {
        bullets.splice(bi, 1);
        removed = true;
        break;
      }
    }
    if (removed) continue;

    for (const e of enemies) {
      if (e.dead) continue;
      if (Math.hypot(b.x - e.x, b.y - e.y) < 3 + e.radius) {
        e.health -= CFG.bulletDamage;
        e.flash = 4;
        const bAngle = Math.atan2(b.vy, b.vx);
        bullets.splice(bi, 1);
        if (e.health <= 0) killEnemy(e, bAngle);
        else shakeAmount = Math.max(shakeAmount, 3);
        break;
      }
    }
  }

  if (player.touchCooldown > 0) return;
  for (const e of enemies) {
    if (e.dead) continue;
    if (Math.hypot(player.x - e.x, player.y - e.y) < CFG.playerRadius + e.radius - 2) {
      player.health -= CFG.enemyDamage;
      player.touchCooldown = CFG.touchCooldown;
      shakeAmount = 12;
      if (player.health <= 0) {
        player.health = 0;
        combo = 0;
        hideCombo();
        gameOver();
      }
      updateHUD();
      break;
    }
  }
}

/* ============================================
   UPDATE
   ============================================ */
function handleInput(dt) {
  const dx = pointerX - player.x;
  const dy = pointerY - player.y;
  const dist = Math.hypot(dx, dy);
  if (dist > 15) {
    const speed = CFG.playerSpeed * (dt / 16);
    player.x += (dx / dist) * Math.min(speed, dist);
    player.y += (dy / dist) * Math.min(speed * 0.6, dist * 0.6);
  }

  player.x = Math.max(CFG.playerRadius, Math.min(W - CFG.playerRadius, player.x));
  player.y = Math.max(H * 0.65, Math.min(H - CFG.playerRadius - 10, player.y));
  resolveObstacle(player, CFG.playerRadius);

  player.angle = getAimAngle();
  shoot();
}

function update(dt) {
  if (!running) return;

  const scaledDt = dt * timeScale;
  gameTime += scaledDt;

  if (slowMoTimer > 0) {
    slowMoTimer -= dt;
    if (slowMoTimer <= 0) timeScale = 1;
  }

  if (countNearbyEnemies(100) >= 5 && slowMoTimer <= 0 && Math.random() < 0.002) {
    triggerSlowMo(500);
    showStreakBanner('SURROUNDED!');
  }

  handleInput(scaledDt);

  if (player.touchCooldown > 0) player.touchCooldown -= scaledDt;
  if (comboTimer > 0) {
    comboTimer -= scaledDt;
    if (comboTimer <= 0) {
      combo = 0;
      hideCombo();
    }
  }

  if (shakeAmount > 0) shakeAmount *= 0.85;

  updateSpawning(scaledDt);

  for (let i = bullets.length - 1; i >= 0; i--) {
    const b = bullets[i];
    b.trail.push({ x: b.x, y: b.y });
    if (b.trail.length > 6) b.trail.shift();
    b.x += b.vx * timeScale;
    b.y += b.vy * timeScale;
    b.life--;
    if (b.life <= 0 || b.x < -10 || b.x > W + 10 || b.y < -10 || b.y > H + 10) {
      bullets.splice(i, 1);
    }
  }

  for (let i = enemies.length - 1; i >= 0; i--) {
    const e = enemies[i];

    if (e.dead) {
      e.x += e.vx * timeScale;
      e.y += e.vy * timeScale;
      e.vx *= 0.95;
      e.vy *= 0.95;
      e.spin += 0.05 * timeScale;
      e.deathTimer--;
      if (e.deathTimer <= 0) enemies.splice(i, 1);
      continue;
    }

    const dx = player.x - e.x;
    const dy = player.y - e.y;
    const dist = Math.hypot(dx, dy) || 1;
    e.angle = Math.atan2(dy, dx);
    e.x += (dx / dist) * e.speed * timeScale;
    e.y += (dy / dist) * e.speed * timeScale;
    resolveObstacle(e, e.radius);
    if (e.flash > 0) e.flash--;
  }

  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.x += p.vx * timeScale;
    p.y += p.vy * timeScale;
    p.vx *= 0.96;
    p.vy *= 0.96;
    p.life -= timeScale;
    if (p.life <= 0) particles.splice(i, 1);
  }

  for (let i = floatTexts.length - 1; i >= 0; i--) {
    const f = floatTexts[i];
    f.y -= 1.5 * timeScale;
    f.life -= timeScale;
    if (f.life <= 0) floatTexts.splice(i, 1);
  }

  for (const fire of ambientFires) {
    fire.phase += 0.05 * timeScale;
  }

  checkCollisions();
}

/* ============================================
   DRAW
   ============================================ */
function drawBackground() {
  ctx.fillStyle = '#1a2818';
  ctx.fillRect(0, 0, W, H);

  const ts = 36;
  for (let x = 0; x < W; x += ts) {
    for (let y = 0; y < H; y += ts) {
      ctx.fillStyle = ((x / ts + y / ts) % 2 === 0) ? '#1e3020' : '#162618';
      ctx.fillRect(x, y, ts, ts);
    }
  }

  ctx.fillStyle = 'rgba(80,60,30,0.2)';
  ctx.fillRect(0, H * 0.7, W, H * 0.3);
}

function drawObstacle(o) {
  if (o.type === 'crate') {
    ctx.fillStyle = '#6b4423';
    ctx.fillRect(o.x, o.y, o.w, o.h);
    ctx.strokeStyle = '#3a2010';
    ctx.lineWidth = 2;
    ctx.strokeRect(o.x, o.y, o.w, o.h);
  } else if (o.type === 'sandbag') {
    ctx.fillStyle = '#8a7850';
    ctx.fillRect(o.x, o.y, o.w, o.h);
    ctx.fillStyle = '#6a5838';
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.ellipse(o.x + o.w * (0.17 + i * 0.33), o.y + o.h / 2, o.w * 0.14, o.h / 2, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    ctx.fillStyle = '#4a2810';
    ctx.beginPath();
    ctx.arc(o.x + o.w / 2, o.y + o.h / 2, o.w / 2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawFire(f) {
  const flicker = Math.sin(f.phase) * 4;
  ctx.save();
  ctx.globalAlpha = 0.7;
  ctx.fillStyle = '#ff6600';
  ctx.beginPath();
  ctx.arc(f.x, f.y, f.r + flicker, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffaa00';
  ctx.beginPath();
  ctx.arc(f.x, f.y - 3, f.r * 0.5 + flicker * 0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawSoldier(x, y, angle, isPlayer, dead, flash, spin) {
  ctx.save();
  ctx.translate(x, y);
  if (dead) {
    ctx.rotate(spin || 0);
    ctx.globalAlpha = Math.max(0, 1);
  } else {
    ctx.rotate(angle);
  }

  const body = isPlayer ? '#2a5030' : (flash ? '#ffffff' : '#6a2020');
  const vest = isPlayer ? '#3a6840' : '#8a3030';

  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.ellipse(0, 0, 13, 11, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = vest;
  ctx.fillRect(-9, -7, 18, 14);

  ctx.fillStyle = '#d4a574';
  ctx.beginPath();
  ctx.arc(0, 0, 8, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = isPlayer ? '#1a3820' : '#4a1818';
  ctx.beginPath();
  ctx.arc(0, -1, 8, Math.PI, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#222';
  ctx.fillRect(7, -2, 18, 5);
  ctx.fillStyle = '#111';
  ctx.fillRect(23, -3, 7, 7);

  if (isPlayer) {
    ctx.strokeStyle = 'rgba(0,255,100,0.3)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 20, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.restore();
}

function drawBullet(b) {
  if (b.trail.length > 1) {
    ctx.strokeStyle = 'rgba(255, 220, 0, 0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(b.trail[0].x, b.trail[0].y);
    for (let i = 1; i < b.trail.length; i++) {
      ctx.lineTo(b.trail[i].x, b.trail[i].y);
    }
    ctx.stroke();
  }
  ctx.fillStyle = '#ffff00';
  ctx.shadowColor = '#ff8800';
  ctx.shadowBlur = 8;
  ctx.beginPath();
  ctx.arc(b.x, b.y, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
}

function drawParticle(p) {
  const a = p.life / p.maxLife;
  ctx.globalAlpha = a;
  ctx.fillStyle = p.color;
  if (p.type === 'smoke') {
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * (2 - a), 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
  }
  ctx.globalAlpha = 1;
}

function drawFloatText(f) {
  ctx.font = `900 ${f.size}px Impact, sans-serif`;
  ctx.fillStyle = f.color;
  ctx.strokeStyle = '#000';
  ctx.lineWidth = 3;
  ctx.strokeText(f.text, f.x, f.y);
  ctx.fillText(f.text, f.x, f.y);
}

function drawVignette() {
  const grad = ctx.createRadialGradient(W / 2, H / 2, H * 0.2, W / 2, H / 2, H * 0.7);
  grad.addColorStop(0, 'rgba(0,0,0,0)');
  grad.addColorStop(1, 'rgba(0,0,0,0.45)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
}

function draw() {
  const sx = shakeAmount > 0 ? (Math.random() - 0.5) * shakeAmount : 0;
  const sy = shakeAmount > 0 ? (Math.random() - 0.5) * shakeAmount : 0;

  ctx.save();
  ctx.translate(sx, sy);

  drawBackground();

  for (const o of obstacles) drawObstacle(o);
  for (const f of ambientFires) drawFire(f);

  for (const p of particles) drawParticle(p);

  for (const b of bullets) drawBullet(b);

  for (const e of enemies) {
    drawSoldier(e.x, e.y, e.angle, false, e.dead, e.flash > 0, e.spin);
  }

  drawSoldier(player.x, player.y, player.angle, true, false, false, 0);

  for (const f of floatTexts) drawFloatText(f);

  drawVignette();

  if (slowMoTimer > 0) {
    ctx.fillStyle = `rgba(100,150,255,${0.08 * (slowMoTimer / 800)})`;
    ctx.fillRect(0, 0, W, H);
  }

  ctx.restore();
}

/* ============================================
   GAME LOOP
   ============================================ */
function gameLoop(timestamp) {
  const dt = Math.min(timestamp - lastTime, 50);
  lastTime = timestamp;
  update(dt);
  draw();
  if (running) requestAnimationFrame(gameLoop);
}

/* ============================================
   INPUT
   ============================================ */
function setPointer(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  const scaleX = W / rect.width;
  const scaleY = H / rect.height;
  pointerX = (clientX - rect.left) * scaleX;
  pointerY = (clientY - rect.top) * scaleY;
}

canvas.addEventListener('mousemove', (e) => setPointer(e.clientX, e.clientY));
canvas.addEventListener('mousedown', (e) => { mouseDown = true; setPointer(e.clientX, e.clientY); });
canvas.addEventListener('mouseup', () => { mouseDown = false; });
canvas.addEventListener('mouseleave', () => { mouseDown = false; });

canvas.addEventListener('touchstart', (e) => {
  e.preventDefault();
  mouseDown = true;
  setPointer(e.touches[0].clientX, e.touches[0].clientY);
}, { passive: false });

canvas.addEventListener('touchmove', (e) => {
  e.preventDefault();
  setPointer(e.touches[0].clientX, e.touches[0].clientY);
}, { passive: false });

canvas.addEventListener('touchend', () => { mouseDown = false; });

UI.startBtn.addEventListener('click', startGame);
UI.restartBtn.addEventListener('click', startGame);

initWorld();
draw();
