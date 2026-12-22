import { chromium } from 'playwright';

const url = process.env.TAXI_URL || 'http://127.0.0.1:4173/taxi-bitmoji-src/';

function fail(message) {
  throw new Error(message);
}

async function snapshot(page) {
  return page.evaluate(() => window.__taxi.snapshot());
}

async function hold(page, selector, down) {
  const box = await page.locator(selector).boundingBox();
  if (!box) fail(`missing ${selector}`);
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  if (down) await page.mouse.down();
  else await page.mouse.up();
}

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome',
  args: ['--no-sandbox'],
});
const page = await browser.newPage({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
});

await page.goto(url, { waitUntil: 'networkidle' });
await page.waitForFunction(() => window.__taxi);
if (await page.locator('#left, #go, #right').count()) fail('old lane buttons are still on the page');
if ((await page.locator('#wheel').count()) !== 1) fail('steering wheel missing');
if ((await page.locator('#gas').count()) !== 1 || (await page.locator('#brake').count()) !== 1) {
  fail('pedals missing');
}
if ((await page.locator('#gas').innerText()).trim() || (await page.locator('#brake').innerText()).trim()) {
  fail('pedals still show text labels');
}

await page.locator('#start').click();
if (!(await page.locator('#wheel').isVisible())) fail('steering wheel stayed hidden');
let snap = await snapshot(page);
if (snap.screen !== 'playing') fail('shift did not start');
if (snap.time > 40.05 || snap.time < 39.2) fail(`start clock was ${snap.time}`);
if (!(snap.traffic >= 8)) fail(`traffic missing, count ${snap.traffic}`);
if (!(snap.roads >= 30)) fail(`city is missing streets, roads ${snap.roads}`);
const start = { x: snap.x, y: snap.y, heading: snap.heading };

await hold(page, '#gas', true);
await page.waitForTimeout(450);
snap = await snapshot(page);
if (!(snap.speed > 70)) fail(`car is not faster, speed ${snap.speed}`);
if (Math.hypot(snap.x - start.x, snap.y - start.y) < 8) fail('car did not move');
await hold(page, '#gas', false);
const coast = await snapshot(page);
await hold(page, '#brake', true);
await page.waitForTimeout(350);
snap = await snapshot(page);
await hold(page, '#brake', false);
if (!(Math.abs(snap.speed) < Math.abs(coast.speed))) fail('brake did not slow the car');

const wheel = await page.locator('#wheel').boundingBox();
await page.mouse.move(wheel.x + wheel.width / 2, wheel.y + wheel.height / 2);
await page.mouse.down();
await page.mouse.move(wheel.x + wheel.width * 0.58, wheel.y + wheel.height * 0.28);
await page.waitForTimeout(80);
snap = await snapshot(page);
const gentle = snap.steer;
await page.mouse.move(wheel.x + wheel.width * 0.85, wheel.y + wheel.height * 0.35);
await page.waitForTimeout(80);
snap = await snapshot(page);
const steered = snap.steer;
await page.mouse.up();
await page.waitForTimeout(80);
const released = await snapshot(page);
if (!(gentle > 0.04 && gentle < 0.28)) fail(`small wheel drag was not gentle, steer ${gentle}`);
if (!(steered > gentle + 0.08)) fail(`fuller wheel drag did not steer more, gentle ${gentle} full ${steered}`);
if (!(steered > 0.22)) fail(`wheel did not steer right, steer ${steered}`);
if (Math.abs(released.steer) > 0.05) fail('wheel did not return to center');

await hold(page, '#gas', true);
await page.waitForTimeout(550);
await page.evaluate(() => window.__taxi.setSteer(1));
await page.waitForTimeout(280);
snap = await snapshot(page);
const drifted = Math.abs(snap.slip);
await page.evaluate(() => window.__taxi.setSteer(0));
await hold(page, '#gas', false);
if (!(drifted > 8)) fail(`hard turn did not drift, slip ${snap.slip} speed ${snap.speed}`);
if (!(snap.skids > 4)) fail(`drift left no skid marks, skids ${snap.skids}`);

const trafficBefore = (await snapshot(page)).trafficCars.map((car) => ({ ...car }));
await page.waitForTimeout(1600);
snap = await snapshot(page);
let movedCars = 0;
let jumpedCars = 0;
for (let i = 0; i < snap.trafficCars.length; i += 1) {
  const before = trafficBefore[i];
  const after = snap.trafficCars[i];
  const moved = Math.hypot(after.x - before.x, after.y - before.y);
  if (moved > 12) movedCars += 1;
  if (moved > 220) jumpedCars += 1;
}
if (movedCars < 6) fail(`other cars barely moved, moving ${movedCars}`);
if (jumpedCars) fail(`other cars jumped across the map, jumps ${jumpedCars}`);

await hold(page, '#gas', true);
const pickupDeadline = Date.now() + 12000;
while (Date.now() < pickupDeadline) {
  snap = await snapshot(page);
  if (snap.passenger) break;
  if (snap.waiting) {
    const aim = Math.atan2(snap.waiting.y - snap.y, snap.waiting.x - snap.x);
    let delta = aim - snap.heading;
    while (delta > Math.PI) delta -= Math.PI * 2;
    while (delta < -Math.PI) delta += Math.PI * 2;
    await page.evaluate((value) => window.__taxi.setSteer(value), Math.max(-1, Math.min(1, delta * 2)));
  }
  await page.waitForTimeout(40);
}
if (!snap.passenger) fail('pickup never happened');
if (snap.score !== 1) fail(`score was ${snap.score}`);
if (snap.time < 40) fail(`pickup did not add time, clock ${snap.time}`);
if (snap.carried >= snap.dropDistance) fail('drop distance already satisfied at pickup');
if (!snap.drop) fail('drop-off place missing');

const early = { ...snap };
await page.waitForTimeout(200);
snap = await snapshot(page);
if (!snap.passenger) fail('passenger dropped before the required distance');
if (snap.carried <= early.carried) fail('distance did not grow after pickup');

const dropDeadline = Date.now() + 20000;
while (Date.now() < dropDeadline) {
  snap = await snapshot(page);
  if (!snap.passenger) break;
  if (snap.drop) {
    const aim = Math.atan2(snap.drop.y - snap.y, snap.drop.x - snap.x);
    let delta = aim - snap.heading;
    while (delta > Math.PI) delta -= Math.PI * 2;
    while (delta < -Math.PI) delta += Math.PI * 2;
    await page.evaluate((value) => window.__taxi.setSteer(value), Math.max(-1, Math.min(1, delta * 2.2)));
  }
  await page.waitForTimeout(40);
}
if (snap.passenger) fail('drop-off never happened');
if (snap.waiting) fail('next pickup appeared before the drive gap');
if (snap.sinceDrop >= snap.spawnGap) fail('spawn gap already finished at drop');

const nextDeadline = Date.now() + 15000;
while (Date.now() < nextDeadline) {
  snap = await snapshot(page);
  if (snap.waiting) break;
  await page.waitForTimeout(40);
}
if (!snap.waiting) fail('next pickup never appeared');
await hold(page, '#gas', false);

await page.screenshot({ path: 'verify-city.png' });
await browser.close();
console.log(JSON.stringify({ ok: true, score: snap.score, place: snap.waiting.place }, null, 2));
