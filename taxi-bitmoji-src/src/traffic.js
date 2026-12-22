const COLORS = ['#ef476f', '#118ab2', '#06d6a0', '#f78c6b', '#9b5de5', '#f4f1de', '#ff9f1c'];

function pick(list, index) {
  return list[index % list.length];
}

export function createTraffic(city) {
  const cars = [];
  const avenues = city.avenues;
  const streets = city.streets;
  let n = 0;

  for (let i = 1; i < avenues.length - 1; i += 1) {
    cars.push({
      x: avenues[i],
      y: streets[1] + 80 + i * 40,
      heading: i % 2 === 0 ? -Math.PI / 2 : Math.PI / 2,
      speed: 78 + (i % 3) * 10,
      axis: 'avenue',
      dir: i % 2 === 0 ? -1 : 1,
      color: pick(COLORS, n),
    });
    n += 1;
  }

  for (let i = 1; i < streets.length - 1; i += 1) {
    cars.push({
      x: avenues[2] + 60 + i * 30,
      y: streets[i],
      heading: i % 2 === 0 ? 0 : Math.PI,
      speed: 72 + (i % 3) * 12,
      axis: 'street',
      dir: i % 2 === 0 ? 1 : -1,
      color: pick(COLORS, n),
    });
    n += 1;
  }

  cars.push({
    x: 810,
    y: 860,
    heading: -Math.PI / 2,
    speed: 64,
    axis: 'alley-x',
    dir: -1,
    color: '#f4f1de',
  });
  cars.push({
    x: avenues[0],
    y: streets[streets.length - 2] - 40,
    heading: Math.PI / 2,
    speed: 70,
    axis: 'avenue',
    dir: 1,
    color: '#118ab2',
  });
  cars.push({
    x: avenues[1] + 70,
    y: streets[streets.length - 1],
    heading: 0,
    speed: 68,
    axis: 'street',
    dir: 1,
    color: '#ef476f',
  });

  return cars;
}

function nearest(list, value) {
  let best = list[0];
  let dist = Math.abs(value - best);
  for (const item of list) {
    const next = Math.abs(value - item);
    if (next < dist) {
      best = item;
      dist = next;
    }
  }
  return { value: best, dist };
}

function turnAtCrossing(car, city) {
  const avenue = nearest(city.avenues, car.x);
  const street = nearest(city.streets, car.y);
  if (avenue.dist > 10 || street.dist > 10) return;

  const seed = Math.abs(Math.round(car.x + car.y + car.speed));
  if (seed % 3 !== 0) return;

  if (car.axis === 'avenue') {
    car.axis = 'street';
    car.dir = seed % 2 === 0 ? 1 : -1;
    car.y = street.value;
    car.heading = car.dir > 0 ? 0 : Math.PI;
  } else if (car.axis === 'street') {
    car.axis = 'avenue';
    car.dir = seed % 2 === 0 ? 1 : -1;
    car.x = avenue.value;
    car.heading = car.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
  }
}

export function stepTraffic(cars, city, dt) {
  const minX = city.avenues[0];
  const maxX = city.avenues[city.avenues.length - 1];
  const minY = city.streets[0];
  const maxY = city.streets[city.streets.length - 1];

  for (const car of cars) {
    if (car.axis === 'avenue') {
      car.x = nearest(city.avenues, car.x).value;
      car.y += car.dir * car.speed * dt;
      car.heading = car.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
      if (car.y < minY || car.y > maxY) {
        car.dir *= -1;
        car.y = Math.max(minY, Math.min(maxY, car.y));
      }
    } else if (car.axis === 'street') {
      car.y = nearest(city.streets, car.y).value;
      car.x += car.dir * car.speed * dt;
      car.heading = car.dir > 0 ? 0 : Math.PI;
      if (car.x < minX || car.x > maxX) {
        car.dir *= -1;
        car.x = Math.max(minX, Math.min(maxX, car.x));
      }
    } else {
      car.x = 810;
      car.y += car.dir * car.speed * dt;
      car.heading = car.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
      if (car.y < 700 || car.y > 1220) {
        car.dir *= -1;
        car.y = Math.max(700, Math.min(1220, car.y));
      }
    }
    turnAtCrossing(car, city);
  }
}

export function bumpTraffic(taxi, cars) {
  let hit = false;
  for (const car of cars) {
    const dx = taxi.x - car.x;
    const dy = taxi.y - car.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 30 || dist === 0) continue;
    hit = true;
    const push = (30 - dist) / 30;
    taxi.x += (dx / dist) * push * 16;
    taxi.y += (dy / dist) * push * 16;
    taxi.speed *= 0.62;
    taxi.slip *= 0.4;
  }
  return hit;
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
