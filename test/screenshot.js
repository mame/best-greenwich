import { chromium } from 'playwright';

(async () => {
  const browser = await chromium.launch();
  const viewports = [
    { name: 'iphone-se',     width: 375, height: 667 },
    { name: 'iphone-12',     width: 390, height: 844 },
    { name: 'pixel-5',       width: 393, height: 851 },
    { name: 'ipad-portrait', width: 768, height: 1024 },
    { name: 'desktop-1200',  width: 1200, height: 800 },
    { name: 'desktop-1920',  width: 1920, height: 1080 },
  ];

  for (const v of viewports) {
    const ctx = await browser.newContext({ viewport: { width: v.width, height: v.height } });
    const page = await ctx.newPage();
    await page.goto('http://localhost:8765/');
    await page.waitForFunction(() => document.getElementById('loading')?.style.display === 'none', { timeout: 10000 }).catch(() => {});
    await page.waitForTimeout(800);
    await page.screenshot({ path: `/tmp/playwright-test/${v.name}.png`, fullPage: false });
    // Compute layout metrics
    const layout = await page.evaluate(() => {
      const stage = document.getElementById('stage');
      const header = document.getElementById('header');
      const map = document.getElementById('map');
      const stats = document.getElementById('stats');
      const root = parseFloat(getComputedStyle(document.documentElement).fontSize);
      const h1 = parseFloat(getComputedStyle(document.querySelector('h1')).fontSize);
      const statsFs = parseFloat(getComputedStyle(stats).fontSize);
      return {
        stageH: stage?.getBoundingClientRect().height,
        headerH: header?.getBoundingClientRect().height,
        mapW: map?.getBoundingClientRect().width,
        mapH: map?.getBoundingClientRect().height,
        rootFontPx: root,
        h1Px: h1,
        statsPx: statsFs,
      };
    });
    console.log(`${v.name.padEnd(15)} viewport=${v.width}x${v.height} | rem=${layout.rootFontPx.toFixed(1)}px h1=${layout.h1Px.toFixed(1)}px stats=${layout.statsPx.toFixed(1)}px | header=${layout.headerH?.toFixed(0)}px map=${layout.mapW?.toFixed(0)}x${layout.mapH?.toFixed(0)} stage=${layout.stageH?.toFixed(0)}px`);
    await ctx.close();
  }
  await browser.close();
})();
