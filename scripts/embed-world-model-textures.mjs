import fs from 'node:fs/promises';
import path from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';

const root = process.cwd();
const sources = [
  ['watercraft', 'boat-fishing-small.glb', 'boat-fishing.glb'],
  ['watercraft', 'buoy.glb', 'buoy.glb'],
  ['watercraft', 'ramp-wide.glb', 'water-ramp.glb'],
  ['watercraft', 'boat-row-large.glb', 'water-wreck.glb'],
  ['watercraft', 'cargo-pile-b.glb', 'water-cargo.glb'],
  ['survival', 'fish.glb', 'fish.glb'],
  ['survival', 'tree-log.glb', 'tree-log.glb'],
  ['survival', 'rock-a.glb', 'rock-a.glb'],
  ['survival', 'rock-b.glb', 'rock-b.glb'],
  ['survival', 'rock-c.glb', 'rock-c.glb'],
  ['survival', 'floor-hole.glb', 'cave-floor-hole.glb'],
  ['survival', 'barrel.glb', 'cave-barrel.glb'],
  ['survival', 'chest.glb', 'cave-chest.glb'],
  ['dungeon', 'gate-metal-bars.glb', 'cave-gate.glb'],
  ['train', 'train-carriage-coal.glb', 'cave-minecart.glb'],
];

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
for (const [pack, sourceName, outputName] of sources) {
  const source = path.join(root, '.asset-downloads', pack, 'Models', 'GLB format', sourceName);
  const output = path.join(root, 'assets', 'world-models', outputName);
  const document = await io.read(source);
  const binary = await io.writeBinary(document);
  await fs.writeFile(output, Buffer.from(binary));
  process.stdout.write(`${outputName}: ${binary.byteLength} bytes\n`);
}
