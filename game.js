/* ============================================
   FRONTLINE ASSAULT — Top-Down Army Shooter
   ============================================ */

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');

const UI = {
  healthBar: document.getElementById('health-bar'),
  healthText: document.getElementById('health-text'),
  scoreDisplay: document.getElementById('score-display'),
  waveDisplay: document.getElementById('wave-display'),
  waveAnnounce: document.getElementById('wave-announce'),
  startScreen: document.getElementById('start-screen'),
  gameoverScreen: document.getElementById('gameover-screen'),
  finalScore: document.getElementById('final-score'),
  finalWave: document.getElementById('final-wave'),
  finalKills: document.getElementById('final-kills'),
  startBtn: document.getElementById('start-btn'),
  restartBtn: document.getElementById('restart-btn'),
};

/* ----- Config ----- */
const CFG = {
  playerSpeed: 3.2,
  playerRadius: 14,
  playerMaxHealth: 100,
  bulletSpeed: 12,
  bulletRadius: 3,
  bulletDamage: 25,
  fireRate: 150,
  enemyBaseSpeed: 1.2,
  enemyRadius: 13,
  enemyHealth: 50,
  enemyDamage: 12,
  enemyTouchCooldown: 800,
  spawnInterval: 1200,
  scorePerKill: 100,
  waveBreak: 2500,
};

/* ----- State ----- */
let W, H, mouseX, mouseY, mouseDown;
let running = false;
let lastTime = 0;
let lastShot = 0;
let shakeTimer = 0;
let waveAnnounceTimer = 0;

const keys = {};
const player = { x: 0, y: 0, angle: 0, health: 100, touchCooldown: 0 };
const bullets = [];
const enemies = [];
const particles = [];
const obstacles = [];
const wave = { number: 0, toSpawn: 0, spawned: 0, active: false, breakTimer: 0, betweenWaves: false };

let score = 0;
let totalKills = 0;
let audioCtx = null;

