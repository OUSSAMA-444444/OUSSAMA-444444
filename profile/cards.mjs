import { createHash } from 'node:crypto';
import c from './config.json' with { type: 'json' };
import portrait from './portrait.json' with { type: 'json' };
import { rect, txt, group, icon, lines, title } from './svg.mjs';
import { shares, streak } from './metrics.mjs';

const glyphs = {
  O: [14, 17, 17, 17, 17, 17, 14],
  U: [17, 17, 17, 17, 17, 17, 14],
  S: [15, 16, 16, 14, 1, 1, 30],
  A: [14, 17, 17, 31, 17, 17, 17],
  M: [17, 27, 21, 21, 17, 17, 17],
};
const seq = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('');
const date = (s, year = false) =>
  new Date(s).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: year ? 'numeric' : undefined,
    timeZone: 'UTC',
  });
const shift = (x, y, scale, body) => `<g transform="translate(${x} ${y}) scale(${scale})">${body}</g>`;
function header(t, m) {
  const { q } = t;
  const face = seq(40, (x) =>
    group(
      seq(40, (y) => rect(x * 9, y * 9, 8.55, 8.55, t.face[portrait[y][x]], 0.95)),
      x * 18,
      'flip',
    ),
  );
  const cols = c.display.length * 6 - 1;
  const name = seq(cols + 2, (i) => {
    const x = i - 1;
    let grid = '',
      letters = '',
      noise = '';
    for (let row = 0; row < 9; row++) {
      const lit =
        x >= 0 &&
        x < cols &&
        x % 6 < 5 &&
        glyphs[c.display[Math.floor(x / 6)]][row - 1] & (16 >> (x % 6));
      const cell = (color) => rect(i * 18, row * 18, 15.5, 15.5, color, 3);
      const hash = (i * 173 + row * 317 + i * row * 41) % 101;
      grid += cell(q[0]);
      if (hash < 39) noise += cell(q[1 + (hash % 3)]);
      if (lit) letters += cell(q[hash % 5 === 0 ? 3 : 4]);
    }
    return (
      grid +
      group(noise, i * 30, 'noise') +
      group(letters, i * 30) +
      group(letters.replaceAll(/fill="[^"]+"/g, `fill="${t.text}"`), i * 30, 'shine')
    );
  });
  const body =
    shift(m ? 225 : 31, m ? 26 : 31, m ? 0.9 : 1, face) +
    shift(m ? 30 : 438, m ? 375 : 62, (m ? 716 : 788) / ((cols + 2) * 18), name) +
    group(
      txt(m ? 388 : 455, m ? 591 : 298, m ? 48 : 46, c.role, t.text, m ? 'middle' : 'start') +
        icon('pin', m ? 233 : 456, m ? 620 : 328, 30, q[4]) +
        txt(m ? 278 : 500, m ? 645 : 353, m ? 30 : 29, c.location, t.muted),
      700,
      'drop',
    );
  return [m ? 776 : 1280, m ? 685 : 420, body];
}
function about(t, m) {
  const w = m ? 740 : 1280,
    step = m ? 105 : 62;
  let b = title(t, 'git log --graph', 36, 56, 31) + txt(w - 36, 55, 25, '(HEAD -> main)', t.q[4], 'end');
  b += group(rect(49, 105, 4, step * (c.log.length - 1), t.q[2]), 100, 'draw');
  c.log.forEach(([when, msg], i) => {
    const y = 114 + i * step;
    const hash = createHash('sha256').update(msg).digest('hex').slice(0, 7);
    b += group(
      rect(40, y - 18, 22, 22, t.q[i === 0 ? 4 : 3], 4, ` stroke="${t.bg}" stroke-width="4"`) +
        txt(82, y, 23, hash, t.q[4]) +
        txt(w - 36, y, 23, when, t.muted, 'end') +
        txt(m ? 82 : 213, y + (m ? 40 : 0), m ? 24 : 23, msg, t.text),
      i * 410,
      'drop',
    );
  });
  return [w, m ? 510 : 345, b];
}
function stack(t, m) {
  const w = m ? 704 : 1280,
    n = m ? 4 : 8,
    step = m ? 162 : 153;
  let b = title(t, 'Tech stack');
  c.stack.forEach(([label, key], i) => {
    const x = (m ? 32 : 33) + (i % n) * step,
      y = 84 + Math.floor(i / n) * step,
      s = step - 12;
    b += group(
      rect(x, y, s, s, t.q[0], 12) +
        icon(key, x + s / 2 - 30, y + 22, 60, t.q[4]) +
        txt(
          x + s / 2,
          y + 117,
          Math.min(m ? 23 : 21, Math.floor((s - 10) / (0.6 * label.length))),
          label,
          t.text,
          'middle',
        ),
      i * 95,
      'flip',
    );
  });
  return [w, 104 + step * Math.ceil(c.stack.length / n), b];
}
function stats(t, m, d) {
  const w = m ? 350 : 630,
    h = m ? 450 : 396,
    step = m ? 111 : 116;
  const values = [d.commits, d.prs, d.issues, d.stars, d.repos];
  const names = ['Commits', 'PRs', 'Issues', 'Stars', 'Repos', 'Followers'];
  if (m) values.push(d.followers);
  let b = title(t, d.commitDate ? 'GitHub stats' : 'Public stats', m ? 19 : 32, 51, 30);
  if (!m)
    b += txt(
      w - 32,
      50,
      21,
      d.followers == null ? 'Unavailable' : d.followers + ' followers',
      t.muted,
      'end',
    );
  const max = Math.max(1, ...values.filter(Number.isFinite));
  const levels = m ? 6 : 8;
  values.forEach((n, i) => {
    const x = w / 2 + step * (m ? (i % 3) - 1 : i - 2),
      height = n ? Math.ceil((Math.log1p(n) / Math.log1p(max)) * levels) : 0;
    const y = m ? 185 + Math.floor(i / 3) * 168 : 284;
    const unit = m ? 14 : 21;
    b += seq(levels, (j) =>
      seq(3, (k) => {
        const block = rect(
          x + unit * (k - 1.5) + 2,
          y - unit * (j + 1),
          unit - 4,
          unit - 4,
          t.q[j < height ? (j === height - 1 ? 4 : j < height / 2 ? 2 : 3) : 0],
          3,
        );
        return j < height ? group(block, 80 * j + 120 * i + 35 * k, 'drop') : block;
      }),
    );
    b +=
      rect(x - step / 2 + 4, y - height * unit - 37, step - 8, 35, t.bg) +
      txt(x, y - height * unit - 10, m ? 26 : 29, n ?? '-', t.text, 'middle') +
      txt(x, y + 26, m && i === 5 ? 19 : 22, names[i], t.muted, 'middle');
  });
  const missing = values.some((n) => n == null);

  if (d.commitDate) {
    const stamp = date(d.commitDate, true);
    if (m) b += txt(w / 2, 409, 20, 'Public + private commits', t.muted, 'middle');
    b += txt(
      w / 2,
      m ? 435 : h - 32,
      m ? 18 : 19,
      (m ? '365d to ' : 'Public + private commits · 365 days to ') + stamp,
      t.muted,
      'middle',
    );
  } else {
    b += txt(
      w / 2,
      h - 32,
      m ? 18 : 20,
      missing ? '- = Unavailable' : m ? 'Top row · 365 days' : '365 days  /  Stars and repos now',
      t.muted,
      'middle',
    );
  }
  return [w, h, b];
}
function languages(t, m, d) {
  const w = m ? 350 : 630,
    h = m ? 450 : 396,
    rows = shares(d.languages);
  const colors = [t.q[3], t.q[4], t.q[2], t.muted, t.q[1]];
  let b = title(t, 'Languages', m ? 19 : 32, 51, m ? 27 : 30);
  const cells = rows.flatMap(({ count }, i) => Array(count).fill(colors[i]));
  const s = m ? 20 : 26;
  b += seq(100, (i) =>
    group(
      rect(
        (m ? 77 : 34) + (i % 10) * s,
        (m ? 73 : 94) + Math.floor(i / 10) * s,
        s - 4,
        s - 4,
        cells[i] ?? t.q[0],
        3,
      ),
      i * 15,
    ),
  );
  rows.forEach(({ name, count }, i) => {
    const y = (m ? 303 : 158) + i * (m ? 30 : 44),
      x = m ? 23 : 322;
    b +=
      rect(x, y - 16, 16, 16, colors[i], 3) +
      txt(x + 26, y, m ? 23 : 22, name.replace('Jupyter Notebook', 'Jupyter'), t.text) +
      txt(w - 30, y, m ? 23 : 22, count + '%', t.text, 'end');
  });
  if (!rows.length) b += txt(m ? 175 : 450, m ? 340 : 230, 24, 'Unavailable', t.muted, 'middle');
  if (!m) b += txt(322, 116, 20, 'Share of bytes', t.muted);
  return [w, h, b];
}
function calendar(t, m, d) {
  const w = m ? 724 : 1280,
    h = m ? 595 : 335,
    days = d.days ?? [],
    s = streak(days);
  const label = d.kind === 'commits' ? 'Public commits' : 'GitHub contributions';
  let b = title(t, label, 34, 55, 30);
  if (!days.length) return [w, h, b + txt(w / 2, h / 2, 30, 'Unavailable', t.muted, 'middle')];
  const offset = new Date(days[0][0]).getUTCDay();
  if (!m)
    b += txt(
      1242,
      53,
      23,
      date(d.start, true) + ' - ' + date(d.end, true) + (d.kind === 'commits' ? ' UTC' : ''),
      t.muted,
      'end',
    );
  const pitch = m ? 23 : 16;
  const colors = [t.q[0], t.q[2], t.q[3], t.face[5], t.q[4]];
  if (t.bg === '#FBF3EC') colors.splice(2, 2, t.face[5], t.q[3]);
  days.forEach(([dt, n], i) => {
    const week = Math.floor((i + offset) / 7),
      row = (i + offset) % 7;
    const x = (m ? 48 : 36) + (m ? week % 27 : week) * pitch,
      y = (m ? 110 : 135) + row * pitch + (m && week >= 27 ? 207 : 0);
    if (dt.endsWith('-01') && week < (m ? 52 : 51) && (!m || week % 27 < 25))
      b += txt(x, y - row * pitch - 14, m ? 22 : 19, date(dt).slice(0, 3), t.muted);
    const best = n && i >= s.first && i <= s.last;
    const level = best ? 4 : n > 5 ? 3 : n > 1 ? 2 : n ? 1 : 0;
    const color = colors[level];
    const cell = rect(x, y, pitch - 3, pitch - 3, color, 2);
    b += group(cell, best ? 1300 + (i - s.first) * Math.min(130, 1200 / s.best) : week * 19);
  });
  const range = (first, last) =>
    last < 0 ? '-' : date(days[first][0]) + (first === last ? '' : ' - ' + date(days[last][0]));
  const rows = [
    ['Total', s.total],
    ['Current', s.current + 'd'],
    ['Longest', s.best + 'd'],
  ];
  rows.forEach(([name, n], i) => {
    if (m) b += txt(42 + i * 222, 503, 23, name + ' ' + n, t.text);
    else b += txt(944, 117 + 58 * i, 23, name, t.muted) + txt(1240, 117 + 58 * i, 30, n, t.text, 'end');
  });
  if (m)
    b +=
      txt(
        42,
        541,
        21,
        date(d.start, true) + ' - ' + date(d.end, true) + (d.kind === 'commits' ? ' UTC' : ''),
        t.muted,
      ) + txt(42, 573, 21, 'Longest run  ' + range(s.first, s.last), t.muted);
  if (!m)
    b +=
      txt(1240, 282, 20, range(s.first, s.last), t.muted, 'end') +
      txt(36, 293, 20, 'Active days', t.muted) +
      [1, 2, 3, 4].map((v, i) => rect(192 + i * 24, 277, 17, 17, colors[v])).join('') +
      txt(304, 293, 20, 'Longest streak highlighted', t.muted);
  return [w, h, b];
}
function project(t, m, p) {
  const w = m ? 365 : 630,
    h = m ? 355 : 320;
  const symbols = {
    olist: ['01110', '10001', '11111', '10101', '11111'],
    tumor: ['01110', '11011', '10101', '11011', '01110'],
    smarthire: ['01110', '01110', '00000', '01110', '11111'],
    bitcoin: ['00001', '00101', '10101', '11101', '11111'],
  };
  let b =
    group(
      seq(25, (i) =>
        rect(
          (m ? 20 : 32) + (i % 5) * 8,
          29 + Math.floor(i / 5) * 8,
          6.5,
          6.5,
          t.q[(symbols[p.id] ?? symbols.olist)[Math.floor(i / 5)][i % 5] === '1' ? 4 : 0],
          1,
        ),
      ),
      0,
      'flip',
    ) +
    txt(m ? 20 : 90, m ? 108 : 61, m ? 29 : 32, p.name, t.text) +
    icon('arrow', w - 63, 29, 35, t.q[4]);
  if (!m) b += txt(33, 104, 19, p.repo.split('/')[1], t.muted);
  const rows = lines(m ? p.short : p.description, m ? 21 : 42);
  b += group(
    rows
      .map((s, i) => txt(m ? 20 : 33, (m ? 150 : 152) + i * (m ? 31 : 30), m ? 25 : 22, s, t.text))
      .join(''),
    200,
    'drop',
  );
  b += group(
    rect(m ? 20 : 33, h - 54, 16, 16, t.q[4], 8) +
      txt(m ? 46 : 62, h - 38, m ? 23 : 19, m ? p.language.split(' ')[0] : p.language, t.text) +
      txt(
        w - (m ? 20 : 33),
        h - 38,
        m ? 20 : 19,
        (m ? p.tags.slice(0, 1) : p.tags).join(' / '),
        t.muted,
        'end',
      ),
    480,
  );
  return [w, h, b];
}
function button(t, m, [label, key]) {
  const w = 294;
  return [
    w,
    m ? 144 : 94,
    group(
      icon(key, m ? 116 : 28, m ? 12 : 26, m ? 62 : 42, t.q[4]) +
        txt(m ? 147 : 88, m ? 119 : 58, m ? 35 : 29, label, t.text, m ? 'middle' : 'start'),
      0,
      'flip',
    ),
  ];
}
function footer(t, m) {
  const w = m ? 740 : 1280;
  const n = m ? 31 : 55;
  return [
    w,
    m ? 166 : 175,
    txt(33, 58, m ? 26 : 28, '$ git push origin main', t.text) +
      group(txt(w - 33, 58, m ? 24 : 27, 'Everything up-to-date', t.q[4], 'end'), 1650, 'drop') +
      seq(n, (i) =>
        group(rect(34 + i * 22, 96, 18, 18, t.q[2 + Math.floor((i / n) * 3)], 3), (i * 1350) / n),
      ),
  ];
}
export function cards(t, m, d) {
  return {
    header: header(t, m),
    about: about(t, m),
    stack: stack(t, m),
    stats: stats(t, m, d),
    languages: languages(t, m, d),
    streak: calendar(t, m, d),
    projects: [m ? 730 : 1280, 94, group(title(t, 'Selected projects', 34, 59, 32), 0, 'drop')],
    ...Object.fromEntries(c.projects.map((p) => [p.id, project(t, m, p)])),
    ...Object.fromEntries(c.links.map((l) => ['link-' + l[1].toLowerCase(), button(t, m, l)])),
    footer: footer(t, m),
  };
}
