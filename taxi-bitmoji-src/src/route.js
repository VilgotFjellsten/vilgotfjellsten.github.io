const STRAIGHT = 420;
const RADIUS = 150;
const CORNER_STEPS = 10;

function pushLine(points, x0, y0, x1, y1, steps) {
  for (let i = 0; i < steps; i += 1) {
    const t = i / steps;
    points.push({ x: x0 + (x1 - x0) * t, y: y0 + (y1 - y0) * t });
  }
}

function pushArc(points, cx, cy, start, end, steps) {
  for (let i = 0; i < steps; i += 1) {
    const t = i / steps;
    const a = start + (end - start) * t;
    points.push({ x: cx + Math.cos(a) * RADIUS, y: cy + Math.sin(a) * RADIUS });
  }
}

export function buildRoute() {
  const left = 180;
  const right = left + STRAIGHT;
  const top = 180;
  const bottom = top + STRAIGHT + 220;
  const points = [];

  pushLine(points, left + RADIUS, top, right - RADIUS, top, 16);
  pushArc(points, right - RADIUS, top + RADIUS, -Math.PI / 2, 0, CORNER_STEPS);
  pushLine(points, right, top + RADIUS, right, bottom - RADIUS, 22);
  pushArc(points, right - RADIUS, bottom - RADIUS, 0, Math.PI / 2, CORNER_STEPS);
  pushLine(points, right - RADIUS, bottom, left + RADIUS, bottom, 16);
  pushArc(points, left + RADIUS, bottom - RADIUS, Math.PI / 2, Math.PI, CORNER_STEPS);
  pushLine(points, left, bottom - RADIUS, left, top + RADIUS, 22);
  pushArc(points, left + RADIUS, top + RADIUS, Math.PI, Math.PI * 1.5, CORNER_STEPS);

  const samples = [];
  let length = 0;
  for (let i = 0; i < points.length; i += 1) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const seg = Math.hypot(dx, dy) || 1;
    samples.push({
      x: a.x,
      y: a.y,
      dx: dx / seg,
      dy: dy / seg,
      start: length,
      length: seg,
    });
    length += seg;
  }

  return { samples, length, points };
}

export function poseAt(route, distance, lane = 0) {
  const wrapped = ((distance % route.length) + route.length) % route.length;
  let sample = route.samples[route.samples.length - 1];
  for (const item of route.samples) {
    if (wrapped >= item.start && wrapped < item.start + item.length) {
      sample = item;
      break;
    }
  }
  const t = (wrapped - sample.start) / sample.length;
  const nx = -sample.dy;
  const ny = sample.dx;
  const laneWidth = 18;
  return {
    x: sample.x + sample.dx * sample.length * t + nx * lane * laneWidth,
    y: sample.y + sample.dy * sample.length * t + ny * lane * laneWidth,
    angle: Math.atan2(sample.dy, sample.dx),
    nx,
    ny,
  };
}

export function wrapDelta(route, from, to) {
  let delta = to - from;
  while (delta < 0) delta += route.length;
  while (delta >= route.length) delta -= route.length;
  return delta;
}
