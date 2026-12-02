export const GAME_WIDTH = 800;
export const GAME_HEIGHT = 600;
export const WINS_TO_CHAMPION = 3;

export function createInitialState(prevScore = { p1: 0, p2: 0 }, status = 'playing') {
  return {
    status, // 'menu' | 'playing' | 'paused' | 'roundover' | 'matchover'
    winner: null,
    score: { ...prevScore },
    events: [],
    shake: 0, // сила тряски экрана
    lastPowerupSpawn: performance.now(),
    players: {
      p1: {
        id: 'p1',
        x: 140,
        y: 300,
        vx: 0,
        vy: 0,
        angle: 0,
        hp: 100,
        maxHp: 100,
        color: '#66fcf1',
        lastShot: 0,
        cooldown: 320,
        tripleShotUntil: 0,
        speedBoostUntil: 0,
        shieldUntil: 0,
        shieldCooldownUntil: 0,
        thrusting: false
      },
      p2: {
        id: 'p2',
        x: 660,
        y: 300,
        vx: 0,
        vy: 0,
        angle: Math.PI,
        hp: 100,
        maxHp: 100,
        color: '#ff4c4c',
        lastShot: 0,
        cooldown: 680,
        tripleShotUntil: 0,
        speedBoostUntil: 0,
        shieldUntil: 0,
        shieldCooldownUntil: 0,
        thrusting: false
      }
    },
    bullets: [],
    powerups: [],
    particles: [],
    asteroids: [
      { x: 400, y: 150, vx: 0.25, vy: 0.15, radius: 34, angle: 0, rot: 0.008 },
      { x: 400, y: 450, vx: -0.25, vy: -0.15, radius: 34, angle: 1, rot: -0.008 },
      { x: 280, y: 300, vx: 0.15, vy: -0.2, radius: 22, angle: 2, rot: 0.012 },
      { x: 520, y: 300, vx: -0.15, vy: 0.2, radius: 22, angle: 3, rot: -0.012 }
    ]
  };
}

function spawnParticles(state, x, y, color, count = 12, speed = 3) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const spd = (0.3 + Math.random() * 0.7) * speed;
    state.particles.push({
      x,
      y,
      vx: Math.cos(angle) * spd,
      vy: Math.sin(angle) * spd,
      life: 18 + Math.floor(Math.random() * 18),
      maxLife: 36,
      color
    });
  }
}

export function applyPlayerInput(state, playerId, input, now) {
  const p = state.players[playerId];
  if (!p || state.status !== 'playing') return;

  const hasSpeedBoost = now < p.speedBoostUntil;
  const rotSpeed = hasSpeedBoost ? 0.085 : 0.065;
  const thrust = hasSpeedBoost ? 0.24 : 0.16;

  if (input.left) p.angle -= rotSpeed;
  if (input.right) p.angle += rotSpeed;

  p.thrusting = Boolean(input.up);
  if (input.up) {
    p.vx += Math.cos(p.angle) * thrust;
    p.vy += Math.sin(p.angle) * thrust;

    // Дымный шлейф двигателя
    if (Math.random() < 0.45) {
      state.particles.push({
        x: p.x - Math.cos(p.angle) * 14,
        y: p.y - Math.sin(p.angle) * 14,
        vx: -Math.cos(p.angle) * 1.2 + (Math.random() - 0.5),
        vy: -Math.sin(p.angle) * 1.2 + (Math.random() - 0.5),
        life: 14,
        maxLife: 14,
        color: hasSpeedBoost ? '#ffd166' : '#ff7b00'
      });
    }
  }

  if (input.down) {
    p.vx *= 0.92;
    p.vy *= 0.92;
  }

  // Активация энергощита (длится 1.2 сек, перезарядка 4.5 сек)
  if (input.shield && now > p.shieldCooldownUntil) {
    p.shieldUntil = now + 1200;
    p.shieldCooldownUntil = now + 4500;
    state.events.push('shield');
  }

  // Выстрел
  if (input.shoot && now - p.lastShot > p.cooldown) {
    p.lastShot = now;
    state.events.push('shoot');

    const isTriple = now < p.tripleShotUntil;
    const angles = isTriple ? [p.angle - 0.18, p.angle, p.angle + 0.18] : [p.angle];

    for (const a of angles) {
      state.bullets.push({
        ownerId: playerId,
        x: p.x + Math.cos(a) * 20,
        y: p.y + Math.sin(a) * 20,
        vx: Math.cos(a) * 6.8 + p.vx * 0.25,
        vy: Math.sin(a) * 6.8 + p.vy * 0.25,
        life: 95
      });
    }
  }
}

