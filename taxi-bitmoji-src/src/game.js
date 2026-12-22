import { beep } from './audio.js';
import { stepCar, createCar } from './car.js';
import {
  DROP_DISTANCE,
  ROAD,
  SPAWN_GAP,
  START,
  STOPS,
  buildCity,
  nearestRoad,
  onRoad,
  pushOutOfBuildings,
} from './city.js';
import { drawPerson } from './passengers.js';
import { bumpTraffic, createTraffic, drawTraffic, stepTraffic } from './traffic.js';

export const START_SECONDS = 40;
export const PICKUP_BONUS = 15;
export { DROP_DISTANCE, SPAWN_GAP };

const PICKUP_RANGE = 52;
const DROP_RANGE = 56;

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function createGame({ canvas, cast, hud }) {
  const ctx = canvas.getContext('2d');
  const city = buildCity();
  const state = {
    screen: 'title',
    time: START_SECONDS,
    score: 0,
    car: createCar(START),
    traffic: createTraffic(city),
    skids: [],
    gas: false,
    brake: false,
    steer: 0,
    paused: false,
    passenger: null,
    waiting: null,
    drop: null,
    carried: 0,
    sinceDrop: SPAWN_GAP,
    stopIndex: 0,
    nextCast: 0,
    bannerUntil: 0,
    lastTs: 0,
    traveled: 0,
  };

  function nextPerson() {
    const person = cast[state.nextCast % cast.length];
    state.nextCast += 1;
    return person;
  }

  function spawnWaiting() {
    const stop = STOPS[state.stopIndex % STOPS.length];
    const place = stop.kind === 'pickup' ? stop : STOPS[(state.stopIndex + 1) % STOPS.length];
    state.waiting = { person: nextPerson(), ...place };
    state.sinceDrop = SPAWN_GAP;
  }

  function setBanner(text) {
    hud.banner.hidden = false;
    hud.banner.textContent = text;
    state.bannerUntil = performance.now() + 900;
  }

  function targetPoint() {
    if (state.passenger && state.drop) return state.drop;
    if (state.waiting) return state.waiting;
    return null;
  }

  function syncHud() {
    hud.time.textContent = state.time.toFixed(1);
    hud.score.textContent = String(state.score);
    if (state.screen === 'title') {
      hud.status.textContent = 'Tap to start';
    } else if (state.screen === 'gameover') {
      hud.status.textContent = `Shift over · ${state.score} ride${state.score === 1 ? '' : 's'}`;
    } else if (state.passenger && state.drop) {
      const left = Math.max(0, DROP_DISTANCE - state.carried);
      hud.status.textContent =
        left > 0
          ? `${state.passenger.name} aboard · ${Math.ceil(left)} to ${state.drop.name}`
          : `Drop off at ${state.drop.name}`;
    } else if (state.waiting) {
      hud.status.textContent = `Pick up ${state.waiting.person.name} · ${state.waiting.name}`;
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
    state.car = createCar(START);
    state.traffic = createTraffic(city);
    state.skids = [];
    state.gas = false;
    state.brake = false;
    state.steer = 0;
    state.passenger = null;
    state.drop = null;
    state.carried = 0;
    state.stopIndex = 0;
    state.nextCast = 0;
    state.traveled = 0;
    spawnWaiting();
    hud.overlay.hidden = true;
    hud.controls.hidden = false;
    hud.start.textContent = 'Start shift';
    setBanner('40 seconds');
    syncHud();
  }

  function endShift() {
    state.screen = 'gameover';
    state.gas = false;
    state.brake = false;
    state.steer = 0;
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
    if (distance(state.car, state.waiting) > PICKUP_RANGE) return;
    const drop = STOPS[(state.stopIndex + 1) % STOPS.length];
    state.passenger = state.waiting.person;
    state.waiting = null;
    state.carried = 0;
    state.drop = drop;
    state.stopIndex = (state.stopIndex + 2) % STOPS.length;
    state.time += PICKUP_BONUS;
    state.score += 1;
    setBanner(`+${PICKUP_BONUS}s`);
    beep(660, 0.12);
    if (window.snapchat?.isSupported?.('haptics')) {
      window.snapchat.haptics.impact('medium').catch(() => {});
    }
  }

  function tryDrop() {
    if (!state.passenger || !state.drop) return;
    if (state.carried < DROP_DISTANCE) return;
    if (distance(state.car, state.drop) > DROP_RANGE) return;
    setBanner(`${state.passenger.name} at ${state.drop.name}`);
    state.passenger = null;
    state.drop = null;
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

    const beforeX = state.car.x;
    const beforeY = state.car.y;
    const grip = onRoad(state.car.x, state.car.y, city) ? 1 : 2.4;
    stepCar(
      state.car,
      { gas: state.gas, brake: state.brake, steer: state.steer },
      dt,
      { grip },
    );
    stepTraffic(state.traffic, city, state.car, dt);
    if (!onRoad(state.car.x, state.car.y, city)) {
      const road = nearestRoad(state.car.x, state.car.y, city);
      state.car.x += (road.x - state.car.x) * Math.min(1, dt * 6);
      state.car.y += (road.y - state.car.y) * Math.min(1, dt * 6);
    }
    const blocked = pushOutOfBuildings(state.car.x, state.car.y, city.buildings);
    state.car.x = clamp(blocked.x, city.bounds.minX, city.bounds.maxX);
    state.car.y = clamp(blocked.y, city.bounds.minY, city.bounds.maxY);
    if (blocked.hit) state.car.speed *= 0.55;
    bumpTraffic(state.car, state.traffic);
    const actual = Math.hypot(state.car.x - beforeX, state.car.y - beforeY);
    state.traveled += actual;
    if (state.passenger) state.carried += actual;
    else if (!state.waiting) state.sinceDrop += actual;

    tryPickup();
    tryDrop();
    if (!state.passenger && !state.waiting && state.sinceDrop >= SPAWN_GAP) {
      spawnWaiting();
    }

    if (Math.abs(state.car.slip) > 10 && state.car.speed > 80) {
      const backX = state.car.x - Math.cos(state.car.heading) * 12;
      const backY = state.car.y - Math.sin(state.car.heading) * 12;
      const sideX = -Math.sin(state.car.heading);
      const sideY = Math.cos(state.car.heading);
      state.skids.push({ x: backX + sideX * 7, y: backY + sideY * 7, age: 0 });
      state.skids.push({ x: backX - sideX * 7, y: backY - sideY * 7, age: 0 });
      if (state.skids.length > 220) state.skids.splice(0, state.skids.length - 220);
    }
    for (const mark of state.skids) mark.age += dt;
    state.skids = state.skids.filter((mark) => mark.age < 4.5);
  }

  function drawCity() {
    ctx.fillStyle = '#1e3358';
    ctx.fillRect(0, 80, 1640, 1640);
    ctx.strokeStyle = '#4a556e';
    ctx.lineWidth = ROAD * 2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const road of city.roads) {
      ctx.beginPath();
      ctx.moveTo(road.from.x, road.from.y);
      ctx.lineTo(road.to.x, road.to.y);
      ctx.stroke();
    }
    ctx.strokeStyle = '#f4d35e';
    ctx.lineWidth = 3;
    ctx.setLineDash([14, 12]);
    for (const road of city.roads) {
      ctx.beginPath();
      ctx.moveTo(road.from.x, road.from.y);
      ctx.lineTo(road.to.x, road.to.y);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    for (const park of city.parks) {
      ctx.fillStyle = '#2f6b4f';
      ctx.fillRect(park.x, park.y, park.w, park.h);
      ctx.fillStyle = '#3f8a62';
      ctx.beginPath();
      ctx.arc(park.x + park.w * 0.35, park.y + park.h * 0.4, 16, 0, Math.PI * 2);
      ctx.arc(park.x + park.w * 0.62, park.y + park.h * 0.58, 18, 0, Math.PI * 2);
      ctx.fill();
    }

    for (const building of city.buildings) {
      ctx.fillStyle = building.color;
      ctx.fillRect(building.x, building.y, building.w, building.h);
      ctx.fillStyle = '#f4d35e';
      for (let y = building.y + 8; y < building.y + building.h - 6; y += 16) {
        ctx.fillRect(building.x + 8, y, 7, 7);
        ctx.fillRect(building.x + building.w - 15, y, 7, 7);
      }
    }

    ctx.fillStyle = 'rgba(255, 246, 216, 0.85)';
    ctx.font = '16px sans-serif';
    ctx.textAlign = 'center';
    for (const label of city.labels) ctx.fillText(label.text, label.x, label.y);
  }

  function drawMarker(point, color, label) {
    ctx.strokeStyle = color;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(point.x, point.y, 18, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#fff6d8';
    ctx.font = '13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, point.x + 28, point.y + 4);
  }

  function drawArrow(target) {
    const angle = Math.atan2(target.y - state.car.y, target.x - state.car.x);
    ctx.save();
    ctx.translate(state.car.x, state.car.y);
    ctx.rotate(angle);
    ctx.fillStyle = '#7dffb3';
    ctx.beginPath();
    ctx.moveTo(46, 0);
    ctx.lineTo(28, -8);
    ctx.lineTo(28, 8);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawTaxi() {
    const { car } = state;
    ctx.save();
    ctx.translate(car.x, car.y);
    const slipAngle = Math.atan2(car.slip, Math.max(40, car.speed));
    ctx.rotate(car.heading + slipAngle * 0.85);
    ctx.fillStyle = '#1b1b1b';
    ctx.fillRect(-16, -11, 34, 22);
    ctx.fillStyle = '#ffd23a';
    ctx.fillRect(-14, -9, 30, 18);
    ctx.fillStyle = '#1a2744';
    ctx.fillRect(-2, -7, 12, 14);
    ctx.fillStyle = '#fff6d8';
    ctx.fillRect(12, -6, 4, 4);
    ctx.fillRect(12, 2, 4, 4);
    if (state.passenger) drawPerson(ctx, state.passenger, -4, 2, 0.42);
    ctx.restore();
  }

  function draw() {
    const width = window.innerWidth;
    const height = window.innerHeight;
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = '#14243f';
    ctx.fillRect(0, 0, width, height);

    const scale = Math.min(width / 460, (height - 170) / 520);
    ctx.save();
    ctx.translate(width / 2, height * 0.38);
    ctx.rotate(-state.car.heading - Math.PI / 2);
    ctx.scale(scale, scale);
    ctx.translate(-state.car.x, -state.car.y);
    drawCity();
    for (const mark of state.skids) {
      const fade = Math.max(0, 1 - mark.age / 4.5);
      ctx.fillStyle = `rgba(10, 10, 10, ${0.72 * fade})`;
      ctx.beginPath();
      ctx.ellipse(mark.x, mark.y, 11, 6, state.car.heading, 0, Math.PI * 2);
      ctx.fill();
    }
    drawTraffic(ctx, state.traffic);
    if (state.waiting) {
      ctx.fillStyle = 'rgba(255, 210, 58, 0.28)';
      ctx.beginPath();
      ctx.arc(state.waiting.x, state.waiting.y, 24, 0, Math.PI * 2);
      ctx.fill();
      drawPerson(ctx, state.waiting.person, state.waiting.x, state.waiting.y + 8, 1);
      drawMarker(state.waiting, '#ffd23a', '');
    }
    if (state.drop) {
      const ready = state.carried >= DROP_DISTANCE;
      drawMarker(state.drop, ready ? '#7dffb3' : '#ff8fab', state.drop.name);
    }
    const target = targetPoint();
    if (target) drawArrow(target);
    drawTaxi();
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
    city,
    startShift,
    setGas(value) {
      state.gas = value;
    },
    setBrake(value) {
      state.brake = value;
    },
    setSteer(value) {
      state.steer = clamp(value, -1, 1);
    },
    setPaused(value) {
      state.paused = value;
      state.lastTs = 0;
    },
    snapshot() {
      const target = targetPoint();
      return {
        screen: state.screen,
        time: state.time,
        score: state.score,
        x: state.car.x,
        y: state.car.y,
        heading: state.car.heading,
        speed: state.car.speed,
        slip: state.car.slip,
        steer: state.steer,
        gas: state.gas,
        brake: state.brake,
        traffic: state.traffic.length,
        trafficCars: state.traffic.map((car) => ({
          x: car.x,
          y: car.y,
          heading: car.heading,
          speed: car.speed,
        })),
        skids: state.skids.length,
        roads: city.roads.length,
        passenger: state.passenger ? state.passenger.name : null,
        waiting: state.waiting
          ? { name: state.waiting.person.name, place: state.waiting.name, x: state.waiting.x, y: state.waiting.y }
          : null,
        drop: state.drop ? { name: state.drop.name, x: state.drop.x, y: state.drop.y } : null,
        carried: state.carried,
        sinceDrop: state.sinceDrop,
        traveled: state.traveled,
        dropDistance: DROP_DISTANCE,
        spawnGap: SPAWN_GAP,
        target,
      };
    },
  };
}
