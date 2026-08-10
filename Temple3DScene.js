import React, { useEffect, useRef } from 'react';
import { StyleSheet } from 'react-native';
import { GLView } from 'expo-gl';
import { Asset } from 'expo-asset';
import * as FileSystem from 'expo-file-system/legacy';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

const ROAD_LENGTH = 170;
const SLAB_COUNT = 22;
const SLAB_LENGTH = ROAD_LENGTH / SLAB_COUNT;
const ROAD_WIDTH = 5.15;
const ROAD_EDGE_X = 2.82;
const WATERFALL_ANGLE = 0.082;
const WATERFALL_SLOPE = Math.tan(WATERFALL_ANGLE);
const WATERFALL_CENTER_Y = -6.72;
const CHARACTER_ASSETS = {
  rogue: require('./assets/characters/Rogue.glb'),
  mage: require('./assets/characters/Mage.glb'),
  knight: require('./assets/characters/Knight.glb'),
  barbarian: require('./assets/characters/Barbarian.glb'),
};
const ENVIRONMENT_ASSETS = {
  bridge: require('./assets/environment/bridge-straight-pillar.glb'),
  doorway: require('./assets/environment/wall-doorway.glb'),
  gate: require('./assets/environment/wall-narrow-gate.glb'),
  stairs: require('./assets/environment/stairs-stone.glb'),
  towerArch: require('./assets/environment/tower-square-arch.glb'),
  towerOpen: require('./assets/environment/tower-square-mid-open.glb'),
  wallPillar: require('./assets/environment/wall-pillar.glb'),
  rocksLarge: require('./assets/environment/rocks-large.glb'),
  boatFishing: require('./assets/world-models/boat-fishing.glb'),
  buoy: require('./assets/world-models/buoy.glb'),
  fish: require('./assets/world-models/fish.glb'),
  treeLog: require('./assets/world-models/tree-log.glb'),
  rockA: require('./assets/world-models/rock-a.glb'),
  rockB: require('./assets/world-models/rock-b.glb'),
  rockC: require('./assets/world-models/rock-c.glb'),
  caveFloorHole: require('./assets/world-models/cave-floor-hole.glb'),
  waterRamp: require('./assets/world-models/water-ramp.glb'),
  waterWreck: require('./assets/world-models/water-wreck.glb'),
  waterCargo: require('./assets/world-models/water-cargo.glb'),
  caveBarrel: require('./assets/world-models/cave-barrel.glb'),
  caveChest: require('./assets/world-models/cave-chest.glb'),
  caveGate: require('./assets/world-models/cave-gate.glb'),
  caveMinecart: require('./assets/world-models/cave-minecart.glb'),
  waterRowboat: require('./assets/kenney-next/water-rowboat.glb'),
  waterBuoyFlag: require('./assets/kenney-next/water-buoy-flag.glb'),
  waterCargoPile: require('./assets/kenney-next/water-cargo-pile.glb'),
  natureCaveMouth: require('./assets/kenney-next/nature-cave-mouth.glb'),
  natureMountainRock: require('./assets/kenney-next/nature-mountain-rock.glb'),
  natureWaterfallCliff: require('./assets/kenney-next/nature-waterfall-cliff.glb'),
  natureWaterfallTop: require('./assets/kenney-next/nature-waterfall-top.glb'),
  natureHangingMoss: require('./assets/kenney-next/nature-hanging-moss.glb'),
  natureTempleRock: require('./assets/kenney-next/nature-temple-rock.glb'),
};
const CORE_ENVIRONMENT_KEYS = ['bridge', 'doorway', 'gate', 'stairs', 'towerArch', 'towerOpen', 'wallPillar', 'rocksLarge', 'caveFloorHole', 'natureTempleRock'];
const WATER_ENVIRONMENT_KEYS = ['boatFishing', 'buoy', 'fish', 'treeLog', 'rockA', 'rockB', 'rockC', 'waterRamp', 'waterWreck', 'waterCargo', 'waterRowboat', 'waterBuoyFlag', 'waterCargoPile', 'natureWaterfallCliff', 'natureWaterfallTop', 'natureHangingMoss'];
const CAVE_ENVIRONMENT_KEYS = ['rockA', 'rockB', 'rockC', 'caveFloorHole', 'caveBarrel', 'caveChest', 'caveGate', 'caveMinecart', 'natureCaveMouth', 'natureMountainRock'];
const ENVIRONMENT_MODEL_SPECS = {
  gap: ['caveFloorHole', 5.1, 0.42, 3.3],
  arch: ['doorway', 5.05, 3.25, 1.35],
  movingGate: ['gate', 5.0, 3.35, 1.25],
  swingingPillar: ['wallPillar', 4.75, 0.72, 0.82],
  narrow: ['bridge', 3.25, 1.0, 5.2],
  suspensionBridge: ['bridge', 5.0, 1.35, 5.1],
  stairs: ['stairs', 5.0, 1.0, 4.35],
  tunnel: ['towerArch', 5.15, 3.35, 3.0],
  collapsingArch: ['towerArch', 5.15, 3.35, 3.0],
  boat: ['waterRowboat', 3.7, 2.15, 4.6],
  buoy: ['waterBuoyFlag', 1.85, 3.25, 2.0],
  waterRock: ['rockA', 2.95, 2.35, 3.35],
  floatingLog: ['treeLog', 3.45, 1.4, 2.15],
  fallingRock: ['rockC', 1.9, 1.9, 1.9],
  undergroundRiver: ['caveFloorHole', 5.15, 0.45, 3.2],
  shipwreck: ['waterCargoPile', 3.6, 1.8, 3.5],
  caveCart: ['caveMinecart', 2.5, 1.9, 2.95],
  stoneTrap: ['caveGate', 4.9, 3.0, 1.2],
  caveBarrel: ['caveBarrel', 1.85, 2.05, 1.85],
  caveChest: ['caveChest', 2.3, 1.82, 1.95],
  fallenColumn: ['wallPillar', 4.7, 0.82, 1.05],
  statue: ['towerOpen', 1.5, 1.12, 1.5],
  crumble: ['rocksLarge', 4.8, 0.75, 2.8],
  blade: ['gate', 4.75, 2.8, 1.0],
  wallRun: ['wallPillar', 1.0, 3.4, 4.8],
  rockBarrier: ['natureTempleRock', 2.25, 1.9, 2.35],
};
const TEMPLE_MODEL_ONLY_KINDS = new Set([
  'gap', 'arch', 'movingGate', 'swingingPillar', 'narrow',
  'suspensionBridge', 'stairs', 'tunnel', 'collapsingArch',
  'fallenColumn', 'statue', 'crumble', 'blade', 'wallRun',
  'rockBarrier',
]);
const TEMPLE_JUMP_KINDS = new Set(['gap', 'crumble', 'swingingPillar', 'fallenColumn', 'statue']);
const TEMPLE_SLIDE_KINDS = new Set(['arch', 'movingGate', 'tunnel', 'collapsingArch', 'blade']);
const CHARACTER_ANIMATIONS = {
  idle: 'Idle',
  run: 'Run',
  jump: 'Jump',
  slide: 'Roll',
  death: 'Death',
};

function material(color, roughness = 0.85) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness: 0.02 });
}

function createStoneTextures(size = 64) {
  const colorPixels = new Uint8Array(size * size * 4);
  const heightPixels = new Uint8Array(size * size * 4);
  let seed = 9173;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  const chips = Array.from({ length: 18 }, () => ({
    x: random() * size,
    y: random() * size,
    radius: 1.5 + random() * 5,
  }));
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const broad = Math.sin(x * 0.16) * 5 + Math.sin(y * 0.21) * 4 + Math.sin((x + y) * 0.09) * 3;
      const grain = (random() - 0.5) * 22;
      let chipShade = 0;
      chips.forEach((chip) => {
        const dx = Math.abs(x - chip.x);
        const dy = Math.abs(y - chip.y);
        if (dx + dy < chip.radius) chipShade -= (chip.radius - dx - dy) * 4.2;
      });
      const crackA = Math.abs(y - (size * 0.27 + Math.sin(x * 0.19) * 2.4)) < 0.72 && x > size * 0.18 && x < size * 0.66;
      const crackB = Math.abs(x - (size * 0.76 + Math.sin(y * 0.24) * 1.7)) < 0.62 && y > size * 0.48;
      const crackShade = crackA || crackB ? -52 : 0;
      const tone = Math.max(72, Math.min(214, 158 + broad + grain + chipShade + crackShade));
      const height = Math.max(28, Math.min(225, 146 + broad * 1.7 + grain * 0.7 + chipShade * 2 + crackShade * 1.6));
      const offset = (y * size + x) * 4;
      colorPixels[offset] = tone;
      colorPixels[offset + 1] = Math.max(0, tone - 5);
      colorPixels[offset + 2] = Math.max(0, tone - 13);
      colorPixels[offset + 3] = 255;
      heightPixels[offset] = height;
      heightPixels[offset + 1] = height;
      heightPixels[offset + 2] = height;
      heightPixels[offset + 3] = 255;
    }
  }
  const color = new THREE.DataTexture(colorPixels, size, size, THREE.RGBAFormat);
  const bump = new THREE.DataTexture(heightPixels, size, size, THREE.RGBAFormat);
  [color, bump].forEach((texture) => {
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(2.2, 3.4);
    texture.magFilter = THREE.LinearFilter;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.generateMipmaps = true;
    texture.needsUpdate = true;
  });
  color.colorSpace = THREE.SRGBColorSpace;
  return { color, bump };
}

function applyStoneSurface(surface, textures, bumpScale = 0.055) {
  surface.map = textures.color;
  surface.bumpMap = textures.bump;
  surface.bumpScale = bumpScale;
  surface.roughness = 0.91;
  surface.needsUpdate = true;
}

function mesh(geometry, surface, x, y, z, parent) {
  const item = new THREE.Mesh(geometry, surface);
  item.position.set(x, y, z);
  item.castShadow = false;
  item.receiveShadow = true;
  parent.add(item);
  return item;
}

async function readAssetBuffer(moduleReference) {
  const asset = Asset.fromModule(moduleReference);
  await asset.downloadAsync();
  const uri = asset.localUri || asset.uri;
  try {
    const response = await fetch(uri);
    if (!response.ok) throw new Error(`Asset fetch failed: ${response.status}`);
    return await response.arrayBuffer();
  } catch {
    const encoded = await FileSystem.readAsStringAsync(uri, { encoding: FileSystem.EncodingType.Base64 });
    const binary = globalThis.atob(encoded);
    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
    return bytes.buffer;
  }
}

function stripExternalTextureReferences(buffer) {
  const source = new Uint8Array(buffer);
  if (source.length < 20) return buffer;
  const view = new DataView(source.buffer, source.byteOffset, source.byteLength);
  if (view.getUint32(0, true) !== 0x46546c67 || view.getUint32(16, true) !== 0x4e4f534a) return buffer;
  const jsonLength = view.getUint32(12, true);
  const decoder = new TextDecoder();
  const jsonText = decoder.decode(source.subarray(20, 20 + jsonLength)).replace(/\u0000/g, '').trim();
  const document = JSON.parse(jsonText);
  // Expo GL cannot reliably turn GLB image bufferViews or Asset-module objects
  // into browser Image instances. Preserve material base colors and remove all
  // texture slots before GLTFLoader sees the document.
  if (!document.images?.length && !document.textures?.length) return buffer;
  document.materials?.forEach((entry) => {
    delete entry.normalTexture;
    delete entry.occlusionTexture;
    delete entry.emissiveTexture;
    if (entry.pbrMetallicRoughness) {
      delete entry.pbrMetallicRoughness.baseColorTexture;
      delete entry.pbrMetallicRoughness.metallicRoughnessTexture;
    }
  });
  delete document.textures;
  delete document.images;
  delete document.samplers;
  const encoded = new TextEncoder().encode(JSON.stringify(document));
  if (encoded.length > jsonLength) return buffer;
  const cleaned = new Uint8Array(source);
  cleaned.fill(0x20, 20, 20 + jsonLength);
  cleaned.set(encoded, 20);
  return cleaned.buffer;
}

async function loadGLB(moduleReference, removeExternalTextures = false) {
  const source = await readAssetBuffer(moduleReference);
  const buffer = removeExternalTextures ? stripExternalTextureReferences(source) : source;
  return await new Promise((resolve, reject) => new GLTFLoader().parse(buffer, '', resolve, reject));
}

function fittedModel(template, targetWidth, targetHeight, targetDepth, tint = 0xb7a786) {
  if (!template) return null;
  const clone = template.clone(true);
  clone.traverse((node) => {
    if (!node.isMesh) return;
    node.castShadow = true;
    node.receiveShadow = true;
    if (node.material) {
      const tuneMaterial = (source) => {
        const tuned = source.clone();
        tuned.color?.multiply(new THREE.Color(tint));
        tuned.roughness = 0.84;
        tuned.metalness = 0.03;
        return tuned;
      };
      node.material = Array.isArray(node.material) ? node.material.map(tuneMaterial) : tuneMaterial(node.material);
    }
  });
  const initialBox = new THREE.Box3().setFromObject(clone);
  const size = initialBox.getSize(new THREE.Vector3());
  const scale = Math.min(
    targetWidth / Math.max(0.01, size.x),
    targetHeight / Math.max(0.01, size.y),
    targetDepth / Math.max(0.01, size.z)
  );
  clone.scale.setScalar(scale);
  const fittedBox = new THREE.Box3().setFromObject(clone);
  const center = fittedBox.getCenter(new THREE.Vector3());
  clone.position.set(-center.x, -fittedBox.min.y, -center.z);
  clone.userData.assetModel = true;
  return clone;
}

