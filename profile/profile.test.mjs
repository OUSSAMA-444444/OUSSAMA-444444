import { parseTotal, readTotal } from './commit-total.mjs';
import { publicCalendar } from './calendar.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { SaxesParser } from 'saxes';
import { themes } from './svg.mjs';
import { shares, streak } from './metrics.mjs';
import { calendar } from './fetch.mjs';
import { cards } from './cards.mjs';
import config from './config.json' with { type: 'json' };

test('centered typing animation for the role followed by rotating phrases', () => {
  assert.equal(config.role, 'AI / ML ENGINEER');
  assert(config.phrases.length >= 2);
  for (const compact of [false, true]) {
    const [width, , body] = cards(themes.dark, compact, {}).header;
    assert(body.includes('<text x="' + width / 2 + '"'));
    assert(body.includes('text-anchor="middle">' + config.role + '</text>'));
    assert.equal((body.match(/<clipPath /g) || []).length, config.phrases.length + 1);
    assert(body.includes('steps(' + config.role.length + ',end)'));
    assert(body.includes('clip-path="url(#role)"'));
    for (const phrase of config.phrases) assert(body.includes(phrase));
    assert.doesNotMatch(body, /portrait|student|<image/i);
  }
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
test('restricted and partial GraphQL data are rejected', () => {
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
  assert(md.includes(`[**View my portfolio**](${config.portfolio})`));
  assert.equal((md.match(/<picture>/g) || []).length, 15);
  assert.equal((md.match(/<img width="\d+%" alt="[^"]+"/g) || []).length, 15);
  for (const p of config.projects) {
    assert(md.includes('href="https://github.com/' + p.repo + '"><picture>'));
    assert(md.includes(p.description));
  }
  for (const [, , url] of config.links) assert(md.includes('href="' + url + '"><picture>'));
  const files = await readdir('profile/cards');
  const referenced = new Set(
    [...md.matchAll(/(?:src|srcset)="profile\/cards\/([\w-]+\.svg)/g)].map((m) => m[1]),
  );
  assert.doesNotMatch(md, /cards\/about-|git log --graph|My timeline/);
  assert.equal(referenced.size, 60);
  assert.deepEqual([...referenced].sort(), files.sort());
  for (const f of files) {
    const src = await readFile('profile/cards/' + f, 'utf8');
    new SaxesParser({ xmlns: true }).write(src).close();
    assert.match(src, /@media\(prefers-reduced-motion:no-preference\)/);
    assert.match(src, /#still:target/);
    assert.match(src, /url\(data:font\/woff2;base64,/);
    assert.doesNotMatch(
      src,
      /<(script|foreignObject|image|iframe|a)\b|\son\w+=|href=|@import|url\((?!data:font\/woff2;base64,|#role\)|#line-\d+\))|javascript:|<!DOCTYPE/i,
    );
    if (f.startsWith('header')) assert(src.includes('>AI / ML ENGINEER</text>'));
  }
});

test('signed-out calendar accepts only complete daily counts matching the displayed total', () => {
  const dates = Array.from({ length: 366 }, (_, i) =>
    new Date(Date.UTC(2025, 11, 21 + i)).toISOString().slice(0, 10),
  );
  const cells = dates.map((date, i) => {
    const id = 'contribution-day-component-' + (i % 7) + '-' + Math.floor(i / 7);
    const label = i === 0 ? '1 contribution' : i === 365 ? '3 contributions' : 'No contributions';
    return (
      '<td data-date="' +
      date +
      '" id="' +
      id +
      '"></td><tool-tip for="' +
      id +
      '">' +
      label +
      ' on a date.</tool-tip>'
    );
  });
  const heading = '4 contributions in the last year';
  const page = heading + '<span>do-not-copy</span>' + cells.slice().reverse().join('');
  const result = publicCalendar(page, dates.at(-1));
  assert.deepEqual(Object.keys(result).sort(), ['days', 'kind', 'start']);
  assert.deepEqual(
    result.days,
    dates.map((d, i) => [d, i === 0 ? 1 : i === 365 ? 3 : 0]),
  );
  assert.throws(
    () => publicCalendar(page.replace('4 contributions', '9 contributions'), dates.at(-1)),
    /Incomplete/,
  );
  assert.throws(() => publicCalendar(heading + cells.slice(1).join(''), dates.at(-1)), /Incomplete/);
  assert.throws(() => publicCalendar(page, '2026-12-22'), /Incomplete/);
  assert.throws(
    () => publicCalendar(page.replace('No contributions', 'Unknown'), dates.at(-1)),
    /Incomplete/,
  );
});

test('only a verified commit total and date can reach the tower', () => {
  const day = '2026-12-21';
  const fake =
    (answers) =>
    (...args) => {
      assert.equal(args[0], 'api');
      if (args[1] === 'user') return config.username;
      assert(args.includes('search/commits'));
      assert.match(args.at(-1), /incomplete_results.*total_count/);
      assert(args.some((arg) => arg.includes('author-date:2025-12-22..2026-12-21')));
      return answers.shift();
    };
  const total = readTotal(fake(['17', '12', '5']), Date.parse(day));
  assert.deepEqual(total, { commits: 17, asOf: day });
  for (const invalid of [
    ['17', '12', ''],
    ['17', '12', '4'],
    ['17', '17', '0'],
  ])
    assert.throws(() => readTotal(fake(invalid), Date.parse(day)));
  for (const invalid of [
    { repo: 'hidden' },
    { title: 'hidden' },
    { commits: -1 },
    { asOf: '2026-02-30' },
    { asOf: '2027-01-01' },
  ])
    assert.throws(() => parseTotal(JSON.stringify({ ...total, ...invalid }), day));
  assert.deepEqual(parseTotal(JSON.stringify(total), day), total);
  for (const compact of [false, true]) {
    const view = cards(themes.dark, compact, { commits: 17, commitDate: day, days: [] });
    assert.match(view.stats[2], />17<\/text>/);
    assert.match(view.stats[2], /Public \+ private commits/);
    assert.match(view.stats[2], /Dec 21, 2026/);
    assert.match(view.streak[2], /Unavailable/);
  }
});
