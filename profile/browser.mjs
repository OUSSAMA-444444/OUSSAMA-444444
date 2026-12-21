import config from './config.json' with { type: 'json' };
import { chromium } from 'playwright-core';
import { mkdir, readdir } from 'node:fs/promises';
import assert from 'node:assert/strict';
const base = 'http://127.0.0.1:4173/';
const chrome = await chromium.launch({ channel: 'chrome', headless: true });
try {
  await mkdir('profile/data', { recursive: true });
  const page = await chrome.newPage({ reducedMotion: 'reduce' });
  for (const theme of ['dark', 'light'])
    for (const width of [1024, 390, 320]) {
      await page.setViewportSize({ width, height: 850 });
      await page.goto(base + '?theme=' + theme);
      const actual = await page.evaluate(async () => {
        const imgs = Array.from(document.images);
        await Promise.all(imgs.map((i) => i.decode()));
        return {
          width: document.documentElement.scrollWidth,
          cards: imgs.map((i) => i.currentSrc),
          links: document.querySelectorAll('a picture').length,
          rows: Array.from(document.querySelectorAll('p[align]')).map(
            (p) => new Set(Array.from(p.querySelectorAll('img'), (i) => i.offsetTop)).size,
          ),
        };
      });
      assert.equal(actual.width, width);
      assert.equal(actual.cards.length, 15);
      assert.equal(actual.links, 8);
      assert(
        actual.rows.every((n) => n === 1),
        'Cards wrapped ' + actual.rows,
      );
      assert(
        actual.cards.every((s) =>
          s.endsWith((width < 651 ? '-small' : '') + '-' + theme + '.svg#still'),
        ),
      );
      await page.evaluate(
        () =>
          new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
      );
      const still = await page.screenshot({
        path: 'profile/data/' + theme + width + '.png',
        fullPage: true,
      });
      if (width === 390) {
        await page.waitForTimeout(500);
        assert(still.equals(await page.screenshot({ fullPage: true })), 'Reduced-motion image changed');
      }
    }
  const errors = [];
  for (const filename of await readdir('profile/cards')) {
    await page.goto(base + 'profile/cards/' + filename, { waitUntil: 'domcontentloaded' });
    const issues = await page.evaluate(async () => {
      await document.fonts.ready;
      const report = [],
        svg = document.documentElement;
      if (!document.fonts.size || [...document.fonts].some((f) => f.status !== 'loaded'))
        report.push('font');
      if (document.getAnimations().length) report.push('reduced motion');
      const boxes = [];
      for (const t of svg.querySelectorAll('text')) {
        const { x, y, width, height } = t.getBBox();
        const maxX = x + width,
          maxY = y + height;
        if (x < 0 || y < 0 || maxX > svg.viewBox.baseVal.width || maxY > svg.viewBox.baseVal.height)
          report.push('clipped ' + t.textContent);
        const phrase = t.closest('.phrase');
        if (phrase && getComputedStyle(phrase).opacity === '0') continue;
        for (const box of boxes)
          if (x < box.maxX && maxX > box.x && y < box.maxY - 3 && maxY > box.y + 3)
            report.push(t.textContent + ' overlaps ' + box.str);
        boxes.push({ x, y, maxX, maxY, str: t.textContent });
      }
      return report;
    });
    if (issues.length) errors.push([filename, issues]);
  }
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  for (const version of ['dark', 'light', 'small-dark', 'small-light']) {
    await page.goto(base + 'profile/cards/header-' + version + '.svg');
    await page.evaluate(() => document.fonts.ready);
    // The red caret and the clipping edge must advance together in whole glyphs.
    for (const [ms, letters] of [[50, 0], [850, 8], [1900, config.role.length], [18150, 1]]) {
      const frame = await page.evaluate((ms) => {
        for (const animation of document.getAnimations()) {
          animation.pause();
          animation.currentTime = ms;
        }
        const [clip, caret] = document.querySelectorAll('.role-step');
        const offset = (el) => new DOMMatrix(getComputedStyle(el).transform).m41;
        const width = clip.width.baseVal.value;
        return {
          visible: 1 + offset(clip) / width,
          aligned: offset(clip) === offset(caret),
        };
      }, ms);
      assert(frame.aligned && Math.abs(frame.visible * config.role.length - letters) < 0.01);
      if (ms === 850)
        await page.locator('svg').screenshot({ path: 'profile/data/typing-' + version + '.png' });
    }
    for (const [i, phrase] of config.phrases.entries()) {
      const current = await page.evaluate((i) => {
        for (const animation of document.getAnimations()) {
          animation.pause();
          animation.currentTime = 4000 * i + 4300;
        }
        return [...document.querySelectorAll('.phrase')]
          .filter((g) => Number(getComputedStyle(g).opacity) > 0)
          .map((g) => g.querySelector('[clip-path] text').textContent);
      }, i);
      assert.deepEqual(current, [phrase]);
      if (version === 'dark' || i === 0)
        await page
          .locator('svg')
          .screenshot({ path: 'profile/data/header-' + version + '-' + i + '.png' });
    }
  }
  assert(await page.evaluate(() => document.getAnimations().length > 0));
  await page.goto(base + '?theme=dark');
  const banner = page.locator('main img').first();
  const initial = await banner.screenshot();
  await page.waitForTimeout(2400);
  assert(!initial.equals(await banner.screenshot()), 'Header did not animate');
  assert.deepEqual(errors, []);
  console.log(
    'Both themes at 320, 390, 1024px. Images, links, fonts, text bounds, motion and reduced motion OK.',
  );
} finally {
  await chrome.close();
}