function attachEnvironmentSkin(obstacle, kind, templates) {
  if (obstacle.children.some((child) => child.userData.assetModel)) return;
  if (kind === 'fishSchool') {
    const fishTemplate = templates.get('fish');
    if (!fishTemplate) return;
    obstacle.children.forEach((child) => { child.visible = false; });
    for (let index = 0; index < 7; index += 1) {
      const fish = fittedModel(fishTemplate, 0.42, 0.28, 0.72, index % 2 ? 0x9fd1c4 : 0xe3bd70);
      if (!fish) continue;
      fish.position.set((index % 3 - 1) * 0.46, 0.02 + Math.floor(index / 3) * 0.24, (index % 2) * 0.46 - 0.23);
      fish.userData.fishIndex = index;
      fish.userData.baseX = fish.position.x;
      fish.userData.baseY = fish.position.y;
      obstacle.add(fish);
    }
    return;
  }
  const spec = ENVIRONMENT_MODEL_SPECS[kind];
  if (!spec) return;
  const [assetKey, width, height, depth] = spec;
  const worldTints = {
    boat: 0x8f542d,
    buoy: 0xe06a2f,
    waterRock: 0x536b68,
    floatingLog: 0x754522,
    fallingRock: 0x5d6258,
    undergroundRiver: 0x4d6868,
    shipwreck: 0x815034,
    caveCart: 0x6f5034,
    stoneTrap: 0x5c625b,
    caveBarrel: 0x81512d,
    caveChest: 0x9b6635,
    fallenColumn: 0x8b7958,
    statue: 0x817250,
    crumble: 0x796341,
    blade: 0x645744,
    wallRun: 0x8b734c,
    rockBarrier: 0x6f6756,
  };
  const assetSkin = fittedModel(templates.get(assetKey), width, height, depth, worldTints[kind] || 0xb7a786);
  if (!assetSkin) return;
  // Temple obstacles are now fully model-driven. Other worlds retain their
  // procedural effect layers (water surface, trap arm, glow, etc.).
  if (TEMPLE_MODEL_ONLY_KINDS.has(kind)) {
    obstacle.children.forEach((child) => { child.visible = false; });
  }
  assetSkin.position.y = 0.02;
  assetSkin.userData.baseAssetY = 0.02;
  if (kind === 'wallRun') assetSkin.rotation.z = Math.PI / 2;
  obstacle.add(assetSkin);

  // Purely visual 3D movement language: gold upward chevrons sit on low
  // hurdles, turquoise downward chevrons hang inside overhead obstacles.
  // They remain part of the world (not UI text) and do not affect collision.
  const cueType = TEMPLE_JUMP_KINDS.has(kind) ? 'jump' : TEMPLE_SLIDE_KINDS.has(kind) ? 'slide' : null;
  if (cueType) {
    const cueColor = cueType === 'jump' ? 0xf2b544 : 0x42d7c6;
    const cueMaterial = new THREE.MeshStandardMaterial({
      color: cueColor,
      emissive: cueColor,
      emissiveIntensity: 1.15,
      roughness: 0.38,
      transparent: true,
      opacity: 0.94,
      depthWrite: false,
    });
    const cue = new THREE.Group();
    cue.userData.actionCue = cueType;
    cue.userData.baseY = cueType === 'jump' ? 0.28 : 1.78;
    cue.position.set(0, cue.userData.baseY, depth * 0.52 + 0.08);
    const direction = cueType === 'jump' ? 1 : -1;
    for (let side = -1; side <= 1; side += 2) {
      const bar = mesh(new RoundedBoxGeometry(0.72, 0.13, 0.09, 2, 0.04), cueMaterial, side * 0.25, 0, 0, cue);
      bar.rotation.z = direction * side * 0.62;
    }
    obstacle.add(cue);
  }
}

function buildRunner() {
  const runner = new THREE.Group();
  const skin = material(0xb96f49);
  const cloth = material(0xd18a32);
  const dark = material(0x172d25);
  const leather = material(0x5d4028);

  mesh(new THREE.SphereGeometry(0.3, 20, 16), skin, 0, 2.02, -0.04, runner);
  const hood = mesh(new THREE.SphereGeometry(0.38, 20, 14), dark, 0, 2.1, 0.03, runner);
  hood.scale.set(1, 0.72, 1);
  const face = mesh(new THREE.BoxGeometry(0.34, 0.16, 0.08), skin, 0, 2.02, -0.3, runner);
  face.rotation.x = -0.08;
  mesh(new THREE.BoxGeometry(0.68, 1.02, 0.4), cloth, 0, 1.28, 0, runner);
  mesh(new THREE.BoxGeometry(0.54, 0.7, 0.32), leather, 0, 1.35, 0.32, runner);
  const belt = mesh(new THREE.BoxGeometry(0.76, 0.13, 0.46), material(0x9f3028), 0, 0.88, 0, runner);
  belt.rotation.z = -0.08;

  const limbs = [];
  [-1, 1].forEach((side) => {
    const arm = mesh(new THREE.CapsuleGeometry(0.09, 0.74, 6, 10), skin, side * 0.46, 1.34, 0, runner);
    arm.rotation.z = side * 0.2;
    const leg = mesh(new THREE.CapsuleGeometry(0.11, 0.78, 6, 10), dark, side * 0.2, 0.34, 0, runner);
    const boot = mesh(new THREE.BoxGeometry(0.25, 0.18, 0.42), leather, side * 0.2, -0.16, -0.09, runner);
    boot.rotation.y = side * 0.04;
    limbs.push(arm, leg);
  });
  runner.userData.limbs = limbs;
  runner.scale.setScalar(0.88);
  return runner;
}

