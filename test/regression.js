// Regression tests for app behavior. Requires the dev server running:
//   npm run serve   # in one shell
//   npm test        # in another
import { chromium } from 'playwright';

let pass = 0, fail = 0;
const log = (ok, name, detail = '') => {
  (ok ? pass++ : fail++);
  console.log(`${ok ? '  ✓' : '  ✗'} ${name}${detail ? ' — ' + detail : ''}`);
};
const eq = (actual, expected, name) =>
  log(JSON.stringify(actual) === JSON.stringify(expected), name,
    JSON.stringify(actual) === JSON.stringify(expected) ? '' : `expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
const approx = (actual, expected, tolerance, name) =>
  log(Math.abs(actual - expected) <= tolerance, name,
    `expected ~${expected}±${tolerance}, got ${actual}`);

async function waitReady(page) {
  await page.waitForFunction(() => document.getElementById('loading')?.style.display === 'none', { timeout: 10000 });
  await page.waitForTimeout(300);  // borders settle
}

async function waitAnimDone(page) {
  // Headless Chromium aggressively throttles rAF when nothing is happening
  // visually. Allow generous timeout.
  await page.waitForFunction(() => anim.easingTarget === null && Math.abs(anim.velocity) < 0.001, { timeout: 30000 });
}

async function getCount(page) {
  return await page.evaluate(() => parseInt(document.getElementById('count').textContent, 10));
}

async function getL(page) {
  return await page.evaluate(() => anim.L);
}

async function setL(page, L) {
  await page.evaluate((v) => { anim.setLImmediate(v); }, L);
}

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 375, height: 667 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  await page.goto('http://localhost:8765/');
  await waitReady(page);

  console.log('\n# Initial state');
  eq(await getCount(page), 104, 'count at L=0 is 104');
  eq(await page.evaluate(() => parseInt(document.getElementById('total').textContent, 10)), 258, 'total is 258');
  eq(await page.evaluate(() => document.getElementById('lonInput').value), '000.000000°', 'lon input shows 000.000000°');
  eq(await getL(page), 0, 'anim.L is 0');

  console.log('\n# Coverage logic');
  const setLAndCount = async (L) => { await setL(page, L); return getCount(page); };
  // Brute-force the coverage curve at a few sample points
  eq(await setLAndCount(0), 104, 'L=0 → 104');
  eq(await setLAndCount(2.3372), 96, 'L=Paris → 96');         // Paris-as-prime
  eq(await setLAndCount(-1.316), 109, 'L=best → 109');
  eq(await setLAndCount(3.976), 85, 'L=worst → 85');
  // Symmetry: 15° offset should give same count (mod-15 invariance)
  eq(await setLAndCount(-1.316 + 15), 109, 'L=best+15 → 109 (mod-15 invariance)');
  eq(await setLAndCount(-1.316 - 30), 109, 'L=best-30 → 109');

  console.log('\n# Antarctica + Canada: large polygons must always be DARK');
  // Re-fetch polygon colors at multiple L values for these big polygons
  const bigPolyTest = await page.evaluate(() => {
    const ant = coverage.polygons.find(p => p.country === 'Antarctica' && p.b - p.a > 100);
    const can = coverage.polygons.find(p => p.country === 'Canada' && p.b - p.a > 80);
    const colorAt = (poly, L) => {
      anim.setLImmediate(L);
      const off = poly._pid * 4;
      return [fill.colorPixels[off], fill.colorPixels[off+1], fill.colorPixels[off+2]];
    };
    const DARK = [26, 122, 26];
    const out = {};
    for (const L of [0, 7.5, 14.99, 15, -180, 179, 100]) {
      out[`Antarctica_L${L}`] = JSON.stringify(colorAt(ant, L)) === JSON.stringify(DARK);
      out[`Canada_L${L}`] = JSON.stringify(colorAt(can, L)) === JSON.stringify(DARK);
    }
    return out;
  });
  for (const [name, ok] of Object.entries(bigPolyTest)) log(ok, name);

  console.log('\n# Buttons (verify easing target, not animation completion)');
  const clickCheck = async (selector, expectedMod15) => {
    await page.evaluate(() => { anim.setLImmediate(50); anim.cancel(); });
    await page.click(selector);
    const t = await page.evaluate(() => anim.easingTarget);
    if (t === null) return false;
    const m = ((t - expectedMod15) % 15 + 15) % 15;
    return Math.min(m, 15 - m) < 0.01;
  };
  log(await clickCheck('button.preset-btn[data-preset="0"]', 0), 'Today\'s 0° button schedules L=0');
  log(await clickCheck('button.preset-btn[data-preset="-1.25"]', -1.25), 'Most covered button schedules L≡-1.25 mod 15');
  log(await clickCheck('button.preset-btn[data-preset="3.976"]', 3.976), 'Fewest covered button schedules L≡3.976 mod 15');

  console.log('\n# Dropdown (1884 candidate)');
  await page.evaluate(() => { anim.setLImmediate(0); anim.cancel(); });
  await page.selectOption('#historical', '2.3372');
  approx(await page.evaluate(() => anim.easingTarget), 2.3372, 0.01, 'Paris dropdown sets anim.easingTarget');

  console.log('\n# Lon input');
  await page.evaluate(() => {
    anim.setLImmediate(0); anim.cancel();
    const inp = document.getElementById('lonInput');
    inp.value = '+45.000000°';
    inp.dispatchEvent(new Event('change'));
  });
  approx(await page.evaluate(() => anim.easingTarget), 45, 0.01, 'lon input "45" sets anim.easingTarget');

  console.log('\n# Layout (portrait 375x667)');
  const layoutP = await page.evaluate(() => {
    const m = document.getElementById('map').getBoundingClientRect();
    const c = document.getElementById('map-clip').getBoundingClientRect();
    const b = document.getElementById('borders').getBoundingClientRect();
    return { mapW: m.width, mapH: m.height, clipW: c.width, clipH: c.height, bordersW: b.width };
  });
  eq(layoutP.mapW, layoutP.clipW, 'map and clip same width');
  eq(layoutP.bordersW, layoutP.clipW * 2, 'borders is 2× clip width');

  console.log('\n# Layout (landscape 667x375)');
  await ctx.close();
  const ctxL = await browser.newContext({ viewport: { width: 667, height: 375 }, deviceScaleFactor: 1 });
  const pageL = await ctxL.newPage();
  await pageL.goto('http://localhost:8765/');
  await waitReady(pageL);
  const layoutL = await pageL.evaluate(() => {
    const c = document.getElementById('map-clip').getBoundingClientRect();
    return { vpW: window.innerWidth, clipW: c.width, leftMargin: c.left, rightMargin: window.innerWidth - c.right };
  });
  log(layoutL.clipW < layoutL.vpW, 'landscape: clip narrower than viewport');
  approx(layoutL.leftMargin, layoutL.rightMargin, 1, 'landscape: clip horizontally centered');
  await ctxL.close();

  await browser.close();

  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail > 0 ? 1 : 0);
})();
// (resize tests appended below — verify hot resize without reload)
