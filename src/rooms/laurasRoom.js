import { Vector3, Group, CylinderGeometry, MeshStandardMaterial, MeshBasicMaterial, Mesh, PlaneGeometry, TextureLoader, SRGBColorSpace } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createRoom, createDoor, createExitButton, ROOM_W, ROOM_D } from '../room.js';
import { createVideoScreen, createFramedPhoto, createDynamicWall, createMuseumPlaque, makeTextTexture, createSlideshow, createMusicPlayer } from '../content.js';
import { state, currentRoomId, setCurrentRoomId } from '../state.js';

function tagRoom(obj) {
  if (currentRoomId) obj.userData.roomId = currentRoomId;
}

function withRoomId(savedId, fn) {
  const prev = currentRoomId;
  setCurrentRoomId(savedId);
  fn();
  setCurrentRoomId(prev);
}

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
  tagRoom(childhoodTitle);
  state.scene.add(childhoodTitle);

  createFramedPhoto('/images/Laura/childhood/LauraSalior.jpg', 1.0, 1.49,
    new Vector3(LAURA_X - 1.5, 2.0, bz), 0);
  createFramedPhoto('/images/Laura/childhood/LauraOnThePhone.jpg', 1.0, 1.61,
    new Vector3(LAURA_X + 1.5, 2.0, bz), 0);

  const defaultWallNames = ['laura_childhood_title', 'photo:LauraSalior.jpg', 'photo:LauraOnThePhone.jpg'];

  // --- Tribute content on north wall (hidden initially, shown by awards toggle) ---
  createVideoScreen('/video/FlashMob.mp4', 1.8,
    new Vector3(LAURA_X - 3.5, 2.8, bz), 0, { keepActiveFrame: true });

  createFramedPhoto('/images/Laura/tribute/LauraTaDa.png', 1.82, 1.85,
    new Vector3(-22.82, 1.01, bz), 0, { keepActiveFrame: true, transparent: true, noBorder: true, hideNameplate: true });
  createVideoScreen('/video/Laura/LauraTributeAward.mp4', 1.04,
    new Vector3(-17.25, 2.73, bz), 0, { keepActiveFrame: true });

  createFramedPhoto('/images/Laura/tribute/family.jpg', 1.4, 0.93,
    new Vector3(-17.00, 0.90, bz), 0, { keepActiveFrame: true });

  createFramedPhoto('/images/Laura/tribute/tribute-shirt-front.jpg', 1.0, 0.97,
    new Vector3(-24.28, 1.18, bz), 0, { keepActiveFrame: true, standoff: 0.8 });
  createFramedPhoto('/images/Laura/tribute/tribute-shirt-back.jpg', 1.2, 0.81,
    new Vector3(-15.82, 2.76, bz), 0, { keepActiveFrame: true });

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

  // North wall "Tribute" title (hidden by default, shown by awards toggle)
  const tributeTitle = new Mesh(
    new PlaneGeometry(5.5, 0.4),
    new MeshBasicMaterial({ map: makeTextTexture('36th Annual Tribute Road Race', 'transparent', '#aabbcc', 2048, 128, 72), transparent: true }),
  );
  tributeTitle.name = 'awards_title:tribute';
  tributeTitle.position.set(LAURA_X, 3.6, bz);
  tributeTitle.visible = false;
  tagRoom(tributeTitle);
  state.scene.add(tributeTitle);

  // --- Medallion + table (master awards trigger) ---
  const gltfLoader = new GLTFLoader();
  const rid = currentRoomId;

  gltfLoader.load('/models/realistic_wooden_table.glb', (gltf) => {
    if (state.activeRoom !== rid) return;
    withRoomId(rid, () => {
    const table = gltf.scene;
    table.name = 'laura_table';
    table.scale.set(0.1541, 0.435, 0.1387);
    table.position.set(-23.2716, 0.05, 3.0762);
    table.rotation.y = 0.05;
    tagRoom(table);
    state.scene.add(table);
    });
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
  coin.position.set(-23.2926, 1.4407, 3.1536);
  coin.rotation.set(-3.0291, -0.6786, 1.3216);
  tagRoom(coin);
  state.scene.add(coin);

  // --- Cake slideshow on north wall (hidden initially, toggled by cake) ---
  const cakePhotos = [
    'daves-40th.jpeg', 'easter.png', 'grampa-tyler-mm-cake.jpeg',
    'mason-car.jpeg', 'pin-wheel-2.jpeg', 'pin-wheel.png', 'Pokeball_.jpeg',
    'PowerRanger-Red.jpeg', 'PowerRangerBlue.jpeg', 'PowerRangerGreen.jpeg',
    'present-cakes.jpeg', 'spencer-truck.jpeg', 'spencer_bday.jpeg', 'tic-tac-toe.png',
  ];
  const cakeImagePaths = cakePhotos.map((f) => `/images/Laura/cakes/${f}`);
  const cakeContentNames = ['slideshow:cakes'];

  createSlideshow(cakeImagePaths, 3.5, new Vector3(LAURA_X, 2.0, bz), 0, { keepActiveFrame: true });

  // --- Cake table + cake model ---
  const cakeTableX = -23.94;
  const cakeTableZ = -3.69;

  gltfLoader.load('/models/realistic_wooden_table.glb', (gltf) => {
    if (state.activeRoom !== rid) return;
    withRoomId(rid, () => {
    const table = gltf.scene;
    table.name = 'cake_table';
    table.scale.set(0.1541, 0.4350, 0.1277);
    table.position.set(-23.364, 0.05, -2.7686);
    table.rotation.y = -0.05;
    tagRoom(table);
    state.scene.add(table);
    });
  });

  gltfLoader.load('/models/birthday_cake_b.glb', (gltf) => {
    if (state.activeRoom !== rid) return;
    withRoomId(rid, () => {
    const cake = gltf.scene;
    cake.name = 'birthday_cake';
    cake.scale.setScalar(1.2);
    cake.position.set(-23.4068, 1.28, -2.5865);
    tagRoom(cake);
    state.scene.add(cake);
    });
  }, undefined, (err) => console.warn('Cake GLB load error:', err));

  // --- George Bailey Award on west wall (all hidden by default, shown by awards toggle) ---
  const wx = LAURA_X - ROOM_W / 2 + 0.04;
  const wRotY = Math.PI / 2;

  createMuseumPlaque([
    'Laura Taylor was honored with the 2018 George Bailey Award at a ceremony held at the Strand Theatre in Clinton, Massachusetts. The annual award, presented by Discover Clinton, recognizes those who make Clinton a better place \u2014 inspired by the film \u201CIt\u2019s a Wonderful Life.\u201D',
    'Laura was nominated by community members for her extensive volunteer work: Clinton Youth Soccer, Girl Scout leader, WHEAT volunteer, PTA board member, and driving force behind Olde Home Day. As volunteer coordinator for Clinton Middle School, she organized the Veterans in the Classroom program, recruiting veterans to speak in every classroom before Veterans Day.',
    'She balances this alongside her role as coordinator of the Clinton Early Childhood Resource Center and as wife and mother of three. \u201CSuperwoman,\u201D one audience member called out during the ceremony.',
    'Rep. Harold Naughton praised Laura for her leadership at community 5K races. \u201CWe are better for the presence of both of you in the community,\u201D he said. Laura and co-winner Chris Bakun received signed photos of Karolyn Grimes, the actress who played Zuzu Bailey in \u201CIt\u2019s a Wonderful Life.\u201D',
  ], 2.8, new Vector3(wx, 2.265, -0.0377), wRotY, 'bailey_article', {
    canvasW: 1000, canvasH: 800, keepActiveFrame: true,
    masthead: { left: 'clintonitem.com', right: 'THE ITEM' },
    byline: 'Jan Gottesman, TELEGRAM & GAZETTE  \u2014  November 28, 2018',
  });

  const baileyFlowers = createFramedPhoto('/images/Laura/bailey/award-flowers.jpg', 1.2, 1.6,
    new Vector3(wx, 2.2177, 2.83), wRotY, { keepActiveFrame: true, hideNameplate: true });
  baileyFlowers.scale.setScalar(1.2339);

  createFramedPhoto('/images/Laura/bailey/bailey-sign.png', 2.0, 1.5,
    new Vector3(wx, 2.3439, -3.1349), wRotY, { standoff: 3.5, hideNameplate: true, keepActiveFrame: true });

  // West wall "Bailey" title (hidden by default)
  const baileyTitle = new Mesh(
    new PlaneGeometry(4.5, 0.4),
    new MeshBasicMaterial({ map: makeTextTexture('George Bailey Award', 'transparent', '#aabbcc', 2048, 128, 72), transparent: true }),
  );
  baileyTitle.name = 'awards_title:bailey';
  baileyTitle.position.set(wx, 3.6, 0);
  baileyTitle.rotation.y = wRotY;
  baileyTitle.visible = false;
  tagRoom(baileyTitle);
  state.scene.add(baileyTitle);

  // --- Unsung Heroines on east wall (hidden by default, shown by awards toggle) ---
  const ex = LAURA_X + ROOM_W / 2 - 0.04;
  const eRotY = -Math.PI / 2;

  createMuseumPlaque([
    'Laura Taylor was honored as one of the Fourteenth Annual Unsung Heroines of Massachusetts in a ceremony at the Massachusetts State House in Boston on June 21, 2017.',
    'For the past five plus years Laura has taken on and excelled at the role of Parent Volunteer Coordinator for the Clinton Public Schools. While she works tirelessly in her full-time role as Coordinator of the Clinton Early Childhood Resource Center, she has still found time to build extensive volunteer programs at both the Clinton Elementary School and now at the Middle School.',
    'While being instrumental in creating the Parent Volunteer Program at the Middle School, she has developed original, community oriented and engaging events that have only seen an increase in popularity each and every year. She has planned, organized, promoted, and improved the Clinton Middle School Veterans Day Event each of the past five years.',
  ], 2.8, new Vector3(ex, 2.2, -0.0066), eRotY, 'unsung_heroines', {
    canvasW: 1000, canvasH: 800, keepActiveFrame: true,
    masthead: { left: 'mass.gov', right: 'COMMONWEALTH OF MASSACHUSETTS' },
    byline: 'Fourteenth Annual Unsung Heroines  \u2014  June 21, 2017',
  });

  createFramedPhoto('/images/Laura/unsungHero/LauraProfilePic.png', 1.0, 1.1,
    new Vector3(ex, 2.2, 2.8138), eRotY, { keepActiveFrame: true, hideNameplate: true });

  createFramedPhoto('/images/Laura/unsungHero/logo.png', 1.4, 1.55,
    new Vector3(ex, 2.2, -3.0299), eRotY, { keepActiveFrame: true, hideNameplate: true });

  // East wall "Unsung Heroines" title (hidden by default)
  const unsungTitle = new Mesh(
    new PlaneGeometry(5.0, 0.4),
    new MeshBasicMaterial({ map: makeTextTexture('Unsung Heroines of Massachusetts', 'transparent', '#aabbcc', 2048, 128, 72), transparent: true }),
  );
  unsungTitle.name = 'awards_title:unsung';
  unsungTitle.position.set(ex, 3.6, 0);
  unsungTitle.rotation.y = eRotY;
  unsungTitle.visible = false;
  tagRoom(unsungTitle);
  state.scene.add(unsungTitle);

  // --- Master awards toggle (medallion triggers all 3 award walls) ---
  const allAwardsContent = [
    // North wall (tribute)
    'awards_title:tribute',
    'video:FlashMob.mp4', 'video:LauraTributeAward.mp4', 'plaque:tribute_article',
    'photo:LauraTaDa.png', 'photo:family.jpg', 'photo:tribute-shirt-front.jpg', 'photo:tribute-shirt-back.jpg',
    // West wall (bailey)
    'awards_title:bailey',
    'plaque:bailey_article', 'photo:award-flowers.jpg', 'photo:bailey-sign.png',
    // East wall (unsung heroines)
    'awards_title:unsung',
    'plaque:unsung_heroines', 'photo:LauraProfilePic.png', 'photo:logo.png',
    // South wall (shillelagh)
    'awards_title:shillelagh',
    'plaque:shillelagh_article', 'photo:Leprechaun-Society-Logo.png', 'photo:laura-leprechaun-society-award.png',
  ];

  const ohdContentNames = [
    'plaque:ohd_article', 'photo:oldehomedaylogo.png',
    'video:reeseSpin.mp4', 'video:reese.mp4', 'video:reese2.mp4',
    'video:reese3.mp4', 'video:reeseDive.mp4', 'video:reeseSpencerAnnika.mp4',
    'photo:Magician.png', 'photo:PerformanceAtOldeHomeDay.png',
    'photo:ReeseWithMickyAndMinneyMouse.png', 'photo:ReeseWithSnake.png',
    'photo:ReeseWithStiltRedSox.png', 'photo:SpencerOnInflatable.png',
    'photo:Venders.png', 'photo:BoysInDemolitionZone.png',
    'photo:BoysWorkingOldeHomeDay.png', 'photo:Cinderella.png', 'photo:Duck-Game.png',
  ];

  const ohdHideNames = [
    ...defaultWallNames,
    'photo:LauraHalloween.jpg', 'photo:LauraHalloweenMummy.jpg', 'photo:LauraClown.jpg',
    'photo:LauraRace.jpg', 'photo:LauraRace2.jpg', 'photo:boysMomNapTime.jpg',
    'photo:LauraSoccer.jpg', 'photo:LauraStatue.jpg', 'photo:LauraGypsy.jpg',
  ];

  const allRegularPhotos = [
    ...defaultWallNames,
    'photo:LauraHalloween.jpg', 'photo:LauraHalloweenMummy.jpg', 'photo:LauraClown.jpg',
    'photo:LauraRace.jpg', 'photo:LauraRace2.jpg', 'photo:boysMomNapTime.jpg',
    'photo:LauraSoccer.jpg', 'photo:LauraStatue.jpg', 'photo:LauraGypsy.jpg',
  ];

  let ohdToggle = null;

  const awardsToggle = createDynamicWall({
    triggerHitPos: new Vector3(-23.2716, 0.75, 3.0762),
    triggerHitSize: new Vector3(0.8, 1.5, 0.8),
    triggerSpotPos: new Vector3(-23.2716, 3.0, 3.0762),
    triggerSpotTarget: new Vector3(-23.2716, 1.0, 3.0762),
    title: '',
    titlePos: new Vector3(LAURA_X, 3.6, bz),
    titleRotY: 0,
    contentNames: allAwardsContent,
    hideNames: allRegularPhotos,
    onShow: () => {
      if (ohdToggle?.isVisible()) ohdToggle.setVisible(false);
    },
  });

  // --- Cake dynamic wall (independent, but deactivates awards if active) ---
  createDynamicWall({
    triggerHitPos: new Vector3(-23.364, 0.75, -2.7686),
    triggerHitSize: new Vector3(0.8, 1.5, 0.8),
    triggerSpotPos: new Vector3(-23.364, 3.0, -2.7686),
    triggerSpotTarget: new Vector3(-23.364, 1.0, -2.7686),
    title: 'Cakes',
    titlePos: new Vector3(LAURA_X, 3.5, bz),
    titleRotY: 0,
    contentSpotPos: new Vector3(LAURA_X, 3.9, bz + 1.5),
    contentSpotTarget: new Vector3(LAURA_X, 2.0, bz),
    contentNames: cakeContentNames,
    hideNames: defaultWallNames,
    onShow: () => {
      if (awardsToggle.isVisible()) awardsToggle.setVisible(false);
      if (ohdToggle?.isVisible()) ohdToggle.setVisible(false);
    },
  });

  // --- OHD dynamic wall (sandwich board trigger, shows east wall content) ---
  ohdToggle = createDynamicWall({
    triggerHitPos: new Vector3(-17.0217, 0.5, 2.3077),
    triggerHitSize: new Vector3(1.0, 1.2, 1.0),
    triggerSpotPos: new Vector3(-17.0217, 2.5, 2.3077),
    triggerSpotTarget: new Vector3(-17.0217, 0.5, 2.3077),
    title: '',
    titlePos: new Vector3(ex, 3.6, 0),
    titleRotY: eRotY,
    contentSpotPos: new Vector3(ex + 2.0, 3.9, 0),
    contentSpotTarget: new Vector3(ex, 2.0, 0),
    contentNames: ohdContentNames,
    hideNames: ohdHideNames,
    onShow: () => {
      if (awardsToggle.isVisible()) awardsToggle.setVisible(false);
    },
  });

  // --- West wall photos (visible by default, hidden when awards active) ---
  createFramedPhoto('/images/Laura/LauraHalloween.jpg', 0.9, 1.2,
    new Vector3(wx, 2.6746, 1), wRotY);
  createFramedPhoto('/images/Laura/LauraHalloweenMummy.jpg', 0.8, 1.42,
    new Vector3(wx, 2.5, 2.8), wRotY);
  createFramedPhoto('/images/Laura/LauraClown.jpg', 0.9, 1.2,
    new Vector3(wx, 2.5, 4.2), wRotY);

  // --- Shillelagh Award on south wall (hidden by default, shown by awards toggle) ---
  const sz = ROOM_D / 2 - 0.04;
  const sRotY = Math.PI;

  createMuseumPlaque([
    'Laura Taylor received the prestigious Shillelagh Award from the Clinton Leprechaun Society on March 11, 2023, at their annual community celebration held at Turner Hall in Clinton, Massachusetts.',
    'The Shillelagh Award is a community tradition presented annually by the town\u2019s \u201CLeprechauns\u201D to proudly recognize the noble civic contributions of local men and women in the Clinton community.',
    'Laura was honored for her long history of public service in Clinton. In addition to her leadership managing senior services at the Clinton Council on Aging, she has previously directed programs like the Clinton Early Childhood Action Council, and has been a tireless advocate for community engagement.',
  ], 2.8, new Vector3(-20.9113, 2.2, sz), sRotY, 'shillelagh_article', {
    canvasW: 1000, canvasH: 800, keepActiveFrame: true,
    masthead: { left: 'clintonleprechaunsociety.com', right: 'LEPRECHAUN SOCIETY' },
    byline: 'Shillelagh Award  \u2014  March 11, 2023',
  });

  createFramedPhoto('/images/Laura/shillelagh/Leprechaun-Society-Logo.png', 1.2, 1.2,
    new Vector3(-18.5273, 2.2, sz), sRotY, { keepActiveFrame: true, hideNameplate: true });

  createFramedPhoto('/images/Laura/shillelagh/laura-leprechaun-society-award.png', 1.4, 1.23,
    new Vector3(-23.3419, 2.2, sz), sRotY, { keepActiveFrame: true, hideNameplate: true });

  // South wall "Shillelagh" title (hidden by default)
  const shillelaghTitle = new Mesh(
    new PlaneGeometry(4.5, 0.4),
    new MeshBasicMaterial({ map: makeTextTexture('Shillelagh Award', 'transparent', '#aabbcc', 2048, 128, 72), transparent: true }),
  );
  shillelaghTitle.name = 'awards_title:shillelagh';
  shillelaghTitle.position.set(-20.9405, 3.6, sz);
  shillelaghTitle.rotation.y = sRotY;
  shillelaghTitle.visible = false;
  tagRoom(shillelaghTitle);
  state.scene.add(shillelaghTitle);

  // --- South wall photos (visible by default, hidden when awards active) ---
  createFramedPhoto('/images/Laura/LauraRace.jpg', 0.9, 1.2,
    new Vector3(LAURA_X - 3.5, 2.5, sz), Math.PI);
  createFramedPhoto('/images/Laura/LauraRace2.jpg', 0.9, 1.2,
    new Vector3(LAURA_X - 1.5, 2.5, sz), Math.PI);
  createFramedPhoto('/images/Laura/boysMomNapTime.jpg', 1.2, 0.9,
    new Vector3(LAURA_X + 0.5, 2.5, sz), Math.PI);

  // --- Default "Olde Home Day" content on east wall (visible by default) ---
  createMuseumPlaque([
    'Laura Taylor served on the Clinton Olde Home Day Committee for over 15 years before retiring in 2021. The beloved annual town fair, held each September in Central Park, debuted in 2000 as part of Clinton\u2019s 150th anniversary celebration.',
    'Laura helped organize everything from the Juried Art Show to vendor logistics and event planning. \u201CThis is my final year on the committee and I have enjoyed every minute of it,\u201D she said in her final year. \u201CI always love to see how people express themselves with different mediums.\u201D',
    'The Clinton Board of Selectmen thanked Laura and fellow retiree Mary Backiel \u201Cfor all they do for the town.\u201D The all-volunteer, non-profit committee works directly for the Board of Selectmen and has organized one of the best town fairs in central Massachusetts for over two decades.',
  ], 2.8, new Vector3(ex, 1.737, 0), eRotY, 'ohd_article', {
    canvasW: 1000, canvasH: 800,
    masthead: { left: 'telegram.com', right: 'THE ITEM' },
    byline: 'Jan Gottesman, THE ITEM  \u2014  Sept. 3, 2021',
  });

  createFramedPhoto('/images/Laura/oldhomeday/oldehomedaylogo.png', 2.0, 0.84,
    new Vector3(ex, 3.4004, -0.008), eRotY, { keepActiveFrame: true, hideNameplate: true, transparent: true, noBorder: true });

  // OHD videos
  createVideoScreen('/video/Laura/oldehomeday/reeseSpin.mp4', 0.85,
    new Vector3(ex, 3.0446, 4.1455), eRotY, { keepActiveFrame: true });
  createVideoScreen('/video/Laura/oldehomeday/reese.mp4', 1.0,
    new Vector3(ex, 2.9466, -2.017), eRotY, { keepActiveFrame: true });
  createVideoScreen('/video/Laura/oldehomeday/reese2.mp4', 0.97,
    new Vector3(ex, 1.0288, -3.0), eRotY, { keepActiveFrame: true });
  createVideoScreen('/video/Laura/oldehomeday/reese3.mp4', 1.0,
    new Vector3(ex, 2.964, -4.0236), eRotY, { keepActiveFrame: true });
  createVideoScreen('/video/Laura/oldehomeday/reeseDive.mp4', 0.84,
    new Vector3(ex, 3.0822, 2.1686), eRotY, { keepActiveFrame: true });
  createVideoScreen('/video/Laura/oldehomeday/reeseSpencerAnnika.mp4', 0.87,
    new Vector3(ex, 1.1874, 3.0924), eRotY, { keepActiveFrame: true });

  // --- Sandwich board A-frame sign on floor in front of OHD wall ---
  const boardTex = new TextureLoader().load('/images/Laura/oldhomeday/oldehomedaysandwhichboard.png');
  boardTex.colorSpace = SRGBColorSpace;
  const boardW = 0.8, boardH = boardW * 1.324;
  const boardMat = new MeshBasicMaterial({ map: boardTex, side: 2 });
  const boardGeom = new PlaneGeometry(boardW, boardH);

  const boardGroup = new Group();
  boardGroup.name = 'ohd_sandwich_board';

  // Front panel: leans outward from top
  const frontPanel = new Mesh(boardGeom, boardMat.clone());
  frontPanel.position.set(0, boardH * Math.cos(0.4) / 2, boardH * Math.sin(0.4) / 2);
  frontPanel.rotation.x = -0.4;
  boardGroup.add(frontPanel);

  // Back panel: leans outward from top
  const backPanel = new Mesh(boardGeom, boardMat.clone());
  backPanel.position.set(0, boardH * Math.cos(0.4) / 2, -boardH * Math.sin(0.4) / 2);
  backPanel.rotation.x = 0.4;
  boardGroup.add(backPanel);

  boardGroup.position.set(-17.0217, 0, 2.3077);
  boardGroup.rotation.set(Math.PI, -1.1868, Math.PI);
  tagRoom(boardGroup);
  state.scene.add(boardGroup);

  // --- OHD photos on north wall (hidden by default, shown by OHD toggle) ---
  createFramedPhoto('/images/Laura/oldhomeday/Magician.png', 1.2, 0.9,
    new Vector3(LAURA_X - 3.5, 2.5, bz), 0, { keepActiveFrame: true });
  createFramedPhoto('/images/Laura/oldhomeday/PerformanceAtOldeHomeDay.png', 1.2, 0.9,
    new Vector3(LAURA_X - 1.5, 2.5, bz), 0, { keepActiveFrame: true });
  createFramedPhoto('/images/Laura/oldhomeday/ReeseWithMickyAndMinneyMouse.png', 1.0, 1.33,
    new Vector3(LAURA_X + 1.5, 2.5, bz), 0, { keepActiveFrame: true });
  createFramedPhoto('/images/Laura/oldhomeday/Cinderella.png', 0.9, 1.48,
    new Vector3(LAURA_X + 3.5, 2.5, bz), 0, { keepActiveFrame: true });

  // --- OHD photos on west wall (hidden by default, shown by OHD toggle) ---
  createFramedPhoto('/images/Laura/oldhomeday/ReeseWithSnake.png', 0.9, 1.6,
    new Vector3(wx, 2.5, -1.0), wRotY, { keepActiveFrame: true });
  createFramedPhoto('/images/Laura/oldhomeday/ReeseWithStiltRedSox.png', 0.9, 1.6,
    new Vector3(wx, 2.5, 1.0), wRotY, { keepActiveFrame: true });
  createFramedPhoto('/images/Laura/oldhomeday/SpencerOnInflatable.png', 1.0, 1.33,
    new Vector3(wx, 2.5, 3.0), wRotY, { keepActiveFrame: true });
  createFramedPhoto('/images/Laura/oldhomeday/Duck-Game.png', 1.2, 0.95,
    new Vector3(wx, 1.0, 1.0), wRotY, { keepActiveFrame: true });

  // --- OHD photos on south wall (hidden by default, shown by OHD toggle) ---
  createFramedPhoto('/images/Laura/oldhomeday/Venders.png', 1.2, 1.01,
    new Vector3(LAURA_X - 2.5, 2.5, sz), sRotY, { keepActiveFrame: true });
  createFramedPhoto('/images/Laura/oldhomeday/BoysInDemolitionZone.png', 1.2, 0.9,
    new Vector3(LAURA_X, 2.5, sz), sRotY, { keepActiveFrame: true });
  createFramedPhoto('/images/Laura/oldhomeday/BoysWorkingOldeHomeDay.png', 0.9, 1.6,
    new Vector3(LAURA_X + 2.5, 2.5, sz), sRotY, { keepActiveFrame: true });

  // --- Photos moved from east wall to west wall (visible by default, hidden when awards active) ---
  createFramedPhoto('/images/Laura/LauraSoccer.jpg', 0.9, 1.2,
    new Vector3(wx, 2.7034, -1.054), wRotY);
  createFramedPhoto('/images/Laura/LauraStatue.jpg', 0.9, 1.2,
    new Vector3(wx, 2.575, -3.1469), wRotY);
  createFramedPhoto('/images/Laura/LauraGypsy.jpg', 0.9, 1.2,
    new Vector3(wx, 1.0459, -0.0694), wRotY);

  // --- Laura cutout on east wall, NE corner (cut-off right side hidden by corner) ---
  const lauraTex = new TextureLoader().load('/images/Laura/LauraTransparentWrecords.png');
  lauraTex.colorSpace = SRGBColorSpace;
  const cutoutH = 1.4, cutoutW = cutoutH * 0.456;
  const lauraCutout = new Mesh(
    new PlaneGeometry(cutoutW, cutoutH),
    new MeshBasicMaterial({ map: lauraTex, transparent: true, side: 2 }),
  );
  lauraCutout.name = 'laura_cutout';
  lauraCutout.position.set(-15.0242, 0.9526, -4.5732);
  lauraCutout.rotation.y = eRotY;
  lauraCutout.scale.setScalar(1.3627);
  tagRoom(lauraCutout);
  state.scene.add(lauraCutout);

  // --- Coffee table near east wall, NE corner ---
  gltfLoader.load('/models/simple_wooden_coffee_table.glb', (gltf) => {
    if (state.activeRoom !== rid) return;
    withRoomId(rid, () => {
    const table = gltf.scene;
    table.name = 'laura_coffee_table';
    table.scale.setScalar(1.5582);
    table.position.set(-15.3997, 0, -3.6443);
    table.rotation.y = -Math.PI / 2;
    tagRoom(table);
    state.scene.add(table);
    });
  });

  // --- Record player music ---
  createMusicPlayer({
    playlist: [
      '/audio/Laura/music/23 - Build Me Up Buttercup (Stereo).mp3',
      '/audio/Laura/music/02 - Copacabana (At the Copa) (Long Version).mp3',
      '/audio/Laura/music/03 - Looks Like We Made It.mp3',
      '/audio/Laura/music/11 - I Write the Songs (Single Edit).mp3',
    ],
    modelPath: '/models/vinyl_record_player.glb',
    modelPos: new Vector3(-15.4399, 0.5023, -3.6226),
    modelScale: 0.2824,
    modelRot: new Vector3(-Math.PI, -1.4972, -Math.PI),
    hitBoxSize: new Vector3(1.2, 0.5, 1.2),
    displayPos: new Vector3(-15.04, 1.7972, -3.6493),
    displayRotY: eRotY,
    displayScale: 1.0,
    skipBtnPos: new Vector3(-15.04, 1.806, -2.9989),
    skipBtnRotY: eRotY,
    skipBtnScale: 1.0,
    label: 'RECORD PLAYER',
  });

  createExitButton(new Vector3(LAURA_X + 3.5, 2.8, ROOM_D / 2 - 0.15), Math.PI);

  createDoor(
    'Main Room',
    new Vector3(LAURA_X + 3.5, 1.0, ROOM_D / 2 - 0.05),
    Math.PI,
    new Vector3(0, 2.2, 0),
    'main-room',
  );
}