function buildScene(width, height) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x829493);
  scene.fog = new THREE.FogExp2(0x829493, 0.014);

  const camera = new THREE.PerspectiveCamera(58, width / height, 0.1, 260);
  camera.position.set(0, 5.2, 10.4);
  camera.lookAt(0, 1.05, -10);

  scene.add(new THREE.HemisphereLight(0xd6c997, 0x122a28, 2.3));
  const sun = new THREE.DirectionalLight(0xffc86d, 3.4);
  sun.position.set(-7, 14, 8);
  sun.castShadow = true;
  sun.shadow.mapSize.set(512, 512);
  sun.shadow.camera.left = -12;
  sun.shadow.camera.right = 12;
  sun.shadow.camera.top = 18;
  sun.shadow.camera.bottom = -5;
  scene.add(sun);

  const world = new THREE.Group();
  scene.add(world);
  const stone = material(0x745f3d);
  const stoneWarm = material(0x806a43);
  const stoneCool = material(0x695a3f);
  const brickStone = material(0x9a7b47);
  const stoneEdge = material(0x493b25);
  const cliff = material(0x173738);
  const moss = material(0x315b36);
  const jumpCue = new THREE.MeshStandardMaterial({ color: 0xd58b2a, emissive: 0x6c2b08, emissiveIntensity: 0.75, roughness: 0.7 });
  const slideCue = new THREE.MeshStandardMaterial({ color: 0x3d91a5, emissive: 0x123f52, emissiveIntensity: 0.65, roughness: 0.65 });
  const stoneTextures = createStoneTextures();
  [stone, stoneWarm, stoneCool, brickStone].forEach((surface) => applyStoneSurface(surface, stoneTextures, 0.065));
  applyStoneSurface(stoneEdge, stoneTextures, 0.085);
  const sharedMaterials = new Set([stone, stoneWarm, stoneCool, brickStone, stoneEdge, cliff, moss, jumpCue, slideCue]);
  const slabs = [];
  const roadSlabGeometry = new RoundedBoxGeometry(ROAD_WIDTH, 0.72, SLAB_LENGTH + 0.16, 2, 0.075);
  const roadEdgeGeometry = new RoundedBoxGeometry(0.5, 0.9, SLAB_LENGTH + 0.16, 2, 0.06);

  for (let i = 0; i < SLAB_COUNT; i += 1) {
    const z = 6 - i * SLAB_LENGTH;
    const roadSurface = i % 5 === 0 ? stoneCool : i % 3 === 0 ? stoneWarm : stone;
    const slab = mesh(roadSlabGeometry, roadSurface, 0, -0.36, z, world);
    slab.userData.roadIndex = i;
    slabs.push(slab);
    mesh(roadEdgeGeometry, stoneEdge, -ROAD_EDGE_X, 0.08, 0, slab);
    mesh(roadEdgeGeometry, stoneEdge, ROAD_EDGE_X, 0.08, 0, slab);
    // Keep the running surface continuous and unobstructed. Stone detail comes
    // from the shared material maps instead of hundreds of tiny meshes.
  }

  const waterMaterial = new THREE.ShaderMaterial({
    depthWrite: false,
    vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `varying vec2 vUv;
      void main(){
        vec2 p=vUv*vec2(9.0,28.0);
        float n=sin(p.x*1.7+sin(p.y*0.63))*0.5+sin(p.y*1.23-p.x*0.48)*0.28+sin((p.x+p.y)*2.1)*0.12;
        float cloud=smoothstep(-0.28,0.62,n);
        vec3 shadow=vec3(0.48,0.57,0.57);
        vec3 light=vec3(0.78,0.82,0.79);
        gl_FragColor=vec4(mix(shadow,light,cloud),1.0);
      }`,
    side: THREE.DoubleSide,
  });
  const waterGeometry = new THREE.PlaneGeometry(120, ROAD_LENGTH + 80, 1, 1);
  const water = mesh(waterGeometry, waterMaterial, 0, -3.7, -85, world);
  water.rotation.x = -Math.PI / 2;
  const sectionWater = mesh(
    new THREE.PlaneGeometry(12.5, ROAD_LENGTH + 55, 16, 56),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: { time: { value: 0 } },
      vertexShader: `uniform float time; varying float vWave; varying vec2 vUv;
        void main(){
          vUv=uv;
          vec3 p=position;
          float a=sin(position.x*0.42+time*1.7)*0.11;
          float b=sin(position.y*0.19-position.x*0.16+time*1.15)*0.08;
          p.z=a+b; vWave=a+b;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.0);
        }`,
      fragmentShader: `varying float vWave; varying vec2 vUv;
        void main(){
          float foam=smoothstep(0.11,0.19,vWave);
          float streak=pow(max(0.0,sin((vUv.y*42.0+vUv.x*8.0)*3.14159)),18.0)*0.16;
          vec3 deep=vec3(0.035,0.25,0.31);
          vec3 crest=vec3(0.18,0.54,0.58);
          vec3 color=mix(deep,crest,smoothstep(-0.17,0.18,vWave));
          color=mix(color,vec3(0.72,0.94,0.91),foam+streak);
          gl_FragColor=vec4(color,0.78);
        }`,
    }),
    0,
    0.27,
    -78,
    world
  );
  // The water route is a continuous downhill waterfall, not a flat sea.
  sectionWater.rotation.x = -Math.PI / 2 - WATERFALL_ANGLE;
  sectionWater.position.y = WATERFALL_CENTER_Y;
  sectionWater.visible = false;
  const waterDecor = new THREE.Group();
  waterDecor.visible = false;
  world.add(waterDecor);
  const cavePath = new THREE.Group();
  cavePath.visible = false;
  const caveSlabs = [];
  const caveFloorMaterials = [material(0x353932, 0.98), material(0x41443a, 0.99), material(0x292e2a, 0.98)];
  for (let index = 0; index < SLAB_COUNT; index += 1) {
    const caveSlab = mesh(
      new RoundedBoxGeometry(5.25 - (index % 4) * 0.12, 0.58 + (index % 3) * 0.08, SLAB_LENGTH + 0.22, 1, 0.12),
      caveFloorMaterials[index % caveFloorMaterials.length],
      ((index % 3) - 1) * 0.08,
      -0.28 - (index % 5 === 0 ? 0.07 : 0),
      6 - index * SLAB_LENGTH,
      cavePath
    );
    caveSlab.rotation.y = ((index % 5) - 2) * 0.008;
    caveSlabs.push(caveSlab);
  }
  world.add(cavePath);
  const caveShell = mesh(
    new THREE.BoxGeometry(17, 10, ROAD_LENGTH + 25),
    new THREE.MeshStandardMaterial({ color: 0x19211f, roughness: 1, side: THREE.BackSide }),
    0,
    4.0,
    -78,
    world
  );
  caveShell.visible = false;
  const caveLight = new THREE.PointLight(0xe28a3c, 7, 24, 1.7);
  caveLight.position.set(0, 3.1, -5);
  caveLight.visible = false;
  world.add(caveLight);
  const caveDecor = new THREE.Group();
  caveDecor.visible = false;
  const caveRock = material(0x343a34, 0.98);
  for (let index = 0; index < 14; index += 1) {
    const side = index % 2 ? -1 : 1;
    const spike = mesh(new THREE.ConeGeometry(0.42 + (index % 3) * 0.13, 1.5 + (index % 4) * 0.35, 7), caveRock, side * (3.6 + (index % 3) * 0.55), 7.8, 2 - index * 11.5, caveDecor);
    spike.rotation.z = Math.PI;
    spike.userData.courseScroll = true;
  }
  const caveTorches = [];
  for (let index = 0; index < 8; index += 1) {
    const side = index % 2 ? -1 : 1;
    const z = -4 - index * 19;
    const sconce = new THREE.Group();
    sconce.position.set(side * 3.25, 2.15, z);
    sconce.userData.courseScroll = true;
    const handle = mesh(new THREE.CylinderGeometry(0.055, 0.075, 0.7, 7), material(0x38251a, 0.92), 0, -0.28, 0, sconce);
    handle.rotation.z = side * 0.32;
    const flame = mesh(new THREE.ConeGeometry(0.15, 0.48, 9), new THREE.MeshBasicMaterial({ color: 0xffa52f }), 0, 0.24, 0, sconce);
    flame.userData.caveFlame = true;
    flame.userData.phase = index * 0.83;
    if (index % 3 === 0) {
      const light = new THREE.PointLight(0xff8a32, 4.8, 17, 1.9);
      light.position.set(0, 0.15, 0.2);
      light.userData.caveTorchLight = true;
      light.userData.phase = index;
      sconce.add(light);
    }
    caveDecor.add(sconce);
    caveTorches.push(sconce);
  }
  world.add(caveDecor);
  const portalGate = new THREE.Group();
  portalGate.visible = false;
  const portalStone = material(0x3b493f, 0.78);
  const portalGlow = new THREE.MeshStandardMaterial({ color: 0x5be0c1, emissive: 0x27b89a, emissiveIntensity: 3.2, transparent: true, opacity: 0.9, roughness: 0.3 });
  const templeGate = new THREE.Group();
  mesh(new THREE.CylinderGeometry(0.48, 0.62, 4.6, 9), portalStone, -2.45, 2.08, 0, templeGate);
  mesh(new THREE.CylinderGeometry(0.48, 0.62, 4.6, 9), portalStone, 2.45, 2.08, 0, templeGate);
  const portalRing = mesh(new THREE.TorusGeometry(2.48, 0.17, 10, 40, Math.PI), portalGlow, 0, 2.25, 0, templeGate);
  portalRing.rotation.z = Math.PI;
  const portalVeil = mesh(new THREE.CircleGeometry(2.18, 32, 0, Math.PI), new THREE.MeshBasicMaterial({ color: 0x47cdb7, transparent: true, opacity: 0.25, side: THREE.DoubleSide, depthWrite: false }), 0, 2.23, 0.08, templeGate);
  portalVeil.rotation.z = Math.PI;
  portalGate.add(templeGate);

  const caveGate = new THREE.Group();
  const caveGateRock = material(0x292f2a, 0.99);
  for (let rock = 0; rock < 13; rock += 1) {
    const angle = Math.PI * (rock / 12);
    const stonePiece = mesh(new THREE.DodecahedronGeometry(0.68 + (rock % 3) * 0.16, 0), caveGateRock, Math.cos(angle) * 2.65, 0.1 + Math.sin(angle) * 2.78, 0, caveGate);
    stonePiece.scale.set(1.15, 1.35, 1.2);
    stonePiece.rotation.set(rock * 0.11, rock * 0.17, -angle * 0.16);
  }
  const caveDarkness = mesh(new THREE.CircleGeometry(2.42, 30, 0, Math.PI), new THREE.MeshBasicMaterial({ color: 0x050807, transparent: true, opacity: 0.96, side: THREE.DoubleSide }), 0, 2.42, 0.12, caveGate);
  caveDarkness.rotation.z = Math.PI;
  portalGate.add(caveGate);

  const caveExitGate = new THREE.Group();
  for (let rock = 0; rock < 11; rock += 1) {
    const angle = Math.PI * (rock / 10);
    const stonePiece = mesh(new THREE.DodecahedronGeometry(0.62 + (rock % 2) * 0.18, 0), caveGateRock, Math.cos(angle) * 2.55, 0.08 + Math.sin(angle) * 2.7, 0, caveExitGate);
    stonePiece.scale.set(1.15, 1.25, 1.1);
  }
  const caveDaylight = mesh(new THREE.CircleGeometry(2.3, 30, 0, Math.PI), new THREE.MeshBasicMaterial({ color: 0xe5d69d, transparent: true, opacity: 0.86, side: THREE.DoubleSide, depthWrite: false }), 0, 2.33, 0.12, caveExitGate);
  caveDaylight.rotation.z = Math.PI;
  caveExitGate.userData.daylight = caveDaylight;
  portalGate.add(caveExitGate);

  const waterGate = new THREE.Group();
  const dockStone = material(0x596d65, 0.9);
  // This is a broken cliff lip, not a portal. The runner leaves the stone
  // road here and falls into the waterfall below.
  mesh(new RoundedBoxGeometry(5.2, 0.48, 1.55, 2, 0.12), dockStone, 0, -0.24, 0.15, waterGate);
  for (let side = -1; side <= 1; side += 2) {
    for (let level = 0; level < 3; level += 1) {
      const cliffRock = mesh(new THREE.DodecahedronGeometry(0.72 + (level % 2) * 0.16, 1), dockStone, side * (2.85 + (level % 2) * 0.2), -0.2 - level * 0.42, -0.35 - level * 0.5, waterGate);
      cliffRock.scale.set(1.25, 0.82, 1.45);
      cliffRock.rotation.set(level * 0.17, side * level * 0.21, side * 0.1);
    }
  }
  const waterCurtain = mesh(new THREE.PlaneGeometry(5.35, 1.8, 10, 8), new THREE.MeshBasicMaterial({ color: 0x8edbd9, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false }), 0, -1.25, -0.55, waterGate);
  const waterfallRamp = mesh(new THREE.PlaneGeometry(6.2, 22, 10, 28), new THREE.MeshStandardMaterial({ color: 0x287f91, emissive: 0x123e49, emissiveIntensity: 0.55, transparent: true, opacity: 0.9, roughness: 0.2, side: THREE.DoubleSide }), 0, -2.3, -10.4, waterGate);
  waterfallRamp.rotation.x = -Math.PI / 2 - 0.18;
  waterGate.userData.proceduralRamp = waterfallRamp;
  portalGate.add(waterGate);

  const waterExitGate = new THREE.Group();
  const exitRock = material(0x3f514c, 0.98);
  for (let side = -1; side <= 1; side += 2) {
    const cliffPost = mesh(new THREE.DodecahedronGeometry(1.15, 1), exitRock, side * 2.7, 0.7, 0, waterExitGate);
    cliffPost.scale.set(1.15, 1.9, 1.5);
  }
  mesh(new RoundedBoxGeometry(5.1, 0.42, 1.5, 2, 0.1), exitRock, 0, -0.12, 0, waterExitGate);
  const exitFall = mesh(new THREE.PlaneGeometry(5.2, 5.8), new THREE.MeshBasicMaterial({ color: 0xb9e3df, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false }), 0, -2.65, 0.42, waterExitGate);
  const exitMist = mesh(new THREE.CircleGeometry(2.9, 28), new THREE.MeshBasicMaterial({ color: 0xe5efea, transparent: true, opacity: 0.34, depthWrite: false }), 0, -0.25, -0.45, waterExitGate);
  exitMist.rotation.x = -Math.PI / 2;
  waterExitGate.userData.fall = exitFall;
  waterExitGate.userData.mist = exitMist;
  portalGate.add(waterExitGate);

  portalGate.userData.glow = portalGlow;
  portalGate.userData.veil = portalVeil;
  portalGate.userData.waterCurtain = waterCurtain;
  portalGate.userData.gates = { temple: templeGate, cave: caveGate, caveExit: caveExitGate, water: waterGate, waterExit: waterExitGate };
  world.add(portalGate);
  const cloudBackdrop = mesh(new THREE.PlaneGeometry(150, 80), waterMaterial, 0, 18, -105, world);
  cloudBackdrop.renderOrder = -2;
  cloudBackdrop.userData.cloudLayer = true;
  // Layered canyon walls continue below the bridge, giving the abyss real depth.
  const canyonWalls = new THREE.Group();
  canyonWalls.visible = false;
  world.add(canyonWalls);
  const skyline = new THREE.Group();
  skyline.visible = false;
  world.add(skyline);
  const mistLayers = [];

  const runner = buildRunner();
  runner.position.set(0, 0.28, 3.25);
  world.add(runner);
  const swimWake = new THREE.Group();
  swimWake.visible = false;
  [0, 1].forEach((index) => {
    const wake = mesh(new THREE.TorusGeometry(0.45 + index * 0.25, 0.035, 6, 26, Math.PI * 1.35), new THREE.MeshBasicMaterial({ color: 0xc8f2ee, transparent: true, opacity: 0.55 - index * 0.16, depthWrite: false }), 0, 0.34, 3.55 + index * 0.36, swimWake);
    wake.rotation.x = Math.PI / 2;
    wake.rotation.z = Math.PI * 0.82;
  });
  world.add(swimWake);
  const waterContact = mesh(new THREE.TorusGeometry(0.56, 0.045, 7, 30), new THREE.MeshBasicMaterial({ color: 0xd8f3ef, transparent: true, opacity: 0.62, depthWrite: false }), 0, 0.31, 3.28, world);
  waterContact.rotation.x = Math.PI / 2;
  waterContact.visible = false;
  const bubblePositions = new Float32Array(54);
  for (let index = 0; index < bubblePositions.length; index += 3) {
    bubblePositions[index] = (Math.random() - 0.5) * 3.8;
    bubblePositions[index + 1] = -1.1 + Math.random() * 1.5;
    bubblePositions[index + 2] = 1.5 - Math.random() * 16;
  }
  const bubbleGeometry = new THREE.BufferGeometry();
  bubbleGeometry.setAttribute('position', new THREE.BufferAttribute(bubblePositions, 3));
  const bubbles = new THREE.Points(bubbleGeometry, new THREE.PointsMaterial({ color: 0xbfe8e5, size: 0.095, transparent: true, opacity: 0.72, depthWrite: false }));
  bubbles.visible = false;
  world.add(bubbles);
  const torchLight = new THREE.PointLight(0xff9b42, 0, 17, 1.8);
  torchLight.position.set(0.55, 1.7, 3.15);
  world.add(torchLight);
  const torchFlame = mesh(new THREE.SphereGeometry(0.095, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffb34f }), 0.55, 1.72, 3.15, world);
  torchFlame.visible = false;
  const runnerShadow = mesh(
    new THREE.CircleGeometry(0.62, 20),
    new THREE.MeshBasicMaterial({ color: 0x020504, transparent: true, opacity: 0.38, depthWrite: false }),
    0,
    0.235,
    3.25,
    world
  );
  runnerShadow.rotation.x = -Math.PI / 2;
  runnerShadow.receiveShadow = false;
  const dustPositions = new Float32Array(90);
  for (let i = 0; i < dustPositions.length; i += 3) {
    dustPositions[i] = (Math.random() - 0.5) * 0.75;
    dustPositions[i + 1] = 0.08 + Math.random() * 0.3;
    dustPositions[i + 2] = 3.35 + Math.random() * 1.5;
  }
  const dustGeometry = new THREE.BufferGeometry();
  dustGeometry.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
  const dust = new THREE.Points(
    dustGeometry,
    new THREE.PointsMaterial({ color: 0xc6a56c, size: 0.1, transparent: true, opacity: 0.42 })
  );
  world.add(dust);
  const speedLinePositions = new Float32Array(24 * 6);
  for (let line = 0; line < 24; line += 1) {
    const offset = line * 6;
    const side = line % 2 ? -1 : 1;
    const x = side * (3.2 + Math.random() * 3.4);
    const y = 0.35 + Math.random() * 4.4;
    const z = 5 - Math.random() * 70;
    speedLinePositions.set([x, y, z, x, y, z - 1.2 - Math.random() * 1.8], offset);
  }
  const speedLineGeometry = new THREE.BufferGeometry();
  speedLineGeometry.setAttribute('position', new THREE.BufferAttribute(speedLinePositions, 3));
  const speedLines = new THREE.LineSegments(
    speedLineGeometry,
    new THREE.LineBasicMaterial({ color: 0xdde5dc, transparent: true, opacity: 0.28, depthWrite: false })
  );
  speedLines.visible = false;
  world.add(speedLines);
  const junction = new THREE.Group();
  const cornerPad = mesh(new RoundedBoxGeometry(ROAD_WIDTH, 0.72, ROAD_WIDTH, 2, 0.075), stoneWarm, 0, -0.36, 0, junction);
  cornerPad.userData.cornerPad = true;
  junction.userData.cornerPad = cornerPad;
  for (let mark = -1; mark <= 1; mark += 1) {
    mesh(new THREE.BoxGeometry(0.08, 0.04, ROAD_WIDTH - 0.2), stoneEdge, mark * 1.68, 0.38, 0, cornerPad);
  }
  const branch = mesh(new RoundedBoxGeometry(20, 0.72, ROAD_WIDTH, 2, 0.075), stone, 0, -0.36, 0, junction);
  mesh(new RoundedBoxGeometry(20, 0.9, 0.5, 2, 0.06), stoneEdge, 0, 0.08, -ROAD_EDGE_X, branch);
  mesh(new RoundedBoxGeometry(20, 0.9, 0.5, 2, 0.06), stoneEdge, 0, 0.08, ROAD_EDGE_X, branch);
  for (let x = -8.75; x <= 8.75; x += 1.25) {
    mesh(new THREE.BoxGeometry(0.065, 0.04, 5.02), stoneEdge, x, 0.38, 0, branch);
  }
  mesh(new THREE.BoxGeometry(19.8, 0.04, 0.055), stoneEdge, 0, 0.38, -0.6, branch);
  mesh(new THREE.BoxGeometry(19.8, 0.04, 0.055), stoneEdge, 0, 0.38, 0.6, branch);
  const beaconLeft = mesh(new THREE.CylinderGeometry(0.28, 0.4, 2.5, 6), stoneEdge, -2.2, 1.1, 0, junction);
  beaconLeft.visible = false;
  const beaconRight = beaconLeft.clone();
  beaconRight.position.x = 2.2;
  beaconRight.visible = false;
  junction.add(beaconRight);
  junction.visible = false;
  world.add(junction);
  world.children.forEach((child) => { child.userData.environment = true; });
  runner.userData.environment = false;
  runnerShadow.userData.environment = false;
  const previewStage = new THREE.Group();
  previewStage.userData.environment = false;
  previewStage.visible = false;
  const pedestal = mesh(new THREE.CylinderGeometry(1.45, 1.7, 0.34, 32), material(0x172e28, 0.5), 0, 0.05, 5.1, previewStage);
  pedestal.material.metalness = 0.28;
  const ring = mesh(new THREE.TorusGeometry(1.32, 0.045, 10, 48), material(0xd7a743, 0.4), 0, 0.24, 5.1, previewStage);
  ring.rotation.x = Math.PI / 2;
  const previewKeyLight = new THREE.PointLight(0x66e5b4, 5.5, 9, 1.7);
  previewKeyLight.position.set(-2.4, 3.5, 4.0);
  previewStage.add(previewKeyLight);
  const previewRimLight = new THREE.PointLight(0xffb34f, 4.2, 8, 1.8);
  previewRimLight.position.set(2.5, 2.8, 5.8);
  previewStage.add(previewRimLight);
  const studioBackdrop = mesh(
    new THREE.PlaneGeometry(9, 7),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {},
      vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      fragmentShader: 'varying vec2 vUv; void main(){ float d=distance(vUv,vec2(0.5)); float a=smoothstep(0.72,0.05,d); vec3 c=mix(vec3(0.025,0.075,0.06),vec3(0.10,0.30,0.22),a); gl_FragColor=vec4(c,a*0.92); }',
      side: THREE.DoubleSide,
    }),
    0,
    3.0,
    1.55,
    previewStage
  );
  studioBackdrop.renderOrder = -1;
  world.add(previewStage);
  return { scene, camera, world, runner, swimWake, waterContact, bubbles, torchLight, torchFlame, runnerShadow, slabs, cavePath, caveSlabs, junction, branch, water, cloudBackdrop, sectionWater, waterDecor, caveShell, caveLight, caveDecor, caveTorches, portalGate, canyonWalls, skyline, mistLayers, dust, speedLines, previewStage, previewMode: false, obstacles: new Map(), obstaclePool: new Map(), assetTemplates: new Map(), assetDecorLoaded: false, stone, stoneEdge, stoneTextures, roadMaterials: [stone, stoneWarm, stoneCool, brickStone, stoneEdge], jumpCue, slideCue, sharedMaterials, theme: -1, courseMode: '', graphicsMode: null };
}

