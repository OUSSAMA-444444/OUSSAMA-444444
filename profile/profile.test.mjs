import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { SaxesParser } from 'saxes';
import { themes } from './svg.mjs';
import { shares, streak } from './metrics.mjs';
import { calendar } from './fetch.mjs';
import { cards } from './cards.mjs';
import config from './config.json' with { type: 'json' };
import portrait from './portrait.json' with { type: 'json' };

test('40 by 40, background and seven shades', () => {
  assert.equal(portrait.length, 40);
  assert(portrait.every((r) => /^[0-7]{40}$/.test(r)));
  assert.equal(new Set(portrait.join('')).size, 8);
});
test('streaks, zero days and rounding', () => {
  assert.deepEqual(streak([0, 1, 2, 0, 4].map((n, i) => [i, n])), {
    current: 1,
    best: 2,
    total: 7,
    first: 1,
    last: 2,
  });
  assert.equal(streak([]).total, 0);
  assert.deepEqual(
    shares({ a: 1, b: 1, c: 1 }).map((r) => r.count),
    [34, 33, 33],
  );
  assert.deepEqual(shares({}), []);
});
test('restricted and partial data cannot become a public contribution calendar', () => {
  for (const r of [{ restrictedContributionsCount: 1 }, { hasAnyRestrictedContributions: true }, {}])
    assert.throws(() => calendar(r), /Restricted/);
  assert.throws(
    () =>
      calendar({
        restrictedContributionsCount: 0,
        hasAnyRestrictedContributions: false,
        contributionCalendar: { weeks: [], totalContributions: 0 },
      }),
    /Incomplete/,
  );
});
test('missing data does not become zero or sample metrics', () => {
  const views = cards(themes.dark, false, {});
  for (const key of ['stats', 'languages', 'streak']) assert.match(views[key][2], /Unavailable/);
});
function luminance(hex) {
  const [r, g, b] = hex
    .slice(1)
    .match(/../g)
    .map((x) => parseInt(x, 16) / 255)
    .map((x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
test('normal text contrast at least 4.5 to 1', () => {
  for (const t of Object.values(themes))
    for (const [fg, bg] of [
      [t.text, t.bg],
      [t.muted, t.bg],
      [t.q[4], t.bg],
      [t.text, t.q[0]],
    ]) {
      const [light, dark] = [luminance(fg), luminance(bg)].sort((a, b) => b - a);
      assert((light + 0.05) / (dark + 0.05) >= 4.5, fg + ' on ' + bg);
    }
});
test('README links and standalone XML, including compact and still sources', async () => {
  const md = await readFile('README.md', 'utf8');
  assert.equal((md.match(/<picture>/g) || []).length, 16);
  assert.equal((md.match(/<img width="\d+%" alt="[^"]+"/g) || []).length, 16);
  for (const p of config.projects) {
    assert(md.includes('href="https://github.com/' + p.repo + '"><picture>'));
    assert(md.includes(p.description));
  }
  for (const [, , url] of config.links) assert(md.includes('href="' + url + '"><picture>'));
  const files = await readdir('profile/cards');
  const referenced = new Set(
    [...md.matchAll(/(?:src|srcset)="profile\/cards\/([\w-]+\.svg)/g)].map((m) => m[1]),
  );
  assert.equal(referenced.size, 64);
  assert.deepEqual([...referenced].sort(), files.sort());
  for (const f of files) {
    const src = await readFile('profile/cards/' + f, 'utf8');
    new SaxesParser({ xmlns: true }).write(src).close();
    assert.match(src, /@media\(prefers-reduced-motion:no-preference\)/);
    assert.match(src, /#still:target/);
    assert.match(src, /url\(data:font\/woff2;base64,/);
    assert.doesNotMatch(
      src,
      /<(script|foreignObject|image|iframe|a)\b|\son\w+=|href=|@import|url\((?!data:font\/woff2;base64,)|javascript:|<!DOCTYPE/i,
    );
    if (f.startsWith('header')) assert(src.includes('>AI / ML Engineer</text>'));
  }
});
