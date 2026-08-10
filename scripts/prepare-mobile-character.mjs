import { Accessor, NodeIO } from '@gltf-transform/core';
import { dedup, prune } from '@gltf-transform/functions';
import sharp from 'sharp';
import path from 'node:path';

const [, , input, output] = process.argv;
if (!input || !output) {
  throw new Error('Usage: node prepare-mobile-character.mjs input.glb output.glb');
}

const io = new NodeIO();
const document = await io.read(path.resolve(input));
const root = document.getRoot();
const available = new Set(root.listAnimations().map((animation) => animation.getName()));
const keep = available.has('Run')
  ? new Set(['Idle', 'Run', 'Jump', 'Roll', 'Death'])
  : new Set(['Idle', 'Running_A', 'Running_B', 'Jump_Full_Short', 'Death_A']);

for (const animation of root.listAnimations()) {
  if (!keep.has(animation.getName())) animation.dispose();
}

const sourceTexture = root.listTextures()[0];
if (sourceTexture?.getImage()) {
  const decoded = await sharp(sourceTexture.getImage())
    .resize(256, 256, { fit: 'fill' })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { width, height, channels } = decoded.info;

  for (const mesh of root.listMeshes()) {
    for (const primitive of mesh.listPrimitives()) {
      const uv = primitive.getAttribute('TEXCOORD_0');
      if (!uv) continue;
      const colors = new Float32Array(uv.getCount() * 4);
      for (let index = 0; index < uv.getCount(); index += 1) {
        const coordinate = uv.getElement(index, []);
        const x = Math.max(0, Math.min(width - 1, Math.round(coordinate[0] * (width - 1))));
        const y = Math.max(0, Math.min(height - 1, Math.round((1 - coordinate[1]) * (height - 1))));
        const pixel = (y * width + x) * channels;
        colors[index * 4] = decoded.data[pixel] / 255;
        colors[index * 4 + 1] = decoded.data[pixel + 1] / 255;
        colors[index * 4 + 2] = decoded.data[pixel + 2] / 255;
        colors[index * 4 + 3] = decoded.data[pixel + 3] / 255;
      }
      primitive.setAttribute(
        'COLOR_0',
        document
          .createAccessor(`${mesh.getName()}_vertex_color`)
          .setType(Accessor.Type.VEC4)
          .setArray(colors),
      );
    }
  }

  for (const material of root.listMaterials()) {
    material.setBaseColorTexture(null);
    material.setBaseColorFactor([1, 1, 1, 1]);
  }
  sourceTexture.dispose();
}

// Do not run resample() here. These Quaternius clips use short baked keyframe
// sequences and resampling collapses visible motion to identical endpoints.
await document.transform(dedup(), prune());
await io.write(path.resolve(output), document);
console.log(`${path.basename(output)}: ${root.listAnimations().map((clip) => clip.getName()).join(', ')}`);
