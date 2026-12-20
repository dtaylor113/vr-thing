import { Group, Vector3, Box3, TextureLoader, PlaneGeometry, BoxGeometry, MeshBasicMaterial, MeshStandardMaterial, Mesh, SpotLight, SRGBColorSpace, CanvasTexture, Shape, ShapeGeometry } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createRoom, createDoor, createExitButton, ROOM_W, ROOM_D } from '../room.js';
import { createFramedPhoto, createVideoScreen, createAnaglyphStereo, createStereoPair, createStereoShow, createMuseumPlaque, createBorderFrame, createDynamicWall, createMusicPlayer, makeTextTexture } from '../content.js';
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


export const HIST_X = 20;

const childhoodPhotos = [
  { src: '/images/dad/childhood/DaveInArmchair.jpg', w: 526, h: 604, audio: '/audio/dad/dave_armchair.m4a' },
  { src: '/images/dad/childhood/DaveSwings.jpg', w: 560, h: 604, audio: '/audio/dad/Dave-Swingset.m4a' },
  { src: '/images/dad/childhood/DaveAndPuppy.jpg', w: 604, h: 520 },
  { src: '/images/dad/childhood/DaveBike.jpg', w: 471, h: 634 },
  { src: '/images/dad/childhood/DaveDressUp.jpg', w: 814, h: 716, audio: '/audio/dad/Dave-Dressup.m4a' },
  { src: '/images/dad/childhood/DaveWithFriends.jpg', w: 868, h: 680, audio: '/audio/dad/Dave-Friends.m4a' },
  { src: '/images/dad/childhood/DaveWithSisters.jpg', w: 850, h: 689 },
  { src: '/images/dad/childhood/DaveWithRonaAndApril.jpg', w: 660, h: 698 },
  { src: '/images/dad/childhood/DaveInTheNew.jpg', w: 696, h: 1269, audio: '/audio/dad/Dave-Newspaper.m4a' },
  { src: '/images/dad/childhood/DavePre-SchoolPhoto.jpg', w: 905, h: 1332 },
  { src: '/images/dad/childhood/DaveSchoolPhoto.jpg', w: 642, h: 924 },
  { src: '/images/dad/childhood/YoungHT.jpg', w: 860, h: 698, audio: '/audio/dad/Dave-HT.m4a' },
  { src: '/images/dad/childhood/TheGang.jpg', w: 1839, h: 1839 },
  { src: '/images/dad/childhood/DaveXMass.jpg', w: 1839, h: 1840 },
  { src: '/images/dad/childhood/DaveBirthday.jpg', w: 1860, h: 1860 },
];

