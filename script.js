const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const scoreEl = document.getElementById('score');
const highScoreEl = document.getElementById('highScore');
const livesEl = document.getElementById('lives');
const levelEl = document.getElementById('level');
const overlay = document.getElementById('overlay');
const overlayTitle = document.getElementById('overlayTitle');
const overlayDesc = document.getElementById('overlayDesc');
const startBtn = document.getElementById('startBtn');
const restartBtn = document.getElementById('restartBtn');

// --- WEB AUDIO SINTEZATOR ---
const AudioCtx = window.AudioContext || window.webkitAudioContext;
let audioCtx = null;

function playSound(type) {
  if (!audioCtx) audioCtx = new AudioCtx();
  if (audioCtx.state === 'suspended') audioCtx.resume();

  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  const now = audioCtx.currentTime;

  if (type === 'jump') {
    osc.type = 'sine';
    osc.frequency.setValueAtTime(260, now);
    osc.frequency.exponentialRampToValueAtTime(580, now + 0.14);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.14);
    osc.start(now);
    osc.stop(now + 0.14);
  } else if (type === 'bounce') {
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(300, now);
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.22);
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.22);
    osc.start(now);
    osc.stop(now + 0.22);
  } else if (type === 'coin') {
    osc.type = 'sine';
    osc.frequency.setValueAtTime(987, now);
    osc.frequency.setValueAtTime(1318, now + 0.07);
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.2);
    osc.start(now);
    osc.stop(now + 0.2);
  } else if (type === 'stomp') {
    osc.type = 'square';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(80, now + 0.15);
    gain.gain.setValueAtTime(0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.15);
    osc.start(now);
    osc.stop(now + 0.15);
  } else if (type === 'hurt') {
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(180, now);
    osc.frequency.linearRampToValueAtTime(60, now + 0.3);
    gain.gain.setValueAtTime(0.25, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.3);
    osc.start(now);
    osc.stop(now + 0.3);
  }
}

// --- O'YIN HOLATI ---
let highScore = Number(localStorage.getItem('superJumpUltraHigh') || 0);
highScoreEl.textContent = highScore;

let gameRunning = false;
let score = 0;
let lives = 3;
let level = 1;
let cameraX = 0;
let shakeTime = 0;
let frameCount = 0;

const keys = { left: false, right: false };

const player = {
  x: 80,
  y: 300,
  w: 34,
  h: 38,
  vx: 0,
  vy: 0,
  speed: 5.2,
  jumpForce: -12.2,
  grounded: false,
  jumpsLeft: 2,
  invuln: 0,
  facing: 1,
  squashX: 1,
  squashY: 1
};

let platforms = [];
let coins = [];
let enemies = [];
let particles = [];
let clouds = [];
let hills = [];
let nextGenX = 0;

function spawnParticles(x, y, color, count = 12) {
  for (let i = 0; i < count; i++) {
    particles.push({
      x,
      y,
      vx: (Math.random() - 0.5) * 7,
      vy: (Math.random() - 0.8) * 7,
      size: Math.random() * 5 + 3,
      color,
      life: 1
    });
  }
}

function generateChunk(startX) {
  let x = startX;
  for (let i = 0; i < 8; i++) {
    const gap = 90 + Math.random() * 85;
    const width = 100 + Math.random() * 90;
    const y = 160 + Math.random() * 195;

    const rand = Math.random();
    let type = 'normal';
    if (level >= 1 && rand > 0.72) type = 'moving';
    else if (rand > 0.55 && rand <= 0.72) type = 'spring';

    const plat = {
      x,
      y,
      w: width,
      h: 16,
      type,
      baseY: y,
      moveOffset: Math.random() * Math.PI * 2,
      moveRange: type === 'moving' ? 45 : 0
    };
    platforms.push(plat);

    const coinCount = Math.floor(Math.random() * 3) + 1;
    for (let c = 0; c < coinCount; c++) {
      coins.push({
        x: x + (width / (coinCount + 1)) * (c + 1),
        y: y - 34,
        r: 10,
        collected: false,
        bob: Math.random() * 5
      });
    }

    if (width > 120 && Math.random() < 0.45 + level * 0.05) {
      enemies.push({
        x: x + 20,
        y: y - 26,
        w: 28,
        h: 26,
        minX: x + 6,
        maxX: x + width - 34,
        vx: (1.3 + Math.min(level * 0.2, 2)) * (Math.random() < 0.5 ? 1 : -1),
        alive: true
      });
    }

    x += width + gap;
  }
  nextGenX = x;
}

