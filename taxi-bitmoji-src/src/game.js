import { beep } from './audio.js';
import { drawPerson } from './passengers.js';
import { buildRoute, poseAt, wrapDelta } from './route.js';

export const START_SECONDS = 40;
export const PICKUP_BONUS = 15;
export const DROP_DISTANCE = 280;
export const SPAWN_GAP = 180;
export const CRUISE_SPEED = 150;
export const BOOST_SPEED = 250;
export const PICKUP_RANGE = 34;
export const DROP_RANGE = 36;

const BUILDINGS = [
  { x: 250, y: 250, w: 70, h: 90, color: '#31466d' },
  { x: 360, y: 280, w: 90, h: 70, color: '#3b527c' },
  { x: 270, y: 400, w: 80, h: 110, color: '#2c4064' },
  { x: 390, y: 430, w: 70, h: 80, color: '#415984' },
  { x: 300, y: 560, w: 100, h: 70, color: '#364c74' },
];

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

export function createGame({ canvas, cast, hud }) {
  const ctx = canvas.getContext('2d');
  const route = buildRoute();
  const state = {
    screen: 'title',
    time: START_SECONDS,
    score: 0,
    distance: 0,
    lane: 0,
    targetLane: 0,
    driving: false,
    boost: false,
    paused: false,
    passenger: null,
    waiting: null,
    dropAt: null,
    carried: 0,
    sinceDrop: SPAWN_GAP,
    nextCast: 0,
    bannerUntil: 0,
    lastTs: 0,
  };

  function nextPerson() {
    const person = cast[state.nextCast % cast.length];
    state.nextCast += 1;
    return person;
  }

  function spawnWaiting() {
    const ahead = 160;
    state.waiting = {
      person: nextPerson(),
      at: (state.distance + ahead) % route.length,
      lane: state.nextCast % 2 === 0 ? -1 : 1,
    };
    state.sinceDrop = SPAWN_GAP;
  }

  function setBanner(text) {
    hud.banner.hidden = false;
    hud.banner.textContent = text;
    state.bannerUntil = performance.now() + 900;
  }

  function syncHud() {
    hud.time.textContent = state.time.toFixed(1);
    hud.score.textContent = String(state.score);
    if (state.screen === 'title') {
      hud.status.textContent = 'Tap to start';
    } else if (state.screen === 'gameover') {
      hud.status.textContent = `Shift over · ${state.score} ride${state.score === 1 ? '' : 's'}`;
    } else if (state.passenger) {
      const left = Math.max(0, DROP_DISTANCE - state.carried);
      hud.status.textContent =
        left > 0
          ? `${state.passenger.name} aboard · drop in ${Math.ceil(left)}`
          : `Drop off ${state.passenger.name}`;
    } else if (state.waiting) {
      hud.status.textContent = `Pick up ${state.waiting.person.name}`;
    } else {
      hud.status.textContent = 'Keep driving for the next pickup';
    }
    if (performance.now() > state.bannerUntil) hud.banner.hidden = true;
  }

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = window.innerWidth;
    const height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function startShift() {
    state.screen = 'playing';
    state.time = START_SECONDS;
    state.score = 0;
    state.distance = 0;
    state.lane = 0;
    state.targetLane = 0;
    state.driving = false;
    state.passenger = null;
    state.dropAt = null;
    state.carried = 0;
    state.nextCast = 0;
    spawnWaiting();
    hud.overlay.hidden = true;
    hud.controls.hidden = false;
    hud.start.textContent = 'Start shift';
    setBanner('40 seconds');
    syncHud();
  }

  function endShift() {
    state.screen = 'gameover';
    state.driving = false;
    state.time = 0;
    hud.overlay.hidden = false;
    hud.controls.hidden = true;
    hud.overlayCopy.textContent = `Time ran out. You completed ${state.score} pickup${
      state.score === 1 ? '' : 's'
    }.`;
    hud.start.textContent = 'Drive again';
    beep(180, 0.28, 'sawtooth');
    syncHud();
  }

  function tryPickup() {
    if (!state.waiting || state.passenger) return;
    const gap = wrapDelta(route, state.distance, state.waiting.at);
    const behind = wrapDelta(route, state.waiting.at, state.distance);
    const near = gap < PICKUP_RANGE || behind < PICKUP_RANGE;
    const laneOk = Math.abs(state.lane - state.waiting.lane) < 1.15;
    if (!near || !laneOk) return;
    state.passenger = state.waiting.person;
    state.waiting = null;
    state.carried = 0;
    state.dropAt = (state.distance + DROP_DISTANCE) % route.length;
    state.time += PICKUP_BONUS;
    state.score += 1;
    setBanner(`+${PICKUP_BONUS}s`);
    beep(660, 0.12);
    if (window.snapchat?.isSupported?.('haptics')) {
      window.snapchat.haptics.impact('medium').catch(() => {});
    }
  }

  function tryDrop() {
    if (!state.passenger || state.dropAt == null) return;
    if (state.carried < DROP_DISTANCE) return;
    const gap = wrapDelta(route, state.distance, state.dropAt);
    const behind = wrapDelta(route, state.dropAt, state.distance);
    if (gap > DROP_RANGE && behind > DROP_RANGE) return;
    setBanner(`${state.passenger.name} dropped off`);
    state.passenger = null;
    state.dropAt = null;
    state.carried = 0;
    state.sinceDrop = 0;
    beep(420, 0.14, 'triangle');
  }

  function update(dt) {
    if (state.screen !== 'playing' || state.paused) return;
    state.time -= dt;
    if (state.time <= 0) {
      endShift();
      return;
    }

    state.lane += (state.targetLane - state.lane) * Math.min(1, dt * 8);
    if (state.driving) {
      const speed = state.boost ? BOOST_SPEED : CRUISE_SPEED;
      const step = speed * dt;
      state.distance = (state.distance + step) % route.length;
      if (state.passenger) state.carried += step;
      else if (!state.waiting) state.sinceDrop += step;
    }

    tryPickup();
    tryDrop();

    if (!state.passenger && !state.waiting && state.sinceDrop >= SPAWN_GAP) {
      spawnWaiting();
    }
  }

  function drawRoad() {
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#3d465c';
    ctx.lineWidth = 78;
    ctx.beginPath();
    route.points.forEach((point, index) => {
      if (index === 0) ctx.moveTo(point.x, point.y);
      else ctx.lineTo(point.x, point.y);
    });
    ctx.closePath();
    ctx.stroke();

    ctx.strokeStyle = '#f4d35e';
    ctx.lineWidth = 3;
    ctx.setLineDash([16, 14]);
    ctx.beginPath();
    route.points.forEach((point, index) => {
      if (index === 0) ctx.moveTo(point.x, point.y);
      else ctx.lineTo(point.x, point.y);
    });
    ctx.closePath();
    ctx.stroke();
    ctx.setLineDash([]);
  }

  function drawTaxi(pose) {
    ctx.save();
    ctx.translate(pose.x, pose.y);
    ctx.rotate(pose.angle);
    ctx.fillStyle = '#1b1b1b';
    ctx.fillRect(-16, -11, 32, 22);
    ctx.fillStyle = '#ffd23a';
    ctx.fillRect(-14, -9, 28, 18);
    ctx.fillStyle = '#1a2744';
    ctx.fillRect(-4, -7, 12, 14);
    ctx.fillStyle = '#fff6d8';
    ctx.fillRect(10, -6, 4, 4);
    ctx.fillRect(10, 2, 4, 4);
    if (state.passenger) {
      drawPerson(ctx, state.passenger, -2, 2, 0.45);
    }
    ctx.restore();
  }

  function draw() {
    const width = window.innerWidth;
    const height = window.innerHeight;
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = '#1a2744';
    ctx.fillRect(0, 0, width, height);

    const taxi = poseAt(route, state.distance, state.lane);
    const look = poseAt(route, state.distance + 80, 0);
    const camX = taxi.x * 0.35 + look.x * 0.65;
    const camY = taxi.y * 0.35 + look.y * 0.65;
    const scale = Math.min(width / 420, height / 740);

    ctx.save();
    ctx.translate(width / 2, height * 0.58);
    ctx.scale(scale, scale);
    ctx.translate(-camX, -camY);

    ctx.fillStyle = '#243656';
    ctx.fillRect(80, 80, 620, 760);
    for (const building of BUILDINGS) {
      ctx.fillStyle = building.color;
      ctx.fillRect(building.x, building.y, building.w, building.h);
      ctx.fillStyle = '#f4d35e';
      for (let y = building.y + 10; y < building.y + building.h - 8; y += 16) {
        ctx.fillRect(building.x + 8, y, 8, 8);
        ctx.fillRect(building.x + building.w - 16, y, 8, 8);
      }
    }

    drawRoad();

    if (state.waiting) {
      const pose = poseAt(route, state.waiting.at, state.waiting.lane * 1.7);
      ctx.fillStyle = 'rgba(255, 210, 58, 0.28)';
      ctx.beginPath();
      ctx.arc(pose.x, pose.y, 22, 0, Math.PI * 2);
      ctx.fill();
      drawPerson(ctx, state.waiting.person, pose.x, pose.y + 8, 1);
      ctx.fillStyle = '#fff6d8';
      ctx.font = '12px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(state.waiting.person.name, pose.x, pose.y - 32);
    }

    if (state.passenger && state.dropAt != null) {
      const pose = poseAt(route, state.dropAt, 0);
      ctx.strokeStyle = state.carried >= DROP_DISTANCE ? '#7dffb3' : '#ff8fab';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(pose.x, pose.y, 16, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#fff6d8';
      ctx.font = '12px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('DROP', pose.x, pose.y - 22);
    }

    drawTaxi(taxi);
    ctx.restore();
  }

  function frame(ts) {
    if (!state.lastTs) state.lastTs = ts;
    const dt = clamp((ts - state.lastTs) / 1000, 0, 0.05);
    state.lastTs = ts;
    update(dt);
    draw();
    syncHud();
    requestAnimationFrame(frame);
  }

  resize();
  window.addEventListener('resize', resize);
  requestAnimationFrame(frame);

  return {
    state,
    route,
    startShift,
    setDriving(value) {
      state.driving = value;
    },
    setBoost(value) {
      state.boost = value;
    },
    steer(dir) {
      state.targetLane = clamp(state.targetLane + dir, -1, 1);
    },
    setPaused(value) {
      state.paused = value;
      state.lastTs = 0;
    },
    snapshot() {
      return {
        screen: state.screen,
        time: state.time,
        score: state.score,
        distance: state.distance,
        lane: state.lane,
        targetLane: state.targetLane,
        driving: state.driving,
        passenger: state.passenger ? state.passenger.name : null,
        waiting: state.waiting
          ? { name: state.waiting.person.name, at: state.waiting.at, lane: state.waiting.lane }
          : null,
        dropAt: state.dropAt,
        carried: state.carried,
        sinceDrop: state.sinceDrop,
        dropDistance: DROP_DISTANCE,
        spawnGap: SPAWN_GAP,
      };
    },
  };
}