/* ----- Audio (Web Audio API) ----- */
const AudioEngine = {
  init() {
    if (!audioCtx) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (audioCtx.state === 'suspended') audioCtx.resume();
  },

  playGunshot() {
    if (!audioCtx) return;
    const t = audioCtx.currentTime;

    const noise = audioCtx.createBufferSource();
    const buf = audioCtx.createBuffer(1, audioCtx.sampleRate * 0.08, audioCtx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    noise.buffer = buf;

    const filter = audioCtx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 800;
    filter.Q.value = 0.5;

    const gain = audioCtx.createGain();
    gain.gain.setValueAtTime(0.35, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.08);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(audioCtx.destination);
    noise.start(t);
    noise.stop(t + 0.08);

    const osc = audioCtx.createOscillator();
    const g2 = audioCtx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(180, t);
    osc.frequency.exponentialRampToValueAtTime(60, t + 0.06);
    g2.gain.setValueAtTime(0.12, t);
    g2.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
    osc.connect(g2);
    g2.connect(audioCtx.destination);
    osc.start(t);
    osc.stop(t + 0.06);
  },

  playEnemyDeath() {
    if (!audioCtx) return;
    const t = audioCtx.currentTime;

    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(200, t);
    osc.frequency.exponentialRampToValueAtTime(40, t + 0.25);
    gain.gain.setValueAtTime(0.2, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(t);
    osc.stop(t + 0.25);

    const noise = audioCtx.createBufferSource();
    const buf = audioCtx.createBuffer(1, audioCtx.sampleRate * 0.15, audioCtx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    noise.buffer = buf;
    const g2 = audioCtx.createGain();
    g2.gain.setValueAtTime(0.15, t);
    g2.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
    noise.connect(g2);
    g2.connect(audioCtx.destination);
    noise.start(t);
    noise.stop(t + 0.15);
  },

  playPlayerHit() {
    if (!audioCtx) return;
    const t = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(120, t);
    osc.frequency.exponentialRampToValueAtTime(50, t + 0.2);
    gain.gain.setValueAtTime(0.25, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(t);
    osc.stop(t + 0.2);
  },

  ambientNode: null,

  startAmbient() {
    if (!audioCtx || this.ambientNode) return;
    const t = audioCtx.currentTime;

    const noise = audioCtx.createBufferSource();
    const buf = audioCtx.createBuffer(1, audioCtx.sampleRate * 4, audioCtx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * 0.3;
    noise.buffer = buf;
    noise.loop = true;

    const filter = audioCtx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 200;

    const gain = audioCtx.createGain();
    gain.gain.value = 0.04;

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(audioCtx.destination);
    noise.start(t);
    this.ambientNode = noise;
  },

  stopAmbient() {
    if (this.ambientNode) {
      try { this.ambientNode.stop(); } catch (_) {}
      this.ambientNode = null;
    }
  },
};

/* ============================================
   INIT & SETUP
   ============================================ */

function resize() {
  W = canvas.width = window.innerWidth;
  H = canvas.height = window.innerHeight;
}

function generateObstacles() {
  obstacles.length = 0;
  const types = ['crate', 'sandbag', 'barrel'];
  const count = Math.floor((W * H) / 80000) + 8;

  for (let i = 0; i < count; i++) {
    let x, y, w, h, type, attempts = 0;
    do {
      type = types[Math.floor(Math.random() * types.length)];
      if (type === 'crate') { w = 40 + Math.random() * 20; h = w; }
      else if (type === 'sandbag') { w = 60 + Math.random() * 30; h = 24; }
      else { w = 28; h = 28; }
      x = 80 + Math.random() * (W - 160);
      y = 80 + Math.random() * (H - 160);
      attempts++;
    } while (attempts < 30 && Math.hypot(x - W / 2, y - H / 2) < 120);

    obstacles.push({ x, y, w, h, type });
  }
}

function resetGame() {
  player.x = W / 2;
  player.y = H / 2;
  player.angle = 0;
  player.health = CFG.playerMaxHealth;
  player.touchCooldown = 0;
  bullets.length = 0;
  enemies.length = 0;
  particles.length = 0;
  score = 0;
  totalKills = 0;
  wave.number = 0;
  wave.toSpawn = 0;
  wave.spawned = 0;
  wave.active = false;
  wave.betweenWaves = false;
  wave.breakTimer = 0;
  shakeTimer = 0;
  generateObstacles();
  updateHUD();
  startNextWave();
}

function startGame() {
  UI.startScreen.classList.add('hidden');
  UI.gameoverScreen.classList.add('hidden');
  AudioEngine.init();
  AudioEngine.startAmbient();
  resize();
  resetGame();
  running = true;
  lastTime = performance.now();
  requestAnimationFrame(gameLoop);
}

function gameOver() {
  running = false;
  AudioEngine.stopAmbient();
  UI.finalScore.textContent = score;
  UI.finalWave.textContent = Math.max(0, wave.number - 1);
  UI.finalKills.textContent = totalKills;
  UI.gameoverScreen.classList.remove('hidden');
}

/* ============================================
   WAVES
   ============================================ */

function enemiesForWave(n) {
  return 5 + (n - 1) * 3;
}

function startNextWave() {
  wave.number++;
  wave.toSpawn = enemiesForWave(wave.number);
  wave.spawned = 0;
  wave.active = true;
  wave.betweenWaves = false;
  wave.spawnTimer = 0;

  UI.waveDisplay.textContent = `WAVE ${wave.number}`;
  UI.waveAnnounce.textContent = `WAVE ${wave.number}`;
  UI.waveAnnounce.classList.remove('hidden');
  waveAnnounceTimer = 2000;
}

function updateWave(dt) {
  if (wave.betweenWaves) {
    wave.breakTimer -= dt;
    if (wave.breakTimer <= 0) startNextWave();
    return;
  }

  if (!wave.active) return;

  if (wave.spawned < wave.toSpawn) {
    wave.spawnTimer -= dt;
    if (wave.spawnTimer <= 0) {
      spawnEnemy();
      wave.spawned++;
      wave.spawnTimer = CFG.spawnInterval * (0.6 + Math.random() * 0.4);
    }
  }

  if (wave.spawned >= wave.toSpawn && enemies.length === 0) {
    wave.active = false;
    wave.betweenWaves = true;
    wave.breakTimer = CFG.waveBreak;
    UI.waveAnnounce.textContent = 'WAVE CLEAR!';
    UI.waveAnnounce.classList.remove('hidden');
    waveAnnounceTimer = 1500;
  }
}

/* ============================================
   ENTITIES
   ============================================ */

function spawnEnemy() {
  const edge = Math.floor(Math.random() * 4);
  let x, y;
  const pad = 30;

  switch (edge) {
    case 0: x = Math.random() * W; y = -pad; break;
    case 1: x = W + pad; y = Math.random() * H; break;
    case 2: x = Math.random() * W; y = H + pad; break;
    default: x = -pad; y = Math.random() * H;
  }

  const speed = CFG.enemyBaseSpeed + wave.number * 0.08 + Math.random() * 0.4;
  enemies.push({
    x, y,
    speed,
    health: CFG.enemyHealth + wave.number * 5,
    maxHealth: CFG.enemyHealth + wave.number * 5,
    radius: CFG.enemyRadius,
    dying: false,
    deathTimer: 0,
    flashTimer: 0,
    angle: 0,
  });
}

function shoot() {
  const now = performance.now();
  if (now - lastShot < CFG.fireRate) return;
  lastShot = now;

  const gunLen = CFG.playerRadius + 8;
  const bx = player.x + Math.cos(player.angle) * gunLen;
  const by = player.y + Math.sin(player.angle) * gunLen;

  bullets.push({
    x: bx,
    y: by,
    vx: Math.cos(player.angle) * CFG.bulletSpeed,
    vy: Math.sin(player.angle) * CFG.bulletSpeed,
    life: 80,
  });

  spawnMuzzleFlash(bx, by, player.angle);
  AudioEngine.playGunshot();
  shakeTimer = 3;
}

function spawnMuzzleFlash(x, y, angle) {
  for (let i = 0; i < 8; i++) {
    const a = angle + (Math.random() - 0.5) * 0.8;
    const speed = 2 + Math.random() * 4;
    particles.push({
      x, y,
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed,
      life: 8 + Math.random() * 6,
      maxLife: 14,
      color: i < 4 ? '#ffe066' : '#ff8800',
      size: 2 + Math.random() * 3,
      type: 'flash',
    });
  }
}

function spawnDeathParticles(x, y) {
  for (let i = 0; i < 18; i++) {
    const a = Math.random() * Math.PI * 2;
    const speed = 1 + Math.random() * 5;
    particles.push({
      x, y,
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed,
      life: 20 + Math.random() * 25,
      maxLife: 45,
      color: Math.random() > 0.5 ? '#8b0000' : '#cc2200',
      size: 2 + Math.random() * 4,
      type: 'blood',
    });
  }
  for (let i = 0; i < 6; i++) {
    const a = Math.random() * Math.PI * 2;
    particles.push({
      x, y,
      vx: Math.cos(a) * (2 + Math.random() * 3),
      vy: Math.sin(a) * (2 + Math.random() * 3),
      life: 15 + Math.random() * 10,
      maxLife: 25,
      color: '#555',
      size: 3 + Math.random() * 4,
      type: 'smoke',
    });
  }
}

function killEnemy(enemy, idx) {
  enemy.dying = true;
  enemy.deathTimer = 20;
  spawnDeathParticles(enemy.x, enemy.y);
  score += CFG.scorePerKill;
  totalKills++;
  AudioEngine.playEnemyDeath();
  updateHUD();
}

/* ============================================
   COLLISION
   ============================================ */

function circleRectCollision(cx, cy, cr, rx, ry, rw, rh) {
  const closestX = Math.max(rx, Math.min(cx, rx + rw));
  const closestY = Math.max(ry, Math.min(cy, ry + rh));
  return Math.hypot(cx - closestX, cy - closestY) < cr;
}

function resolveObstacleCollision(entity, radius) {
  for (const obs of obstacles) {
    if (circleRectCollision(entity.x, entity.y, radius, obs.x, obs.y, obs.w, obs.h)) {
      const cx = obs.x + obs.w / 2;
      const cy = obs.y + obs.h / 2;
      const dx = entity.x - cx;
      const dy = entity.y - cy;
      const dist = Math.hypot(dx, dy) || 1;
      const overlap = radius + Math.max(obs.w, obs.h) / 2 - dist;
      if (overlap > 0) {
        entity.x += (dx / dist) * overlap * 0.5;
        entity.y += (dy / dist) * overlap * 0.5;
      }
    }
  }
}

function checkCollisions() {
  for (let bi = bullets.length - 1; bi >= 0; bi--) {
    const b = bullets[bi];
    let hit = false;

    for (const obs of obstacles) {
      if (circleRectCollision(b.x, b.y, CFG.bulletRadius, obs.x, obs.y, obs.w, obs.h)) {
        hit = true;
        break;
      }
    }
    if (hit) { bullets.splice(bi, 1); continue; }

    for (let ei = enemies.length - 1; ei >= 0; ei--) {
      const e = enemies[ei];
      if (e.dying) continue;
      if (Math.hypot(b.x - e.x, b.y - e.y) < CFG.bulletRadius + e.radius) {
        e.health -= CFG.bulletDamage;
        e.flashTimer = 6;
        bullets.splice(bi, 1);
        if (e.health <= 0) killEnemy(e, ei);
        break;
      }
    }
  }

  if (player.touchCooldown > 0) return;

  for (const e of enemies) {
    if (e.dying) continue;
    if (Math.hypot(player.x - e.x, player.y - e.y) < CFG.playerRadius + e.radius - 4) {
      player.health -= CFG.enemyDamage;
      player.touchCooldown = CFG.enemyTouchCooldown;
      shakeTimer = 8;
      AudioEngine.playPlayerHit();
      spawnDeathParticles(player.x, player.y);
      updateHUD();
      if (player.health <= 0) {
        player.health = 0;
        gameOver();
      }
      break;
    }
  }
}

/* ============================================
   INPUT
   ============================================ */

function handleInput() {
  let dx = 0, dy = 0;
  if (keys['w'] || keys['arrowup']) dy -= 1;
  if (keys['s'] || keys['arrowdown']) dy += 1;
  if (keys['a'] || keys['arrowleft']) dx -= 1;
  if (keys['d'] || keys['arrowright']) dx += 1;

  if (dx !== 0 || dy !== 0) {
    const len = Math.hypot(dx, dy);
    player.x += (dx / len) * CFG.playerSpeed;
    player.y += (dy / len) * CFG.playerSpeed;
  }

  player.x = Math.max(CFG.playerRadius, Math.min(W - CFG.playerRadius, player.x));
  player.y = Math.max(CFG.playerRadius, Math.min(H - CFG.playerRadius, player.y));
  resolveObstacleCollision(player, CFG.playerRadius);

  player.angle = Math.atan2(mouseY - player.y, mouseX - player.x);

  if (mouseDown && running) shoot();
}

/* ============================================
   UPDATE
   ============================================ */

function update(dt) {
  if (!running) return;

  handleInput();

  if (player.touchCooldown > 0) player.touchCooldown -= dt;
  if (shakeTimer > 0) shakeTimer -= 1;
  if (waveAnnounceTimer > 0) {
    waveAnnounceTimer -= dt;
    if (waveAnnounceTimer <= 0) UI.waveAnnounce.classList.add('hidden');
  }

  for (let i = bullets.length - 1; i >= 0; i--) {
    const b = bullets[i];
    b.x += b.vx;
    b.y += b.vy;
    b.life--;
    if (b.life <= 0 || b.x < -20 || b.x > W + 20 || b.y < -20 || b.y > H + 20) {
      bullets.splice(i, 1);
    }
  }

  for (let i = enemies.length - 1; i >= 0; i--) {
    const e = enemies[i];

    if (e.dying) {
      e.deathTimer--;
      if (e.deathTimer <= 0) enemies.splice(i, 1);
      continue;
    }

    const dx = player.x - e.x;
    const dy = player.y - e.y;
    const dist = Math.hypot(dx, dy) || 1;
    e.angle = Math.atan2(dy, dx);
    e.x += (dx / dist) * e.speed;
    e.y += (dy / dist) * e.speed;
    resolveObstacleCollision(e, e.radius);

    if (e.flashTimer > 0) e.flashTimer--;
  }

  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.x += p.vx;
    p.y += p.vy;
    p.vx *= 0.95;
    p.vy *= 0.95;
    p.life--;
    if (p.life <= 0) particles.splice(i, 1);
  }

  checkCollisions();
  updateWave(dt);
}

function updateHUD() {
  const pct = (player.health / CFG.playerMaxHealth) * 100;
  UI.healthBar.style.width = pct + '%';
  UI.healthBar.classList.toggle('low', player.health <= 30);
  UI.healthText.textContent = `${Math.max(0, Math.ceil(player.health))} / ${CFG.playerMaxHealth}`;
  UI.scoreDisplay.textContent = score;
}

/* ============================================
   DRAW
   ============================================ */

function drawBackground() {
  ctx.fillStyle = '#2a3a22';
  ctx.fillRect(0, 0, W, H);

  const tileSize = 48;
  for (let x = 0; x < W; x += tileSize) {
    for (let y = 0; y < H; y += tileSize) {
      const shade = ((x / tileSize + y / tileSize) % 2 === 0) ? '#2e4228' : '#263820';
      ctx.fillStyle = shade;
      ctx.fillRect(x, y, tileSize, tileSize);
    }
  }

  ctx.strokeStyle = 'rgba(0,0,0,0.08)';
  ctx.lineWidth = 1;
  for (let x = 0; x < W; x += tileSize) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
  }
  for (let y = 0; y < H; y += tileSize) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
  }

  ctx.fillStyle = 'rgba(60,50,30,0.15)';
  for (let i = 0; i < 12; i++) {
    ctx.beginPath();
    ctx.arc(
      (i * 137.5 + 50) % W,
      (i * 97.3 + 80) % H,
      30 + (i % 3) * 15,
      0, Math.PI * 2
    );
    ctx.fill();
  }
}

function drawObstacle(obs) {
  ctx.save();
  if (obs.type === 'crate') {
    ctx.fillStyle = '#6b4c2a';
    ctx.fillRect(obs.x, obs.y, obs.w, obs.h);
    ctx.strokeStyle = '#4a3018';
    ctx.lineWidth = 2;
    ctx.strokeRect(obs.x, obs.y, obs.w, obs.h);
    ctx.strokeStyle = '#8b6840';
    ctx.beginPath();
    ctx.moveTo(obs.x, obs.y + obs.h / 2);
    ctx.lineTo(obs.x + obs.w, obs.y + obs.h / 2);
    ctx.moveTo(obs.x + obs.w / 2, obs.y);
    ctx.lineTo(obs.x + obs.w / 2, obs.y + obs.h);
    ctx.stroke();
  } else if (obs.type === 'sandbag') {
    ctx.fillStyle = '#8a7a5a';
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.ellipse(obs.x + obs.w * (0.2 + i * 0.3), obs.y + obs.h / 2, obs.w * 0.15, obs.h / 2, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#6a5a3a';
    ctx.fillRect(obs.x, obs.y + obs.h * 0.6, obs.w, obs.h * 0.4);
  } else {
    ctx.fillStyle = '#4a3020';
    ctx.beginPath();
    ctx.arc(obs.x + obs.w / 2, obs.y + obs.h / 2, obs.w / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2a1808';
    ctx.beginPath();
    ctx.arc(obs.x + obs.w / 2, obs.y + obs.h / 2, obs.w / 2 - 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#6a5040';
    ctx.fillRect(obs.x + obs.w / 2 - 3, obs.y - 2, 6, 8);
  }
  ctx.restore();
}

function drawSoldier(x, y, angle, isPlayer, dying, flash) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);

  if (dying) {
    ctx.globalAlpha = 0.5;
    ctx.rotate(Math.PI / 2);
  }

  const bodyColor = isPlayer ? '#3d5c3a' : (flash ? '#fff' : '#5c3a3a');
  const vestColor = isPlayer ? '#4a6741' : '#7a3a3a';
  const skinColor = '#c8956c';

  ctx.fillStyle = bodyColor;
  ctx.beginPath();
  ctx.ellipse(0, 0, 12, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = vestColor;
  ctx.fillRect(-8, -6, 16, 12);

  ctx.fillStyle = skinColor;
  ctx.beginPath();
  ctx.arc(0, 0, 7, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = isPlayer ? '#2a4028' : '#3a2020';
  ctx.beginPath();
  ctx.arc(0, -1, 7, Math.PI, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#333';
  ctx.fillRect(6, -2, 16, 4);
  ctx.fillStyle = '#222';
  ctx.fillRect(20, -3, 6, 6);

  if (isPlayer) {
    ctx.fillStyle = 'rgba(109,184,90,0.3)';
    ctx.beginPath();
    ctx.arc(0, 0, 18, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawBullet(b) {
  ctx.save();
  ctx.fillStyle = '#ffe066';
  ctx.shadowColor = '#ff8800';
  ctx.shadowBlur = 6;
  ctx.beginPath();
  ctx.arc(b.x, b.y, CFG.bulletRadius, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawParticle(p) {
  const alpha = p.life / p.maxLife;
  ctx.globalAlpha = alpha;
  ctx.fillStyle = p.color;
  if (p.type === 'smoke') {
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * (1 + (1 - alpha)), 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
  }
  ctx.globalAlpha = 1;
}

function draw() {
  const shakeX = shakeTimer > 0 ? (Math.random() - 0.5) * shakeTimer * 1.2 : 0;
  const shakeY = shakeTimer > 0 ? (Math.random() - 0.5) * shakeTimer * 1.2 : 0;

  ctx.save();
  ctx.translate(shakeX, shakeY);

  drawBackground();

  for (const obs of obstacles) drawObstacle(obs);

  for (const p of particles) drawParticle(p);

  for (const b of bullets) drawBullet(b);

  for (const e of enemies) {
    drawSoldier(e.x, e.y, e.angle, false, e.dying, e.flashTimer > 0);
    if (!e.dying && e.health < e.maxHealth) {
      const bw = 24;
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(e.x - bw / 2, e.y - 22, bw, 4);
      ctx.fillStyle = '#c0392b';
      ctx.fillRect(e.x - bw / 2, e.y - 22, bw * (e.health / e.maxHealth), 4);
    }
  }

  drawSoldier(player.x, player.y, player.angle, true, false, false);

  ctx.restore();
}

/* ============================================
   GAME LOOP
   ============================================ */

function gameLoop(timestamp) {
  const dt = timestamp - lastTime;
  lastTime = timestamp;

  update(dt);
  draw();

  if (running) requestAnimationFrame(gameLoop);
}

/* ============================================
   EVENTS
   ============================================ */

window.addEventListener('resize', () => {
  resize();
  if (!running) generateObstacles();
});

window.addEventListener('keydown', (e) => {
  keys[e.key.toLowerCase()] = true;
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(e.key.toLowerCase())) {
    e.preventDefault();
  }
});

window.addEventListener('keyup', (e) => {
  keys[e.key.toLowerCase()] = false;
});

canvas.addEventListener('mousemove', (e) => {
  const rect = canvas.getBoundingClientRect();
  mouseX = e.clientX - rect.left;
  mouseY = e.clientY - rect.top;
});

canvas.addEventListener('mousedown', (e) => {
  if (e.button === 0) mouseDown = true;
});

canvas.addEventListener('mouseup', () => { mouseDown = false; });
canvas.addEventListener('mouseleave', () => { mouseDown = false; });

UI.startBtn.addEventListener('click', startGame);
UI.restartBtn.addEventListener('click', startGame);

resize();
mouseX = W / 2;
mouseY = H / 2;
generateObstacles();
draw();