function initGame() {
  score = 0;
  lives = 3;
  level = 1;
  cameraX = 0;
  shakeTime = 0;

  player.x = 80;
  player.y = 260;
  player.vx = 0;
  player.vy = 0;
  player.jumpsLeft = 2;
  player.invuln = 0;

  platforms = [
    { x: 0, y: 395, w: 600, h: 45, type: 'ground', baseY: 395, moveOffset: 0, moveRange: 0 }
  ];
  coins = [];
  enemies = [];
  particles = [];

  clouds = Array.from({ length: 10 }, (_, i) => ({
    x: i * 240 + Math.random() * 100,
    y: 40 + Math.random() * 90,
    scale: 0.7 + Math.random() * 0.6
  }));

  hills = Array.from({ length: 12 }, (_, i) => ({
    x: i * 260,
    r: 110 + Math.random() * 60
  }));

  generateChunk(280);
  updateHUD();
}

function updateHUD() {
  scoreEl.textContent = score;
  highScoreEl.textContent = highScore;
  livesEl.textContent = lives;
  level = Math.floor(score / 150) + 1;
  levelEl.textContent = level;
}

function jump() {
  if (!gameRunning) return;
  if (player.jumpsLeft > 0) {
    player.vy = player.jumpForce;
    player.grounded = false;
    player.jumpsLeft--;
    player.squashX = 0.72;
    player.squashY = 1.3;
    playSound('jump');
    spawnParticles(player.x + player.w / 2, player.y + player.h, '#ffffff', 8);
  }
}

function hurtPlayer() {
  if (player.invuln > 0) return;
  lives--;
  player.invuln = 75;
  shakeTime = 14;
  playSound('hurt');
  spawnParticles(player.x + player.w / 2, player.y + player.h / 2, '#ef4444', 18);
  updateHUD();

  if (lives <= 0) {
    gameOver();
  }
}

function gameOver() {
  gameRunning = false;
  if (score > highScore) {
    highScore = score;
    localStorage.setItem('superJumpUltraHigh', highScore);
  }
  updateHUD();
  overlayTitle.textContent = "O'YIN TUGADI!";
  overlayDesc.textContent = `Siz ${score} ball to'pladingiz! Yana urinib rekordni yangilang.`;
  startBtn.textContent = "🔄 Qayta o'ynash";
  overlay.classList.remove('hidden');
}

