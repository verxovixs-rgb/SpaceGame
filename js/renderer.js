import { GAME_WIDTH, GAME_HEIGHT, WINS_TO_CHAMPION } from './gameEngine.js';

const stars = Array.from({ length: 85 }, () => ({
  x: Math.random() * GAME_WIDTH,
  y: Math.random() * GAME_HEIGHT,
  size: Math.random() * 2
}));

export function renderGame(ctx, state, now = performance.now()) {
  ctx.save();

  // Мягкая тряска экрана при попаданиях и взрывах
  if (state.shake > 0) {
    const dx = (Math.random() - 0.5) * state.shake * 2;
    const dy = (Math.random() - 0.5) * state.shake * 2;
    ctx.translate(dx, dy);
  }

  ctx.fillStyle = '#000000';
  ctx.fillRect(-20, -20, GAME_WIDTH + 40, GAME_HEIGHT + 40);

  // Звёзды
  ctx.fillStyle = '#ffffff';
  for (const s of stars) {
    ctx.fillRect(s.x, s.y, s.size, s.size);
  }

  // Вращающиеся многоугольные астероиды
  for (const ast of state.asteroids) {
    drawAsteroid(ctx, ast);
  }

  // Бонусы на карте
  for (const item of state.powerups) {
    drawPowerup(ctx, item, now);
  }

  // Пули
  ctx.fillStyle = '#ffe600';
  for (const b of state.bullets) {
    ctx.beginPath();
    ctx.arc(b.x, b.y, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Частицы
  for (const pt of state.particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x - 2, pt.y - 2, 4, 4);
  }
  ctx.globalAlpha = 1;

  // Корабли
  for (const id in state.players) {
    const p = state.players[id];
    if (p.hp > 0) {
      drawShip(ctx, p, now);
    }
  }

  ctx.restore();

  // Интерфейс рисуем поверх без тряски
  drawHUD(ctx, state, now);
}

function drawAsteroid(ctx, ast) {
  ctx.save();
  ctx.translate(ast.x, ast.y);
  ctx.rotate(ast.angle);

  ctx.strokeStyle = '#8d99ae';
  ctx.fillStyle = '#1f2833';
  ctx.lineWidth = 2;

  const sides = 8;
  ctx.beginPath();
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * Math.PI * 2;
    const r = ast.radius * (i % 2 === 0 ? 1 : 0.86);
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawPowerup(ctx, item, now) {
  const pulse = Math.sin(now * 0.006) * 2;
  ctx.save();
  ctx.translate(item.x, item.y);

  if (item.type === 'heal') {
    ctx.strokeStyle = '#00ff88';
    ctx.fillStyle = 'rgba(0, 255, 136, 0.15)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, item.radius + pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#00ff88';
    ctx.fillRect(-2, -7, 4, 14);
    ctx.fillRect(-7, -2, 14, 4);
  } else if (item.type === 'triple') {
    ctx.strokeStyle = '#33bbff';
    ctx.fillStyle = 'rgba(51, 187, 255, 0.15)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, item.radius + pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#33bbff';
    ctx.beginPath();
    ctx.arc(0, -5, 2.5, 0, Math.PI * 2);
    ctx.arc(-5, 4, 2.5, 0, Math.PI * 2);
    ctx.arc(5, 4, 2.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (item.type === 'speed') {
    ctx.strokeStyle = '#ffd166';
    ctx.fillStyle = 'rgba(255, 209, 102, 0.15)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, item.radius + pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-4, -5);
    ctx.lineTo(1, 0);
    ctx.lineTo(-4, 5);
    ctx.moveTo(1, -5);
    ctx.lineTo(6, 0);
    ctx.lineTo(1, 5);
    ctx.stroke();
  }
  ctx.restore();
}

function drawShip(ctx, p, now) {
  ctx.save();
  ctx.translate(p.x, p.y);

  // Энергетический щит
  if (now < p.shieldUntil) {
    ctx.strokeStyle = '#4cc9f0';
    ctx.fillStyle = 'rgba(76, 201, 240, 0.2)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (now < p.tripleShotUntil) {
    ctx.strokeStyle = 'rgba(51, 187, 255, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, 22, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.rotate(p.angle);

  if (p.thrusting) {
    ctx.fillStyle = now < p.speedBoostUntil ? '#ffd166' : '#ff9900';
    ctx.beginPath();
    ctx.moveTo(-12, -5);
    ctx.lineTo(-22 - Math.random() * 6, 0);
    ctx.lineTo(-12, 5);
    ctx.fill();
  }

  ctx.strokeStyle = p.color;
  ctx.fillStyle = '#0b0c10';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(16, 0);
  ctx.lineTo(-12, -11);
  ctx.lineTo(-8, 0);
  ctx.lineTo(-12, 11);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

function drawPlayerHUD(ctx, p, x, y, label, now) {
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 13px Courier New';
  ctx.fillText(`${label}: ${p.hp}`, x, y - 6);

  // Полоска HP
  ctx.fillStyle = '#1f2833';
  ctx.fillRect(x, y, 180, 12);
  ctx.fillStyle = p.color;
  ctx.fillRect(x, y, 180 * (p.hp / p.maxHp), 12);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1;
  ctx.strokeRect(x, y, 180, 12);

  // Полоска заряда щита под HP
  const shieldReady = Math.min(1, Math.max(0, 1 - (p.shieldCooldownUntil - now) / 4500));
  ctx.fillStyle = '#141824';
  ctx.fillRect(x, y + 16, 180, 5);
  ctx.fillStyle = shieldReady >= 1 ? '#4cc9f0' : '#3a506b';
  ctx.fillRect(x, y + 16, 180 * shieldReady, 5);
}

function drawStarsScore(ctx, scoreP1, scoreP2) {
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 16px Courier New';
  ctx.fillText(`МАТЧ ДО ${WINS_TO_CHAMPION} ПОБЕД`, GAME_WIDTH / 2, 24);

  const p1Stars = '★'.repeat(scoreP1) + '☆'.repeat(Math.max(0, WINS_TO_CHAMPION - scoreP1));
  const p2Stars = '★'.repeat(scoreP2) + '☆'.repeat(Math.max(0, WINS_TO_CHAMPION - scoreP2));

  ctx.font = 'bold 20px Courier New';
  ctx.fillStyle = '#66fcf1';
  ctx.fillText(p1Stars, GAME_WIDTH / 2 - 65, 48);

  ctx.fillStyle = '#888888';
  ctx.fillText('VS', GAME_WIDTH / 2, 48);

  ctx.fillStyle = '#ff4c4c';
  ctx.fillText(p2Stars, GAME_WIDTH / 2 + 65, 48);
}

function drawHUD(ctx, state, now) {
  drawPlayerHUD(ctx, state.players.p1, 20, 26, 'ИГРОК 1', now);
  drawPlayerHUD(ctx, state.players.p2, GAME_WIDTH - 200, 26, 'ПРОТИВНИК', now);
  drawStarsScore(ctx, state.score.p1, state.score.p2);

  ctx.textAlign = 'center';

  if (state.status === 'menu') {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.82)';
    ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

    ctx.fillStyle = '#66fcf1';
    ctx.font = 'bold 46px Courier New';
    ctx.fillText('SPACE DUEL', GAME_WIDTH / 2, GAME_HEIGHT / 2 - 50);

    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 20px Courier New';
    ctx.fillText('Нажмите ENTER или кнопку 25¢ PUSH', GAME_WIDTH / 2, GAME_HEIGHT / 2 + 5);

    ctx.fillStyle = '#b8c1ec';
    ctx.font = '14px Courier New';
    ctx.fillText('SHIFT — энергощит (отражает пули) | Бой до 3 побед', GAME_WIDTH / 2, GAME_HEIGHT / 2 + 45);
  }

  if (state.status === 'paused') {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
    ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 38px Courier New';
    ctx.fillText('ПАУЗА', GAME_WIDTH / 2, GAME_HEIGHT / 2);

    ctx.fillStyle = '#ffffff';
    ctx.font = '18px Courier New';
    ctx.fillText('Нажмите P, чтобы продолжить', GAME_WIDTH / 2, GAME_HEIGHT / 2 + 35);
  }

  if (state.status === 'roundover') {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.75)';
    ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 34px Courier New';
    ctx.fillText(`Раунд забирает: ${state.winner}!`, GAME_WIDTH / 2, GAME_HEIGHT / 2 - 20);

    ctx.fillStyle = '#66fcf1';
    ctx.font = '22px Courier New';
    ctx.fillText(`Счёт по звёздам: ${state.score.p1} : ${state.score.p2}`, GAME_WIDTH / 2, GAME_HEIGHT / 2 + 20);

    ctx.fillStyle = '#ffd166';
    ctx.font = '18px Courier New';
    ctx.fillText('Нажмите R для следующего раунда', GAME_WIDTH / 2, GAME_HEIGHT / 2 + 60);
  }

  if (state.status === 'matchover') {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.82)';
    ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 42px Courier New';
    ctx.fillText('★ ЧЕМПИОН МАТЧА ★', GAME_WIDTH / 2, GAME_HEIGHT / 2 - 40);

    ctx.fillStyle = '#66fcf1';
    ctx.font = 'bold 30px Courier New';
    ctx.fillText(state.winner, GAME_WIDTH / 2, GAME_HEIGHT / 2 + 10);

    ctx.fillStyle = '#ffffff';
    ctx.font = '18px Courier New';
    ctx.fillText('Нажмите R, чтобы начать новый турнир', GAME_WIDTH / 2, GAME_HEIGHT / 2 + 60);
  }

  ctx.textAlign = 'left';
}