export default function Temple3DScene({
  active,
  lane,
  motion,
  turn,
  zone = 0,
  entities = [],
  speed = 30,
  skin = 'forest',
  cameraMotion = true,
  particlesEnabled = true,
  graphics = 'medium',
  cinematic = false,
  characterPreview = false,
  previewMotion = 'run',
  trailTier = 0,
  roadScale = 1,
  courseMode = 'temple',
  tilt = 0,
  runnerX = 0,
  portal = null,
  underwater = false,
  onReady,
}) {
  const state = useRef({ active, lane, motion, turn, zone, entities, speed, skin, cameraMotion, particlesEnabled, graphics, cinematic, characterPreview, previewMotion, trailTier, roadScale, courseMode, tilt, runnerX, portal, underwater });
  const cleanup = useRef(null);

  useEffect(() => {
    state.current = { active, lane, motion, turn, zone, entities, speed, skin, cameraMotion, particlesEnabled, graphics, cinematic, characterPreview, previewMotion, trailTier, roadScale, courseMode, tilt, runnerX, portal, underwater };
  }, [active, lane, motion, turn, zone, entities, speed, skin, cameraMotion, particlesEnabled, graphics, cinematic, characterPreview, previewMotion, trailTier, roadScale, courseMode, tilt, runnerX, portal, underwater]);

  useEffect(() => () => cleanup.current?.(), []);

  const onContextCreate = async (gl) => {
    // Three.js GLTFLoader assumes that any existing navigator also has a
    // browser-style userAgent. React Native exposes navigator without it.
    if (typeof globalThis.navigator !== 'undefined' && typeof globalThis.navigator.userAgent !== 'string') {
      try {
        Object.defineProperty(globalThis.navigator, 'userAgent', {
          value: 'ExpoReactNative',
          configurable: true,
        });
      } catch {
        globalThis.navigator.userAgent = 'ExpoReactNative';
      }
    }
    const width = gl.drawingBufferWidth;
    const height = gl.drawingBufferHeight;
    if (!gl.canvas) {
      gl.canvas = {
        width,
        height,
        clientWidth: width,
        clientHeight: height,
        style: {},
        addEventListener() {},
        removeEventListener() {},
      };
    }
    const renderer = new THREE.WebGLRenderer({ canvas: gl.canvas, context: gl, antialias: true, alpha: false });
    // Expo GL already reports physical drawing-buffer pixels. Applying device
    // pixel ratio again crops the frame on some Android devices.
    renderer.setPixelRatio(1);
    renderer.setSize(width, height, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = graphics === 'high';
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    const world3d = buildScene(width, height);
    world3d.targetBackgroundColor = new THREE.Color(0x829493);
    world3d.targetStoneColor = new THREE.Color(0x745f3d);
    const textureAnisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    world3d.stoneTextures.color.anisotropy = textureAnisotropy;
    world3d.stoneTextures.bump.anisotropy = textureAnisotropy;
    let activeAnimation = '';
    let disposed = false;
    const loadedAssetKeys = new Set();
    const loadingAssetKeys = new Set();
    let waterAssetsRequested = false;
    let caveAssetsRequested = false;
    const loadAnimatedCharacter = async (characterId) => {
      world3d.loadingCharacter = characterId;
      try {
        const gltf = await loadGLB(CHARACTER_ASSETS[characterId] || CHARACTER_ASSETS.rogue);
        if (state.current.skin !== characterId) {
          world3d.loadingCharacter = null;
          return;
        }
        const fallback = world3d.runner;
        const character = gltf.scene;
        character.position.copy(fallback.position);
        character.scale.setScalar(0.82);
        character.rotation.y = Math.PI;
        world3d.swimBones = {};
        character.traverse((node) => {
          if (['UpperArm.L', 'UpperArm.R', 'LowerArm.L', 'LowerArm.R', 'Hips'].includes(node.name)) {
            world3d.swimBones[node.name] = node;
          }
          if (node.isMesh) {
            node.castShadow = true;
            node.receiveShadow = true;
            if (node.material) {
              node.material.metalness = 0;
              node.material.roughness = 0.82;
            }
          }
        });
        world3d.world.add(character);
        world3d.runner = character;
        world3d.mixer = new THREE.AnimationMixer(character);
        world3d.clips = gltf.animations;
        world3d.actions = {};
        world3d.isModel = true;
        world3d.loadedCharacter = characterId;
        world3d.loadingCharacter = null;
        activeAnimation = '';
        world3d.world.remove(fallback);
        onReady?.();
      } catch (error) {
        console.warn('3D character could not be loaded; using fallback.', error);
        world3d.failedCharacter = characterId;
        world3d.loadingCharacter = null;
        onReady?.();
      }
    };
    const loadEnvironmentKeys = async (keys) => {
      try {
        for (const key of keys) {
          if (disposed || loadedAssetKeys.has(key) || loadingAssetKeys.has(key)) continue;
          loadingAssetKeys.add(key);
          const moduleReference = ENVIRONMENT_ASSETS[key];
          const gltf = await loadGLB(moduleReference, true);
          if (disposed) return;
          world3d.assetTemplates.set(key, gltf.scene);
          loadedAssetKeys.add(key);
          loadingAssetKeys.delete(key);
          await new Promise((resolve) => setTimeout(resolve, 0));
        }
        world3d.obstacles.forEach((obstacle) => attachEnvironmentSkin(obstacle, obstacle.userData.kind, world3d.assetTemplates));
        world3d.obstaclePool.forEach((pool) => pool.forEach((obstacle) => attachEnvironmentSkin(obstacle, obstacle.userData.kind, world3d.assetTemplates)));
        world3d.slabs.forEach((slab, index) => {
          if (index % 2 !== 0 || slab.children.some((child) => child.userData.roadAsset)) return;
          const bridgeSupport = fittedModel(world3d.assetTemplates.get('bridge'), ROAD_WIDTH + 0.15, 1.65, SLAB_LENGTH - 0.2, 0x9b8d72);
          if (bridgeSupport) {
            bridgeSupport.userData.roadAsset = true;
            bridgeSupport.position.y = -1.35;
            slab.add(bridgeSupport);
          }
        });
        const waterGate = world3d.portalGate.userData.gates.water;
        waterGate.userData.proceduralRamp.visible = true;
        if (!waterGate.children.some((child) => child.userData.natureEntrance)) {
          const waterfallTop = fittedModel(world3d.assetTemplates.get('natureWaterfallTop'), 7.2, 3.2, 6.2, 0x627b5d);
          if (waterfallTop) {
            waterfallTop.userData.natureEntrance = true;
            waterfallTop.position.set(0, -0.42, -0.6);
            waterGate.add(waterfallTop);
          }
          for (let side = -1; side <= 1; side += 2) {
            const cliffModel = fittedModel(world3d.assetTemplates.get('natureWaterfallCliff'), 4.5, 6.4, 5.2, 0x53675a);
            const mossModel = fittedModel(world3d.assetTemplates.get('natureHangingMoss'), 2.4, 3.2, 1.3, 0x3f753f);
            if (cliffModel) {
              cliffModel.userData.natureEntrance = true;
              cliffModel.position.set(side * 4.15, -2.35, -4.4);
              cliffModel.rotation.y = side < 0 ? Math.PI : 0;
              waterGate.add(cliffModel);
            }
            if (mossModel) {
              mossModel.userData.natureEntrance = true;
              mossModel.position.set(side * 3.1, -0.7, -1.3);
              waterGate.add(mossModel);
            }
          }
        }
        const naturalCaveGate = world3d.portalGate.userData.gates.cave;
        const caveMouthTemplate = world3d.assetTemplates.get('natureCaveMouth');
        if (caveMouthTemplate && !naturalCaveGate.children.some((child) => child.userData.natureEntrance)) {
          const originalEntranceParts = [...naturalCaveGate.children];
          originalEntranceParts.forEach((child) => { child.visible = false; });
          const caveMouth = fittedModel(caveMouthTemplate, 9.2, 7.4, 5.8, 0x4b5448);
          if (caveMouth) {
            caveMouth.userData.natureEntrance = true;
            caveMouth.position.set(0, -0.35, 0);
            naturalCaveGate.add(caveMouth);
          }
          for (let side = -1; side <= 1; side += 2) {
            const mountain = fittedModel(world3d.assetTemplates.get('natureMountainRock'), 8.5, 11.5, 7.0, 0x465047);
            if (!mountain) continue;
            mountain.userData.natureEntrance = true;
            mountain.position.set(side * 6.0, -0.5, -2.2);
            mountain.rotation.y = side * 0.35;
            naturalCaveGate.add(mountain);
          }
        }
        const naturalCaveExit = world3d.portalGate.userData.gates.caveExit;
        if (caveMouthTemplate && !naturalCaveExit.children.some((child) => child.userData.natureEntrance)) {
          [...naturalCaveExit.children].forEach((child) => { child.visible = false; });
          const caveExitMouth = fittedModel(caveMouthTemplate, 9.0, 7.2, 5.6, 0x596157);
          if (caveExitMouth) {
            caveExitMouth.userData.natureEntrance = true;
            caveExitMouth.position.set(0, -0.35, 0);
            caveExitMouth.rotation.y = Math.PI;
            naturalCaveExit.add(caveExitMouth);
          }
        }
        world3d.caveSlabs.forEach((caveSlab, index) => {
          if (index % 4 !== 1 || caveSlab.children.some((child) => child.userData.caveRockAsset)) return;
          const caveRockModel = fittedModel(world3d.assetTemplates.get(index % 8 === 1 ? 'rockB' : 'rockA'), 0.9, 0.72, 1.15, 0x777a6c);
          if (!caveRockModel) return;
          caveRockModel.userData.caveRockAsset = true;
          caveRockModel.position.set(index % 8 === 1 ? -2.18 : 2.18, 0.28, (index % 3 - 1) * 1.2);
          caveSlab.add(caveRockModel);
        });
        const cavePropSpecs = [
          ['caveBarrel', 1.05, 1.25, 1.05, -3.0, -12],
          ['caveChest', 1.45, 1.1, 1.3, 3.0, -28],
          ['caveBarrel', 1.15, 1.35, 1.15, 3.2, -47],
          ['caveChest', 1.55, 1.18, 1.4, -3.15, -69],
          ['caveBarrel', 1.0, 1.2, 1.0, -3.1, -92],
          ['caveChest', 1.5, 1.12, 1.35, 3.1, -116],
        ];
        cavePropSpecs.forEach(([assetKey, width, height, depth, x, z], index) => {
          const propKey = `cave-prop-${index}`;
          if (world3d.caveDecor.children.some((child) => child.userData.decorKey === propKey)) return;
          const prop = fittedModel(world3d.assetTemplates.get(assetKey), width, height, depth, assetKey === 'caveBarrel' ? 0x81512d : 0x9b6635);
          if (!prop) return;
          prop.userData.decorKey = propKey;
          prop.userData.courseScroll = true;
          prop.position.set(x, 0.02, z);
          prop.rotation.y = index * 0.7;
          world3d.caveDecor.add(prop);
        });
        {
          const decorSpecs = [
            ['natureWaterfallCliff', 5.0, 6.5, 5.5, 0x536a59], ['natureWaterfallCliff', 5.2, 6.8, 5.7, 0x4d6253],
            ['natureHangingMoss', 2.5, 3.4, 1.4, 0x3d713c], ['natureHangingMoss', 2.7, 3.7, 1.5, 0x477d42],
            ['natureWaterfallCliff', 5.3, 7.0, 5.8, 0x526957], ['natureWaterfallCliff', 4.9, 6.3, 5.4, 0x485d50],
            ['natureHangingMoss', 2.4, 3.3, 1.3, 0x3a6d39], ['natureHangingMoss', 2.6, 3.6, 1.45, 0x447a40],
            ['rockC', 5.8, 4.0, 6.4, 0x526865], ['rockA', 4.8, 3.4, 5.5, 0x536b68],
            ['waterBuoyFlag', 2.4, 3.8, 2.5, 0xe06a2f], ['rockB', 5.4, 3.8, 6.1, 0x445d59],
            ['waterRowboat', 4.8, 2.8, 5.6, 0x8f542d], ['rockC', 4.6, 3.2, 5.3, 0x60736c],
            ['waterBuoyFlag', 2.1, 3.4, 2.2, 0xd94a2f], ['waterCargoPile', 5.2, 2.8, 5.0, 0xa86a35],
          ];
          decorSpecs.forEach(([assetKey, width, height, depth, tint], index) => {
            const decorKey = `${assetKey}-${index}`;
            if (world3d.waterDecor.children.some((child) => child.userData.decorKey === decorKey)) return;
            const decor = fittedModel(world3d.assetTemplates.get(assetKey), width, height, depth, tint);
            if (!decor) return;
            const side = index % 2 ? -1 : 1;
            const decorRow = Math.floor(index / 2);
            decor.position.set(side * (4.35 + (decorRow % 3) * 0.55), -0.18, -8 - decorRow * 17);
            decor.userData.waterDecor = true;
            decor.userData.decorKey = decorKey;
            decor.userData.baseY = decor.position.y;
            decor.userData.drift = 0.18 + (decorRow % 3) * 0.04;
            world3d.waterDecor.add(decor);
          });
        }
        world3d.assetDecorLoaded = true;
      } catch (error) {
        keys.forEach((key) => loadingAssetKeys.delete(key));
        console.warn('CC0 environment models could not be loaded; using procedural scene.', error);
      }
    };
    // Reach the first playable frame with only the temple kit. Other worlds
    // stream in while their portal is approaching.
    loadEnvironmentKeys(CORE_ENVIRONMENT_KEYS);
    let raf = 0;
    let previous = performance.now();
    let previousTurn = null;
    let turnAnimation = null;
    let animatedTurnId = null;
    let previousMotion = 'run';
    let motionStartedAt = 0;
    let lastFxMotion = 'run';
    let landingBurstUntil = 0;
    let lastWaterExitPortalId = null;
    let lastVisualPortalId = null;
    let waterExitDropUntil = 0;
    let waterImpactUntil = 0;
    let adaptiveTier = graphics === 'low' ? 0 : graphics === 'high' ? 2 : 1;
    let frameCostAverage = 16.7;
    let qualityCheckedAt = performance.now();

    const playCharacterAnimation = (name, loop = true) => {
      if (!world3d.mixer || activeAnimation === name) return;
      const clip = THREE.AnimationClip.findByName(world3d.clips, name);
      if (!clip) return;
      const nextAction = world3d.actions[name] || world3d.mixer.clipAction(clip);
      world3d.actions[name] = nextAction;
      const transitionDuration =
        activeAnimation === CHARACTER_ANIMATIONS.run && name === CHARACTER_ANIMATIONS.jump
          ? 0.08
          : name === CHARACTER_ANIMATIONS.run
            ? 0.2
            : name === CHARACTER_ANIMATIONS.death
              ? 0.06
              : 0.13;
      Object.values(world3d.actions).forEach((action) => {
        if (action !== nextAction && action.isRunning()) action.fadeOut(transitionDuration);
      });
      nextAction.reset().setEffectiveTimeScale(1).setEffectiveWeight(1);
      nextAction.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, loop ? Infinity : 1);
      nextAction.clampWhenFinished = !loop;
      nextAction.fadeIn(transitionDuration).play();
      activeAnimation = name;
    };

    const render = (now) => {
      const dt = Math.min(0.04, (now - previous) / 1000);
      previous = now;
      const game = state.current;
      const neededCourse = game.portal?.target || game.courseMode;
      const groundedWorldApproach = neededCourse === 'water' || neededCourse === 'cave';
      world3d.water.visible = !groundedWorldApproach;
      world3d.cloudBackdrop.visible = !groundedWorldApproach;
      if (neededCourse === 'water' && !waterAssetsRequested) {
        waterAssetsRequested = true;
        loadEnvironmentKeys(WATER_ENVIRONMENT_KEYS);
      }
      if (neededCourse === 'cave' && !caveAssetsRequested) {
        caveAssetsRequested = true;
        loadEnvironmentKeys(CAVE_ENVIRONMENT_KEYS);
      }
      frameCostAverage = frameCostAverage * 0.94 + dt * 1000 * 0.06;
      if (now - qualityCheckedAt > 1800) {
        const requestedTier = game.graphics === 'low' ? 0 : game.graphics === 'high' ? 2 : 1;
        if (frameCostAverage > 23) adaptiveTier = Math.max(0, adaptiveTier - 1);
        else if (frameCostAverage < 18.2) adaptiveTier = Math.min(requestedTier, adaptiveTier + 1);
        qualityCheckedAt = now;
      }
      if (world3d.theme !== 0) {
        world3d.theme = 0;
        world3d.scene.background.setHex(0x829493);
        world3d.scene.fog.color.setHex(0x829493);
        world3d.stone.color.setHex(0x745f3d);
      }
      if (world3d.courseMode !== game.courseMode) {
        if (game.courseMode === 'water') waterImpactUntil = now + 520;
        world3d.courseMode = game.courseMode;
        world3d.courseEnteredAt = now;
        world3d.sectionWater.visible = game.courseMode === 'water';
        world3d.waterDecor.visible = game.courseMode === 'water';
        world3d.cavePath.visible = game.courseMode === 'cave';
        world3d.caveShell.visible = game.courseMode === 'cave';
        world3d.caveLight.visible = true;
        world3d.caveDecor.visible = game.courseMode === 'cave';
        world3d.waterDecor.visible = game.courseMode === 'water';
        const palette = {
          temple: [0x829493, 0x745f3d, 0.014],
          water: [0x4e7d82, 0x68705c, 0.022],
          cave: [0x111817, 0x4f5045, 0.033],
        }[game.courseMode] || [0x829493, 0x745f3d, 0.014];
        world3d.targetPalette = palette;
      }
      const activePalette = world3d.targetPalette || [0x829493, 0x745f3d, 0.014];
      const underwaterColor = game.underwater ? 0x174a55 : activePalette[0];
      world3d.targetBackgroundColor.setHex(underwaterColor);
      world3d.targetStoneColor.setHex(activePalette[1]);
      world3d.scene.background.lerp(world3d.targetBackgroundColor, Math.min(1, dt * 1.55));
      world3d.scene.fog.color.lerp(world3d.targetBackgroundColor, Math.min(1, dt * 1.75));
      world3d.stone.color.lerp(world3d.targetStoneColor, Math.min(1, dt * 1.35));
      if (world3d.graphicsMode !== game.graphics) {
        world3d.graphicsMode = game.graphics;
        renderer.shadowMap.enabled = game.graphics === 'high';
        world3d.roadMaterials.forEach((surface) => {
          surface.bumpMap = game.graphics === 'low' ? null : world3d.stoneTextures.bump;
          surface.bumpScale = game.graphics === 'high' ? 0.085 : 0.052;
          surface.needsUpdate = true;
        });
        world3d.skyline.visible = false;
        world3d.canyonWalls.visible = false;
        world3d.caveDecor.visible = game.courseMode === 'cave';
        world3d.slabs.forEach((slab) => slab.children.forEach((child) => {
          if (child.userData.roadAsset) child.visible = game.graphics !== 'low';
        }));
      }
      world3d.mistLayers.forEach((mist) => { mist.visible = false; });
      if (world3d.sectionWater.visible) {
        world3d.sectionWater.material.uniforms.time.value = now * 0.001;
        world3d.sectionWater.position.y = WATERFALL_CENTER_Y + Math.sin(now * 0.0028) * 0.035;
      }
      if (world3d.waterDecor.visible && game.active) {
        world3d.waterDecor.children.forEach((decor, index) => {
          decor.visible = game.graphics !== 'low' || index < 8;
          decor.position.z += dt * game.speed * decor.userData.drift;
          const slopeY = Math.min(-0.12, (decor.position.z - 3.25) * WATERFALL_SLOPE - 0.12);
          decor.position.y = slopeY + Math.sin(now * 0.0026 + index) * 0.09;
          decor.rotation.z = Math.sin(now * 0.0019 + index * 0.7) * 0.035;
          if (decor.position.z > 13) decor.position.z -= 145;
        });
      }
      if (world3d.caveDecor.visible && game.active) {
        world3d.caveDecor.children.forEach((decor) => {
          if (!decor.userData.courseScroll) return;
          decor.position.z += dt * game.speed;
          if (decor.position.z > 14) decor.position.z -= 145;
        });
      }
      const caveEntryProgress = game.courseMode === 'cave' ? Math.min(1, (now - (world3d.courseEnteredAt || now)) / 1300) : 0;
      world3d.caveLight.intensity += (((game.courseMode === 'cave' ? 4.2 : 0) + Math.sin(now * 0.011) * 0.55) * caveEntryProgress - world3d.caveLight.intensity) * Math.min(1, dt * 3);
      world3d.caveLight.visible = world3d.caveLight.intensity > 0.03;
      world3d.torchLight.position.x = world3d.runner.position.x + 0.52;
      world3d.torchLight.intensity += ((game.courseMode === 'cave' ? 7.5 : 0) - world3d.torchLight.intensity) * Math.min(1, dt * 4);
      world3d.torchLight.visible = world3d.torchLight.intensity > 0.05;
      world3d.torchFlame.visible = game.courseMode === 'cave';
      world3d.torchFlame.position.x = world3d.runner.position.x + 0.52;
      world3d.torchFlame.scale.setScalar(0.82 + Math.sin(now * 0.021) * 0.18);
      world3d.caveTorches.forEach((sconce, index) => {
        sconce.children.forEach((child) => {
          if (child.userData.caveFlame) {
            child.scale.y = 0.82 + Math.sin(now * 0.018 + child.userData.phase) * 0.22;
            child.material.color.setHSL(0.075 + Math.sin(now * 0.009 + index) * 0.012, 1, 0.58);
          }
          if (child.userData.caveTorchLight) {
            child.intensity = game.graphics === 'low' ? 0 : 4.2 + Math.sin(now * 0.015 + child.userData.phase) * 0.75;
          }
        });
      });
      world3d.portalGate.visible = Boolean(game.portal);
      if (game.portal) {
        const portalGateType = game.portal.from === 'water' && game.portal.target === 'temple'
          ? 'waterExit'
          : game.portal.from === 'cave' && game.portal.target === 'temple'
            ? 'caveExit'
            : game.portal.target;
        Object.entries(world3d.portalGate.userData.gates).forEach(([name, gate]) => {
          gate.visible = name === portalGateType;
        });
        const portalTargetZ = 3.2 - game.portal.distance * 0.55;
        if (lastVisualPortalId !== game.portal.id) {
          lastVisualPortalId = game.portal.id;
          world3d.portalGate.position.z = portalTargetZ;
          // Natural entrances already have their world scale. Perspective alone
          // makes them grow while approaching; scaling created a portal effect.
          world3d.portalGate.scale.setScalar(1);
        } else {
          world3d.portalGate.position.z += (portalTargetZ - world3d.portalGate.position.z) * Math.min(1, dt * 15);
        }
        const targetPortalScale = game.portal.completing ? 1.02 : 1;
        const smoothPortalScale = world3d.portalGate.scale.x + (targetPortalScale - world3d.portalGate.scale.x) * Math.min(1, dt * 10);
        world3d.portalGate.scale.setScalar(smoothPortalScale);
        world3d.portalGate.userData.glow.emissiveIntensity = 2.8 + Math.sin(now * 0.012) * 0.8;
        world3d.portalGate.userData.veil.material.opacity = game.portal.completing ? 0.62 : 0.2 + Math.sin(now * 0.007) * 0.08;
        world3d.portalGate.userData.waterCurtain.material.opacity = game.portal.completing ? 0.78 : 0.42 + Math.sin(now * 0.006) * 0.1;
        const waterExitGate = world3d.portalGate.userData.gates.waterExit;
        waterExitGate.userData.fall.material.opacity = 0.44 + Math.sin(now * 0.008) * 0.12;
        waterExitGate.userData.mist.material.opacity = 0.28 + Math.sin(now * 0.005) * 0.08;
        world3d.portalGate.userData.gates.caveExit.userData.daylight.material.opacity = 0.78 + Math.sin(now * 0.004) * 0.12;
        if (
          portalGateType === 'waterExit' &&
          game.portal.completing &&
          lastWaterExitPortalId !== game.portal.id
        ) {
          lastWaterExitPortalId = game.portal.id;
          waterExitDropUntil = now + 1100;
          world3d.runner.position.y = 4.15;
          world3d.runner.rotation.x = -0.24;
          world3d.camera.position.y = 7.15;
        }
      } else {
        lastVisualPortalId = null;
      }
      if (
        world3d.loadedCharacter !== game.skin &&
        world3d.loadingCharacter !== game.skin &&
        world3d.failedCharacter !== game.skin
      ) {
        loadAnimatedCharacter(game.skin);
      }
      const portalApproach = game.portal ? Math.max(0, Math.min(1, 1 - game.portal.distance / 112)) : 0;
      const caveFocus = game.portal?.target === 'cave' ? portalApproach * 11 : 0;
      const targetFov = 58 + Math.min(7, Math.max(0, (game.speed - 23) * 0.22)) - caveFocus;
      if (Math.abs(world3d.camera.fov - targetFov) > 0.03) {
        world3d.camera.fov += (targetFov - world3d.camera.fov) * Math.min(1, dt * 4);
        world3d.camera.updateProjectionMatrix();
      }
      const dustArray = world3d.dust.geometry.attributes.position.array;
      const fxMotion = game.characterPreview ? game.previewMotion : game.motion;
      if (lastFxMotion === 'jump' && fxMotion !== 'jump') landingBurstUntil = now + 260;
      lastFxMotion = fxMotion;
      const landingBurst = now < landingBurstUntil;
      world3d.dust.visible = game.courseMode !== 'water' && game.particlesEnabled && game.active && (game.motion === 'run' || landingBurst);
      world3d.dust.material.size = landingBurst ? 0.17 : 0.1;
      world3d.dust.material.opacity = landingBurst ? 0.7 : 0.42;
      if (world3d.dust.visible) {
        for (let i = 0; i < dustArray.length; i += 3) {
          dustArray[i] += Math.sin(now * 0.002 + i) * dt * 0.04;
          dustArray[i + 1] += dt * (0.35 + (i % 5) * 0.04);
          dustArray[i + 2] += dt * game.speed * 0.12;
          if (dustArray[i + 1] > 0.9 || dustArray[i + 2] > 6.5) {
            dustArray[i] = (Math.random() - 0.5) * 0.72;
            dustArray[i + 1] = 0.06;
            dustArray[i + 2] = 3.45;
          }
        }
        world3d.dust.geometry.attributes.position.needsUpdate = true;
      }
      world3d.speedLines.visible = game.active && game.particlesEnabled && game.graphics !== 'low' && game.speed > 36;
      if (world3d.speedLines.visible) {
        const trailColors = [0xdde5dc, 0x55c69b, 0xf0b84a, 0xd69cff];
        world3d.speedLines.material.color.setHex(trailColors[game.trailTier] || trailColors[0]);
        world3d.dust.material.color.setHex(trailColors[game.trailTier] || 0xc6a56c);
        const linePositions = world3d.speedLines.geometry.attributes.position.array;
        for (let offset = 0; offset < linePositions.length; offset += 6) {
          linePositions[offset + 2] += dt * game.speed * 1.35;
          linePositions[offset + 5] += dt * game.speed * 1.35;
          if (linePositions[offset + 2] > 9) {
            const length = 1.2 + ((offset / 6) % 5) * 0.35;
            linePositions[offset + 2] = -62;
            linePositions[offset + 5] = -62 - length;
          }
        }
        world3d.speedLines.material.opacity = Math.min(0.42, 0.14 + (game.speed - 36) * 0.018);
        world3d.speedLines.geometry.attributes.position.needsUpdate = true;
      }
      const liveObstacleIds = new Set();
      game.entities.forEach((entity) => {
        if (!['gap', 'arch', 'crumble', 'movingGate', 'swingingPillar', 'narrow', 'suspensionBridge', 'stairs', 'tunnel', 'collapsingArch', 'wallRun', 'fallenColumn', 'blade', 'statue', 'rockBarrier', 'boat', 'buoy', 'waterRock', 'whirlpool', 'floatingLog', 'fishSchool', 'waveBarrier', 'shipwreck', 'fallingRock', 'caveSpike', 'stoneTrap', 'undergroundRiver', 'batSwarm', 'caveCart', 'crystalCluster', 'caveBarrel', 'caveChest'].includes(entity.kind)) return;
        liveObstacleIds.add(entity.id);
        let obstacle = world3d.obstacles.get(entity.id);
        if (!obstacle) {
          const kindPool = world3d.obstaclePool.get(entity.kind) || [];
          world3d.obstaclePool.set(entity.kind, kindPool);
          obstacle = kindPool.pop() || new THREE.Group();
          obstacle.rotation.set(0, 0, 0);
          obstacle.scale.set(1, 1, 1);
          if (obstacle.children.length === 0) {
            obstacle.userData.kind = entity.kind;
            if (entity.kind === 'buoy') {
              mesh(new THREE.CylinderGeometry(0.32, 0.46, 1.0, 10), material(0xd66b35, 0.68), 0, 0.42, 0, obstacle);
              mesh(new THREE.TorusGeometry(0.39, 0.08, 6, 14), material(0xf2d18b, 0.62), 0, 0.55, 0, obstacle).rotation.x = Math.PI / 2;
            } else if (entity.kind === 'floatingLog') {
              const log = mesh(new THREE.CylinderGeometry(0.34, 0.42, 1.75, 10), material(0x5c351c, 0.94), 0, 0.34, 0, obstacle);
              log.rotation.z = Math.PI / 2;
              for (let ring = -1; ring <= 1; ring += 1) {
                mesh(new THREE.TorusGeometry(0.39, 0.035, 6, 12), material(0x382218, 0.96), ring * 0.62, 0.34, 0, obstacle).rotation.y = Math.PI / 2;
              }
            } else if (entity.kind === 'fishSchool') {
              for (let fish = 0; fish < 7; fish += 1) {
                const body = mesh(new THREE.ConeGeometry(0.13, 0.48, 6), material(fish % 2 ? 0x78b8ad : 0xd0a34f, 0.58), (fish % 3 - 1) * 0.42, 0.02 + Math.floor(fish / 3) * 0.22, (fish % 2) * 0.42 - 0.2, obstacle);
                body.rotation.z = Math.PI / 2;
                body.userData.fishIndex = fish;
                body.userData.baseX = body.position.x;
                body.userData.baseY = body.position.y;
              }
            } else if (entity.kind === 'waveBarrier') {
              const waveMaterial = new THREE.MeshStandardMaterial({ color: 0x16859a, emissive: 0x0d5264, emissiveIntensity: 0.85, transparent: true, opacity: 0.88, roughness: 0.22 });
              for (let crest = -3; crest <= 3; crest += 1) {
                const wave = mesh(new THREE.SphereGeometry(0.62, 12, 8), waveMaterial, crest * 0.76, 0.46 + Math.abs(crest) * 0.035, 0, obstacle);
                wave.scale.set(1, 0.82, 0.62);
                wave.userData.waveCrest = crest;
              }
              mesh(new THREE.BoxGeometry(5.1, 0.08, 0.32), new THREE.MeshBasicMaterial({ color: 0xb7f1eb, transparent: true, opacity: 0.8 }), 0, 0.92, 0, obstacle);
              obstacle.userData.waterObstacle = true;
            } else if (entity.kind === 'shipwreck') {
              const wreck = mesh(new RoundedBoxGeometry(1.78, 0.82, 2.8, 2, 0.16), material(0x61351e, 0.92), 0, 0.38, 0, obstacle);
              wreck.rotation.z = -0.17;
              wreck.rotation.x = 0.11;
              for (let rib = -1; rib <= 1; rib += 1) {
                const beam = mesh(new THREE.BoxGeometry(0.12, 1.65, 2.45), material(0x382218, 0.96), rib * 0.54, 0.82, 0, obstacle);
                beam.rotation.z = rib * 0.16;
              }
              obstacle.userData.waterObstacle = true;
            } else if (entity.kind === 'fallingRock') {
              const falling = mesh(new THREE.DodecahedronGeometry(0.72, 1), material(0x3d4038, 0.98), 0, 4.6, 0, obstacle);
              falling.userData.fallingRock = true;
            } else if (entity.kind === 'caveSpike') {
              for (let spike = -1; spike <= 1; spike += 1) {
                mesh(new THREE.ConeGeometry(0.42, 1.35 + Math.abs(spike) * 0.3, 7), material(0x45483f, 0.99), spike * 0.68, 0.62, 0, obstacle);
              }
            } else if (entity.kind === 'stoneTrap') {
              mesh(new THREE.BoxGeometry(0.48, 3.1, 1.2), material(0x343832, 0.99), -2.38, 1.45, 0, obstacle);
              const trapArm = mesh(new RoundedBoxGeometry(4.4, 0.52, 0.82, 2, 0.08), material(0x4b4e43, 0.98), 0, 2.15, 0, obstacle);
              trapArm.userData.trapArm = true;
            } else if (entity.kind === 'undergroundRiver') {
              mesh(new THREE.BoxGeometry(5.2, 0.08, 3.15), new THREE.MeshStandardMaterial({ color: 0x123c48, emissive: 0x09252d, emissiveIntensity: 0.6, roughness: 0.3 }), 0, -0.02, 0, obstacle);
              [-2.35, 2.35].forEach((x) => mesh(new THREE.DodecahedronGeometry(0.46, 0), material(0x343832, 0.99), x, 0.06, 0, obstacle));
            } else if (entity.kind === 'batSwarm') {
              for (let bat = 0; bat < 9; bat += 1) {
                const body = mesh(new THREE.SphereGeometry(0.12, 7, 5), material(0x171616, 0.96), (bat % 3 - 1) * 1.22, 1.65 + Math.floor(bat / 3) * 0.33, (bat % 2) * 0.45, obstacle);
                body.userData.batIndex = bat;
                body.userData.baseX = body.position.x;
                body.userData.baseY = body.position.y;
                const wingMaterial = new THREE.MeshBasicMaterial({ color: 0x30252b, side: THREE.DoubleSide });
                const leftWing = mesh(new THREE.ConeGeometry(0.28, 0.58, 3), wingMaterial, -0.26, 0, 0, body);
                leftWing.rotation.z = Math.PI / 2;
                const rightWing = mesh(new THREE.ConeGeometry(0.28, 0.58, 3), wingMaterial, 0.26, 0, 0, body);
                rightWing.rotation.z = -Math.PI / 2;
              }
            } else if (entity.kind === 'caveCart') {
              const cart = mesh(new RoundedBoxGeometry(1.45, 0.78, 1.75, 2, 0.1), material(0x56402d, 0.9), 0, 0.68, 0, obstacle);
              mesh(new THREE.BoxGeometry(1.55, 0.12, 1.86), material(0x9a6635, 0.82), 0, 0.38, 0, obstacle);
              [-0.62, 0.62].forEach((x) => [-0.62, 0.62].forEach((z) => {
                const wheel = mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.12, 10), material(0x242321, 0.55), x, 0.24, z, obstacle);
                wheel.rotation.z = Math.PI / 2;
                wheel.userData.cartWheel = true;
              }));
              cart.rotation.x = 0.03;
            } else if (entity.kind === 'crystalCluster') {
              const crystalMaterial = new THREE.MeshStandardMaterial({ color: 0x5ec7c1, emissive: 0x1c777b, emissiveIntensity: 1.8, roughness: 0.28, metalness: 0.12 });
              for (let crystal = 0; crystal < 6; crystal += 1) {
                const shard = mesh(new THREE.ConeGeometry(0.2 + (crystal % 2) * 0.08, 1.15 + (crystal % 3) * 0.38, 6), crystalMaterial, (crystal % 3 - 1) * 0.36, 0.58, Math.floor(crystal / 3) * 0.42 - 0.2, obstacle);
                shard.rotation.z = (crystal % 3 - 1) * 0.16;
                shard.userData.crystalIndex = crystal;
              }
            } else if (entity.kind === 'caveBarrel') {
              const barrel = mesh(new THREE.CylinderGeometry(0.52, 0.58, 1.2, 12), material(0x714224, 0.9), 0, 0.58, 0, obstacle);
              barrel.userData.fallbackCaveProp = true;
            } else if (entity.kind === 'caveChest') {
              const chest = mesh(new RoundedBoxGeometry(1.35, 0.82, 1.0, 2, 0.1), material(0x81512d, 0.9), 0, 0.4, 0, obstacle);
              chest.userData.fallbackCaveProp = true;
            } else if (entity.kind === 'boat') {
              const hull = mesh(new RoundedBoxGeometry(1.42, 0.52, 2.65, 2, 0.14), material(0x70401f, 0.82), 0, 0.34, 0, obstacle);
              hull.rotation.x = 0.04;
              mesh(new THREE.BoxGeometry(1.08, 0.13, 2.15), material(0xb27a39, 0.88), 0, 0.65, 0, obstacle);
              mesh(new THREE.CylinderGeometry(0.045, 0.045, 2.35, 7), material(0x3b281a, 0.9), 0.48, 1.0, 0, obstacle).rotation.x = Math.PI / 2;
              obstacle.userData.waterObstacle = true;
            } else if (entity.kind === 'waterRock') {
              const rock = mesh(new THREE.DodecahedronGeometry(0.82, 1), material(0x465450, 0.98), 0, 0.34, 0, obstacle);
              rock.scale.set(1.05, 0.8, 1.28);
              obstacle.userData.waterObstacle = true;
            } else if (entity.kind === 'rockBarrier') {
              const rock = mesh(new THREE.DodecahedronGeometry(0.82, 1), material(0x625c50, 0.98), 0, 0.72, 0, obstacle);
              rock.scale.set(1.15, 0.95, 1.2);
            } else if (entity.kind === 'whirlpool') {
              for (let ring = 0; ring < 3; ring += 1) {
                const vortex = mesh(new THREE.TorusGeometry(0.42 + ring * 0.26, 0.055, 6, 24), new THREE.MeshBasicMaterial({ color: ring % 2 ? 0x9cd9d7 : 0x276d79, transparent: true, opacity: 0.72, depthWrite: false }), 0, 0.28 - ring * 0.018, 0, obstacle);
                vortex.rotation.x = Math.PI / 2;
                vortex.userData.vortexRing = ring;
              }
              obstacle.userData.waterObstacle = true;
            } else if (entity.kind === 'gap') {
            mesh(new THREE.BoxGeometry(5.05, 0.08, 3.15), material(0x010202), 0, -0.03, 0, obstacle);
            mesh(new THREE.BoxGeometry(5.12, 0.28, 0.24), world3d.stoneEdge, 0, -0.05, -1.62, obstacle);
            mesh(new THREE.BoxGeometry(5.12, 0.28, 0.24), world3d.stoneEdge, 0, -0.05, 1.62, obstacle);
            mesh(new THREE.BoxGeometry(4.7, 0.06, 0.08), world3d.jumpCue, 0, 0.12, 1.48, obstacle);
            for (let side = -1; side <= 1; side += 2) {
              const brokenEdge = mesh(new THREE.DodecahedronGeometry(0.34, 0), world3d.stoneEdge, side * 2.3, 0.06, 0, obstacle);
              brokenEdge.scale.set(1.2, 0.5, 3.8);
            }
          } else if (entity.kind === 'arch') {
            for (let side = -1; side <= 1; side += 2) {
              mesh(new THREE.CylinderGeometry(0.38, 0.48, 2.8, 8), world3d.stoneEdge, side * 2.28, 1.32, 0, obstacle);
              mesh(new THREE.CylinderGeometry(0.54, 0.54, 0.24, 8), material(0x927447), side * 2.28, 2.68, 0, obstacle);
              mesh(new THREE.BoxGeometry(0.9, 0.28, 1.05), material(0x9b7a49), side * 2.28, 0.08, 0, obstacle);
            }
            mesh(new THREE.BoxGeometry(5.05, 0.72, 1.05), world3d.stoneEdge, 0, 2.66, 0, obstacle);
            mesh(new THREE.BoxGeometry(4.15, 0.09, 1.08), world3d.slideCue, 0, 2.25, 0, obstacle);
            for (let block = -2; block <= 2; block += 1) {
              const crown = mesh(new THREE.BoxGeometry(0.88, 0.3, 1.14), material(block % 2 ? 0x927447 : 0xa18454), block * 0.96, 3.05, 0, obstacle);
              crown.rotation.z = block * 0.018;
            }
          } else if (entity.kind === 'crumble') {
            const crackMaterial = new THREE.MeshStandardMaterial({
              color: 0xd09539,
              emissive: 0x7d3714,
              emissiveIntensity: 1.4,
              roughness: 0.7,
            });
            for (let piece = 0; piece < 8; piece += 1) {
              const stonePiece = mesh(
                new THREE.BoxGeometry(1.2, 0.18, 1.25),
                material(piece % 2 ? 0x705936 : 0x8b7042),
                -1.86 + (piece % 4) * 1.24,
                0.13,
                -0.62 + Math.floor(piece / 4) * 1.25,
                obstacle
              );
              stonePiece.userData.baseX = stonePiece.position.x;
              stonePiece.userData.baseY = stonePiece.position.y;
              if (piece === 1 || piece === 4) {
                const crack = mesh(new THREE.BoxGeometry(0.06, 0.025, 0.72), crackMaterial, 0.2, 0.095, 0, stonePiece);
                crack.rotation.y = piece === 1 ? 0.5 : -0.42;
              }
            }
          } else if (entity.kind === 'movingGate') {
            mesh(new THREE.CylinderGeometry(0.34, 0.48, 3.6, 8), world3d.stoneEdge, -2.3, 1.72, 0, obstacle);
            mesh(new THREE.CylinderGeometry(0.34, 0.48, 3.6, 8), world3d.stoneEdge, 2.3, 1.72, 0, obstacle);
            const gateBar = mesh(new THREE.BoxGeometry(4.8, 0.78, 0.86), material(0x76542e), 0, 1.72, 0, obstacle);
            gateBar.userData.movingPart = true;
            mesh(new THREE.BoxGeometry(4.25, 0.08, 0.9), world3d.slideCue, 0, -0.34, 0, gateBar);
            for (let spike = -2; spike <= 2; spike += 1) {
              const tooth = mesh(new THREE.ConeGeometry(0.16, 0.52, 4), material(0x3d3427, 0.45), spike * 0.88, -0.55, 0, gateBar);
              tooth.rotation.z = Math.PI;
            }
          } else if (entity.kind === 'swingingPillar') {
            const pivot = new THREE.Group();
            pivot.position.set(-2.05, 0.62, 0);
            obstacle.add(pivot);
            const swingingBeam = mesh(new THREE.BoxGeometry(4.7, 0.46, 0.58), material(0x675236), 2.3, 0, 0, pivot);
            mesh(new THREE.BoxGeometry(4.35, 0.08, 0.62), world3d.jumpCue, 0, 0.24, 0, swingingBeam);
            for (let band = 0; band < 4; band += 1) {
              mesh(new THREE.BoxGeometry(0.18, 0.58, 0.7), material(0x302d28, 0.4), -1.65 + band * 1.1, 0, 0, swingingBeam);
            }
            pivot.userData.swingingPart = true;
          } else if (entity.kind === 'narrow') {
            mesh(new THREE.BoxGeometry(1.05, 0.7, 4.8), world3d.stoneEdge, -2.05, 0.08, 0, obstacle);
            mesh(new THREE.BoxGeometry(1.05, 0.7, 4.8), world3d.stoneEdge, 2.05, 0.08, 0, obstacle);
          } else if (entity.kind === 'suspensionBridge') {
            for (let plank = -3; plank <= 3; plank += 1) {
              const board = mesh(new THREE.BoxGeometry(4.82, 0.18, 0.62), material(0x6b4528), 0, Math.abs(plank) * -0.035, plank * 0.7, obstacle);
              board.rotation.z = Math.sin(plank) * 0.025;
            }
            mesh(new THREE.CylinderGeometry(0.045, 0.045, 5.2, 6), material(0x322217), -2.52, 0.7, 0, obstacle).rotation.x = Math.PI / 2;
            mesh(new THREE.CylinderGeometry(0.045, 0.045, 5.2, 6), material(0x322217), 2.52, 0.7, 0, obstacle).rotation.x = Math.PI / 2;
          } else if (entity.kind === 'stairs') {
            for (let step = 0; step < 7; step += 1) {
              mesh(new THREE.BoxGeometry(5.0, 0.15 + step * 0.045, 0.58), world3d.stoneEdge, 0, step * 0.055, -1.8 + step * 0.58, obstacle);
            }
          } else if (entity.kind === 'tunnel' || entity.kind === 'collapsingArch') {
            mesh(new THREE.BoxGeometry(0.72, 3.1, 2.8), world3d.stoneEdge, -2.35, 1.45, 0, obstacle);
            mesh(new THREE.BoxGeometry(0.72, 3.1, 2.8), world3d.stoneEdge, 2.35, 1.45, 0, obstacle);
            const roof = mesh(new THREE.BoxGeometry(5.15, 0.72, 2.8), world3d.stoneEdge, 0, 2.25, 0, obstacle);
            roof.userData.collapsingPart = entity.kind === 'collapsingArch';
            mesh(new THREE.BoxGeometry(4.25, 0.07, 2.5), world3d.slideCue, 0, -0.38, 0, roof);
          } else if (entity.kind === 'wallRun') {
            mesh(new THREE.BoxGeometry(0.38, 3.4, 5.2), world3d.stoneEdge, -2.62, 1.55, 0, obstacle);
            mesh(new THREE.BoxGeometry(0.38, 1.1, 5.2), material(0x9d7946), 2.62, 0.45, 0, obstacle);
          } else if (entity.kind === 'fallenColumn') {
            const fallen = mesh(new THREE.CylinderGeometry(0.4, 0.52, 4.65, 10), material(0x766548), 0, 0.46, 0, obstacle);
            fallen.rotation.z = Math.PI / 2;
            for (let band = -1; band <= 1; band += 1) {
              const ring = mesh(new THREE.TorusGeometry(0.5, 0.07, 6, 12), world3d.jumpCue, band * 1.35, 0.46, 0, obstacle);
              ring.rotation.y = Math.PI / 2;
            }
          } else if (entity.kind === 'blade') {
            mesh(new THREE.CylinderGeometry(0.28, 0.4, 3.2, 8), world3d.stoneEdge, -2.28, 1.5, 0, obstacle);
            mesh(new THREE.CylinderGeometry(0.28, 0.4, 3.2, 8), world3d.stoneEdge, 2.28, 1.5, 0, obstacle);
            const bladePivot = new THREE.Group();
            bladePivot.position.y = 1.35;
            bladePivot.userData.bladePart = true;
            obstacle.add(bladePivot);
            mesh(new RoundedBoxGeometry(4.45, 0.22, 0.38, 2, 0.06), world3d.slideCue, 0, 0, 0, bladePivot);
            mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.5, 10), material(0x4a4438, 0.4), 0, 0, 0, bladePivot).rotation.x = Math.PI / 2;
          } else if (entity.kind === 'statue') {
            mesh(new RoundedBoxGeometry(1.15, 0.34, 1.05, 2, 0.08), material(0x827050), 0, 0.17, 0, obstacle);
            mesh(new THREE.CylinderGeometry(0.38, 0.48, 0.7, 7), material(0x75664c), 0, 0.66, 0, obstacle);
            mesh(new THREE.DodecahedronGeometry(0.38, 0), material(0x8c7958), 0, 1.22, 0, obstacle);
            mesh(new THREE.BoxGeometry(1.05, 0.06, 0.12), world3d.jumpCue, 0, 0.38, 0.54, obstacle);
            }
            attachEnvironmentSkin(obstacle, entity.kind, world3d.assetTemplates);
          }
          world3d.world.add(obstacle);
          world3d.obstacles.set(entity.id, obstacle);
        }
        const laneObstacle = ['rockBarrier', 'boat', 'buoy', 'waterRock', 'whirlpool', 'floatingLog', 'fishSchool', 'shipwreck', 'fallingRock', 'caveSpike', 'batSwarm', 'caveCart', 'crystalCluster', 'caveBarrel', 'caveChest'].includes(entity.kind);
        const obstacleTargetX = laneObstacle ? entity.lane * 2 : 0;
        const obstacleTargetZ = 3.25 - entity.distance * 0.55;
        if (!obstacle.userData.positionInitialized) {
          obstacle.position.set(obstacleTargetX, 0.04, obstacleTargetZ);
          obstacle.userData.positionInitialized = true;
        } else {
          // Lane obstacles never drift sideways while approaching the player.
          obstacle.position.x = obstacleTargetX;
          obstacle.position.z += (obstacleTargetZ - obstacle.position.z) * Math.min(1, dt * 22);
        }
        const courseBaseY = game.courseMode === 'water' ? Math.min(0.04, (obstacle.position.z - 3.25) * WATERFALL_SLOPE) : 0.04;
        obstacle.position.y = courseBaseY;
        // The visual and gameplay footprint must stay identical. Previously
        // narrow-road sections squeezed only the mesh while collision stayed
        // full width, producing invisible-looking hits.
        obstacle.scale.x += (1 - obstacle.scale.x) * Math.min(1, dt * 12);
        obstacle.rotation.set(0, 0, 0);
        const assetModel = obstacle.children.find((child) => child.userData.assetModel);
        const actionCue = obstacle.children.find((child) => child.userData.actionCue);
        if (actionCue) {
          const readableRange = Math.max(0, Math.min(1, (46 - entity.distance) / 28));
          const pulse = 1 + Math.sin(now * 0.009 + entity.id) * 0.08 * readableRange;
          actionCue.scale.setScalar(pulse);
          actionCue.position.y = actionCue.userData.baseY + Math.sin(now * 0.006 + entity.id) * 0.045;
          actionCue.children.forEach((part) => {
            part.material.opacity = 0.68 + readableRange * 0.28;
            part.material.emissiveIntensity = 0.8 + readableRange * 0.9;
          });
        }
        if (entity.kind === 'crumble') {
          const intensity = Math.max(0, Math.min(1, (24 - entity.distance) / 20));
          const breakProgress = entity.survived ? Math.max(0, Math.min(1, (10 - entity.distance) / 14)) : 0;
          if (assetModel) {
            assetModel.position.y = assetModel.userData.baseAssetY - breakProgress * 0.75;
            assetModel.rotation.z = Math.sin(now * 0.018) * 0.035 * intensity + breakProgress * 0.28;
          }
        } else if (entity.kind === 'movingGate') {
          const bar = obstacle.children.find((child) => child.userData.movingPart);
          if (bar) bar.position.y = 1.62 + Math.sin(now * 0.0045 + entity.id) * 0.32;
          if (assetModel) assetModel.position.y = assetModel.userData.baseAssetY + 0.12 + Math.sin(now * 0.0045 + entity.id) * 0.22;
        } else if (entity.kind === 'swingingPillar') {
          const pivot = obstacle.children.find((child) => child.userData.swingingPart);
          if (pivot) pivot.rotation.y = Math.sin(now * 0.0038 + entity.id) * 0.68;
          if (assetModel) assetModel.rotation.y = Math.sin(now * 0.0038 + entity.id) * 0.48;
        } else if (entity.kind === 'collapsingArch') {
          const roof = obstacle.children.find((child) => child.userData.collapsingPart);
          if (roof) {
            const collapse = Math.max(0, Math.min(1, (18 - entity.distance) / 20));
            roof.rotation.z = collapse * 0.28;
            roof.position.y = 2.25 - (entity.survived ? collapse * collapse * 1.25 : 0);
          }
          if (assetModel) {
            const collapse = Math.max(0, Math.min(1, (18 - entity.distance) / 20));
            assetModel.rotation.z = collapse * 0.18;
            assetModel.position.y = assetModel.userData.baseAssetY - (entity.survived ? collapse * collapse * 0.7 : 0);
          }
        } else if (entity.kind === 'blade') {
          const bladePivot = obstacle.children.find((child) => child.userData.bladePart);
          if (bladePivot) bladePivot.rotation.y = now * 0.008 + entity.id;
          if (assetModel) assetModel.position.y = assetModel.userData.baseAssetY + Math.sin(now * 0.006 + entity.id) * 0.12;
        } else if (entity.kind === 'buoy') {
          // Gentle bob and slow rotation — reduce amplitude to avoid
          // feeling like the buoy drifts sideways or jitters into the
          // player's lane.
          obstacle.position.y = courseBaseY;
        } else if (entity.kind === 'boat') {
          obstacle.position.y = courseBaseY;
        } else if (entity.kind === 'waterRock') {
          obstacle.position.y = courseBaseY;
        } else if (entity.kind === 'whirlpool') {
          obstacle.children.forEach((ring, index) => {
            ring.rotation.z = now * (0.0018 + index * 0.0007) * (index % 2 ? -1 : 1);
            ring.scale.setScalar(0.92 + Math.sin(now * 0.006 + index) * 0.08);
          });
        } else if (entity.kind === 'waveBarrier') {
          obstacle.children.forEach((crest) => {
            if (crest.userData.waveCrest !== undefined) {
              crest.position.y = 0.46 + Math.sin(now * 0.009 + crest.userData.waveCrest * 0.65) * 0.17;
              crest.scale.y = 0.78 + Math.sin(now * 0.011 + crest.userData.waveCrest) * 0.16;
            }
          });
        } else if (entity.kind === 'shipwreck') {
          obstacle.position.y = courseBaseY;
        } else if (entity.kind === 'floatingLog') {
          obstacle.position.y = courseBaseY;
        } else if (entity.kind === 'fishSchool') {
          obstacle.children.forEach((fish) => {
            if (fish.userData.fishIndex === undefined) return;
            fish.position.x = fish.userData.baseX + Math.sin(now * 0.008 + fish.userData.fishIndex) * 0.12;
            fish.position.y = fish.userData.baseY + Math.cos(now * 0.006 + fish.userData.fishIndex) * 0.07;
          });
        } else if (entity.kind === 'fallingRock') {
          const falling = obstacle.children.find((child) => child.userData.assetModel) || obstacle.children.find((child) => child.userData.fallingRock);
          if (falling) {
            const fall = Math.max(0, Math.min(1, (19 - entity.distance) / 18));
            falling.position.y = 4.6 - fall * fall * 3.85;
            falling.rotation.x += dt * 2.8;
            falling.rotation.z += dt * 2.1;
          }
        } else if (entity.kind === 'stoneTrap') {
          const trapArm = obstacle.children.find((child) => child.userData.trapArm);
          if (trapArm) trapArm.position.y = 2.05 + Math.sin(now * 0.005 + entity.id) * 0.28;
        } else if (entity.kind === 'undergroundRiver') {
          obstacle.children[0].material.emissiveIntensity = 0.45 + Math.sin(now * 0.006) * 0.18;
        } else if (entity.kind === 'batSwarm') {
          obstacle.children.forEach((bat) => {
            if (bat.userData.batIndex === undefined) return;
            bat.position.x = bat.userData.baseX + Math.sin(now * 0.009 + bat.userData.batIndex) * 0.18;
            bat.position.y = bat.userData.baseY + Math.cos(now * 0.011 + bat.userData.batIndex) * 0.1;
            bat.children.forEach((wing, wingIndex) => {
              wing.rotation.y = Math.sin(now * 0.025 + bat.userData.batIndex) * (wingIndex ? -0.65 : 0.65);
            });
          });
        } else if (entity.kind === 'caveCart') {
          obstacle.position.y = 0.04;
          obstacle.children.forEach((part) => { if (part.userData.cartWheel) part.rotation.x += dt * 7; });
        } else if (entity.kind === 'crystalCluster') {
          obstacle.children.forEach((crystal) => {
            if (crystal.userData.crystalIndex === undefined) return;
            crystal.material.emissiveIntensity = 1.45 + Math.sin(now * 0.008 + crystal.userData.crystalIndex) * 0.5;
          });
        }
      });
      world3d.obstacles.forEach((obstacle, id) => {
        if (!liveObstacleIds.has(id)) {
          world3d.world.remove(obstacle);
          obstacle.userData.positionInitialized = false;
          world3d.obstacles.delete(id);
          const kindPool = world3d.obstaclePool.get(obstacle.userData.kind) || [];
          if (kindPool.length < 3) kindPool.push(obstacle);
          world3d.obstaclePool.set(obstacle.userData.kind, kindPool);
        }
      });
      const characterMotion = game.characterPreview ? game.previewMotion : game.motion;
      const isSwimming = game.courseMode === 'water' && game.active && !game.characterPreview;
      const enteringWaterfall = game.portal?.target === 'water' && game.portal.distance < 22;
      const waterDiveProgress = enteringWaterfall ? Math.max(0, Math.min(1, (22 - game.portal.distance) / 18)) : 0;
      if (characterMotion !== previousMotion) {
        previousMotion = characterMotion;
        motionStartedAt = now;
      }
      if (isSwimming) playCharacterAnimation(CHARACTER_ANIMATIONS.idle);
      else if (characterMotion === 'idle') playCharacterAnimation(CHARACTER_ANIMATIONS.idle);
      else if (characterMotion === 'jump') playCharacterAnimation(CHARACTER_ANIMATIONS.jump, game.characterPreview);
      else if (characterMotion === 'crash' || characterMotion === 'fall') playCharacterAnimation(CHARACTER_ANIMATIONS.death, false);
      else if (characterMotion === 'slide') playCharacterAnimation(CHARACTER_ANIMATIONS.slide, game.characterPreview);
      else if (game.characterPreview) playCharacterAnimation(CHARACTER_ANIMATIONS.run);
      else if (game.active) playCharacterAnimation(CHARACTER_ANIMATIONS.run);
      else playCharacterAnimation(CHARACTER_ANIMATIONS.idle);
      if (world3d.mixer) {
        world3d.mixer.timeScale =
          characterMotion === 'run'
            ? Math.min(1.85, Math.max(1, game.speed / 30))
            : 1;
      }
      world3d.mixer?.update(dt);
      if (isSwimming && world3d.swimBones) {
        const stroke = now * 0.0068;
        const sweep = Math.sin(stroke);
        const recovery = Math.cos(stroke);
        const leftUpper = world3d.swimBones['UpperArm.L'];
        const rightUpper = world3d.swimBones['UpperArm.R'];
        const leftLower = world3d.swimBones['LowerArm.L'];
        const rightLower = world3d.swimBones['LowerArm.R'];
        if (leftUpper) { leftUpper.rotation.x += sweep * 0.82; leftUpper.rotation.z += 0.48 + recovery * 0.32; }
        if (rightUpper) { rightUpper.rotation.x -= sweep * 0.82; rightUpper.rotation.z -= 0.48 + recovery * 0.32; }
        if (leftLower) leftLower.rotation.x += 0.52 + Math.max(0, -sweep) * 0.62;
        if (rightLower) rightLower.rotation.x += 0.52 + Math.max(0, sweep) * 0.62;
        if (world3d.swimBones.Hips) world3d.swimBones.Hips.rotation.y += Math.sin(stroke * 2) * 0.055;
      }
      world3d.slabs.forEach((slab) => {
        const sectionScale = ['water', 'cave'].includes(game.courseMode) ? 0.02 : game.roadScale;
        const targetRoadScale = game.turn ? 1 : sectionScale;
        slab.scale.x += (targetRoadScale - slab.scale.x) * Math.min(1, dt * 3.5);
        if (game.active && !turnAnimation?.rebased) {
          slab.position.z += dt * game.speed * 0.55;
          if (slab.position.z > 6 + SLAB_LENGTH) slab.position.z -= ROAD_LENGTH;
        }
      });
      world3d.caveSlabs.forEach((caveSlab, index) => {
        if (game.active && game.courseMode === 'cave') {
          caveSlab.position.z += dt * game.speed * 0.55;
          if (caveSlab.position.z > 6 + SLAB_LENGTH) caveSlab.position.z -= ROAD_LENGTH;
          caveSlab.position.y = -0.28 - (index % 5 === 0 ? 0.07 : 0) + Math.sin(now * 0.002 + index) * 0.012;
        }
      });
      if (game.courseMode === 'cave') {
        const caveWidth = 0.88 + Math.sin(now * 0.00075) * 0.13;
        world3d.caveShell.scale.x += (caveWidth - world3d.caveShell.scale.x) * Math.min(1, dt * 1.8);
        world3d.cavePath.scale.x += ((0.94 + Math.sin(now * 0.00075 + 0.8) * 0.08) - world3d.cavePath.scale.x) * Math.min(1, dt * 1.6);
      } else {
        world3d.caveShell.scale.x = 1;
        world3d.cavePath.scale.x = 1;
      }
      if (game.turn) {
        previousTurn = game.turn.direction;
        const junctionZ = 3.2 - game.turn.distance * 0.55;
        world3d.junction.visible = true;
        if (world3d.junction.userData.turnId !== game.turn.id) {
          world3d.junction.userData.turnId = game.turn.id;
          world3d.junction.position.z = junctionZ;
        } else {
          world3d.junction.position.z += (junctionZ - world3d.junction.position.z) * Math.min(1, dt * 22);
        }
        // The branch belongs to the junction and must not lag sideways behind
        // it; that lag exposed the underside of both road pieces.
        const targetBranchX = game.turn.direction * 10;
        world3d.branch.position.x = targetBranchX;
        world3d.slabs.forEach((slab) => {
          slab.visible = slab.position.z >= junctionZ - 0.8;
        });
        if (game.turn.completing && animatedTurnId !== game.turn.id) {
          animatedTurnId = game.turn.id;
          turnAnimation = { direction: game.turn.direction, progress: 0 };
        }
      } else {
        // Keep the corner alive while the camera completes its sweep. Hiding it
        // at gesture time exposed a one-frame hole between the two road meshes.
        world3d.junction.visible = Boolean(turnAnimation);
        const waterDropAhead = game.portal?.target === 'water';
        const dropEdgeZ = world3d.portalGate.position.z;
        world3d.slabs.forEach((slab) => {
          const templeRoadVisible = !['water', 'cave'].includes(game.courseMode);
          slab.visible = templeRoadVisible && (!waterDropAhead || slab.position.z >= dropEdgeZ + SLAB_LENGTH * 0.42);
        });
        if (previousTurn && !turnAnimation && animatedTurnId === null) {
          turnAnimation = { direction: previousTurn, progress: 0 };
          previousTurn = null;
        }
      }

      const runnerTargetX = game.runnerX;
      world3d.runner.position.x += (runnerTargetX - world3d.runner.position.x) * Math.min(1, dt * 12);
      world3d.swimWake.visible = game.courseMode === 'water' && game.active && !game.underwater && characterMotion !== 'slide';
      if (world3d.swimWake.visible) {
        world3d.swimWake.position.x += (world3d.runner.position.x - world3d.swimWake.position.x) * Math.min(1, dt * 14);
        world3d.swimWake.scale.setScalar(0.92 + Math.sin(now * 0.01) * 0.08);
      }
      world3d.waterContact.visible = isSwimming && !game.underwater;
      world3d.waterContact.position.x = world3d.runner.position.x;
      const waterEntryAge = now - (world3d.courseEnteredAt || now);
      const impactRing = waterEntryAge < 650 ? (1 - waterEntryAge / 650) * 1.35 : 0;
      world3d.waterContact.scale.setScalar(0.9 + impactRing + Math.sin(now * 0.012) * 0.1);
      world3d.waterContact.material.opacity = 0.48 + Math.min(0.42, impactRing * 0.3);
      world3d.bubbles.visible = isSwimming && game.underwater && game.particlesEnabled;
      if (world3d.bubbles.visible) {
        const bubbleArray = world3d.bubbles.geometry.attributes.position.array;
        for (let index = 0; index < bubbleArray.length; index += 3) {
          bubbleArray[index + 1] += dt * (0.45 + (index % 4) * 0.08);
          bubbleArray[index + 2] += dt * game.speed * 0.18;
          if (bubbleArray[index + 1] > 0.4 || bubbleArray[index + 2] > 5) {
            bubbleArray[index] = world3d.runner.position.x + (Math.random() - 0.5) * 3.2;
            bubbleArray[index + 1] = -1.15;
            bubbleArray[index + 2] = -9 - Math.random() * 10;
          }
        }
        world3d.bubbles.geometry.attributes.position.needsUpdate = true;
      }
      world3d.runner.position.z += ((game.characterPreview ? 5.1 : 3.25) - world3d.runner.position.z) * Math.min(1, dt * 7);
      const motionElapsed = now - motionStartedAt;
      const jumpProgress = Math.min(1, motionElapsed / 510);
      const jump = characterMotion === 'jump' && !isSwimming ? Math.sin(jumpProgress * Math.PI) * 1.95 : 0;
      world3d.runnerShadow.position.x += (world3d.runner.position.x - world3d.runnerShadow.position.x) * Math.min(1, dt * 15);
      world3d.runnerShadow.position.z = game.characterPreview ? 5.1 : 3.25;
      world3d.runnerShadow.material.opacity = isSwimming ? 0 : 0.38 * (1 - Math.min(0.7, jump * 0.32));
      world3d.runnerShadow.scale.setScalar(1 + jump * 0.18);
      if (characterMotion !== 'fall') {
        const swimBob = isSwimming ? Math.sin(now * 0.0085) * 0.07 : 0;
        const swimDepth = game.underwater ? -1.18 : characterMotion === 'slide' && isSwimming ? -0.88 : -0.5;
        const waterEntryAge = now - (world3d.courseEnteredAt || now);
        const entrySubmerge = isSwimming ? -Math.max(0, 1 - waterEntryAge / 820) * 1.75 : 0;
        const runnerBaseY = isSwimming
          ? swimDepth + swimBob + entrySubmerge
          : enteringWaterfall
            ? 0.28 - waterDiveProgress * 2.7
            : 0.28;
        world3d.runner.position.y += (runnerBaseY + jump - world3d.runner.position.y) * Math.min(1, dt * 16);
      }
      const baseScale = game.characterPreview ? 1.08 : world3d.isModel ? 0.82 : 0.88;
      const slideScale = world3d.isModel ? baseScale : 0.45;
      const landingCompression = now < landingBurstUntil && characterMotion === 'run' ? 0.86 : 1;
      const targetScaleY = (characterMotion === 'slide' ? slideScale : baseScale) * landingCompression;
      world3d.runner.scale.y += (targetScaleY - world3d.runner.scale.y) * Math.min(1, dt * 15);
      const baseRotationY = world3d.isModel
        ? (game.characterPreview ? Math.sin(now * 0.0015) * 0.22 : Math.PI)
        : 0;
      world3d.runner.rotation.y += (baseRotationY - world3d.runner.rotation.y) * Math.min(1, dt * 12);
      const slideTilt = isSwimming ? (game.underwater || characterMotion === 'slide' ? -0.92 : -0.72) : enteringWaterfall ? -0.58 : characterMotion === 'slide' && !world3d.isModel ? -0.72 : 0;
      world3d.runner.rotation.x += (slideTilt - world3d.runner.rotation.x) * Math.min(1, dt * 13);
      if (characterMotion === 'fall') {
        world3d.runner.position.y -= dt * 7;
        world3d.runner.rotation.z += dt * 4.5;
      } else if (characterMotion === 'crash') {
        world3d.runner.rotation.x += (Math.PI / 2 - world3d.runner.rotation.x) * Math.min(1, dt * 8);
      } else if (characterMotion !== 'slide') {
        world3d.runner.rotation.x *= Math.max(0, 1 - dt * 9);
        const dodgeLean = Math.max(-0.28, Math.min(0.28, (runnerTargetX - world3d.runner.position.x) * -0.16));
        const movementLean = game.courseMode === 'water' ? -game.tilt * 0.08 + dodgeLean : dodgeLean * 0.72;
        world3d.runner.rotation.z += (movementLean - world3d.runner.rotation.z) * Math.min(1, dt * 9);
      }
      const stride = game.active ? Math.sin(now * 0.014) * 0.65 : 0;
      world3d.runner.userData.limbs?.forEach((limb, i) => {
        limb.rotation.x = stride * (i % 2 === 0 ? 1 : -1);
      });
      if (turnAnimation) {
        turnAnimation.progress = Math.min(1, turnAnimation.progress + dt * 5.2);
        const progress = turnAnimation.progress;
        const arc = Math.sin(progress * Math.PI);
        const smooth = progress * progress * (3 - 2 * progress);
        world3d.world.rotation.y = turnAnimation.direction * arc * 0.62;
        world3d.world.position.x = -turnAnimation.direction * arc * 1.65;
        world3d.camera.position.x += (-turnAnimation.direction * arc * 1.0 - world3d.camera.position.x) * Math.min(1, dt * 14);
        world3d.camera.position.y = 5.2 + arc * 0.16;
        world3d.scene.fog.density = 0.014 + arc * 0.025;
        world3d.runner.rotation.z = -turnAnimation.direction * arc * 0.13;
        // Reset recycled slabs near the beginning of the sweep; doing this at
        // the midpoint made the end of the old road visibly jump for one frame.
        if (smooth >= 0.48 && !turnAnimation.rebased) {
          turnAnimation.rebased = true;
          world3d.slabs.forEach((slab) => {
            slab.position.z = 6 - slab.userData.roadIndex * SLAB_LENGTH;
            slab.visible = true;
          });
        }
        if (turnAnimation.progress >= 1) {
          world3d.world.rotation.y = 0;
          world3d.world.position.x = 0;
          world3d.camera.position.x = 0;
          world3d.camera.position.y = 5.2;
          world3d.scene.fog.density = game.courseMode === 'cave' ? 0.033 : game.courseMode === 'water' ? 0.022 : 0.014;
          world3d.runner.rotation.z = 0;
          if (!game.turn) {
            world3d.junction.visible = false;
            world3d.junction.userData.turnId = null;
          }
          turnAnimation = null;
        }
      } else {
        world3d.world.rotation.y *= Math.max(0, 1 - dt * 10);
        world3d.world.position.x *= Math.max(0, 1 - dt * 10);
        const portalCaveFog = game.portal?.target === 'cave' ? portalApproach * 0.018 : 0;
        const sectionFog = (game.underwater ? 0.055 : game.courseMode === 'cave' ? 0.033 : game.courseMode === 'water' ? 0.022 : 0.014) + portalCaveFog;
        world3d.scene.fog.density += (sectionFog - world3d.scene.fog.density) * Math.min(1, dt * 8);
        const cameraBob = game.cameraMotion && game.active ? Math.sin(now * 0.009) * 0.045 : 0;
        const cameraSway = game.cameraMotion && game.active ? Math.sin(now * 0.0045) * 0.025 : 0;
        const actionLift = characterMotion === 'jump' ? 0.2 : characterMotion === 'slide' ? -0.11 : 0;
        const landingKick = now < landingBurstUntil ? Math.sin((landingBurstUntil - now) * 0.035) * 0.055 : 0;
        const waterImpactShake = now < waterImpactUntil ? Math.sin((waterImpactUntil - now) * 0.085) * 0.13 * ((waterImpactUntil - now) / 520) : 0;
        const waterfallProgress = game.courseMode === 'water' ? Math.min(1, (now - (world3d.courseEnteredAt || now)) / 1050) : 1;
        const waterfallDrop = game.courseMode === 'water' ? -(1 - waterfallProgress) * 0.95 : -waterDiveProgress * 0.8;
        const returnDrop = now < waterExitDropUntil ? (waterExitDropUntil - now) / 1100 * 1.2 : 0;
        const underwaterCamera = game.underwater ? -0.62 : 0;
        world3d.camera.position.y += (5.2 + underwaterCamera + waterfallDrop + returnDrop + waterImpactShake + cameraBob + actionLift + landingKick - world3d.camera.position.y) * Math.min(1, dt * 8);
        world3d.camera.position.x += (cameraSway - world3d.camera.position.x) * Math.min(1, dt * 8);
      }
      const cinematicZ = game.cinematic ? 14.5 : 10.4;
      const cinematicY = game.cinematic ? 7.2 : 5.2;
      world3d.camera.position.z += (cinematicZ - world3d.camera.position.z) * Math.min(1, dt * 2.8);
      if (game.cinematic) world3d.camera.position.y += (cinematicY - world3d.camera.position.y) * Math.min(1, dt * 2.8);

      if (game.characterPreview) {
        world3d.previewMode = true;
        world3d.world.children.forEach((child) => {
          if (child.userData.environment) child.visible = false;
        });
        world3d.previewStage.visible = true;
        world3d.runner.visible = true;
        world3d.scene.background.setHex(0x081b17);
        world3d.scene.fog.color.setHex(0x0d2a23);
        world3d.scene.fog.density = 0.025;
        world3d.camera.position.x += (0 - world3d.camera.position.x) * Math.min(1, dt * 8);
        world3d.camera.position.y += (3.8 - world3d.camera.position.y) * Math.min(1, dt * 8);
        world3d.camera.position.z += (10.8 - world3d.camera.position.z) * Math.min(1, dt * 8);
        world3d.camera.lookAt(0, 1.45, 4.9);
      } else if (world3d.previewMode) {
        world3d.previewMode = false;
        world3d.world.children.forEach((child) => {
          if (child.userData.environment) child.visible = true;
        });
        world3d.previewStage.visible = false;
        world3d.canyonWalls.visible = false;
        world3d.skyline.visible = false;
        world3d.mistLayers.forEach((mist) => { mist.visible = false; });
        world3d.junction.visible = false;
        world3d.theme = -1;
        world3d.courseMode = '';
        world3d.camera.lookAt(0, 1.05, -10);
      }

      // Expensive decorative layers are the first things removed when a device
      // cannot sustain the selected quality. Gameplay geometry stays intact.
      if (adaptiveTier === 0) {
        world3d.speedLines.visible = false;
        world3d.dust.visible = false;
        world3d.waterDecor.children.forEach((decor, index) => { decor.visible = index < 8; });
      }
      renderer.render(world3d.scene, world3d.camera);
      gl.endFrameEXP();
      raf = requestAnimationFrame(render);
    };
    raf = requestAnimationFrame(render);
    cleanup.current = () => {
      disposed = true;
      cancelAnimationFrame(raf);
      world3d.mixer?.stopAllAction();
      const geometries = new Set();
      const materials = new Set();
      const textures = new Set();
      world3d.scene.traverse((node) => {
        if (node.geometry) geometries.add(node.geometry);
        const nodeMaterials = Array.isArray(node.material) ? node.material : node.material ? [node.material] : [];
        nodeMaterials.forEach((nodeMaterial) => {
          materials.add(nodeMaterial);
          Object.values(nodeMaterial).forEach((value) => {
            if (value?.isTexture) textures.add(value);
          });
        });
      });
      textures.forEach((texture) => texture.dispose());
      materials.forEach((nodeMaterial) => nodeMaterial.dispose());
      geometries.forEach((geometry) => geometry.dispose());
      renderer.dispose();
    };
  };

  return <GLView style={StyleSheet.absoluteFill} onContextCreate={onContextCreate} />;
}
