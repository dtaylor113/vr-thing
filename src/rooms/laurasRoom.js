import { Vector3, CylinderGeometry, MeshStandardMaterial, MeshBasicMaterial, Mesh, PlaneGeometry, TextureLoader, SRGBColorSpace } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createRoom, createDoor, createExitButton, ROOM_W, ROOM_D } from '../room.js';
import { createVideoScreen, createFramedPhoto, createDynamicWall, createMuseumPlaque, makeTextTexture, createSlideshow } from '../content.js';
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

  createFramedPhoto('/images/Laura/childhood/LauraSalior.jpg', 1.0, 1.49,
    new Vector3(LAURA_X - 1.5, 2.0, bz), 0);
  createFramedPhoto('/images/Laura/childhood/LauraOnThePhone.jpg', 1.0, 1.61,
    new Vector3(LAURA_X + 1.5, 2.0, bz), 0);

  const defaultWallNames = ['laura_childhood_title', 'photo:LauraSalior.jpg', 'photo:LauraOnThePhone.jpg'];

  // --- Tribute content on back wall (hidden initially) ---
  createVideoScreen('/video/FlashMob.mp4', 1.8,
    new Vector3(LAURA_X - 3.5, 2.8, bz), 0, { keepActiveFrame: true });

  // Laura cutout (transparent PNG, no frame)
  const lauraTex = new TextureLoader().load('/images/Laura/tribute/LauraTaDa.png');
  lauraTex.colorSpace = SRGBColorSpace;
  const lauraCutout = new Mesh(
    new PlaneGeometry(1.2, 1.33),
    new MeshBasicMaterial({ map: lauraTex, transparent: true }),
  );
  lauraCutout.name = 'laura_tada';
  lauraCutout.position.set(-23.50, 1.01, bz + 0.02);
  lauraCutout.scale.set(1.517, 1.3884, 1.0);
  state.scene.add(lauraCutout);
  createVideoScreen('/video/Laura/LauraTributeAward.mp4', 1.04,
    new Vector3(-16.50, 2.73, bz), 0, { keepActiveFrame: true });

  // Family photo below LauraTributeAward video
  createFramedPhoto('/images/Laura/tribute/family.jpg', 1.4, 0.93,
    new Vector3(-16.50, 0.90, bz), 0, { keepActiveFrame: true });

  // Newspaper article plaque (center of tribute wall, museum-style with spotlight)
  const articlePlaque = createMuseumPlaque([
    'Laura Taylor was one of two featured honorees at the 36th Annual Tribute Road Race, held Saturday, May 10, 2014 in Clinton, Massachusetts. The Tribute is an annual 5-mile run that supports local scholarships at Clinton High School.',
    'Before the race, Laura\u2019s friend Mandy Corfey organized a surprise flash mob on Church Street in front of Clinton Elementary School to honor Laura \u2014 who had always wanted to see one. Family members, friends, and Laura\u2019s husband danced to \u201CBuild Me Up Buttercup.\u201D',
    'The race\u2019s 36th running proved to be one of the most exciting in its storied history. Midway through, a fire broke out in a van on Chace Street near the 2-mile mark, bringing the Clinton Fire Department to the scene. And in front of the Old Timer Restaurant, longtime Tribute runner Dan DiTullio proposed to Missy Amelotte \u2014 she said yes, and they crossed the finish line together.',
    'Participants wore matching custom T-shirts to show camaraderie on the hilly course for Laura and co-honoree Ed Peete. A total of 277 runners finished the grueling five-miler, culminating in an award ceremony and community raffle at the Old Timer restaurant.',
  ], 3.81, new Vector3(-19.92, 1.87, bz), 0, 'tribute_article', {
    canvasW: 1400, canvasH: 1000, keepActiveFrame: true,
    masthead: { left: 'telegram.com', right: 'TELEGRAM & GAZETTE' },
    byline: 'Bill Marsh, ITEM STAFF  \u2014  May 17, 2014',
  });
  articlePlaque.visible = false;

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
  const logoTex = texLoader.load('/images/Laura/tribute/TributeRoadRace.png');
  logoTex.colorSpace = SRGBColorSpace;

  const coin = new Mesh(
    new CylinderGeometry(0.18, 0.18, 0.03, 64),
    [
      new MeshStandardMaterial({ color: 0xc9a84c, metalness: 0.7, roughness: 0.3 }),
      new MeshBasicMaterial({ map: logoTex }),
      new MeshBasicMaterial({ map: logoTex }),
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
    title: '36th Annual Tribute Road Race',
    titlePos: new Vector3(LAURA_X, 3.6, bz),
    titleRotY: 0,
    titleWidth: 5.5,
    contentNames: ['video:FlashMob.mp4', 'video:LauraTributeAward.mp4', 'plaque:tribute_article', 'laura_tada', 'photo:family.jpg'],
    hideNames: defaultWallNames,
  });

  // --- Cake slideshow on back wall (hidden initially, toggled by cake) ---
  const cakePhotos = [
    'daves-40th.jpeg', 'easter.png', 'grampa-tyler-mm-cake.jpeg',
    'mason-car.jpeg', 'pin-wheel-2.jpeg', 'pin-wheel.png', 'Pokeball_.jpeg',
    'PowerRanger-Red.jpeg', 'PowerRangerBlue.jpeg', 'PowerRangerGreen.jpeg',
    'present-cakes.jpeg', 'spencer-truck.jpeg', 'spencer_bday.jpeg', 'tic-tac-toe.png',
  ];
  const cakeImagePaths = cakePhotos.map((f) => `/images/Laura/cakes/${f}`);
  const cakeContentNames = ['slideshow:cakes'];

  createSlideshow(cakeImagePaths, 3.5, new Vector3(LAURA_X, 2.0, bz), 0, { keepActiveFrame: true });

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

  // --- George Bailey Award on west wall ---
  const wx = LAURA_X - ROOM_W / 2 + 0.04;
  const wRotY = Math.PI / 2;

  const baileyArticlePlaque = createMuseumPlaque([
    'Laura Taylor was honored with the 2018 George Bailey Award at a ceremony held at the Strand Theatre in Clinton, Massachusetts. The annual award, presented by Discover Clinton, recognizes those who make Clinton a better place \u2014 inspired by the film "It\u2019s a Wonderful Life."',
    'Laura was nominated by community members for her extensive volunteer work: Clinton Youth Soccer, Girl Scout leader, WHEAT volunteer, PTA board member, and driving force behind Olde Home Day. As volunteer coordinator for Clinton Middle School, she organized the Veterans in the Classroom program, recruiting veterans to speak in every classroom before Veterans Day.',
    'She balances this alongside her role as coordinator of the Clinton Early Childhood Resource Center and as wife and mother of three. \u201CSuperwoman,\u201D one audience member called out during the ceremony.',
    'Rep. Harold Naughton praised Laura for her leadership at community 5K races. \u201CWe are better for the presence of both of you in the community,\u201D he said. Laura and co-winner Chris Bakun received signed photos of Karolyn Grimes, the actress who played Zuzu Bailey in "It\u2019s a Wonderful Life."',
  ], 2.8, new Vector3(wx, 2.79, -1.13), wRotY, 'bailey_article', {
    canvasW: 1000, canvasH: 800, keepActiveFrame: true,
    masthead: { left: 'clintonitem.com', right: 'THE ITEM' },
    byline: 'Jan Gottesman, TELEGRAM & GAZETTE  \u2014  November 28, 2018',
  });
  baileyArticlePlaque.visible = false;

  const baileyFlowers = createFramedPhoto('/images/Laura/bailey/award-flowers.jpg', 1.2, 1.6,
    new Vector3(wx, 0.95, -1.12), wRotY, { keepActiveFrame: true, hideNameplate: true });
  baileyFlowers.visible = false;

  const baileyContentNames = ['plaque:bailey_article', 'photo:award-flowers.jpg'];

  createFramedPhoto('/images/Laura/bailey/bailey-sign.png', 2.0, 1.5,
    new Vector3(wx, 2.91, -3.62), wRotY, {
      standoff: 3.5,
      hideNameplate: true,
      onPlay: () => {
        baileyContentNames.forEach((n) => {
          state.scene.traverse((c) => { if (c.name === n) c.visible = true; });
        });
      },
      onStop: () => {
        baileyContentNames.forEach((n) => {
          state.scene.traverse((c) => { if (c.name === n) c.visible = false; });
        });
      },
    });

  // --- West wall photos (beyond Bailey section) ---
  createFramedPhoto('/images/Laura/LauraHalloween.jpg', 0.9, 1.2,
    new Vector3(wx, 2.5, 1.0), wRotY);
  createFramedPhoto('/images/Laura/LauraHalloweenMummy.jpg', 0.8, 1.42,
    new Vector3(wx, 2.5, 2.8), wRotY);
  createFramedPhoto('/images/Laura/LauraClown.jpg', 0.9, 1.2,
    new Vector3(wx, 2.5, 4.2), wRotY);

  // --- South wall photos ---
  const sz = ROOM_D / 2 - 0.04;
  createFramedPhoto('/images/Laura/LauraRace.jpg', 0.9, 1.2,
    new Vector3(LAURA_X - 3.5, 2.5, sz), Math.PI);
  createFramedPhoto('/images/Laura/LauraRace2.jpg', 0.9, 1.2,
    new Vector3(LAURA_X - 1.5, 2.5, sz), Math.PI);
  createFramedPhoto('/images/Laura/boysMomNapTime.jpg', 1.2, 0.9,
    new Vector3(LAURA_X + 0.5, 2.5, sz), Math.PI);

  // --- East wall photos ---
  const ex = LAURA_X + ROOM_W / 2 - 0.04;
  createFramedPhoto('/images/Laura/LauraSoccer.jpg', 0.9, 1.2,
    new Vector3(ex, 2.5, -2.5), -Math.PI / 2);
  createFramedPhoto('/images/Laura/LauraStatue.jpg', 0.9, 1.2,
    new Vector3(ex, 2.5, 0.0), -Math.PI / 2);
  createFramedPhoto('/images/Laura/LauraGypsy.jpg', 0.9, 1.2,
    new Vector3(ex, 2.5, 2.5), -Math.PI / 2);

  createExitButton(new Vector3(LAURA_X + 3.5, 2.8, ROOM_D / 2 - 0.15), Math.PI);

  createDoor(
    'Main Room',
    new Vector3(LAURA_X + 3.5, 1.0, ROOM_D / 2 - 0.05),
    Math.PI,
    new Vector3(0, 2.2, 0),
  );
}