export function buildDadsHistoryRoom() {
  const origin = new Vector3(HIST_X, 0, 0);

  createRoom(origin, [
    { label: 'Childhood',     x: HIST_X,              z: -ROOM_D / 2, w: ROOM_W, ry: 0 },
    { label: '',               x: HIST_X + ROOM_W / 2, z: 0,           w: ROOM_D, ry: -Math.PI / 2 },
    { label: 'Digital Art',    x: HIST_X,              z: ROOM_D / 2,  w: ROOM_W, ry: Math.PI },
    { label: '3D Stereo Art', x: HIST_X - ROOM_W / 2, z: 0,           w: ROOM_D, ry: Math.PI / 2 },
  ], { floor: 0xffffff, wall: 0xffffff, ceiling: 0x223322 }, {
    floor: {
      color: '/textures/wood-flooring/WoodFloor064_1K-PNG_Color.png',
      repeatX: 4, repeatY: 4,
    },
    wall: {
      color: '/textures/book-pattern-fabric/book_pattern_col1_1k.png',
      repeatX: 6, repeatY: 3,
    },
  }, { titleFont: '"Cinzel", Palatino, "Palatino Linotype", Georgia, serif' });

  // Childhood photo grid (back wall, z = -5)
  const FRAME_MAX = 0.8;
  const COLS = 5;
  const ROWS = 3;
  const colSpacing = 1.7;
  const rowYs = [3.1, 1.9, 0.75];
  const startX = HIST_X - 3.05;
  const wallZ = -ROOM_D / 2 + 0.04;

  childhoodPhotos.forEach((photo, i) => {
    const col = Math.floor(i / ROWS);
    const row = i % ROWS;
    const x = startX + col * colSpacing;
    const y = rowYs[row];

    const aspect = photo.h / photo.w;
    let pw, ph;
    if (aspect > 1) { ph = FRAME_MAX; pw = FRAME_MAX / aspect; }
    else { pw = FRAME_MAX; ph = FRAME_MAX * aspect; }

    const opts = {};
    if (photo.audio) opts.audioSrc = photo.audio;
    createFramedPhoto(photo.src, pw, ph, new Vector3(x, y, wallZ), 0, opts);
  });


  // Non-3D art on south wall (front wall, z = +5)
  const sz = ROOM_D / 2 - 0.04;
  createFramedPhoto('/images/dad/Art/ButterFlyFrame.jpg', 1.2, 0.8,
    new Vector3(HIST_X - 3.5, 2.8, sz), Math.PI);
  createFramedPhoto('/images/dad/Art/Ctrl-Alt-Dali.jpg', 1.0, 0.8,
    new Vector3(HIST_X - 1.5, 2.8, sz), Math.PI);
  createFramedPhoto('/images/dad/Art/ButterflyCell.png', 0.9, 0.78,
    new Vector3(HIST_X - 3.5, 1.4, sz), Math.PI);
  createFramedPhoto('/images/dad/Art/GodsWorkbench.jpg', 1.2, 0.8,
    new Vector3(HIST_X - 1.5, 1.4, sz), Math.PI);
  createFramedPhoto('/images/dad/Art/RowBoat.jpg', 1.2, 0.8,
    new Vector3(HIST_X + 1.5, 2.8, sz), Math.PI);
  createFramedPhoto('/images/dad/Art/WildLife.jpg', 1.2, 0.8,
    new Vector3(HIST_X + 1.5, 1.4, sz), Math.PI);

  // Museum plaque for Photoshop/KPT art (south wall, lower right)
  createMuseumPlaque([
    'These pieces were created entirely in Adobe Photoshop using KPT (Kai\u2019s Power Tools) \u2014 a suite of experimental filters and effects popular in the late 1990s. Layers of generated textures, fractals, and color manipulations were composited to produce each image.',
  ], 1.3, new Vector3(19.90, 1.40, 4.91), Math.PI, 'kpt_art');

  // EXIT VR button (front wall)
  createExitButton(new Vector3(HIST_X + 3.5, 2.8, ROOM_D / 2 - 0.15), Math.PI);

  // Door back to Main Room (front wall)
  createDoor(
    'Main Room',
    new Vector3(HIST_X + 3.5, 1.0, ROOM_D / 2 - 0.05),
    Math.PI,
    new Vector3(0, 2.2, 0),
    'main-room',
  );

  // Titans of Tennis cartoon on east wall, above desk
  const ewx = HIST_X + ROOM_W / 2 - 0.04;
  const titansPhotoPos = new Vector3(24.96, 2.70, -1.80);
  const titansPhotoGroup = createFramedPhoto("/images/dad/TitansOfTennisWhat'sTheScore.JPEG", 1.5, 0.72,
    titansPhotoPos, -Math.PI / 2, { hideNameplate: true, standoff: 2.2 });

  const triSize = Math.min(1.5, 0.72) * 0.3;
  const triShape = new Shape();
  triShape.moveTo(-triSize * 0.4, -triSize * 0.5);
  triShape.lineTo(-triSize * 0.4, triSize * 0.5);
  triShape.lineTo(triSize * 0.6, 0);
  triShape.closePath();
  const titansPlayBtn = new Mesh(new ShapeGeometry(triShape), new MeshBasicMaterial({
    color: 0xffffff, transparent: true, opacity: 0.45,
  }));
  titansPlayBtn.position.z = 0.025;
  titansPlayBtn.renderOrder = 1;
  titansPlayBtn.raycast = () => {};
  titansPhotoGroup.add(titansPlayBtn);

  // Popup video viewer for Titans of Tennis (positioned on wall below the cartoon)
  const titansVid = document.createElement('video');
  titansVid.src = '/video/TitansOfTennis.mp4';
  titansVid.crossOrigin = 'anonymous';
  titansVid.preload = 'metadata';
  titansVid.playsInline = true;

  const titansCanvas = document.createElement('canvas');
  titansCanvas.width = 1280;
  titansCanvas.height = 720;
  const titansCtx = titansCanvas.getContext('2d');
  titansCtx.fillStyle = '#000';
  titansCtx.fillRect(0, 0, 1280, 720);
  const titansTex = new CanvasTexture(titansCanvas);

  const titansGroup = new Group();
  titansGroup.name = 'titans_viewer';
  titansGroup.visible = false;
  titansGroup.position.set(24.61, 3.05, -3.75);
  titansGroup.rotation.y = -1.2707963267948963;
  titansGroup.scale.setScalar(1.1);
  tagRoom(titansGroup);
  state.scene.add(titansGroup);

  const tvW = 2.0, tvH = tvW * (9 / 16);
  const tvBg = new Mesh(
    new PlaneGeometry(tvW + 0.08, tvH + 0.08),
    new MeshStandardMaterial({ color: 0x111111, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }),
  );
  tvBg.position.z = -0.005;
  titansGroup.add(tvBg);

  const tvScreen = new Mesh(
    new PlaneGeometry(tvW, tvH),
    new MeshBasicMaterial({ map: titansTex }),
  );
  titansGroup.add(tvScreen);

  const titansVideoEntry = {
    vid: titansVid,
    canvas: titansCanvas,
    ctx: titansCtx,
    tex: titansTex,
    playing: false,
    roomId: currentRoomId,
  };
  state.allVideos.push(titansVideoEntry);

  function startTitansVideo() {
    titansGroup.visible = true;
    titansPlayBtn.visible = false;
    titansVid.currentTime = 0;
    titansVid.play().catch((e) => {
      console.warn('Titans video play failed, retrying:', e);
      titansVid.addEventListener('canplay', () => titansVid.play().catch(() => {}), { once: true });
    });
    titansVideoEntry.playing = true;
  }

  function stopTitansVideo() {
    titansVid.pause();
    titansVid.currentTime = 0;
    titansVideoEntry.playing = false;
    titansGroup.visible = false;
    titansPlayBtn.visible = true;
  }

  const titansFrame = state.allFrameTargets[state.allFrameTargets.length - 1];
  titansFrame.play = startTitansVideo;
  titansFrame.stop = stopTitansVideo;
  titansFrame.isPlaying = () => titansVideoEntry.playing;

  // GLB models — table and action figure on "Before Laura" side
  const gltfLoader = new GLTFLoader();

  gltfLoader.load('/models/mahogany_table.glb', (gltf) => {
    if (state.activeRoom !== rid) return;
    withRoomId(rid, () => {
    const table = gltf.scene;
    table.name = 'mahogany_table';
    table.scale.setScalar(0.18);
    table.position.set(24.20, -0.02, -1.80);
    table.rotation.y = 1.55;
    tagRoom(table);
    state.scene.add(table);
    });
  });

  gltfLoader.load('/models/AI_Dave.glb', (gltf) => {
    if (state.activeRoom !== rid) return;
    withRoomId(rid, () => {
    const dave = gltf.scene;
    dave.name = 'AI_Dave';
    dave.scale.setScalar(0.5);
    dave.position.set(24.74, 0.49, 0.32);
    dave.rotation.y = -2.1;
    tagRoom(dave);
    state.scene.add(dave);
    });
  });

  // --- Portfolio Viewer (pre-rendered page images) ---
  const TOTAL_PAGES = 26;
  let currentPage = 1;

  const pageCanvas = document.createElement('canvas');
  pageCanvas.width = 1440;
  pageCanvas.height = 1080;
  const pageCtx = pageCanvas.getContext('2d');
  pageCtx.fillStyle = '#222';
  pageCtx.fillRect(0, 0, 1440, 1080);
  const pdfTex = new CanvasTexture(pageCanvas);

  const pdfViewerGroup = new Group();
  pdfViewerGroup.name = 'pdf_viewer';
  pdfViewerGroup.position.set(23.30, 2.20, -0.01);
  pdfViewerGroup.rotation.y = -1.7;
  pdfViewerGroup.visible = false;

  const pdfDisplayW = 1.6;
  const pdfDisplayH = 1.2;

  const pdfBg = new Mesh(
    new PlaneGeometry(pdfDisplayW + 0.06, pdfDisplayH + 0.06),
    new MeshBasicMaterial({ color: 0x111111, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }),
  );
  pdfBg.position.z = -0.005;
  pdfViewerGroup.add(pdfBg);

  const pdfDisplay = new Mesh(
    new PlaneGeometry(pdfDisplayW, pdfDisplayH),
    new MeshBasicMaterial({ map: pdfTex }),
  );
  pdfViewerGroup.add(pdfDisplay);

  const counterCanvas = document.createElement('canvas');
  counterCanvas.width = 256;
  counterCanvas.height = 64;
  const counterCtx = counterCanvas.getContext('2d');
  const counterTex = new CanvasTexture(counterCanvas);

  function updateCounter() {
    counterCtx.fillStyle = '#111';
    counterCtx.fillRect(0, 0, 256, 64);
    counterCtx.fillStyle = '#fff';
    counterCtx.font = 'bold 28px sans-serif';
    counterCtx.textAlign = 'center';
    counterCtx.textBaseline = 'middle';
    counterCtx.fillText(`Page ${currentPage} of ${TOTAL_PAGES}`, 128, 32);
    counterTex.needsUpdate = true;
  }

  const counterMesh = new Mesh(
    new PlaneGeometry(0.42, 0.10),
    new MeshBasicMaterial({ map: counterTex }),
  );
  counterMesh.position.set(0, pdfDisplayH / 2 + 0.16, 0.02);
  pdfViewerGroup.add(counterMesh);

  const prevCanvas = document.createElement('canvas');
  prevCanvas.width = 128;
  prevCanvas.height = 64;
  const prevCtx = prevCanvas.getContext('2d');
  prevCtx.fillStyle = '#333';
  prevCtx.fillRect(0, 0, 128, 64);
  prevCtx.fillStyle = '#ffd700';
  prevCtx.font = 'bold 22px sans-serif';
  prevCtx.textAlign = 'center';
  prevCtx.textBaseline = 'middle';
  prevCtx.fillText('\u25C0 Prev', 64, 32);
  const prevTex = new CanvasTexture(prevCanvas);
  const prevBtn = new Mesh(
    new PlaneGeometry(0.25, 0.10),
    new MeshBasicMaterial({ map: prevTex }),
  );
  prevBtn.position.set(-0.42, pdfDisplayH / 2 + 0.16, 0.02);
  pdfViewerGroup.add(prevBtn);

  const nextCanvas = document.createElement('canvas');
  nextCanvas.width = 128;
  nextCanvas.height = 64;
  const nextCtx = nextCanvas.getContext('2d');
  nextCtx.fillStyle = '#333';
  nextCtx.fillRect(0, 0, 128, 64);
  nextCtx.fillStyle = '#ffd700';
  nextCtx.font = 'bold 22px sans-serif';
  nextCtx.textAlign = 'center';
  nextCtx.textBaseline = 'middle';
  nextCtx.fillText('Next \u25B6', 64, 32);
  const nextTex = new CanvasTexture(nextCanvas);
  const nextBtn = new Mesh(
    new PlaneGeometry(0.25, 0.10),
    new MeshBasicMaterial({ map: nextTex }),
  );
  nextBtn.position.set(0.42, pdfDisplayH / 2 + 0.16, 0.02);
  pdfViewerGroup.add(nextBtn);

  const rewindCanvas = document.createElement('canvas');
  rewindCanvas.width = 128;
  rewindCanvas.height = 64;
  const rewindCtx = rewindCanvas.getContext('2d');
  rewindCtx.fillStyle = '#333';
  rewindCtx.fillRect(0, 0, 128, 64);
  rewindCtx.fillStyle = '#ffd700';
  rewindCtx.font = 'bold 22px sans-serif';
  rewindCtx.textAlign = 'center';
  rewindCtx.textBaseline = 'middle';
  rewindCtx.fillText('\u23EE Pg 1', 64, 32);
  const rewindTex = new CanvasTexture(rewindCanvas);
  const rewindBtn = new Mesh(
    new PlaneGeometry(0.25, 0.10),
    new MeshBasicMaterial({ map: rewindTex }),
  );
  rewindBtn.position.set(-0.78, pdfDisplayH / 2 + 0.16, 0.02);
  pdfViewerGroup.add(rewindBtn);

  const closeCanvas = document.createElement('canvas');
  closeCanvas.width = 64;
  closeCanvas.height = 64;
  const closeCtx = closeCanvas.getContext('2d');
  closeCtx.fillStyle = '#cc0000';
  closeCtx.fillRect(0, 0, 64, 64);
  closeCtx.fillStyle = '#fff';
  closeCtx.font = 'bold 40px sans-serif';
  closeCtx.textAlign = 'center';
  closeCtx.textBaseline = 'middle';
  closeCtx.fillText('\u2715', 32, 32);
  const closeTex = new CanvasTexture(closeCanvas);
  const closeBtn = new Mesh(
    new PlaneGeometry(0.12, 0.12),
    new MeshBasicMaterial({ map: closeTex }),
  );
  closeBtn.position.set(pdfDisplayW / 2 + 0.02, pdfDisplayH / 2 + 0.16, 0.02);
  pdfViewerGroup.add(closeBtn);

  const pcRotY = -1.7;
  tagRoom(pdfViewerGroup);
  state.scene.add(pdfViewerGroup);

  function renderPage(pageNum) {
    const img = new Image();
    const padded = String(pageNum).padStart(2, '0');
    img.src = `/images/dad/portfolio/page_${padded}.jpg`;
    img.onload = () => {
      pageCtx.drawImage(img, 0, 0, 1440, 1080);
      pdfTex.needsUpdate = true;
      updateCounter();
    };
    img.onerror = () => {
      pageCtx.fillStyle = '#222';
      pageCtx.fillRect(0, 0, 1440, 1080);
      pageCtx.fillStyle = '#ff4444';
      pageCtx.font = 'bold 48px sans-serif';
      pageCtx.textAlign = 'center';
      pageCtx.fillText(`Page ${pageNum} not found`, 720, 540);
      pdfTex.needsUpdate = true;
    };
  }

  // Add border frame around PDF display for hover highlighting
  const pdfBorder = createBorderFrame(pdfDisplayW, pdfDisplayH, 0.06);
  pdfViewerGroup.add(pdfBorder);

  // Invisible hit area for raycasting on the PDF viewer
  const pdfHitArea = new Mesh(
    new PlaneGeometry(pdfDisplayW + 0.12, pdfDisplayH + 0.12),
    new MeshBasicMaterial({ visible: false }),
  );
  pdfHitArea.position.z = 0.01;
  pdfViewerGroup.add(pdfHitArea);

  // --- "Work" section on east wall (toggled by computer click) ---
  const workWallX = ewx;
  const pdfZ = 1.55;
  pdfViewerGroup.position.set(workWallX, 2.00, pdfZ);
  pdfViewerGroup.rotation.y = -Math.PI / 2;

  const hackZ = 3.5;
  createVideoScreen('/video/Dave/DavesHackathon_2022.mp4', 1.1,
    new Vector3(24.96, 3.05, hackZ), -Math.PI / 2, { keepActiveFrame: true });
  createVideoScreen('/video/Dave/DavesHackathon2023.mp4', 1.1,
    new Vector3(24.96, 2.05, hackZ), -Math.PI / 2, { keepActiveFrame: true });
  createVideoScreen('/video/Dave/DavesHackathon2025.mp4', 1.1,
    new Vector3(24.96, 1.10, hackZ), -Math.PI / 2, { keepActiveFrame: true });

  const workCenterZ = (pdfZ + hackZ) / 2;
  const pcPos = new Vector3(23.95, 1.15, -1.14);

  const workWall = createDynamicWall({
    triggerHitPos: new Vector3(pcPos.x, pcPos.y + 0.25, pcPos.z),
    triggerHitSize: new Vector3(0.6, 0.5, 0.5),
    triggerSpotPos: new Vector3(pcPos.x, pcPos.y + 2.5, pcPos.z),
    triggerSpotTarget: new Vector3(pcPos.x, pcPos.y, pcPos.z),
    title: 'Work',
    titlePos: new Vector3(workWallX - 0.02, 3.6, workCenterZ),
    titleRotY: -Math.PI / 2,
    titleFont: '"Cinzel", Palatino, "Palatino Linotype", Georgia, serif',
    contentSpotPos: new Vector3(workWallX - 1.5, 3.9, workCenterZ),
    contentSpotTarget: new Vector3(workWallX, 2.0, workCenterZ),
    contentNames: [
      'pdf_viewer',
      'video:DavesHackathon_2022.mp4',
      'video:DavesHackathon2023.mp4',
      'video:DavesHackathon2025.mp4',
    ],
    hideNames: ['Dave_photo', 'wooden_frame'],
    onShow: () => renderPage(currentPage),
  });

  // Register PDF viewer as a clickable frame (teleport to eye level in front of it)
  const pdfBorderMat = pdfBorder.userData.frameMat;
  state.allFrameTargets.push({
    mesh: pdfHitArea,
    borderMat: pdfBorderMat,
    target: new Vector3(workWallX - 2.0, 1.6, pdfZ),
    contentPos: new Vector3(workWallX, 2.0, pdfZ),
    keepActiveFrame: true,
    play: () => { state.activeFrame = workWall.frame; },
    stop: () => {},
    isPlaying: () => false,
    roomId: currentRoomId,
  });

  // Retro PC model (visual only — interaction handled by dynamic wall)
  gltfLoader.load('/models/retro-pc.glb', (gltf) => {
    if (state.activeRoom !== rid) return;
    withRoomId(rid, () => {
    const pc = gltf.scene;
    pc.name = 'retro_pc';
    pc.scale.setScalar(0.004806);
    pc.position.copy(pcPos);
    pc.rotation.y = pcRotY;
    tagRoom(pc);
    state.scene.add(pc);
    });
  }, undefined, (err) => console.warn('Retro PC GLB load error:', err));

  const rid = currentRoomId;

  state.allFrameTargets.push({
    mesh: prevBtn,
    borderMat: null,
    target: null,
    contentPos: null,
    isSubControl: true,
    play: () => {
      if (currentPage > 1) {
        currentPage--;
        renderPage(currentPage);
      }
      state.activeFrame = workWall.frame;
    },
    stop: () => {},
    isPlaying: () => pdfViewerGroup.visible,
    roomId: rid,
  });

  state.allFrameTargets.push({
    mesh: nextBtn,
    borderMat: null,
    target: null,
    contentPos: null,
    isSubControl: true,
    play: () => {
      if (currentPage < TOTAL_PAGES) {
        currentPage++;
        renderPage(currentPage);
      }
      state.activeFrame = workWall.frame;
    },
    stop: () => {},
    isPlaying: () => pdfViewerGroup.visible,
    roomId: rid,
  });

  state.allFrameTargets.push({
    mesh: rewindBtn,
    borderMat: null,
    target: null,
    contentPos: null,
    isSubControl: true,
    play: () => {
      currentPage = 1;
      renderPage(currentPage);
      state.activeFrame = workWall.frame;
    },
    stop: () => {},
    isPlaying: () => pdfViewerGroup.visible,
    roomId: rid,
  });

  state.allFrameTargets.push({
    mesh: closeBtn,
    borderMat: null,
    target: null,
    contentPos: null,
    isSubControl: true,
    play: () => {
      workWall.setVisible(false);
      state.activeFrame = null;
    },
    stop: () => {},
    isPlaying: () => pdfViewerGroup.visible,
    roomId: rid,
  });

  // Dave portrait on east wall (plain photo, no border)
  const texLoader = new TextureLoader();
  const daveTex = texLoader.load('/images/dad/Dave.JPEG');
  daveTex.colorSpace = SRGBColorSpace;
  const photoMesh = new Mesh(
    new PlaneGeometry(1.0, 1.3),
    new MeshBasicMaterial({ map: daveTex }),
  );
  photoMesh.name = 'Dave_photo';
  photoMesh.position.set(24.96, 2.40, 2.35);
  photoMesh.rotation.y = -Math.PI / 2;
  photoMesh.scale.setScalar(1.95);
  tagRoom(photoMesh);
  state.scene.add(photoMesh);

  // Wooden frame around Dave photo
  gltfLoader.load('/models/simple_wooden_picture_frame.glb', (gltf) => {
    if (state.activeRoom !== rid) return;
    withRoomId(rid, () => {
    const frame = gltf.scene;
    frame.name = 'wooden_frame';
    frame.scale.setScalar(0.0266);
    frame.position.set(24.97, 2.35, 3.35);
    frame.rotation.y = -Math.PI / 2;
    frame.rotation.z = Math.PI / 2;
    tagRoom(frame);
    state.scene.add(frame);
    });
  }, undefined, (err) => console.warn('Frame GLB load error:', err));

  // 3D stereo art on west wall — top row (stereo pairs)
  const westX = HIST_X - ROOM_W / 2 + 0.04;
  createStereoPair('/images/dad/Art/Stereos/BridgeLeft.png', '/images/dad/Art/Stereos/BridgeRight.png', 1.5,
    new Vector3(westX, 2.8, -3.5), Math.PI / 2, 'Bridge');
  createStereoPair('/images/dad/Art/Stereos/StainedGlassLeft.png', '/images/dad/Art/Stereos/StainedGlassRight.png', 1.5,
    new Vector3(westX, 2.8, -1.2), Math.PI / 2, 'Stained Glass');
  createStereoPair('/images/dad/Art/Stereos/Kids-Dora-Left.png', '/images/dad/Art/Stereos/Kids-Dora-Right.png', 1.5,
    new Vector3(westX, 2.8, 1.2), Math.PI / 2, 'Kids Dora');
  createStereoPair('/images/dad/Art/Stereos/Scrapbook-Left.png', '/images/dad/Art/Stereos/Scrapbook-Right.png', 1.5,
    new Vector3(westX, 2.8, 3.5), Math.PI / 2, 'Scrapbook');

  // Bottom row (anaglyphs)
  createAnaglyphStereo('/images/dad/Art/Stereos/StoneBridge2Stereo.png', 1.8,
    new Vector3(15.04, 1.20, -3.10), Math.PI / 2);
  createAnaglyphStereo('/images/dad/Art/Stereos/SpencerBeach.png', 0.8,
    new Vector3(15.04, 1.20, -1.40), Math.PI / 2);
  createAnaglyphStereo('/images/dad/Art/Stereos/TreeOnTheBeach.png', 0.8,
    new Vector3(15.04, 1.20, 1.85), Math.PI / 2);
  createAnaglyphStereo('/images/dad/Art/Stereos/MasonSpencerPool.png', 0.8,
    new Vector3(15.04, 1.20, 3.25), Math.PI / 2);

  // Museum-style text plaque on west wall (3D Stereo Art)
  createMuseumPlaque([
    'These digital scenes were composed in Bryce 3D (ca.\u00A01998), where I arranged imported photos, 3D objects, and landscapes into a virtual set. A camera within the scene was then shifted left and right to capture each eye\u2019s perspective, and the two renders were colorized red and cyan in Photoshop and merged into a single anaglyph image.',
    'The photographs were captured with a digital camera mounted on a sliding dolly. Two shots, inches apart, were combined and colorized in Photoshop using the same technique.',
    'Originally viewed through cardboard 3D glasses, these images are presented here in true stereoscopic 3D through VR mode.',
  ], 1.5, new Vector3(15.04, 0.82, 0.20), Math.PI / 2, 'stereo_art', { canvasW: 800, canvasH: 1100 });
  state.scene.getObjectByName('plaque:stereo_art').scale.set(1.1154, 1.1389, 0.8486);

  // Vintage stereoviews and NASA anaglyphs share this wall. The picture's
  // title sits up where the wall title used to be, the description is
  // directly under the frame, and the arrows sit at the bottom.
  const vintageName = 'vintage_viewer';
  const vintageH = 2.05;
  createStereoShow({
    name: vintageName,
    pos: new Vector3(westX, 3.65 - vintageH / 2 - 0.26, 0.25),
    rotY: Math.PI / 2,
    maxWidth: 2.7,
    maxHeight: vintageH,
    slides: [
      {
        title: 'Right Shoulder Arms',
        description: 'A squad of Marine recruits drilling at the Charlestown Navy Yard, Massachusetts. The card is titled “Right shoulder arms.”',
        credit: 'Keystone View Co. no. 19024, 1917. Library of Congress.',
        left: '/images/dad/stereoviews/RightShoulderLeft.jpg',
        right: '/images/dad/stereoviews/RightShoulderRight.jpg',
      },
      {
        title: 'Printing Room, Lawrence Mills',
        description: 'A general view of the large printing room in the cotton mills at Lawrence, Massachusetts.',
        credit: 'Stereograph, 1916. Library of Congress.',
        left: '/images/dad/stereoviews/CottonPrintLeft.jpg',
        right: '/images/dad/stereoviews/CottonPrintRight.jpg',
      },
      {
        title: 'Spinning Cotton Yarn',
        description: 'Workers spinning cotton yarn in the Great Textile Mills, Lawrence, Massachusetts.',
        credit: 'Keystone View Co. no. 22080, 1916. Library of Congress.',
        left: '/images/dad/stereoviews/CottonSpinLeft.jpg',
        right: '/images/dad/stereoviews/CottonSpinRight.jpg',
      },
      {
        title: 'Great Peace Jubilee',
        description: 'The crowd inside the Coliseum for the National Peace Jubilee in Boston, June 1869.',
        credit: 'John P. Soule, Boston. Library of Congress.',
        left: '/images/dad/stereoviews/PeaceJubileeLeft.jpg',
        right: '/images/dad/stereoviews/PeaceJubileeRight.jpg',
      },
      {
        title: 'The Boston Coliseum',
        description: 'The Coliseum built on Boston Common for the 1869 National Peace Jubilee.',
        credit: 'John P. Soule, no. 20, 1869. Library of Congress.',
        left: '/images/dad/stereoviews/ColiseumLeft.jpg',
        right: '/images/dad/stereoviews/ColiseumRight.jpg',
      },
      {
        title: 'Woman in a Parlor',
        description: 'A woman lying on a couch in a parlor.',
        credit: 'Veeder, photographer, Albany, New York, about 1900. Library of Congress.',
        left: '/images/dad/stereoviews/ParlorLeft.jpg',
        right: '/images/dad/stereoviews/ParlorRight.jpg',
      },
    ],
  });

  const nasaName = 'nasa_viewer';
  const nasaH = 1.75;
  createStereoShow({
    name: nasaName,
    pos: new Vector3(westX, 3.65 - nasaH / 2 - 0.26, 0.55),
    rotY: Math.PI / 2,
    maxWidth: 4.4,
    maxHeight: nasaH,
    slides: [
      {
        title: 'National Parks in 3D',
        description: 'NASA’s Terra satellite and its MISR instrument looked at national parks and monuments from two angles at once. This view, from May 12, 2012, runs 235 miles from west to east and is turned so north is to the left. It includes Mount Rainier, Olympic, the North Cascades, and Mount St. Helens.',
        credit: 'NASA / JPL-Caltech, PIA20891. Public domain.',
        src: '/images/dad/nasa/NationalParks.jpg',
      },
      {
        title: 'Namib Dune on Mars',
        description: 'The downwind side of Namib Dune, about 13 feet high, in the Bagnold Dunes on the flank of Mount Sharp. Curiosity’s navigation camera took the pair on December 17, 2015, the 1,196th Martian day of the mission. Sand falls down the steep slip face in small avalanches.',
        credit: 'NASA / JPL-Caltech, PIA20282. Public domain.',
        src: '/images/dad/nasa/NamibDune.jpg',
      },
      {
        title: 'Dawn at Ceres',
        description: 'Ceres, seen by NASA’s Dawn spacecraft from 8,400 miles away on April 24–26, 2015, during the RC3 approach.',
        credit: 'NASA / JPL-Caltech / UCLA / MPS / DLR / IDA, PIA19537. Public domain.',
        src: '/images/dad/nasa/Ceres.jpg',
      },
      {
        title: 'Cuts Right Through',
        description: 'On Mercury, a scarp slices through a pair of older impact craters on the western edge of the Rembrandt basin and leaves them bent. MESSENGER’s narrow-angle camera took the pair on August 13, 2013. The scene is about 56 miles across.',
        credit: 'NASA / JHUAPL / Carnegie Institution, PIA18231. Public domain.',
        src: '/images/dad/nasa/CutsRightThrough.jpg',
      },
      {
        title: 'Vesta’s Eastern Hemisphere',
        description: 'Dawn photographed Vesta from about 3,200 miles in July 2011. Troughs up to 12 miles wide circle the equator. Older craters cover the north, and the south shows the rim of the Rheasilvia basin. The far north is still in shadow.',
        credit: 'NASA / JPL-Caltech / UCLA / MPS / DLR / IDA, PIA15320. Public domain.',
        src: '/images/dad/nasa/Vesta.jpg',
      },
      {
        title: 'Opportunity, Sol 1798',
        description: 'A 180-degree view from Opportunity’s navigation camera on February 13, 2009, the 1,798th Martian day. North is up. The rover had just driven 364 feet south; the wheel tracks, about 40 inches apart, run back toward the north across sand ripples and bedrock in Meridiani Planum.',
        credit: 'NASA / JPL-Caltech, PIA11850. Public domain.',
        src: '/images/dad/nasa/OpportunitySol1798.jpg',
      },
    ],
  });

  const westStereoNames = [
    'stereo_Bridge', 'stereo_Stained Glass', 'stereo_Kids Dora', 'stereo_Scrapbook',
    'anaglyph_StoneBridge2Stereo', 'anaglyph_SpencerBeach',
    'anaglyph_TreeOnTheBeach', 'anaglyph_MasonSpencerPool',
    'plaque:stereo_art',
  ];
  // 'off' shows the personal stereo art. 'vintage' and 'nasa' replace that wall.
  let wallMode = 'off';

  function setByName(names, visible) {
    for (const name of names) {
      const obj = state.scene.getObjectByName(name);
      if (obj) obj.visible = visible;
    }
  }

  function applyStereoWall() {
    const personal = wallMode === 'off';
    setByName(westStereoNames, personal);
    const minuteMan = state.scene.getObjectByName(vintageName);
    if (minuteMan) minuteMan.visible = wallMode === 'vintage';
    const nasa = state.scene.getObjectByName(nasaName);
    if (nasa) nasa.visible = wallMode === 'nasa';
    const wallTitle = state.scene.getObjectByName('walltitle:3D_Stereo_Art');
    if (wallTitle) wallTitle.visible = personal;
  }

  // Floor displays in front of the west wall. Each replaces that wall; click again to restore it.
  // Stereoscope: Don Carson, CC BY, https://poly.pizza/m/c_rMEpOh7s3
  // Orrery: CC0, https://grab3d.com/models/props/orrery/
  // Pedestal: CC0 wooden-topped museum plinth, https://3dassets.dev/assets/human-anatomy-and-education-kit-display-plinth-tall-07f5859d
  const exhibits = {
    vintage_stereoscope: { src: '/models/stereoscope.glb', z: 1.85, mode: 'vintage', rotY: 0, top: null, model: null },
    nasa_orrery: { src: '/models/orrery.glb', z: -1.85, mode: 'nasa', rotY: 0, top: null, model: null },
  };
  const exhibitX = 16.55;

  function seatExhibit(name) {
    const spec = exhibits[name];
    if (spec.seated || spec.top == null || !spec.model) return;
    spec.seated = true;
    const model = spec.model;
    model.updateMatrixWorld(true);
    const fitted = new Box3().setFromObject(model);
    const fittedCenter = fitted.getCenter(new Vector3());
    model.position.set(exhibitX - fittedCenter.x, spec.top - fitted.min.y + 0.01, spec.z - fittedCenter.z);
    tagRoom(model);
    state.scene.add(model);

    model.updateMatrixWorld(true);
    const objectBox = new Box3().setFromObject(model);
    const pedestal = state.scene.getObjectByName(name + '_pedestal');
    const union = pedestal ? objectBox.union(new Box3().setFromObject(pedestal)) : objectBox;
    const unionSize = union.getSize(new Vector3());
    const unionCenter = union.getCenter(new Vector3());

    const hit = new Mesh(
      new BoxGeometry(Math.max(unionSize.x, 0.5), unionSize.y, Math.max(unionSize.z, 0.5)),
      new MeshBasicMaterial({ visible: false }),
    );
    hit.name = name + '_hit';
    hit.position.copy(unionCenter);
    tagRoom(hit);
    state.scene.add(hit);

    const aim = new Group();
    aim.position.set(exhibitX, spec.top, spec.z);
    tagRoom(aim);
    state.scene.add(aim);

    const hoverSpot = new SpotLight(0xfff4e0, 0, 6, Math.PI / 7, 0.4, 1);
    hoverSpot.position.set(exhibitX, 3.35, spec.z);
    hoverSpot.target = aim;
    tagRoom(hoverSpot);
    state.scene.add(hoverSpot);

    const glow = { _ei: 0 };
    Object.defineProperty(glow, 'emissiveIntensity', {
      get() { return this._ei; },
      set(v) { this._ei = v; hoverSpot.intensity = v * 28; },
    });

    state.allFrameTargets.push({
      mesh: hit,
      borderMat: glow,
      target: null,
      contentPos: null,
      keepActiveFrame: true,
      play: () => { wallMode = spec.mode; applyStereoWall(); },
      stop: () => { if (wallMode === spec.mode) wallMode = 'off'; applyStereoWall(); },
      isPlaying: () => wallMode === spec.mode,
      roomId: rid,
    });
  }

  for (const [name, spec] of Object.entries(exhibits)) {
    gltfLoader.load(spec.src, (gltf) => {
      if (state.activeRoom !== rid) return;
      withRoomId(rid, () => {
        const model = gltf.scene;
        model.name = name;
        model.rotation.y = spec.rotY;
        model.updateMatrixWorld(true);
        const rawSize = new Box3().setFromObject(model).getSize(new Vector3());
        model.scale.setScalar(0.55 / rawSize.y);
        spec.model = model;
        seatExhibit(name);
      });
    }, undefined, (err) => console.warn(name + ' load error:', err));
  }

  gltfLoader.load('/models/wood_pedestal.glb', (gltf) => {
    if (state.activeRoom !== rid) return;
    withRoomId(rid, () => {
      const template = gltf.scene;
      template.traverse((obj) => {
        if (!obj.material || !obj.material.color) return;
        if (obj.material.name === 'dark') obj.material.color.setHex(0x6a4324);
        if (obj.material.name === 'wood') obj.material.color.setHex(0xb08455);
      });
      for (const [name, spec] of Object.entries(exhibits)) {
        const pedestal = template.clone(true);
        pedestal.name = name + '_pedestal';
        pedestal.rotation.y = Math.PI / 2;
        pedestal.updateMatrixWorld(true);
        const fitted = new Box3().setFromObject(pedestal);
        const center = fitted.getCenter(new Vector3());
        pedestal.position.set(exhibitX - center.x, -fitted.min.y, spec.z - center.z);
        tagRoom(pedestal);
        state.scene.add(pedestal);
        pedestal.updateMatrixWorld(true);
        spec.top = new Box3().setFromObject(pedestal).max.y;
        seatExhibit(name);
      }
    });
  }, undefined, (err) => console.warn('wood pedestal load error:', err));

  // Stereo frames arrive when their images finish loading. Reapply the cube
  // choice so a late frame does not pop back over Vintage or NASA.
  const stereoRid = currentRoomId;
  const settleStereo = setInterval(() => {
    if (state.activeRoom !== stereoRid) { clearInterval(settleStereo); return; }
    applyStereoWall();
    if (westStereoNames.every((name) => state.scene.getObjectByName(name))) {
      clearInterval(settleStereo);
    }
  }, 200);
  setTimeout(() => clearInterval(settleStereo), 8000);

  // Dave bust on marble pedestal (near east wall)
  gltfLoader.load('/models/pedestal.glb', (gltf) => {
    if (state.activeRoom !== rid) return;
    withRoomId(rid, () => {
    const pedestal = gltf.scene;
    pedestal.name = 'dave_pedestal';
    pedestal.scale.setScalar(2.0);
    pedestal.position.set(16.49, 0, -4.20);
    tagRoom(pedestal);
    state.scene.add(pedestal);
    });
  });

  gltfLoader.load('/models/DaveBust.glb', (gltf) => {
    if (state.activeRoom !== rid) return;
    withRoomId(rid, () => {
    const bust = gltf.scene;
    bust.name = 'DaveBust';
    bust.scale.setScalar(0.605);
    bust.position.set(15.81, 1.45, -4.16);
    bust.rotation.y = 0.75;
    tagRoom(bust);
    state.scene.add(bust);
    });
  }, undefined, (err) => console.warn('DaveBust GLB load error:', err));

  // Stereo system music player on the mahogany table
  createMusicPlayer({
    playlist: [
      '/audio/dad/music/05 - A Lifetime.mp3',
      '/audio/dad/music/05 New York State of Mind.mp3',
      '/audio/dad/music/05 Vienna.mp3',
      '/audio/dad/music/06 - Recognize.mp3',
      '/audio/dad/music/13 - Your Song.mp3',
      "/audio/dad/music/13 You're Only Human (Second Wind).mp3",
      '/audio/dad/music/Against The Wind.mp3',
      '/audio/dad/music/Billy Joel - The Stranger - 09. Everybody Has A Dream - The Stranger (Reprise).mp3',
      "/audio/dad/music/You'll Accomp'ny Me.mp3",
      '/audio/dad/music/11 - Seasons in the Sun.mp3',
      '/audio/dad/music/03 - Fire and Rain.mp3',
      '/audio/dad/music/03 - Your Smiling Face - Taylor, James.mp3',
    ],
    modelPath: '/models/stereo_system.glb',
    modelPos: new Vector3(23.98, 1.15, -2.28),
    modelScale: 3.0,
    modelRotY: -1.58,
    hitBoxSize: new Vector3(1.6, 0.6, 1.6),
    displayPos: new Vector3(23.67, 1.75, -2.30),
    displayRotY: -1.58,
    displayScale: 0.514,
    skipBtnPos: new Vector3(23.58, 1.35, -2.21),
    skipBtnRotY: -1.58,
    skipBtnScale: 0.386,
    label: 'STEREO',
  });

  // Cinzel may still be loading when the room is built. Repaint the wall titles once it is ready.
  const titleRid = currentRoomId;
  const museumFont = '"Cinzel", Palatino, "Palatino Linotype", Georgia, serif';
  document.fonts.load('600 72px Cinzel').then(() => {
    if (state.activeRoom !== titleRid) return;
    const titles = [
      ['walltitle:Childhood', 'Childhood', 1024],
      ['walltitle:Digital_Art', 'Digital Art', 1024],
      ['walltitle:3D_Stereo_Art', '3D Stereo Art', 1024],
      ['dynwall_title:Work', 'Work', 2048],
    ];
    for (const [name, label, width] of titles) {
      const mesh = state.scene.getObjectByName(name);
      if (!mesh || !mesh.material) continue;
      const prev = mesh.material.map;
      mesh.material.map = makeTextTexture(label, 'transparent', '#aabbcc', width, 128, 72, museumFont);
      mesh.material.needsUpdate = true;
      if (prev) prev.dispose();
    }
  });

}
