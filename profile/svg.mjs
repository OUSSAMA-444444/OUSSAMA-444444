import { readFile } from 'node:fs/promises';
import subsetFont from 'subset-font';
import * as logos from 'simple-icons';

export const themes = {
  dark: {
    bg: '#140A0B',
    border: '#2E1A1C',
    text: '#FBF3EC',
    muted: '#A98F8B',
    q: ['#24100F', '#5A0D12', '#9A1218', '#E1141A', '#FF5A5E'],
    face: ['#291416', '#180A10', '#741522', '#AB2530', '#DD4141', '#FA7565', '#FFA38B', '#FFE2C7'],
  },
  light: {
    bg: '#FBF3EC',
    border: '#EAD3CC',
    text: '#1E0B0C',
    muted: '#7A5E5A',
    q: ['#F1E2DD', '#F7C6BF', '#F08A80', '#E1141A', '#9A0B10'],
    face: ['#F1E2DD', '#260D15', '#641220', '#9A1824', '#CE393B', '#EF685C', '#FF9480', '#FFD2B1'],
  },
};
export const esc = (s) =>
  String(s)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
const font = await readFile(
  new URL(
    '../node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-600-normal.woff2',
    import.meta.url,
  ),
);
const cache = new Map();
const lineIcons = {
  database: 'M3 5a9 3 0 1 0 18 0a9 3 0 1 0-18 0v14a9 3 0 0 0 18 0V5M3 12a9 3 0 0 0 18 0',
  vector: 'M4 4v16h16M4 20 19 5m-7 0h7v7M9 19v-4m5 4v-2',
  search: 'M17 10a7 7 0 1 0-14 0a7 7 0 1 0 14 0m-2 5 6 6M7 10h6m-3-3v6',
  chat: 'M3 4h18v13H10l-5 4v-4H3ZM7 9h10M7 13h6',
  linkedin: 'M3 3h18v18H3zM7 11v6m0-10v.5m4 9.5v-6m0 3c0-4 6-4 6 0v3',
  repo: 'M5 19V4h14v13H7a2 2 0 1 0 0 4h12M9 4v8l2-2 2 2V4',
  pin: 'M12 22S4 14 4 9a8 8 0 0 1 16 0c0 5-8 13-8 13ZM15 9a3 3 0 1 0-6 0a3 3 0 1 0 6 0',
  arrow: 'M5 19 19 5M6 5h13v13',
};
export function icon(key, x, y, size, color) {
  const logo = logos['si' + key];
  if (!logo && !lineIcons[key]) throw Error('Missing logo ' + key);
  return `<path transform="translate(${x} ${y}) scale(${size / 24})" ${logo ? `fill="${color}"` : `fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"`} d="${logo?.path ?? lineIcons[key]}"/>`;
}
export const rect = (x, y, w, h, c, r = 2, attr = '') =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c}"${attr}/>`;
export const txt = (x, y, size, value, color, anchor = 'start') =>
  `<text x="${x}" y="${y}" font-size="${size}" fill="${color}" text-anchor="${anchor}">${esc(value)}</text>`;
export const group = (s, delay = 0, kind = 'pop') =>
  `<g class="${kind}" style="animation-delay:${Math.round(delay)}ms">${s}</g>`;
export function title(t, label, x = 34, y = 53, size = 29) {
  return (
    [0, 1, 2, 3]
      .map((i) => rect(x + (i % 2) * 13, y - 22 + Math.floor(i / 2) * 13, 10, 10, t.q[[4, 2, 3, 4][i]]))
      .join('') + txt(x + 42, y, size, label, t.text)
  );
}
export function lines(value, max) {
  const rows = [''];
  for (const word of value.split(' ')) {
    if (rows.at(-1).length + word.length + 1 > max) rows.push('');
    rows[rows.length - 1] = (rows.at(-1) + ' ' + word).trim();
  }
  return rows;
}

export async function svg(t, w, h, body, alt) {
  const chars = [
    ...new Set(
      [...body.matchAll(/<text [^>]*>(.*?)<\/text>/g)]
        .map((m) => m[1].replaceAll('&gt;', '>').replaceAll('&amp;', '&'))
        .join(''),
    ),
  ]
    .sort()
    .join('');
  if (!cache.has(chars))
    cache.set(chars, (await subsetFont(font, chars, { targetFormat: 'woff2' })).toString('base64'));
  return `<svg id="still" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img">
<title>${esc(alt)}</title>
<style>
@font-face{font-family:JB;src:url(data:font/woff2;base64,${cache.get(chars)}) format('woff2')}
text{font-family:JB,monospace;font-variant-ligatures:none}
@keyframes pop{0%,98%,100%{opacity:0;transform:scale(.35)}5%,94%{opacity:1;transform:scale(1)}}
@keyframes flip{0%,98%,100%{opacity:0;transform:scaleX(0)}5%,94%{opacity:1;transform:scaleX(1)}}
@keyframes drop{0%,98%,100%{opacity:0;transform:translateY(-18px)}5%,94%{opacity:1;transform:translateY(0)}}
@keyframes draw{0%,98%,100%{transform:scaleY(0)}15%,94%{transform:scaleY(1)}}
@keyframes noise{0%,96%,100%{opacity:1}5%,92%{opacity:0}}
@keyframes shine{0%,6%,15%,100%{opacity:0}9%{opacity:.62}}
.noise,.shine{opacity:0}
@media(prefers-reduced-motion:no-preference){
.pop,.flip,.drop,.draw,.noise,.shine{animation:pop 12s ease-in-out infinite both;transform-box:fill-box;transform-origin:center}
.flip{animation-name:flip}.drop{animation-name:drop}.draw{animation-name:draw;transform-origin:top}
.noise{animation-name:noise}.shine{animation-name:shine}
}
#still:target *{animation:none!important}
</style>
${rect(1, 1, w - 2, h - 2, t.bg, 20, ` stroke="${t.border}" stroke-width="2"`)}
${body}
</svg>\n`;
}
