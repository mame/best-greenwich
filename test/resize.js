import { chromium } from 'playwright';
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 375, height: 667 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  let reloads = 0;
  page.on('framenavigated', () => reloads++);
  await page.goto('http://localhost:8765/');
  await page.waitForFunction(() => document.getElementById('loading')?.style.display === 'none', { timeout: 10000 });
  await page.waitForTimeout(500);
  reloads = 0;  // reset after initial load

  // Capture initial layout
  const before = await page.evaluate(() => ({ W: layout.mapW, H: layout.mapH, SCALE: layout.scale, count: parseInt(document.getElementById('count').textContent, 10) }));
  console.log('BEFORE:', before);

  // Simulate orientation change (width changes)
  await page.setViewportSize({ width: 667, height: 375 });
  await page.waitForTimeout(500);
  const after = await page.evaluate(() => ({ W: layout.mapW, H: layout.mapH, SCALE: layout.scale, count: parseInt(document.getElementById('count').textContent, 10) }));
  console.log('AFTER landscape:', after);

  console.log(`Page navigations during resize: ${reloads}`);
  console.log(`No reload? ${reloads === 0 ? 'YES ✓' : 'NO ✗'}`);
  console.log(`Layout changed (W differs)? ${after.W !== before.W ? 'YES ✓' : 'NO ✗'}`);
  console.log(`Count preserved? ${after.count === before.count ? 'YES ✓' : 'NO ✗'}`);

  // Small height changes do re-layout (URL-bar threshold dropped for smooth feel)
  await page.setViewportSize({ width: 667, height: 400 });
  await page.waitForTimeout(300);
  const afterMini = await page.evaluate(() => ({ W: layout.mapW, H: layout.mapH }));
  console.log(`After +25px height: W=${afterMini.W} H=${afterMini.H}`);
  console.log(`Layout adjusted continuously? ${afterMini.H !== after.H ? 'YES ✓' : 'NO ✗'}`);

  await browser.close();
})();
