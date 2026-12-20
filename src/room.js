import {
  Group,
  Vector3,
  Mesh,
  BoxGeometry,
  MeshStandardMaterial,
  MeshBasicMaterial,
  AmbientLight,
  PointLight,
  PlaneGeometry,
  DoubleSide,
  SpotLight,
  TextureLoader,
  RepeatWrapping,
  SRGBColorSpace,
  CanvasTexture,
} from 'three';
import { state, currentRoomId } from './state.js';
import { makeTextTexture } from './content.js';

function tagRoom(obj) {
  if (currentRoomId) obj.userData.roomId = currentRoomId;
}

const texLoader = new TextureLoader();

function loadTiledTexture(path, repeatX, repeatY, isSRGB = false) {
  const tex = texLoader.load(path);
  tex.wrapS = RepeatWrapping;
  tex.wrapT = RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  if (isSRGB) tex.colorSpace = SRGBColorSpace;
  return tex;
}

export const ROOM_W = 10;
export const ROOM_D = 10;
export const ROOM_H = 4;

const defaultColors = { floor: 0x2a2a3a, wall: 0x3a3a4e, ceiling: 0x222233 };

/**
 * Build a room (floor, ceiling, walls, lighting, wall titles) at the given origin.
 * wallDefs: array of { label, x, z, w, ry } (positions are absolute world coords).
 * colors: optional { floor, wall, ceiling } hex colors.
 * Returns { floor }.
 */
