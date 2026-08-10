import { Accessor, NodeIO } from '@gltf-transform/core';
import { dedup, prune } from '@gltf-transform/functions';
import sharp from 'sharp';
import { fileURLToPath } from 'node:url';

const input = fileURLToPath(new URL('../assets/characters/Rogue_Hooded.glb', import.meta.url));
const output = fileURLToPath(new URL('../assets/characters/Rogue_Hooded.mobile.glb', import.meta.url));
const io = new NodeIO();
const document = await io.read(input);
const root = document.getRoot();
const sourceTexture = root.listTextures()[0];
const sourceImage = sourceTexture.getImage();
const decoded = await sharp(sourceImage).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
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
    const accessor = document
      .createAccessor(`${mesh.getName()}_vertex_color`)
      .setType(Accessor.Type.VEC4)
      .setArray(colors);
    primitive.setAttribute('COLOR_0', accessor);
  }
}

for (const material of root.listMaterials()) {
  material.setBaseColorTexture(null);
  material.setBaseColorFactor([1, 1, 1, 1]);
}
sourceTexture.dispose();
await document.transform(dedup(), prune());
await io.write(output, document);

console.log(`Wrote texture-free mobile model: ${output}`);
