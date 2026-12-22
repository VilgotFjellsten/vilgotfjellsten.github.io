import { chromium } from 'playwright';

const url = process.env.TAXI_URL || 'http://127.0.0.1:4173/';

function fail(message) {
  throw new Error(message);
}

async function snapshot(page) {
  return page.evaluate(() => window.__taxi.snapshot());
}

async function holdGo(page, down) {
  const go = page.locator('#go');
  if (down) await go.dispatchEvent('pointerdown');
  else await go.dispatchEvent('pointerup');
}

async function steerToward(page, lane) {
  const snap = await snapshot(page);
  if (lane < 0 && snap.targetLane > -1) {
    await page.locator('#left').dispatchEvent('pointerdown');
    await page.locator('#left').dispatchEvent('pointerup');
  } else if (lane > 0 && snap.targetLane < 1) {
    await page.locator('#right').dispatchEvent('pointerdown');
    await page.locator('#right').dispatchEvent('pointerup');
  }
}

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome',
  args: ['--no-sandbox'],
});
const page = await browser.newPage({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
});

const requests = [];
page.on('request', (request) => requests.push(request.url()));

await page.goto(url, { waitUntil: 'networkidle' });
await page.waitForFunction(() => window.__taxi);

const overlay = await page.locator('#overlay').isVisible();
if (!overlay) fail('title overlay missing');

await page.locator('#start').click();
let snap = await snapshot(page);
if (snap.screen !== 'playing') fail('shift did not start');
if (snap.time > 40.05 || snap.time < 39.4) fail(`start clock was ${snap.time}, expected about 40`);
if (!snap.waiting) fail('first pickup missing');

const timeAfterStart = snap.time;
await page.waitForTimeout(600);
snap = await snapshot(page);
if (!(snap.time < timeAfterStart - 0.4)) fail('clock did not tick down');

await steerToward(page, snap.waiting.lane);
await holdGo(page, true);

const pickupDeadline = Date.now() + 8000;
while (Date.now() < pickupDeadline) {
  snap = await snapshot(page);
  if (snap.passenger) break;
  if (snap.waiting) await steerToward(page, snap.waiting.lane);
  await page.waitForTimeout(50);
}
if (!snap.passenger) fail('pickup never happened');
if (snap.score !== 1) fail(`score after pickup was ${snap.score}`);
if (snap.time < 40) fail(`pickup did not add time; clock is ${snap.time}`);
if (snap.carried >= snap.dropDistance) fail('drop distance already satisfied at pickup');

const carriedAtPickup = snap.carried;
await page.waitForTimeout(250);
snap = await snapshot(page);
if (!snap.passenger) fail('passenger dropped before the required distance');
if (snap.carried <= carriedAtPickup) fail('taxi did not keep driving after pickup');

const dropDeadline = Date.now() + 8000;
while (Date.now() < dropDeadline) {
  snap = await snapshot(page);
  if (!snap.passenger) break;
  await page.waitForTimeout(50);
}
if (snap.passenger) fail('drop-off never happened');
if (snap.waiting) fail('next pickup appeared before the post-drop distance');
if (snap.sinceDrop >= snap.spawnGap) fail('spawn gap already finished at drop');

const nextDeadline = Date.now() + 8000;
while (Date.now() < nextDeadline) {
  snap = await snapshot(page);
  if (snap.waiting) break;
  await page.waitForTimeout(50);
}
if (!snap.waiting) fail('next pickup never appeared after the drive gap');

await holdGo(page, false);
await page.screenshot({ path: 'verify-after-loop.png' });
const loopScore = snap.score;

const idle = await browser.newPage({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
});
await idle.goto(url, { waitUntil: 'networkidle' });
await idle.waitForFunction(() => window.__taxi);
await idle.locator('#start').click();
const idleStart = await snapshot(idle);
if (idleStart.time > 40.05 || idleStart.time < 39.4) {
  fail(`idle start clock was ${idleStart.time}`);
}

const overDeadline = Date.now() + 45000;
while (Date.now() < overDeadline) {
  snap = await snapshot(idle);
  if (snap.screen === 'gameover') break;
  await idle.waitForTimeout(200);
}
if (snap.screen !== 'gameover') fail('game over never happened');
if (snap.time !== 0) fail(`game over clock was ${snap.time}`);
if (snap.score !== 0) fail('idle game over should have zero rides');
await idle.screenshot({ path: 'verify-gameover.png' });

const remote = requests.filter(
  (item) => !item.startsWith(url) && !item.startsWith('data:') && !item.startsWith('blob:'),
);
if (remote.length) fail(`runtime made network requests: ${remote.join(', ')}`);

await browser.close();
console.log(
  JSON.stringify(
    {
      ok: true,
      score: loopScore,
      mode: await Promise.resolve('checked'),
    },
    null,
    2,
  ),
);
