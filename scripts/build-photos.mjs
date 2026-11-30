// Turns licensed originals into the site's photos: one dark, neutral grey treatment
// with fine film grain, so every picture belongs to the same set.
//   node scripts/build-photos.mjs <folder of originals>
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';

// Shows a maker's name, so it is not used on the site.
const SKIP = new Set(['topic-robotics.jpg']);

// Small corrections by eye, after the automatic levelling.
const ADJUST = { manufacturing: 1.55, 'consumer-goods': 1.55, 'topic-research': 0.62, partner: 1.1 };

const source = process.argv[2];
if (!source) throw new Error('Pass the folder that holds the original photos.');

for (const file of readdirSync(source).filter((name) => name.endsWith('.jpg') && !SKIP.has(name))) {
  const name = file.replace('.jpg', '');
  const [width, height] = name === 'partner' ? [900, 1145] : name.startsWith('topic-') ? [1200, 800] : [900, 1200];
  let original = sharp(join(source, file)).rotate();
  if (name === 'manufacturing') {
    // Keep only the metal rods: the rest shows business signs and a worker.
    const { width: w, height: h } = await original.metadata();
    const box = { left: 0, top: Math.round(h * 0.72), width: Math.round(w * 0.62), height: h - Math.round(h * 0.72) };
    original = sharp(await original.extract(box).toBuffer());
  }
  if (name === 'partner') {
    // Keep the hand, ruler and plans, where the photo is in focus.
    const { width: w, height: h } = await original.metadata();
    original = sharp(await original.extract({ left: Math.round(w * 0.16), top: 0, width: Math.round(h * 0.786), height: h }).toBuffer());
  }
  const photo = original.resize(width, height, { fit: 'cover', position: 'attention' });
  // Bring very bright and very dark originals toward the same level before grading.
  const { channels } = await photo.clone().greyscale().stats();
  const level = Math.min(1.25, Math.max(0.5, 74 / Math.max(30, channels[0].mean))) * (ADJUST[name] ?? 1);
  const graded = await photo
    .modulate({ saturation: 0, brightness: level })
    .linear([1.12, 1.11, 1.09], [-13, -12, -10])
    .removeAlpha()
    .png()
    .toBuffer();
  const grain = await sharp({ create: { width, height, channels: 3, background: '#808080', noise: { type: 'gaussian', mean: 128, sigma: 13 } } })
    .greyscale()
    .png()
    .toBuffer();
  const result = await sharp(graded)
    .composite([{ input: grain, blend: 'soft-light' }])
    .webp({ quality: 72 })
    .toFile(join('public/photos', `${name}.webp`));
  console.log(name, `${result.width}x${result.height}`, `${Math.round(result.size / 1024)}KB`);
}
