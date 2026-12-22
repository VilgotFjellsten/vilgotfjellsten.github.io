export const ROAD = 44;
export const DROP_DISTANCE = 280;
export const SPAWN_GAP = 180;

const AVENUES = [160, 420, 680, 940, 1200, 1460];
const STREETS = [180, 440, 700, 960, 1220, 1480];
const ALLEYS = [
  { axis: 'x', value: 810, from: 700, to: 1220 },
  { axis: 'y', value: 1090, from: 420, to: 940 },
  { axis: 'x', value: 290, from: 180, to: 700 },
];

export const START = { x: 160, y: 1480, heading: -Math.PI / 2 };

export const STOPS = [
  { kind: 'pickup', x: 160, y: 960, name: 'West Avenue' },
  { kind: 'drop', x: 680, y: 700, name: 'Market Square' },
  { kind: 'pickup', x: 1200, y: 180, name: 'North Gate' },
  { kind: 'drop', x: 1460, y: 700, name: 'Park Row' },
  { kind: 'pickup', x: 940, y: 1220, name: 'Harbor Street' },
  { kind: 'drop', x: 420, y: 1480, name: 'The Docks' },
];

const LABELS = [
  { x: 300, y: 1440, text: 'The Docks' },
  { x: 180, y: 820, text: 'West Avenue' },
  { x: 1080, y: 200, text: 'North Gate' },
  { x: 1320, y: 680, text: 'Park Row' },
  { x: 860, y: 1180, text: 'Harbor Street' },
  { x: 700, y: 660, text: 'Market Square' },
];

function block(x, y, w, h, color) {
  return { x, y, w, h, color };
}

function inAlleyGap(ix, iy) {
  return (ix === 1 && iy === 2) || (ix === 3 && iy === 1);
}

export function buildCity() {
  const buildings = [];
  const parks = [];
  const colors = ['#31466d', '#3b527c', '#2c4064', '#415984', '#364c74', '#2a3d60'];
  let color = 0;
  for (let ix = 0; ix < AVENUES.length - 1; ix += 1) {
    for (let iy = 0; iy < STREETS.length - 1; iy += 1) {
      const left = AVENUES[ix] + ROAD + 14;
      const right = AVENUES[ix + 1] - ROAD - 14;
      const top = STREETS[iy] + ROAD + 14;
      const bottom = STREETS[iy + 1] - ROAD - 14;
      const width = right - left;
      const height = bottom - top;
      if (width < 36 || height < 36) continue;
      if (inAlleyGap(ix, iy)) {
        parks.push({ x: left, y: top, w: width, h: height });
        continue;
      }
      const split = (ix + iy) % 2 === 0;
      if (split) {
        buildings.push(block(left, top, width * 0.48, height * 0.44, colors[color % colors.length]));
        buildings.push(
          block(left + width * 0.52, top, width * 0.48, height * 0.4, colors[(color + 1) % colors.length]),
        );
        buildings.push(
          block(left, top + height * 0.52, width * 0.42, height * 0.48, colors[(color + 2) % colors.length]),
        );
        buildings.push(
          block(
            left + width * 0.5,
            top + height * 0.5,
            width * 0.5,
            height * 0.5,
            colors[(color + 3) % colors.length],
          ),
        );
      } else {
        buildings.push(block(left, top, width * 0.58, height * 0.52, colors[color % colors.length]));
        buildings.push(
          block(
            left + width * 0.38,
            top + height * 0.46,
            width * 0.62,
            height * 0.54,
            colors[(color + 2) % colors.length],
          ),
        );
      }
      color += 1;
    }
  }
  return {
    avenues: AVENUES,
    streets: STREETS,
    alleys: ALLEYS,
    buildings,
    parks,
    labels: LABELS,
    bounds: { minX: 40, minY: 40, maxX: 1580, maxY: 1600 },
  };
}

function onAlley(x, y) {
  return ALLEYS.some((alley) => {
    if (alley.axis === 'x') {
      return Math.abs(x - alley.value) <= ROAD * 0.72 && y >= alley.from && y <= alley.to;
    }
    return Math.abs(y - alley.value) <= ROAD * 0.72 && x >= alley.from && x <= alley.to;
  });
}

export function onRoad(x, y) {
  const onAvenue = AVENUES.some((center) => Math.abs(x - center) <= ROAD);
  const onStreet = STREETS.some((center) => Math.abs(y - center) <= ROAD);
  return onAvenue || onStreet || onAlley(x, y);
}

export function nearestRoad(x, y) {
  let best = { x, y, d: Infinity };
  const minY = STREETS[0];
  const maxY = STREETS[STREETS.length - 1];
  const minX = AVENUES[0];
  const maxX = AVENUES[AVENUES.length - 1];
  for (const avenue of AVENUES) {
    const py = Math.max(minY, Math.min(maxY, y));
    const d = Math.hypot(x - avenue, y - py);
    if (d < best.d) best = { x: avenue, y: py, d };
  }
  for (const street of STREETS) {
    const px = Math.max(minX, Math.min(maxX, x));
    const d = Math.hypot(x - px, y - street);
    if (d < best.d) best = { x: px, y: street, d };
  }
  for (const alley of ALLEYS) {
    if (alley.axis === 'x') {
      const py = Math.max(alley.from, Math.min(alley.to, y));
      const d = Math.hypot(x - alley.value, y - py);
      if (d < best.d) best = { x: alley.value, y: py, d };
    } else {
      const px = Math.max(alley.from, Math.min(alley.to, x));
      const d = Math.hypot(x - px, y - alley.value);
      if (d < best.d) best = { x: px, y: alley.value, d };
    }
  }
  return best;
}

export function pushOutOfBuildings(x, y, buildings) {
  let nextX = x;
  let nextY = y;
  let hit = false;
  for (const building of buildings) {
    const pad = 12;
    if (
      nextX < building.x - pad ||
      nextX > building.x + building.w + pad ||
      nextY < building.y - pad ||
      nextY > building.y + building.h + pad
    ) {
      continue;
    }
    hit = true;
    const left = nextX - (building.x - pad);
    const right = building.x + building.w + pad - nextX;
    const top = nextY - (building.y - pad);
    const bottom = building.y + building.h + pad - nextY;
    const smallest = Math.min(left, right, top, bottom);
    if (smallest === left) nextX = building.x - pad;
    else if (smallest === right) nextX = building.x + building.w + pad;
    else if (smallest === top) nextY = building.y - pad;
    else nextY = building.y + building.h + pad;
  }
  return { x: nextX, y: nextY, hit };
}

export function roadLines() {
  return { avenues: AVENUES, streets: STREETS, alleys: ALLEYS };
}