export function updateBotInput(state, difficulty = 'medium', now = performance.now()) {
  const bot = state.players.p2;
  const player = state.players.p1;
  if (!bot || !player || state.status !== 'playing') return {};

  const settings = {
    easy: { cooldown: 950, aimError: 0.22, preferredDist: 300, useShield: false },
    medium: { cooldown: 680, aimError: 0.1, preferredDist: 260, useShield: true },
    hard: { cooldown: 460, aimError: 0.03, preferredDist: 230, useShield: true }
  }[difficulty] || { cooldown: 680, aimError: 0.1, preferredDist: 260, useShield: true };

  bot.cooldown = settings.cooldown;

  // 1. Проверяем, не летит ли в бота пуля игрока — если да, включаем щит
  let incomingDanger = false;
  for (const b of state.bullets) {
    if (b.ownerId === 'p1' && Math.hypot(b.x - bot.x, b.y - bot.y) < 75) {
      incomingDanger = true;
      break;
    }
  }

  // 2. Выбираем цель: если мало HP и есть аптечка, летим к ней
  let targetX = player.x;
  let targetY = player.y;
  let huntingPowerup = false;

  if (state.powerups.length > 0 && difficulty !== 'easy') {
    for (const item of state.powerups) {
      if ((item.type === 'heal' && bot.hp <= 60) || Math.hypot(item.x - bot.x, item.y - bot.y) < 220) {
        targetX = item.x;
        targetY = item.y;
        huntingPowerup = true;
        break;
      }
    }
  }

  const dx = targetX - bot.x;
  const dy = targetY - bot.y;
  const dist = Math.hypot(dx, dy);

  const wobble = huntingPowerup ? 0 : Math.sin(now * 0.003) * settings.aimError;
  const targetAngle = Math.atan2(dy, dx) + wobble;

  let diff = targetAngle - bot.angle;
  while (diff < -Math.PI) diff += Math.PI * 2;
  while (diff > Math.PI) diff -= Math.PI * 2;

  const distToPlayer = Math.hypot(player.x - bot.x, player.y - bot.y);

  return {
    left: diff < -0.08,
    right: diff > 0.08,
    up: huntingPowerup ? dist > 15 : (dist > settings.preferredDist && Math.abs(diff) < 0.8),
    down: !huntingPowerup && distToPlayer < 160,
    shoot: !huntingPowerup && Math.abs(diff) < 0.2 && distToPlayer < 520,
    shield: settings.useShield && incomingDanger
  };
}

