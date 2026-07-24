import { Vector3, CylinderGeometry, MeshStandardMaterial, MeshBasicMaterial, Mesh, PlaneGeometry, TextureLoader, SRGBColorSpace } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createRoom, createDoor, createExitButton, ROOM_W, ROOM_D } from '../room.js';
import { createVideoScreen, createFramedPhoto, createDynamicWall, makeTextTexture } from '../content.js';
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

  const bz = -ROOM_D / 2 + 0.04;

  // --- Default "Childhood" content on back wall (visible by default) ---
  const childhoodTitle = new Mesh(
    new PlaneGeometry(3.0, 0.4),
    new MeshBasicMaterial({ map: makeTextTexture('Childhood', 'transparent', '#aabbcc', 1024, 128, 72), transparent: true }),
  );
  childhoodTitle.name = 'laura_childhood_title';
  childhoodTitle.position.set(LAURA_X, 3.5, bz);
  state.scene.add(childhoodTitle);

  createFramedPhoto('/images/Laura/childhood/LauraSalior.jpg', 1.2, 1.0,
    new Vector3(LAURA_X - 1.5, 2.0, bz), 0);
  createFramedPhoto('/images/Laura/childhood/LauraOnThePhone.jpg', 1.2, 1.0,
    new Vector3(LAURA_X + 1.5, 2.0, bz), 0);

  const defaultWallNames = ['laura_childhood_title', 'photo:LauraSalior.jpg', 'photo:LauraOnThePhone.jpg'];

  // --- Tribute content on back wall (hidden initially) ---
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
    titleWidth: 3.5,
    contentSpotPos: new Vector3(LAURA_X, 3.9, bz + 1.5),
    contentSpotTarget: new Vector3(LAURA_X, 2.0, bz),
    contentNames: ['video:FlashMob.mp4', 'video:LauraTributeAward.mp4'],
    hideNames: defaultWallNames,
  });

  // --- Cake photos on back wall (hidden initially, toggled by cake) ---
  const cakePhotos = [
    'daves-40th.jpeg', 'easter.png', 'grampa-tyler-mm-cake.jpeg',
    'mason-car.jpeg', 'pin-wheel-2.jpeg', 'pin-wheel.png', 'Pokeball_.jpeg',
    'PowerRanger-Red.jpeg', 'PowerRangerBlue.jpeg', 'PowerRangerGreen.jpeg',
    'present-cakes.jpeg', 'spencer-truck.jpeg', 'spencer_bday.jpeg', 'tic-tac-toe.png',
  ];
  const cakeContentNames = cakePhotos.map((f) => 'photo:' + f);

  const CAKE_COLS = 7;
  const CAKE_ROWS = 2;
  const cakeColSpacing = 1.25;
  const cakeStartX = LAURA_X - (CAKE_COLS - 1) * cakeColSpacing / 2;
  const cakeRowYs = [2.6, 1.2];
  const cakePhotoW = 0.8;
  const cakePhotoH = 0.6;

  cakePhotos.forEach((file, i) => {
    const col = i % CAKE_COLS;
    const row = Math.floor(i / CAKE_COLS);
    const x = cakeStartX + col * cakeColSpacing;
    const y = cakeRowYs[row];
    createFramedPhoto(`/images/Laura/cakes/${file}`, cakePhotoW, cakePhotoH,
      new Vector3(x, y, bz), 0, { keepActiveFrame: true, standoff: 0.8 });
  });

  // --- Cake table + cake model (trigger for cakes dynamic wall) ---
  const cakeTableX = -23.94;
  const cakeTableZ = -3.69;

  gltfLoader.load('/models/realistic_wooden_table.glb', (gltf) => {
    const table = gltf.scene;
    table.name = 'cake_table';
    table.scale.set(0.1541, 0.4350, 0.1387);
    table.position.set(cakeTableX, 0.05, cakeTableZ);
    table.rotation.y = -0.05;
    state.scene.add(table);
  });

  gltfLoader.load('/models/birthday_cake_b.glb', (gltf) => {
    const cake = gltf.scene;
    cake.name = 'birthday_cake';
    cake.scale.setScalar(1.2);
    cake.position.set(-24.02, 1.28, -3.54);
    state.scene.add(cake);
  }, undefined, (err) => console.warn('Cake GLB load error:', err));

  createDynamicWall({
    triggerHitPos: new Vector3(cakeTableX, 0.75, cakeTableZ),
    triggerHitSize: new Vector3(0.8, 1.5, 0.8),
    triggerSpotPos: new Vector3(cakeTableX, 3.0, cakeTableZ),
    triggerSpotTarget: new Vector3(cakeTableX, 1.0, cakeTableZ),
    title: 'Cakes',
    titlePos: new Vector3(LAURA_X, 3.5, bz),
    titleRotY: 0,
    contentSpotPos: new Vector3(LAURA_X, 3.9, bz + 1.5),
    contentSpotTarget: new Vector3(LAURA_X, 2.0, bz),
    contentNames: cakeContentNames,
    hideNames: defaultWallNames,
  });

  createExitButton(new Vector3(LAURA_X + 3.5, 2.8, ROOM_D / 2 - 0.15), Math.PI);

  createDoor(
    'Main Room',
    new Vector3(LAURA_X + 3.5, 1.0, ROOM_D / 2 - 0.05),
    Math.PI,
    new Vector3(0, 2.2, 0),
  );
}
