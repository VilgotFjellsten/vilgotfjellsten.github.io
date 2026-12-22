import snapchat from '@snap/web-lens-api';
import { resumeAudio, suspendAudio, unlockAudio } from './audio.js';
import { createGame } from './game.js';
import { loadPassengerCast } from './passengers.js';

window.snapchat = snapchat;

const canvas = document.getElementById('game');
const hud = {
  time: document.getElementById('time'),
  score: document.getElementById('score'),
  status: document.getElementById('status'),
  banner: document.getElementById('banner'),
  overlay: document.getElementById('overlay'),
  overlayCopy: document.getElementById('overlay-copy'),
  start: document.getElementById('start'),
  controls: document.getElementById('controls'),
  wheel: document.getElementById('wheel'),
  wheelFace: document.getElementById('wheel-face'),
  gas: document.getElementById('gas'),
  brake: document.getElementById('brake'),
};

window.addEventListener('contextmenu', (event) => event.preventDefault());

function bindHold(button, onDown, onUp) {
  const down = (event) => {
    event.preventDefault();
    try {
      button.setPointerCapture?.(event.pointerId);
    } catch {
      // Synthetic events in tests may omit pointer capture.
    }
    button.classList.add('active');
    onDown();
  };
  const up = (event) => {
    event.preventDefault();
    button.classList.remove('active');
    onUp();
  };
  button.addEventListener('pointerdown', down);
  button.addEventListener('pointerup', up);
  button.addEventListener('pointercancel', up);
}

function wheelRaw(event) {
  const rect = hud.wheel.getBoundingClientRect();
  const dx = event.clientX - (rect.left + rect.width / 2);
  const dy = event.clientY - (rect.top + rect.height / 2);
  const max = (120 * Math.PI) / 180;
  const angle = Math.max(-max, Math.min(max, Math.atan2(dx, -dy)));
  return angle / max;
}

function wheelValue(event) {
  const raw = wheelRaw(event);
  return Math.sign(raw) * Math.pow(Math.abs(raw), 1.7);
}

async function boot() {
  hud.status.textContent = 'Loading riders…';
  const { cast, mode } = await loadPassengerCast();
  const game = createGame({ canvas, cast, hud });
  window.__taxi = game;
  window.__taxiMode = mode;

  hud.start.addEventListener('click', () => {
    unlockAudio();
    game.startShift();
  });

  let wheelHeld = false;
  const steerFromEvent = (event) => {
    const raw = wheelRaw(event);
    const value = wheelValue(event);
    game.setSteer(value);
    hud.wheel.setAttribute('aria-valuenow', String(Math.round(value * 100)));
    hud.wheelFace.style.transform = `rotate(${raw * 120}deg)`;
  };
  hud.wheel.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    wheelHeld = true;
    unlockAudio();
    try {
      hud.wheel.setPointerCapture?.(event.pointerId);
    } catch {
      // Synthetic events in tests may omit pointer capture.
    }
    steerFromEvent(event);
  });
  hud.wheel.addEventListener('pointermove', (event) => {
    if (!wheelHeld) return;
    steerFromEvent(event);
  });
  const releaseWheel = () => {
    wheelHeld = false;
    game.setSteer(0);
    hud.wheel.setAttribute('aria-valuenow', '0');
    hud.wheelFace.style.transform = 'rotate(0deg)';
  };
  hud.wheel.addEventListener('pointerup', releaseWheel);
  hud.wheel.addEventListener('pointercancel', releaseWheel);

  bindHold(
    hud.gas,
    () => {
      unlockAudio();
      game.setGas(true);
    },
    () => game.setGas(false),
  );
  bindHold(
    hud.brake,
    () => game.setBrake(true),
    () => game.setBrake(false),
  );

  const keys = new Set();
  const applyKeys = () => {
    game.setGas(keys.has('ArrowUp') || keys.has('KeyW'));
    game.setBrake(keys.has('ArrowDown') || keys.has('KeyS'));
    const left = keys.has('ArrowLeft') || keys.has('KeyA');
    const right = keys.has('ArrowRight') || keys.has('KeyD');
    const steer = (right ? 1 : 0) - (left ? 1 : 0);
    if (!wheelHeld) {
      game.setSteer(steer);
      hud.wheelFace.style.transform = `rotate(${steer * 70}deg)`;
    }
  };
  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(event.code)) {
      event.preventDefault();
    }
    if (event.code === 'Enter' && game.state.screen !== 'playing') game.startShift();
    unlockAudio();
    keys.add(event.code);
    applyKeys();
  });
  window.addEventListener('keyup', (event) => {
    keys.delete(event.code);
    applyKeys();
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      game.setPaused(true);
      game.setGas(false);
      game.setBrake(false);
      suspendAudio();
    } else {
      game.setPaused(false);
      resumeAudio();
    }
  });

  hud.status.textContent =
    mode === 'bitmoji' ? 'Friends ready. Tap to start' : 'Stand-in riders ready. Tap to start';
}

boot();
