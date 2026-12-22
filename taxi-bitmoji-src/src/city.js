export const ROAD = 48;
export const DROP_DISTANCE = 280;
export const SPAWN_GAP = 180;

const AVENUES = [180, 540, 900, 1260];
const STREETS = [220, 580, 940, 1300];

export const START = { x: 180, y: 1300, heading: -Math.PI / 2 };

export const STOPS = [
  { kind: 'pickup', x: 180, y: 940, name: 'West Avenue' },
  { kind: 'drop', x: 540, y: 580, name: 'Market Square' },
  { kind: 'pickup', x: 900, y: 220, name: 'North Gate' },
  { kind: 'drop', x: 1260, y: 580, name: 'Park Row' },
  { kind: 'pickup', x: 900, y: 940, name: 'Harbor Street' },
  { kind: 'drop', x: 540, y: 1300, name: 'The Docks' },
];

const LABELS = [
  { x: 360, y: 1280, text: 'Harbor Street' },
  { x: 200, y: 760, text: 'West Avenue' },
  { x: 720, y: 200, text: 'North Gate' },
  { x: 1080, y: 560, text: 'Park Row' },
];

function block(x, y, w, h, color) {
  return { x, y, w, h, color };
}

export function buildCity() {
  const buildings = [];
  const colors = ['#31466d', '#3b527c', '#2c4064', '#415984', '#364c74'];
  let color = 0;
  for (let ix = 0; ix < AVENUES.length - 1; ix += 1) {
    for (let iy = 0; iy < STREETS.length - 1; iy += 1) {
      const left = AVENUES[ix] + ROAD + 16;
      const right = AVENUES[ix + 1] - ROAD - 16;
      const top = STREETS[iy] + ROAD + 16;
      const bottom = STREETS[iy + 1] - ROAD - 16;
      const width = right - left;
      const height = bottom - top;
      if (width < 40 || height < 40) continue;
      buildings.push(
        block(left, top, width * 0.46, height * 0.46, colors[color % colors.length]),
      );
      buildings.push(
        block(
          left + width * 0.54,
          top + height * 0.5,
          width * 0.46,
          height * 0.46,
          colors[(color + 2) % colors.length],
        ),
      );
      color += 1;
    }
  }
  return {
    avenues: AVENUES,
    streets: STREETS,
    buildings,
    labels: LABELS,
    bounds: { minX: 40, minY: 40, maxX: 1400, maxY: 1480 },
  };
}

export function onRoad(x, y) {
  const onAvenue = AVENUES.some((center) => Math.abs(x - center) <= ROAD);
  const onStreet = STREETS.some((center) => Math.abs(y - center) <= ROAD);
  return onAvenue || onStreet;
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
