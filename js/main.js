import {
  createInitialState,
  applyPlayerInput,
  updateBotInput,
  updatePhysics
} from './gameEngine.js';
import { renderGame } from './renderer.js';
import {
  playShootSound,
  playHitSound,
  playExplosionSound,
  playPowerupSound,
  playShieldSound,
  playDeflectSound,
  playCoinSound,
  setVolume
} from './sound.js';

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

const volumeSlider = document.getElementById('volumeSlider');
const botDifficultySelect = document.getElementById('botDifficulty');
const coinSlot = document.getElementById('coinSlot');

const joystickStick = document.getElementById('joystickStick');
const btnFire = document.getElementById('btnFire');
const btnShield = document.getElementById('btnShield');
const btnPause = document.getElementById('btnPause');

let state = createInitialState({ p1: 0, p2: 0 }, 'menu');
let botDifficulty = botDifficultySelect.value;

volumeSlider.addEventListener('input', (e) => {
  setVolume(e.target.value);
  e.target.blur();
});

botDifficultySelect.addEventListener('change', (e) => {
  botDifficulty = e.target.value;
  e.target.blur();
});

// Клик по монетоприёмнику 25¢ PUSH
coinSlot.addEventListener('click', () => {
  playCoinSound();
  if (state.status === 'menu') {
    state.status = 'playing';
  } else if (state.status === 'matchover') {
    state = createInitialState({ p1: 0, p2: 0 }, 'playing');
  }
  coinSlot.blur();
});

const keys = {
  up: false,
  down: false,
  left: false,
  right: false,
  shoot: false,
  shield: false
};

window.addEventListener('keydown', (e) => {
  if (e.code === 'KeyW' || e.code === 'ArrowUp') keys.up = true;
  if (e.code === 'KeyS' || e.code === 'ArrowDown') keys.down = true;
  if (e.code === 'KeyA' || e.code === 'ArrowLeft') keys.left = true;
  if (e.code === 'KeyD' || e.code === 'ArrowRight') keys.right = true;
  if (e.code === 'Space') keys.shoot = true;
  if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') keys.shield = true;

  if (e.code === 'Enter' && state.status === 'menu') {
    playCoinSound();
    state.status = 'playing';
  }

  if (e.code === 'KeyP') {
    if (state.status === 'playing') state.status = 'paused';
    else if (state.status === 'paused') state.status = 'playing';
  }

  if (e.code === 'KeyR') {
    if (state.status === 'roundover') {
      state = createInitialState(state.score, 'playing');
    } else if (state.status === 'matchover') {
      state = createInitialState({ p1: 0, p2: 0 }, 'playing');
    }
  }
});

window.addEventListener('keyup', (e) => {
  if (e.code === 'KeyW' || e.code === 'ArrowUp') keys.up = false;
  if (e.code === 'KeyS' || e.code === 'ArrowDown') keys.down = false;
  if (e.code === 'KeyA' || e.code === 'ArrowLeft') keys.left = false;
  if (e.code === 'KeyD' || e.code === 'ArrowRight') keys.right = false;
  if (e.code === 'Space') keys.shoot = false;
  if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') keys.shield = false;
});

function updateArcadeDeck() {
  const dx = (keys.right ? 9 : 0) - (keys.left ? 9 : 0);
  const dy = (keys.down ? 9 : 0) - (keys.up ? 9 : 0);
  joystickStick.style.transform = `translate(${dx}px, ${dy}px)`;

  btnFire.classList.toggle('active', keys.shoot);
  btnShield.classList.toggle('active', keys.shield);
  btnPause.classList.toggle('active', state.status === 'paused');
}

function gameLoop() {
  const now = performance.now();
  state.events = [];

  if (state.status === 'playing') {
    applyPlayerInput(state, 'p1', keys, now);

    const botKeys = updateBotInput(state, botDifficulty, now);
    applyPlayerInput(state, 'p2', botKeys, now);

    updatePhysics(state, now);

    for (const event of state.events) {
      if (event === 'shoot') playShootSound();
      if (event === 'hit') playHitSound();
      if (event === 'explosion') playExplosionSound();
      if (event === 'powerup') playPowerupSound();
      if (event === 'shield') playShieldSound();
      if (event === 'deflect') playDeflectSound();
    }
  }

  updateArcadeDeck();
  renderGame(ctx, state, now);
  requestAnimationFrame(gameLoop);
}

gameLoop();
