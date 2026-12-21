// The input stays outside the checkout. Only 1,600 quantized cells are saved.
import sharp from 'sharp';
import { writeFile } from 'node:fs/promises';

const file = process.argv[2];
if (!file) throw Error('Pass an absolute path to your portrait.');
const pixels = await sharp(file).autoOrient().resize(400, 400).png().toBuffer();
const rgb = await sharp(pixels)
  .extract({ left: 76, top: 7, width: 234, height: 234 })
  .resize(40, 40, { kernel: 'lanczos3' })
  .removeAlpha()
  .toColourspace('srgb')
  .raw()
  .toBuffer();
const rows = Array.from({ length: 40 }, (_, y) =>
  Array.from({ length: 40 }, (_, x) => {
    const i = (y * 40 + x) * 3;
    const [r, g, b] = rgb.subarray(i, i + 3);
    if (b > r + 16 && g > r + 10) return 0;
    const light = 0.3 * r + 0.59 * g + 0.11 * b;
    return 1 + [30, 66, 103, 134, 159, 185].filter((t) => light >= t).length;
  }).join(''),
);
await writeFile(new URL('portrait.json', import.meta.url), JSON.stringify(rows, null, 2) + '\n');
