import { Vector3, CylinderGeometry, MeshStandardMaterial, Mesh, TextureLoader, SRGBColorSpace } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createRoom, createDoor, createExitButton, ROOM_W, ROOM_D } from '../room.js';
import { createVideoScreen, createDynamicWall } from '../content.js';
import { state } from '../state.js';

export const LAURA_X = -20;

export function buildLaurasRoom() {
  const origin = new Vector3(LAURA_X, 0, 0);

  createRoom(origin, [
    { label: '',               x: LAURA_X,              z: -ROOM_D / 2, w: ROOM_W, ry: 0 },
    { label: '',               x: LAURA_X + ROOM_W / 2, z: 0,           w: ROOM_D, ry: -Math.PI / 2 },
    { label: '',               x: LAURA_X,              z: ROOM_D / 2,  w: ROOM_W, ry: Math.PI },
    { label: '',               x: LAURA_X - ROOM_W / 2, z: 0,           w: ROOM_D, ry: Math.PI / 2 },
  ], { floor: 0xffffff, wall: 0xffffff, ceiling: 0x6b5a4a }, {
    floor: {
      color: '/textures/plank_flooring/plank_flooring_04_diff_1k.jpg',
      repeatX: 4, repeatY: 4,
    },
    wall: {
      color: '/textures/redish-fabric/Fabric002_1K-JPG_Color.jpg',
      repeatX: 6, repeatY: 3,
    },
  });

  // --- Tribute content on back wall (z = -5) ---
  const bz = -ROOM_D / 2 + 0.04;
  createVideoScreen('/video/FlashMob.mp4', 2.66,
    new Vector3(LAURA_X - 2, 2.0, bz), 0, { keepActiveFrame: true });
  createVideoScreen('/video/Laura/LauraTributeAward.mp4', 1.5,
    new Vector3(LAURA_X + 2, 2.0, bz), 0, { keepActiveFrame: true });

  // --- Medallion + table (trigger for tribute dynamic wall) ---
  const gltfLoader = new GLTFLoader();

  gltfLoader.load('/models/realistic_wooden_table.glb', (gltf) => {
    const table = gltf.scene;
    table.name = 'laura_table';
    table.scale.set(0.1541, 0.4350, 0.1387);
    table.position.set(-16.06, 0.05, -3.69);
    table.rotation.y = 0.05;
    state.scene.add(table);
  });

  const texLoader = new TextureLoader();
  const logoTex = texLoader.load('/images/Laura/TributeRoadRace.png');
  logoTex.colorSpace = SRGBColorSpace;

  const coin = new Mesh(
    new CylinderGeometry(0.18, 0.18, 0.03, 64),
    [
      new MeshStandardMaterial({ color: 0xc9a84c, metalness: 0.7, roughness: 0.3 }),
      new MeshStandardMaterial({ map: logoTex, metalness: 0.3, roughness: 0.4 }),
      new MeshStandardMaterial({ map: logoTex, metalness: 0.3, roughness: 0.4 }),
    ],
  );
  coin.name = 'tribute_medallion';
  coin.position.set(-16.26, 1.44, -3.44);
  coin.rotation.set(-0.0813, 0.6714, 1.5836);
  state.scene.add(coin);

  // Wire the dynamic wall toggle
  createDynamicWall({
    triggerHitPos: new Vector3(-16.07, 0.75, -3.65),
    triggerHitSize: new Vector3(0.8, 1.5, 0.8),
    triggerSpotPos: new Vector3(-16.15, 3.0, -3.54),
    triggerSpotTarget: new Vector3(-16.15, 1.0, -3.54),
    title: 'Tribute Road Race Honoree',
    titlePos: new Vector3(LAURA_X, 3.5, bz),
    titleRotY: 0,
    titleColor: '#aabbcc',
    titleWidth: 3.5,
    contentSpotPos: new Vector3(LAURA_X, 3.9, bz + 1.5),
    contentSpotTarget: new Vector3(LAURA_X, 2.0, bz),
    contentNames: ['video:FlashMob.mp4', 'video:LauraTributeAward.mp4'],
  });

  createExitButton(new Vector3(LAURA_X + 3.5, 2.8, ROOM_D / 2 - 0.15), Math.PI);

  createDoor(
    'Main Room',
    new Vector3(LAURA_X + 3.5, 1.0, ROOM_D / 2 - 0.05),
    Math.PI,
    new Vector3(0, 2.2, 0),
  );
}
