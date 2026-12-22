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
  left: document.getElementById('left'),
  go: document.getElementById('go'),
  right: document.getElementById('right'),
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

  bindHold(
    hud.go,
    () => {
      unlockAudio();
      game.setDriving(true);
      game.setBoost(false);
    },
    () => {
      game.setDriving(false);
      game.setBoost(false);
    },
  );
  bindHold(
    hud.left,
    () => game.steer(-1),
    () => {},
  );
  bindHold(
    hud.right,
    () => game.steer(1),
    () => {},
  );

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    if (event.code === 'Space' || event.code === 'ArrowUp') {
      event.preventDefault();
      unlockAudio();
      if (game.state.screen !== 'playing') game.startShift();
      game.setDriving(true);
      game.setBoost(event.shiftKey);
    }
    if (event.code === 'ArrowLeft') game.steer(-1);
    if (event.code === 'ArrowRight') game.steer(1);
  });
  window.addEventListener('keyup', (event) => {
    if (event.code === 'Space' || event.code === 'ArrowUp') {
      game.setDriving(false);
      game.setBoost(false);
    }
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      game.setPaused(true);
      game.setDriving(false);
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
