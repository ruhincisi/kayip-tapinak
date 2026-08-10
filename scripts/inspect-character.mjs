import { NodeIO } from '@gltf-transform/core';
import { fileURLToPath } from 'node:url';

const input = process.argv[2]
  ? process.argv[2]
  : fileURLToPath(new URL('../assets/characters/Rogue.glb', import.meta.url));
const document = await new NodeIO().read(input);

console.log('Meshes:', document.getRoot().listMeshes().map((item) => item.getName()));
console.log(
  'Materials:',
  document.getRoot().listMaterials().map((item) => ({
    name: item.getName(),
    color: item.getBaseColorFactor(),
    texture: item.getBaseColorTexture()?.getName() || null,
  })),
);
console.log('Textures:', document.getRoot().listTextures().map((item) => ({
  name: item.getName(),
  mimeType: item.getMimeType(),
  size: item.getSize(),
})));
console.log('Animations:', document.getRoot().listAnimations().map((item) => ({
  name: item.getName(),
  channels: item.listChannels().length,
})));
