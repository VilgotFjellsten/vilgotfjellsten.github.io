import { onRoad, pointOnRoad, roadLength } from './city.js';

const COLORS = ['#ef476f', '#118ab2', '#06d6a0', '#f78c6b', '#9b5de5', '#f4f1de', '#ff9f1c'];

function neighbors(city, nodeId, avoidRoad) {
  return city.roads.filter((road) => (road.a === nodeId || road.b === nodeId) && road.id !== avoidRoad);
}

function place(car, city, snap = false) {
  const road = city.roads[car.roadId];
  const pose = pointOnRoad(road, car.dist, car.dir);
  if (snap || car.x === 0 && car.y === 0) {
    car.x = pose.x;
    car.y = pose.y;
    car.heading = pose.heading;
    return;
  }
  const follow = Math.hypot(pose.x - car.x, pose.y - car.y) > 18 ? 0.28 : 0.7;
  car.x += (pose.x - car.x) * follow;
  car.y += (pose.y - car.y) * follow;
  let delta = pose.heading - car.heading;
  while (delta > Math.PI) delta -= Math.PI * 2;
  while (delta < -Math.PI) delta += Math.PI * 2;
  car.heading += delta * 0.45;
}

function chooseNext(car, city) {
  const road = city.roads[car.roadId];
  const nodeId = car.dir > 0 ? road.b : road.a;
  const options = neighbors(city, nodeId, car.roadId);
  const forward = options.filter((item) => item.id !== car.roadId);
  const choices = forward.length ? forward : options.length ? options : [road];
  const next = choices[Math.floor(Math.random() * choices.length)];
  car.roadId = next.id;
  if (next.a === nodeId) {
    car.dir = 1;
    car.dist = 0;
  } else {
    car.dir = -1;
    car.dist = roadLength(next);
  }
}

function roadBetween(city, a, b) {
  const road = city.roads.find((item) => (item.a === a && item.b === b) || (item.a === b && item.b === a));
  if (!road) throw new Error(`missing road ${a}-${b}`);
  return road;
}

export function createTraffic(city) {
  const starts = [
    { a: 'mu', b: 'mm', dist: 80, dir: 1, speed: 78 },
    { a: 'cl', b: 'cs', dist: 40, dir: -1, speed: 74 },
    { a: 'es', b: 'ed', dist: 90, dir: 1, speed: 70 },
    { a: 'wu', b: 'mu', dist: 60, dir: 1, speed: 76 },
    { a: 'mm', b: 'cm', dist: 80, dir: 1, speed: 72 },
    { a: 'wl', b: 'ml', dist: 70, dir: 1, speed: 68 },
    { a: 'el', b: 'xl', dist: 40, dir: -1, speed: 74 },
    { a: 'cs', b: 'es', dist: 80, dir: 1, speed: 66 },
    { a: 'eu', b: 'em', dist: 30, dir: 1, speed: 70 },
  ];
  return starts.map((start, index) => {
    const road = roadBetween(city, start.a, start.b);
    const dir = road.a === start.a ? start.dir : -start.dir;
    const length = roadLength(road);
    const along = road.a === start.a ? start.dist : length - start.dist;
    const car = {
      roadId: road.id,
      dist: Math.max(8, Math.min(length - 8, along)),
      dir,
      speed: start.speed,
      cruise: start.speed,
      color: COLORS[index % COLORS.length],
      x: 0,
      y: 0,
      heading: 0,
      wait: 0,
    };
    place(car, city, true);
    return car;
  });
}

function blockedAhead(car, cars, taxi) {
  for (const other of cars) {
    if (other === car) continue;
    const dx = other.x - car.x;
    const dy = other.y - car.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 54 || dist < 1) continue;
    const ahead = dx * Math.cos(car.heading) + dy * Math.sin(car.heading);
    if (ahead > 8) return true;
  }
  const dx = taxi.x - car.x;
  const dy = taxi.y - car.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 50 && dist > 1) {
    const ahead = dx * Math.cos(car.heading) + dy * Math.sin(car.heading);
    if (ahead > 6) return true;
  }
  return false;
}

export function stepTraffic(cars, city, taxi, dt) {
  for (const car of cars) {
    if (blockedAhead(car, cars, taxi)) {
      car.speed = Math.max(0, car.speed - 180 * dt);
    } else {
      car.speed = Math.min(car.cruise, car.speed + 90 * dt);
    }
    const road = city.roads[car.roadId];
    const length = roadLength(road);
    car.dist += car.dir * car.speed * dt;
    if (car.dist > length || car.dist < 0) chooseNext(car, city);
    place(car, city);
  }
}

export function bumpTraffic(taxi, cars) {
  let hit = false;
  for (const car of cars) {
    const dx = taxi.x - car.x;
    const dy = taxi.y - car.y;
    const dist = Math.hypot(dx, dy);
    if (dist >= 28) {
      car.touching = false;
      continue;
    }
    hit = true;
    const nx = dist === 0 ? 1 : dx / dist;
    const ny = dist === 0 ? 0 : dy / dist;
    const push = 28 - dist;
    taxi.x += nx * push * 0.55;
    taxi.y += ny * push * 0.55;
    car.x -= nx * push * 0.45;
    car.y -= ny * push * 0.45;
    if (!car.touching) {
      taxi.speed *= 0.82;
      car.speed *= 0.4;
      taxi.slip *= 0.6;
    }
    car.touching = true;
  }
  return hit;
}

export function trafficOnRoads(cars, city) {
  return cars.every((car) => onRoad(car.x, car.y, city));
}

export function drawTraffic(ctx, cars) {
  for (const car of cars) {
    ctx.save();
    ctx.translate(car.x, car.y);
    ctx.rotate(car.heading);
    ctx.fillStyle = '#1b1b1b';
    ctx.fillRect(-13, -8, 28, 16);
    ctx.fillStyle = car.color;
    ctx.fillRect(-11, -6, 24, 12);
    ctx.fillStyle = '#d9e4f5';
    ctx.fillRect(-2, -4, 8, 8);
    ctx.restore();
  }
}
