#!/usr/bin/env node

import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import sharp from 'sharp';

const generatorPath = 'scripts/build-brand-assets.mjs';
const sources = [
  'scripts/og-image.svg',
  'scripts/logo-512.svg',
  'public/favicon.svg',
];
const outputs = [
  {
    source: 'scripts/og-image.svg',
    output: 'public/og-image.png',
    width: 1200,
    height: 630,
  },
  {
    source: 'scripts/logo-512.svg',
    output: 'public/logo-512.png',
    width: 512,
    height: 512,
  },
];

for (const asset of outputs) {
  await sharp(readFileSync(asset.source))
    .resize(asset.width, asset.height, { fit: 'fill' })
    .png({ compressionLevel: 9, adaptiveFiltering: true })
    .toFile(asset.output);
}

/* An .ico is a short directory followed by ordinary PNGs. */
async function writeIcon(source, output, sizes) {
  const images = await Promise.all(sizes.map((size) =>
    sharp(readFileSync(source), { density: 72 * 12 }).resize(size, size).png({ compressionLevel: 9 }).toBuffer()));
  const directory = Buffer.alloc(6 + 16 * sizes.length);
  directory.writeUInt16LE(1, 2);
  directory.writeUInt16LE(sizes.length, 4);
  let offset = directory.length;
  images.forEach((image, index) => {
    const entry = 6 + 16 * index;
    directory.writeUInt8(sizes[index], entry);
    directory.writeUInt8(sizes[index], entry + 1);
    directory.writeUInt16LE(1, entry + 4);
    directory.writeUInt16LE(32, entry + 6);
    directory.writeUInt32LE(image.length, entry + 8);
    directory.writeUInt32LE(offset, entry + 12);
    offset += image.length;
  });
  writeFileSync(output, Buffer.concat([directory, ...images]));
}

const icon = { source: 'public/favicon.svg', output: 'public/favicon.ico' };
await writeIcon(icon.source, icon.output, [16, 32, 48]);

function digest(path) {
  return createHash('sha256').update(readFileSync(path)).digest('hex');
}

const sharpPackage = JSON.parse(readFileSync('node_modules/sharp/package.json', 'utf8'));
const manifest = {
  algorithm: 'sha256',
  generator: {
    command: 'npm run brand:build-assets',
    script: generatorPath,
    scriptDigest: digest(generatorPath),
    renderer: 'sharp',
    rendererVersion: sharpPackage.version,
  },
  sources: Object.fromEntries(sources.map((path) => [path, digest(path)])),
  outputs: Object.fromEntries([...outputs, icon].map(({ output }) => [output, digest(output)])),
};

writeFileSync('brand-assets.json', `${JSON.stringify(manifest, null, 2)}\n`);
console.log('Generated the raster brand assets from the approved Helvetica Neue-first sources and recorded their provenance.');
