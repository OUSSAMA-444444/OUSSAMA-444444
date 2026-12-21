import c from './config.json' with { type: 'json' };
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
// Reserve two seconds for the role, then four seconds per phrase.
const cycle = 2 + 4 * c.phrases.length;
const at = (seconds) => ((100 * seconds) / cycle).toFixed(4) + '%';
function typedRole(t, w, y, size) {
  const step = size * 0.6;
  const width = step * c.role.length;
  const x = (w - width) / 2;
  return `<style>
.role-caret {opacity:0}
@keyframes typeRole {
  0%, 100% {transform:translateX(-${width}px)}
  ${at(1.6)}, ${at(cycle - 0.45)} {transform:translateX(0)}
}
@keyframes roleCaret {
  0%, ${at(1.9)} {opacity:1}
  ${at(2)}, ${at(cycle - 0.5)} {opacity:0}
  ${at(cycle - 0.45)}, 100% {opacity:1}
}
@media(prefers-reduced-motion:no-preference) {
  .role-step {animation:typeRole ${cycle}s steps(${c.role.length},end) infinite}
  .role-caret {animation:roleCaret ${cycle}s linear infinite}
}
</style>
<clipPath id="role">${rect(x, y - size, width, 1.4 * size, t.text, 0, ' class="role-step"')}</clipPath>
<g clip-path="url(#role)">${txt(w / 2, y, size, c.role, t.text, 'middle')}</g>
<g class="role-step"><g class="role-caret">${rect(x + width + 2, y - size * 0.77, step * 0.18, size * 0.9, t.q[4], 1)}</g></g>`;
}

function tagline(t, w, y, size) {
  const step = size * 0.6;
  const style = `<style>
.phrase {opacity:0}
.phrase.first {opacity:1}
@keyframes showLine {
  0%, ${at(1.99)} {opacity:0}
  ${at(2)}, ${at(5.84)} {opacity:1}
  ${at(6)}, 100% {opacity:0}
}
@keyframes typeLine {
  0%, ${at(2)} {transform:translateX(var(--start))}
  ${at(3.28)}, ${at(5.44)} {transform:translateX(0)}
  ${at(6)}, 100% {transform:translateX(var(--start))}
}
@keyframes blink {50% {opacity:.25}}
@media(prefers-reduced-motion:no-preference) {
  .phrase {animation:showLine ${cycle}s linear var(--delay) infinite}
  .moving {animation:typeLine ${cycle}s steps(var(--count),end) var(--delay) infinite}
  .cursor {animation:blink .95s steps(1,end) infinite}
}
</style>`;
  return (
    style +
    c.phrases
      .map((phrase, i) => {
        const width = step * phrase.length;
        const x = (w - width) / 2;
        const id = 'line-' + i;
        const variables = `--delay:${4 * i}s;--count:${phrase.length};--start:-${width}px`;
        return `<g class="phrase${i === 0 ? ' first' : ''}" style="${variables}">
<clipPath id="${id}">${rect(x, y - size, width, 1.4 * size, t.text, 0, ' class="moving"')}</clipPath>
${txt(x - step * 2, y, size, '>', t.q[4])}
<g clip-path="url(#${id})">${txt(x, y, size, phrase, t.muted)}</g>
<g class="moving"><g class="cursor">${rect(x + width + step * 0.35, y - size * 0.75, step * 0.54, size * 0.88, t.q[4], 1)}</g></g>
</g>`;
      })
      .join('')
  );
}

function header(t, m) {
  const w = m ? 776 : 1280,
    h = m ? 344 : 420;
  const pitch = m ? 16 : 22,
    side = m ? 2 : 6;
  const cols = c.display.length * 6 - 1,
    span = cols + 2 * side;
  const name = seq(span, (i) => {
    const x = i - side;
    const distance = Math.max(-x, x - cols + 1, 0);
    const left = w / 2 + (i - span / 2) * pitch;
    let grid = '',
      letters = '',
      noise = '';
    for (let row = 0; row < 9; row++) {
      const lit =
        x >= 0 &&
        x < cols &&
        x % 6 < 5 &&
        glyphs[c.display[Math.floor(x / 6)]][row - 1] & (16 >> (x % 6));
      const cell = (color) =>
        rect(left + 1.5, (m ? 28 : 36) + row * pitch, pitch - 3, pitch - 3, color, m ? 2.3 : 3.3);
      const hash = (i * 173 + row * 317 + i * row * 41) % 101;
      grid += cell(t.q[0]);
      if (hash < 39) noise += cell(t.q[1 + (hash % 3)]);
      if (lit) letters += cell(t.q[hash % 5 === 0 ? 3 : 4]);
    }
    const delay = i * 23;
    return (
      `<g opacity="${(1 - distance / (side + 1)).toFixed(2)}">` +
      grid +
      group(noise, delay, 'noise') +
      group(letters, delay) +
      group(letters.replaceAll(/fill="[^"]+"/g, `fill="${t.text}"`), delay, 'shine') +
      '</g>'
    );
  });
  const baseline = m ? 232 : 308,
    size = m ? 46 : 56;
  const accents = seq(4, (i) => {
    const gap = size * 0.3 * c.role.length + (m ? 29 : 46) + i * (m ? 16 : 21);
    const edge = m ? 10 : 14;
    // Scale each side in place so the squares never pass through the typing.
    return [-1, 1]
      .map((sign) =>
        group(
          rect(
            w / 2 + sign * gap - edge / 2,
            baseline - size * 0.36 - edge / 2,
            edge,
            edge,
            t.q[4 - i],
            2,
          ),
          440 + i * 90,
        ),
      )
      .join('');
  });
  const role = typedRole(t, w, baseline, size);
  const phrases = tagline(t, w, m ? 297 : 371, m ? 30 : 32);
  return [w, h, name + accents + role + phrases];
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
  const colors = [t.q[0], t.q[2], t.q[3], t.calendarAccent, t.q[4]];
  if (t.bg === '#FBF3EC') colors.splice(2, 2, t.calendarAccent, t.q[3]);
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