export function createRoom(origin, wallDefs, colors = defaultColors, textures = {}, options = {}) {
  const { scene } = state;
  const c = { ...defaultColors, ...colors };

  const floorMat = new MeshStandardMaterial({ color: c.floor, roughness: 0.8 });
  if (textures.floor) {
    const t = textures.floor;
    const rx = t.repeatX || 4, ry = t.repeatY || 4;
    floorMat.map = loadTiledTexture(t.color, rx, ry, true);
    if (t.normal) floorMat.normalMap = loadTiledTexture(t.normal, rx, ry);
    if (t.roughness) floorMat.roughnessMap = loadTiledTexture(t.roughness, rx, ry);
  }
  const floor = new Mesh(new PlaneGeometry(ROOM_W, ROOM_D), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(origin.x, origin.y, origin.z);
  floor.name = 'floor';
  tagRoom(floor);
  scene.add(floor);
  state.allFloors.push(floor);

  const ceilingMat = new MeshStandardMaterial({ color: c.ceiling, roughness: 1.0 });
  const ceiling = new Mesh(new PlaneGeometry(ROOM_W, ROOM_D), ceilingMat);
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.set(origin.x, ROOM_H + origin.y, origin.z);
  tagRoom(ceiling);
  scene.add(ceiling);

  wallDefs.forEach((d) => {
    const wallMat = new MeshStandardMaterial({ color: c.wall, roughness: 0.9, side: DoubleSide });
    if (textures.wall) {
      const t = textures.wall;
      const rx = t.repeatX || 4, ry = t.repeatY || 2;
      wallMat.map = loadTiledTexture(t.color, rx, ry, true);
      if (t.normal) wallMat.normalMap = loadTiledTexture(t.normal, rx, ry);
      if (t.roughness) wallMat.roughnessMap = loadTiledTexture(t.roughness, rx, ry);
    }
    const wall = new Mesh(new PlaneGeometry(d.w, ROOM_H), wallMat);
    wall.position.set(d.x, ROOM_H / 2 + origin.y, d.z);
    wall.rotation.y = d.ry;
    tagRoom(wall);
    scene.add(wall);

    if (d.label) {
      const titleTex = makeTextTexture(d.label, 'transparent', '#aabbcc', 1024, 128, 72, options.titleFont);
      const title = new Mesh(
        new PlaneGeometry(3, 0.4),
        new MeshBasicMaterial({ map: titleTex, transparent: true }),
      );
      title.name = 'walltitle:' + d.label.replace(/\s+/g, '_');
      const inward = 0.03;
      const nx = d.x === origin.x ? 0 : (d.x > origin.x ? -inward : inward);
      const nz = d.z === origin.z ? 0 : (d.z > origin.z ? -inward : inward);
      title.position.set(d.x + nx, ROOM_H - 0.35 + origin.y, d.z + nz);
      title.rotation.y = d.ry;
      tagRoom(title);
      scene.add(title);
    }
  });

  // Lighting (2 lights: bright center + soft ambient)
  const centerLight = new PointLight(0xffeedd, 120, 25);
  centerLight.position.set(origin.x, 3.8 + origin.y, origin.z);
  tagRoom(centerLight);
  scene.add(centerLight);

  const ambLight = new AmbientLight(0xddeeff, 0.4);
  tagRoom(ambLight);
  scene.add(ambLight);

  const margin = 0.3;
  state.roomBounds.push({
    minX: origin.x - ROOM_W / 2 + margin,
    maxX: origin.x + ROOM_W / 2 - margin,
    minZ: origin.z - ROOM_D / 2 + margin,
    maxZ: origin.z + ROOM_D / 2 - margin,
    minY: origin.y,
    maxY: origin.y + ROOM_H - 0.2,
    roomId: currentRoomId,
  });

  return { floor };
}

const DOOR_W = 0.9;
const DOOR_H = 2.0;

export function createDoor(label, pos, rotY, teleportTarget, targetRoomId, lookAt) {
  const { scene } = state;
  const group = new Group();

  const panelMat = new MeshStandardMaterial({
    color: 0x8B5A2B,
    roughness: 0.6,
    metalness: 0.2,
    emissive: 0x8B5A2B,
    emissiveIntensity: 0.15,
  });
  const panel = new Mesh(new BoxGeometry(DOOR_W, DOOR_H, 0.005), panelMat);
  group.add(panel);

  const doorFrameMat = new MeshStandardMaterial({ color: 0x654321, roughness: 0.5 });
  const fw = 0.06;
  const topBar = new Mesh(new BoxGeometry(DOOR_W + fw * 2, fw, 0.008), doorFrameMat);
  topBar.position.set(0, DOOR_H / 2 + fw / 2, 0);
  group.add(topBar);
  const leftBar = new Mesh(new BoxGeometry(fw, DOOR_H, 0.008), doorFrameMat);
  leftBar.position.set(-DOOR_W / 2 - fw / 2, 0, 0);
  group.add(leftBar);
  const rightBar = new Mesh(new BoxGeometry(fw, DOOR_H, 0.008), doorFrameMat);
  rightBar.position.set(DOOR_W / 2 + fw / 2, 0, 0);
  group.add(rightBar);

  const handleMat = new MeshStandardMaterial({ color: 0xCCA000, roughness: 0.3, metalness: 0.7 });
  const handle = new Mesh(new BoxGeometry(0.08, 0.04, 0.04), handleMat);
  handle.position.set(0.3, 0, -0.025);
  group.add(handle);

  const labelCanvas = document.createElement('canvas');
  const cW = 512, cH = 160;
  labelCanvas.width = cW;
  labelCanvas.height = cH;
  const lCtx = labelCanvas.getContext('2d');

  const cr = 12;
  const m = 4;

  // Brass plate filling the entire canvas
  lCtx.beginPath();
  lCtx.roundRect(m, m, cW - m * 2, cH - m * 2, cr);
  const grad = lCtx.createLinearGradient(0, 0, cW, cH);
  grad.addColorStop(0, '#d4a84b');
  grad.addColorStop(0.3, '#f0d88a');
  grad.addColorStop(0.5, '#e8c868');
  grad.addColorStop(0.7, '#f0d88a');
  grad.addColorStop(1, '#b8903a');
  lCtx.fillStyle = grad;
  lCtx.fill();
  lCtx.strokeStyle = '#c89830';
  lCtx.lineWidth = 2;
  lCtx.stroke();

  // Inner border
  lCtx.beginPath();
  lCtx.roundRect(m + 8, m + 8, cW - (m + 8) * 2, cH - (m + 8) * 2, cr - 3);
  lCtx.strokeStyle = 'rgba(90, 60, 20, 0.45)';
  lCtx.lineWidth = 1.5;
  lCtx.stroke();

  // Corner screws
  const screwR = 5, screwOff = 16;
  for (const [sx, sy] of [
    [screwOff, screwOff], [cW - screwOff, screwOff],
    [screwOff, cH - screwOff], [cW - screwOff, cH - screwOff],
  ]) {
    const sg = lCtx.createRadialGradient(sx - 1, sy - 1, 0, sx, sy, screwR);
    sg.addColorStop(0, '#f0e0a0');
    sg.addColorStop(0.6, '#c89830');
    sg.addColorStop(1, '#906820');
    lCtx.beginPath();
    lCtx.arc(sx, sy, screwR, 0, Math.PI * 2);
    lCtx.fillStyle = sg;
    lCtx.fill();
  }

  // Engraved text
  lCtx.textAlign = 'center';
  lCtx.textBaseline = 'middle';
  lCtx.font = '900 58px "Palatino Linotype", Palatino, "Book Antiqua", Garamond, serif';
  lCtx.fillStyle = 'rgba(60, 35, 10, 0.3)';
  lCtx.fillText(label, cW / 2, cH / 2 + 2);
  lCtx.fillStyle = '#4a2c10';
  lCtx.fillText(label, cW / 2, cH / 2);

  const labelTex = new CanvasTexture(labelCanvas);
  const plateW = DOOR_W - 0.14;
  const plateH = plateW * (cH / cW);
  const labelMat = new MeshBasicMaterial({
    map: labelTex,
    side: DoubleSide,
    depthTest: false,
  });
  const labelMesh = new Mesh(new PlaneGeometry(plateW, plateH), labelMat);
  labelMesh.renderOrder = 1;
  labelMesh.position.set(0, DOOR_H / 2 - plateH / 2 - 0.08, -0.01);
  group.add(labelMesh);

  group.position.copy(pos);
  group.rotation.y = rotY;
  tagRoom(group);
  scene.add(group);

  const hoverSpot = new SpotLight(0xeeeeff, 0, 0, Math.PI / 10, 0.7, 0);
  hoverSpot.position.set(pos.x, pos.y + 2.5, pos.z);
  hoverSpot.target = group;
  tagRoom(hoverSpot);
  scene.add(hoverSpot);
  scene.add(hoverSpot.target);

  state.doorTargets.push({ panel, group, target: teleportTarget, lookAt: lookAt || null, panelMat, hoverSpot, roomId: currentRoomId, targetRoomId });
  return { group, panel };
}

export function createExitButton(pos, rotY) {
  const { scene } = state;
  const mat = new MeshStandardMaterial({
    map: makeTextTexture('EXIT VR', '#cc2222', '#ffffff', 512, 256, 80),
    emissive: 0xcc2222,
    emissiveIntensity: 0.3,
    roughness: 0.4,
    metalness: 0.1,
  });
  const btn = new Mesh(new BoxGeometry(1.0, 0.5, 0.15), mat);
  btn.position.copy(pos);
  btn.rotation.y = rotY;
  btn.name = 'exitBtn';
  tagRoom(btn);
  scene.add(btn);
  state.allExitBtns.push(btn);
  return btn;
}
