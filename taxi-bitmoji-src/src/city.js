export const ROAD = 40;
export const DROP_DISTANCE = 280;
export const SPAWN_GAP = 180;

const NODES = {
  wn: { x: 168, y: 210 },
  wu: { x: 142, y: 500 },
  wm: { x: 176, y: 790 },
  wl: { x: 138, y: 1110 },
  ws: { x: 164, y: 1330 },
  wd: { x: 150, y: 1540 },
  mn: { x: 430, y: 210 },
  mu: { x: 400, y: 520 },
  mm: { x: 445, y: 780 },
  ml: { x: 410, y: 1100 },
  ms: { x: 430, y: 1330 },
  md: { x: 420, y: 1540 },
  cu: { x: 710, y: 500 },
  cm: { x: 690, y: 770 },
  cl: { x: 720, y: 1090 },
  cs: { x: 700, y: 1340 },
  cd: { x: 710, y: 1510 },
  en: { x: 1040, y: 230 },
  eu: { x: 1070, y: 490 },
  em: { x: 1010, y: 810 },
  el: { x: 1050, y: 1080 },
  es: { x: 1020, y: 1330 },
  ed: { x: 1040, y: 1500 },
  xu: { x: 1380, y: 490 },
  xm: { x: 1360, y: 820 },
  xl: { x: 1390, y: 1090 },
  xd: { x: 1370, y: 1500 },
};

const LINKS = [
  ['wn', 'wu'], ['wu', 'wm'], ['wm', 'wl'], ['wl', 'ws'], ['ws', 'wd'],
  ['mn', 'mu'], ['mu', 'mm'], ['mm', 'ml'], ['ml', 'ms'], ['ms', 'md'],
  ['cu', 'cm'], ['cm', 'cl'], ['cl', 'cs'], ['cs', 'cd'],
  ['en', 'eu'], ['eu', 'em'], ['em', 'el'], ['el', 'es'], ['es', 'ed'],
  ['xu', 'xm'], ['xm', 'xl'], ['xl', 'xd'],
  ['wn', 'mn'], ['mn', 'en'],
  ['wu', 'mu'], ['mu', 'cu'], ['cu', 'eu'], ['eu', 'xu'],
  ['wm', 'mm'], ['mm', 'cm'], ['cm', 'em'], ['em', 'xm'],
  ['wl', 'ml'], ['ml', 'cl'], ['cl', 'el'], ['el', 'xl'],
  ['ws', 'ms'], ['ms', 'cs'], ['cs', 'es'],
  ['wd', 'md'], ['md', 'cd'], ['cd', 'ed'], ['ed', 'xd'],
  ['cu', 'en'],
];

export const START = { x: 150, y: 1540, heading: -Math.PI / 2 };

export const STOPS = [
  { kind: 'pickup', x: 176, y: 790, name: 'West Avenue' },
  { kind: 'drop', x: 690, y: 770, name: 'Market Square' },
  { kind: 'pickup', x: 1040, y: 230, name: 'North Gate' },
  { kind: 'drop', x: 1360, y: 820, name: 'Park Row' },
  { kind: 'pickup', x: 720, y: 1090, name: 'Harbor Street' },
  { kind: 'drop', x: 420, y: 1540, name: 'The Docks' },
];

const LABELS = [
  { x: 250, y: 1480, text: 'The Docks' },
  { x: 190, y: 700, text: 'West Avenue' },
  { x: 980, y: 250, text: 'North Gate' },
  { x: 1280, y: 780, text: 'Park Row' },
  { x: 760, y: 1040, text: 'Harbor Street' },
  { x: 640, y: 730, text: 'Market Square' },
];

function distToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy || 1;
  let t = ((px - ax) * dx + (py - ay) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  const x = ax + dx * t;
  const y = ay + dy * t;
  return { x, y, d: Math.hypot(px - x, py - y), t };
}

export function buildCity() {
  const roads = LINKS.map(([a, b], index) => ({
    id: index,
    a,
    b,
    from: NODES[a],
    to: NODES[b],
  }));
  const buildings = [
      { x: 230, y: 270, w: 110, h: 150, color: '#31466d' },
    { x: 230, y: 560, w: 90, h: 140, color: '#3b527c' },
    { x: 236, y: 860, w: 140, h: 160, color: '#2c4064' },
    { x: 220, y: 1160, w: 110, h: 90, color: '#415984' },
    { x: 500, y: 280, w: 140, h: 140, color: '#364c74' },
    { x: 520, y: 580, w: 110, h: 110, color: '#2a3d60' },
    { x: 500, y: 860, w: 120, h: 150, color: '#31466d' },
    { x: 490, y: 1160, w: 140, h: 100, color: '#3b527c' },
    { x: 500, y: 1390, w: 130, h: 70, color: '#2c4064' },
    { x: 1180, y: 250, w: 120, h: 90, color: '#415984' },
    { x: 800, y: 560, w: 130, h: 150, color: '#364c74' },
    { x: 780, y: 860, w: 150, h: 140, color: '#2a3d60' },
    { x: 800, y: 1150, w: 140, h: 110, color: '#31466d' },
    { x: 790, y: 1390, w: 150, h: 60, color: '#3b527c' },
    { x: 1140, y: 560, w: 140, h: 160, color: '#2c4064' },
    { x: 1130, y: 880, w: 150, h: 120, color: '#415984' },
    { x: 1140, y: 1160, w: 150, h: 220, color: '#364c74' },
    { x: 210, y: 1380, w: 120, h: 90, color: '#2a3d60' },
  ];
  const parks = [
    { x: 780, y: 540, w: 150, h: 140 },
    { x: 500, y: 1400, w: 140, h: 70 },
  ];
  return {
    nodes: NODES,
    roads,
    buildings,
    parks,
    labels: LABELS,
    bounds: { minX: 40, minY: 40, maxX: 1500, maxY: 1640 },
  };
}

export function nearestRoad(x, y, city) {
  let best = { x, y, d: Infinity };
  for (const road of city.roads) {
    const hit = distToSegment(x, y, road.from.x, road.from.y, road.to.x, road.to.y);
    if (hit.d < best.d) best = hit;
  }
  return best;
}

export function onRoad(x, y, city) {
  return nearestRoad(x, y, city).d <= ROAD;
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

export function roadLength(road) {
  return Math.hypot(road.to.x - road.from.x, road.to.y - road.from.y);
}

export function pointOnRoad(road, dist, dir, lane = 14) {
  const length = roadLength(road) || 1;
  const t = Math.max(0, Math.min(1, dist / length));
  const x = road.from.x + (road.to.x - road.from.x) * t;
  const y = road.from.y + (road.to.y - road.from.y) * t;
  const heading = Math.atan2((road.to.y - road.from.y) * dir, (road.to.x - road.from.x) * dir);
  return {
    x: x + Math.cos(heading + Math.PI / 2) * lane,
    y: y + Math.sin(heading + Math.PI / 2) * lane,
    heading,
  };
}
