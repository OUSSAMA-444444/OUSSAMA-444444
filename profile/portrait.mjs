// Only a 40 × 40 matrix of palette indexes leaves this script.
import sharp from 'sharp';
import { writeFile } from 'node:fs/promises';

const file = process.argv[2];
if (!file) throw Error('Pass an absolute path to your portrait.');
const pixels = await sharp(file).autoOrient().resize(400, 400).png().toBuffer();
// Leave room for the hair, chin, collar and shoulders. Mirror the pose toward the wordmark.
const rgb = await sharp(pixels)
  .extract({ left: 45, top: 0, width: 310, height: 310 })
  .resize(40, 40, { kernel: 'lanczos3' })
  .flop()
  .removeAlpha()
  .toColourspace('srgb')
  .raw()
  .toBuffer();
const rows = Array.from({ length: 40 }, (_, y) =>
  Array.from({ length: 40 }, (_, x) => {
    const i = 3 * (y * 40 + x);
    const [r, g, b] = rgb.subarray(i, i + 3);
    if (b > r + 14 && g > r + 8) return 0;
    const light = 0.3 * r + 0.59 * g + 0.11 * b;
    return 1 + [27, 60, 101, 135, 158, 190].filter((t) => light >= t).length;
  }),
);
// At this resolution the camera averages the pupils, mouth and hairline away.
// Pixel accents follow the landmarks in this specific crop, including a rightward gaze.
function ink(y, x, pattern) {
  [...pattern].forEach((v, i) => {
    if (v !== '.') rows[y][x + i] = Number(v);
  });
}
ink(2, 16, '022232220');
ink(3, 14, '022132121212');
ink(4, 13, '22121111211232');
ink(5, 12, '21211112111121212');
ink(6, 11, '221112223222211121');
ink(7, 11, '2111234555555432121');
ink(8, 10, '22112566666665554311');
ink(9, 10, '211246666666665542111');
ink(10, 10, '112456666777666544211');
ink(11, 10, '111566666666666554421');
ink(12, 14, '653222345665322300');
ink(13, 14, '53222234564222342');
ink(14, 14, '65555555665555443');
ink(15, 14, '65432113565432124');
ink(16, 14, '56777124565771145');
ink(17, 14, '66655556655555445');
ink(17, 10, '4534');
ink(18, 10, '5345');
ink(19, 10, '5455');
ink(20, 10, '4555');
ink(18, 21, '667543');
ink(19, 20, '56667445');
ink(20, 20, '54322334');
ink(17, 29, '43');
ink(18, 29, '4');
ink(19, 29, '4');
ink(21, 17, '655554554445');
ink(22, 17, '543344444334');
ink(23, 17, '635433333454');
ink(24, 18, '555665554');
ink(26, 18, '655555544');
ink(27, 17, '54332332334');
ink(28, 17, '43211121124');
ink(29, 18, '322111123');
ink(30, 17, '4332223333');
ink(31, 18, '444433334');
ink(34, 9, '76676');
ink(35, 8, '776675');
ink(36, 8, '7756774');
ink(37, 9, '6567774');
ink(38, 8, '65657775');
ink(39, 7, '6577567774');
ink(22, 11, '045');
ink(23, 12, '034');
ink(24, 13, '3445');
ink(25, 13, '44345');
ink(26, 13, '553334');
ink(27, 13, '654333');
ink(28, 13, '655433');
ink(29, 13, '6654433');
ink(30, 13, '665544');
ink(31, 14, '665544');
ink(32, 16, '65554444443');
ink(33, 18, '655544443');
for (let y = 34; y < 40; y++) ink(y, 28, '765');
await writeFile(
  new URL('portrait.json', import.meta.url),
  JSON.stringify(
    rows.map((row) => row.join('')),
    null,
    2,
  ) + '\n',
);