export function updatePhysics(state, now = performance.now()) {
  // Затухание тряски экрана даже на паузе/финише
  if (state.shake > 0) {
    state.shake *= 0.88;
    if (state.shake < 0.3) state.shake = 0;
  }

  if (state.status !== 'playing') return;

  // 1. Спавн бонусов каждые 8.5 секунд
  if (now - state.lastPowerupSpawn > 8500 && state.powerups.length < 2) {
    state.lastPowerupSpawn = now;
    const types = ['heal', 'triple', 'speed'];
    const type = types[Math.floor(Math.random() * types.length)];
    state.powerups.push({
      x: 120 + Math.random() * (GAME_WIDTH - 240),
      y: 80 + Math.random() * (GAME_HEIGHT - 160),
      type,
      radius: 14
    });
  }

  // 2. Дрейф астероидов
  for (const ast of state.asteroids) {
    ast.x += ast.vx;
    ast.y += ast.vy;
    ast.angle += ast.rot;
    if (ast.x < -ast.radius) ast.x = GAME_WIDTH + ast.radius;
    if (ast.x > GAME_WIDTH + ast.radius) ast.x = -ast.radius;
    if (ast.y < -ast.radius) ast.y = GAME_HEIGHT + ast.radius;
    if (ast.y > GAME_HEIGHT + ast.radius) ast.y = -ast.radius;
  }

  // 3. Движение игроков и подбор бонусов
  for (const id in state.players) {
    const p = state.players[id];
    p.x += p.vx;
    p.y += p.vy;

    const maxSpeed = now < p.speedBoostUntil ? 7.2 : 5.5;
    const speed = Math.hypot(p.vx, p.vy);
    if (speed > maxSpeed) {
      p.vx = (p.vx / speed) * maxSpeed;
      p.vy = (p.vy / speed) * maxSpeed;
    }

    p.vx *= 0.98;
    p.vy *= 0.98;

    if (p.x < 0) p.x = GAME_WIDTH;
    if (p.x > GAME_WIDTH) p.x = 0;
    if (p.y < 0) p.y = GAME_HEIGHT;
    if (p.y > GAME_HEIGHT) p.y = 0;

    for (let i = state.powerups.length - 1; i >= 0; i--) {
      const item = state.powerups[i];
      if (Math.hypot(p.x - item.x, p.y - item.y) < 26) {
        if (item.type === 'heal') {
          p.hp = Math.min(p.maxHp, p.hp + 30);
          spawnParticles(state, item.x, item.y, '#00ff88', 15, 2.5);
        } else if (item.type === 'triple') {
          p.tripleShotUntil = now + 7000;
          spawnParticles(state, item.x, item.y, '#33bbff', 15, 2.5);
        } else if (item.type === 'speed') {
          p.speedBoostUntil = now + 7000;
          spawnParticles(state, item.x, item.y, '#ffd166', 15, 2.5);
        }
        state.events.push('powerup');
        state.powerups.splice(i, 1);
      }
    }
  }

  // 4. Пули и столкновения
  for (let i = state.bullets.length - 1; i >= 0; i--) {
    const b = state.bullets[i];
    b.x += b.vx;
    b.y += b.vy;
    b.life--;

    if (b.life <= 0 || b.x < 0 || b.x > GAME_WIDTH || b.y < 0 || b.y > GAME_HEIGHT) {
      state.bullets.splice(i, 1);
      continue;
    }

    let hitAsteroid = false;
    for (const ast of state.asteroids) {
      if (Math.hypot(b.x - ast.x, b.y - ast.y) < ast.radius) {
        hitAsteroid = true;
        spawnParticles(state, b.x, b.y, '#aaaaaa', 6, 2);
        break;
      }
    }
    if (hitAsteroid) {
      state.bullets.splice(i, 1);
      continue;
    }

    for (const id in state.players) {
      if (id === b.ownerId) continue;
      const p = state.players[id];
      const shieldActive = now < p.shieldUntil;
      const hitRadius = shieldActive ? 26 : 16;

      if (Math.hypot(b.x - p.x, b.y - p.y) < hitRadius) {
        if (shieldActive) {
          // Щит отражает пулю обратно!
          b.ownerId = id;
          b.vx = -b.vx * 1.15;
          b.vy = -b.vy * 1.15;
          b.life = 70;
          state.events.push('deflect');
          spawnParticles(state, b.x, b.y, '#4cc9f0', 8, 2.5);
          break;
        }

        p.hp -= 10;
        state.bullets.splice(i, 1);
        spawnParticles(state, b.x, b.y, p.color, 10, 3);

        if (p.hp <= 0) {
          p.hp = 0;
          state.score[b.ownerId] += 1;
          state.winner = b.ownerId === 'p1' ? 'Игрок 1 (Синий)' : 'Бот (Красный)';
          state.status = state.score[b.ownerId] >= WINS_TO_CHAMPION ? 'matchover' : 'roundover';
          state.events.push('explosion');
          spawnParticles(state, p.x, p.y, p.color, 50, 5.5);
          spawnParticles(state, p.x, p.y, '#ffaa00', 35, 4.5);
        } else { state.shake = 4.5;
state.events.push('hit');
}
break;
}
}
}
// 5. Частицы
for (let i = state.particles.length - 1; i >= 0; i--) {
const pt = state.particles[i];
pt.x += pt.vx;
pt.y += pt.vy;
pt.vx *= 0.96;
pt.vy *= 0.96;
pt.life--;
if (pt.life <= 0) {
state.particles.splice(i, 1);
}
}
}