function update() {
  if (!gameRunning) return;
  frameCount++;

  if (keys.left) {
    player.vx = -player.speed;
    player.facing = -1;
  } else if (keys.right) {
    player.vx = player.speed;
    player.facing = 1;
  } else {
    player.vx *= 0.8;
  }

  player.x += player.vx;
  if (player.x < cameraX) player.x = cameraX;

  player.vy += 0.56;
  if (player.vy > 14) player.vy = 14;
  const prevBottom = player.y + player.h;
  player.y += player.vy;
  player.grounded = false;

  player.squashX += (1 - player.squashX) * 0.2;
  player.squashY += (1 - player.squashY) * 0.2;
  if (player.invuln > 0) player.invuln--;
  if (shakeTime > 0) shakeTime--;

  if (player.y + player.h >= 395) {
    if (player.vy > 3) {
      player.squashX = 1.28;
      player.squashY = 0.75;
    }
    player.y = 395 - player.h;
    player.vy = 0;
    player.grounded = true;
    player.jumpsLeft = 2;
  }

  for (const p of platforms) {
    if (p.type === 'moving') {
      p.y = p.baseY + Math.sin(frameCount * 0.04 + p.moveOffset) * p.moveRange;
    }

    if (
      player.vy >= 0 &&
      player.x + player.w - 6 > p.x &&
      player.x + 6 < p.x + p.w &&
      prevBottom <= p.y + 10 &&
      player.y + player.h >= p.y
    ) {
      player.y = p.y - player.h;
      player.grounded = true;
      player.jumpsLeft = 2;

      if (p.type === 'spring') {
        player.vy = -17.5;
        player.grounded = false;
        player.jumpsLeft = 2;
        player.squashX = 0.65;
        player.squashY = 1.4;
        playSound('bounce');
        spawnParticles(player.x + player.w / 2, p.y, '#38bdf8', 14);
      } else {
        if (player.vy > 3) {
          player.squashX = 1.25;
          player.squashY = 0.78;
        }
        player.vy = 0;
      }
    }
  }

  for (const c of coins) {
    if (c.collected) continue;
    const dx = (player.x + player.w / 2) - c.x;
    const dy = (player.y + player.h / 2) - c.y;
    if (Math.hypot(dx, dy) < c.r + 18) {
      c.collected = true;
      score += 10;
      playSound('coin');
      spawnParticles(c.x, c.y, '#fbbf24', 10);
      updateHUD();
    }
  }

  for (const e of enemies) {
    if (!e.alive) continue;
    e.x += e.vx;
    if (e.x <= e.minX || e.x >= e.maxX) e.vx *= -1;

    const hit =
      player.x + player.w - 4 > e.x &&
      player.x + 4 < e.x + e.w &&
      player.y + player.h > e.y &&
      player.y < e.y + e.h;

    if (hit) {
      if (player.vy > 0 && prevBottom <= e.y + 14) {
        e.alive = false;
        player.vy = -10.5;
        player.jumpsLeft = 2;
        score += 25;
        shakeTime = 6;
        playSound('stomp');
        spawnParticles(e.x + e.w / 2, e.y + e.h / 2, '#f43f5e', 16);
        updateHUD();
      } else {
        hurtPlayer();
      }
    }
  }

  for (let i = particles.length - 1; i >= 0; i--) {
    const pt = particles[i];
    pt.x += pt.vx;
    pt.y += pt.vy;
    pt.vy += 0.25;
    pt.life -= 0.035;
    if (pt.life <= 0) particles.splice(i, 1);
  }

  const targetCam = player.x - 240;
  if (targetCam > cameraX) {
    cameraX += (targetCam - cameraX) * 0.12;
  }
  if (cameraX + canvas.width + 400 > nextGenX) {
    generateChunk(nextGenX);
  }
}

