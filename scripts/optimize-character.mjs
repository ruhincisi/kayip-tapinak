import { NodeIO } from '@gltf-transform/core';
import { dedup, prune, resample, textureCompress } from '@gltf-transform/functions';
import sharp from 'sharp';
import { fileURLToPath } from 'node:url';

const input = fileURLToPath(new URL('../assets/characters/Rogue_Hooded.glb', import.meta.url));
const output = fileURLToPath(new URL('../assets/characters/Rogue_Hooded.optimized.glb', import.meta.url));
const keep = new Set(['Idle', 'Running_A', 'Running_B', 'Jump_Full_Short', 'Death_A']);

const io = new NodeIO();
const document = await io.read(input);
const animations = document.getRoot().listAnimations();

for (const animation of animations) {
  if (!keep.has(animation.getName())) animation.dispose();
}

await document.transform(
  resample(),
  dedup(),
  prune(),
  textureCompress({
    encoder: sharp,
    targetFormat: 'png',
    resize: [256, 256],
  }),
);

await io.write(output, document);

console.log(`Kept animations: ${document.getRoot().listAnimations().map((clip) => clip.getName()).join(', ')}`);