function draw() {
  const cycle = Math.sin(score * 0.004);
  const skyGrad = ctx.createLinearGradient(0, 0, 0, canvas.height);
  if (cycle >= -0.2) {
    skyGrad.addColorStop(0, '#38bdf8');
    skyGrad.addColorStop(1, '#bae6fd');
  } else {
    skyGrad.addColorStop(0, '#0f172a');
    skyGrad.addColorStop(1, '#312e81');
  }
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.save();
  if (shakeTime > 0) {
    ctx.translate((Math.random() - 0.5) * 8, (Math.random() - 0.5) * 8);
  }

  ctx.fillStyle = cycle >= -0.2 ? '#fde047' : '#f1f5f9';
  ctx.beginPath();
  ctx.arc(710, 75, 34, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  for (const cl of clouds) {
    const cx = ((cl.x - cameraX * 0.25) % 1400 + 1400) % 1400 - 150;
    ctx.beginPath();
    ctx.arc(cx, cl.y, 22 * cl.scale, 0, Math.PI * 2);
    ctx.arc(cx + 22 * cl.scale, cl.y - 6 * cl.scale, 26 * cl.scale, 0, Math.PI * 2);
    ctx.arc(cx + 46 * cl.scale, cl.y, 20 * cl.scale, 0, Math.PI * 2);
    ctx.fill();
  }

  for (const h of hills) {
    const hx = ((h.x - cameraX * 0.45) % 1800 + 1800) % 1800 - 250;
    ctx.fillStyle = cycle >= -0.2 ? '#86efac' : '#1e3a8a';
    ctx.beginPath();
    ctx.arc(hx, 395, h.r, Math.PI, 0);
    ctx.fill();
  }

  ctx.translate(-cameraX, 0);

  const groundStart = Math.floor(cameraX / 100) * 100 - 100;
  ctx.fillStyle = '#78350f';
  ctx.fillRect(groundStart, 395, canvas.width + 300, 45);
  ctx.fillStyle = '#22c55e';
  ctx.fillRect(groundStart, 395, canvas.width + 300, 10);

  for (const p of platforms) {
    if (p.type === 'ground') continue;
    ctx.fillStyle = p.type === 'spring' ? '#0284c7' : p.type === 'moving' ? '#9333ea' : '#78350f';
    ctx.beginPath();
    ctx.roundRect(p.x, p.y, p.w, p.h, 6);
    ctx.fill();

    ctx.fillStyle = p.type === 'spring' ? '#38bdf8' : p.type === 'moving' ? '#d8b4fe' : '#22c55e';
    ctx.beginPath();
    ctx.roundRect(p.x, p.y, p.w, 6, [6, 6, 0, 0]);
    ctx.fill();
  }

  for (const c of coins) {
    if (c.collected) continue;
    const bobY = c.y + Math.sin(frameCount * 0.08 + c.bob) * 4;
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(c.x, bobY, c.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ca8a04';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#fef08a';
    ctx.fillRect(c.x - 2, bobY - 5, 4, 10);
  }

  for (const e of enemies) {
    if (!e.alive) continue;
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.roundRect(e.x, e.y, e.w, e.h, 6);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(e.x + 5, e.y + 7, 6, 6);
    ctx.fillRect(e.x + 17, e.y + 7, 6, 6);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(e.x + (e.vx > 0 ? 8 : 5), e.y + 9, 3, 3);
    ctx.fillRect(e.x + (e.vx > 0 ? 20 : 17), e.y + 9, 3, 3);
  }

  if (!(player.invuln > 0 && Math.floor(player.invuln / 5) % 2 === 0)) {
    ctx.save();
    const cx = player.x + player.w / 2;
    const bottomY = player.y + player.h;
    ctx.translate(cx, bottomY);
    ctx.scale(player.squashX, player.squashY);

    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.roundRect(-player.w / 2, -player.h, player.w, player.h, 8);
    ctx.fill();

    ctx.fillStyle = '#ef4444';
    ctx.fillRect(-player.w / 2, -player.h + 6, player.w, 5);

    const eyeOffset = player.facing * 3;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-10 + eyeOffset, -player.h + 13, 8, 8);
    ctx.fillRect(2 + eyeOffset, -player.h + 13, 8, 8);

    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-7 + eyeOffset * 1.4, -player.h + 15, 4, 4);
    ctx.fillRect(5 + eyeOffset * 1.4, -player.h + 15, 4, 4);

    ctx.restore();
  }

  for (const pt of particles) {
    ctx.globalAlpha = pt.life;
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x, pt.y, pt.size, pt.size);
  }
  ctx.globalAlpha = 1;

  ctx.restore();
}

function loop() {
  update();
  draw();
  requestAnimationFrame(loop);
}

window.addEventListener('keydown', (e) => {
  if (['ArrowLeft', 'KeyA'].includes(e.code)) keys.left = true;
  if (['ArrowRight', 'KeyD'].includes(e.code)) keys.right = true;
  if (['ArrowUp', 'KeyW', 'Space'].includes(e.code)) {
    e.preventDefault();
    jump();
  }
});

window.addEventListener('keyup', (e) => {
  if (['ArrowLeft', 'KeyA'].includes(e.code)) keys.left = false;
  if (['ArrowRight', 'KeyD'].includes(e.code)) keys.right = false;
});

function bindHold(btn, keyName) {
  const start = (e) => { e.preventDefault(); keys[keyName] = true; btn.classList.add('pressed'); };
  const end = (e) => { e.preventDefault(); keys[keyName] = false; btn.classList.remove('pressed'); };
  btn.addEventListener('mousedown', start);
  btn.addEventListener('touchstart', start, { passive: false });
  btn.addEventListener('mouseup', end);
  btn.addEventListener('mouseleave', end);
  btn.addEventListener('touchend', end);
}

bindHold(document.getElementById('btnLeft'), 'left');
bindHold(document.getElementById('btnRight'), 'right');

const btnJump = document.getElementById('btnJump');
btnJump.addEventListener('mousedown', (e) => { e.preventDefault(); jump(); });
btnJump.addEventListener('touchstart', (e) => { e.preventDefault(); jump(); }, { passive: false });

startBtn.addEventListener('click', () => {
  initGame();
  gameRunning = true;
  overlay.classList.add('hidden');
});

restartBtn.addEventListener('click', () => {
  initGame();
  gameRunning = true;
  overlay.classList.add('hidden');
});

initGame();
loop();