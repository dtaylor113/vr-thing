import {
  Mesh,
  Group,
  PlaneGeometry,
  SphereGeometry,
  MeshBasicMaterial,
  CanvasTexture,
  BackSide,
  DoubleSide,
} from 'three';
import { state, setCurrentRoomId } from './state.js';
import { allVideosReady, resetVideoLoadPromises, clearStereoSliders } from './content.js';
import { detectRoom } from './locomotion.js';

const VR_DOLLY_Y = 0.7;

function disposeObject(obj) {
  if (obj.geometry) obj.geometry.dispose();
  if (obj.material) {
    const materials = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const mat of materials) {
      if (mat.map) mat.map.dispose();
      if (mat.normalMap) mat.normalMap.dispose();
      if (mat.roughnessMap) mat.roughnessMap.dispose();
      if (mat.metalnessMap) mat.metalnessMap.dispose();
      if (mat.aoMap) mat.aoMap.dispose();
      if (mat.emissiveMap) mat.emissiveMap.dispose();
      mat.dispose();
    }
  }
}

export function disposeRoom(roomId) {
  const { scene } = state;

  if (state.activeFrame?.roomId === roomId) {
    if (state.activeFrame.stop) state.activeFrame.stop();
    state.activeFrame = null;
  }

  for (const entry of state.allVideos) {
    if (entry.roomId === roomId && entry.vid) {
      entry.vid.pause();
      entry.vid.removeAttribute('src');
      entry.vid.load();
      entry.playing = false;
    }
  }

  const toRemove = [];
  scene.traverse((obj) => {
    if (obj.userData.roomId === roomId) toRemove.push(obj);
  });

  for (const obj of toRemove) {
    obj.traverse(disposeObject);
    if (obj.parent) obj.parent.remove(obj);
  }

  state.allFloors = state.allFloors.filter((f) => f.userData.roomId !== roomId);
  state.allVideos = state.allVideos.filter((v) => v.roomId !== roomId);
  state.doorTargets = state.doorTargets.filter((d) => d.roomId !== roomId);
  state.allExitBtns = state.allExitBtns.filter((b) => b.userData.roomId !== roomId);
  state.allFrameTargets = state.allFrameTargets.filter((f) => f.roomId !== roomId);
  state.roomBounds = state.roomBounds.filter((b) => b.roomId !== roomId);

  if (state._anaglyphUpdaters) state._anaglyphUpdaters = [];
  clearStereoSliders();

  const roomCfg = state.rooms[roomId];
  if (roomCfg) roomCfg.loaded = false;
}

export function loadRoom(roomId) {
  const roomCfg = state.rooms[roomId];
  if (!roomCfg || roomCfg.loaded) return;

  setCurrentRoomId(roomId);
  roomCfg.build();
  setCurrentRoomId(null);

  roomCfg.loaded = true;
  state.activeRoom = roomId;
  state.currentRoomIdx = 0;
}

function createVRBlackout(text) {
  const group = new Group();

  const sphere = new Mesh(
    new SphereGeometry(0.5, 16, 12),
    new MeshBasicMaterial({ color: 0x0a0a1e, side: BackSide }),
  );
  group.add(sphere);

  const w = 1024, h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 56px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, w / 2, h / 2);

  const tex = new CanvasTexture(canvas);
  const label = new Mesh(
    new PlaneGeometry(0.5, 0.125),
    new MeshBasicMaterial({ map: tex, transparent: true, side: DoubleSide }),
  );
  label.position.set(0, -0.05, -0.4);
  group.add(label);

  return { group, canvas, ctx, tex, label, sphere };
}

function updateVRBlackoutText(bo, text) {
  const { canvas, ctx, tex } = bo;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 56px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, canvas.width / 2, canvas.height / 2);
  tex.needsUpdate = true;
}

function disposeVRBlackout(bo) {
  bo.sphere.geometry.dispose();
  bo.sphere.material.dispose();
  bo.label.geometry.dispose();
  bo.label.material.map.dispose();
  bo.label.material.dispose();
}

export { VR_DOLLY_Y };

export async function transitionToRoom(targetRoomId, targetPos, lookAt) {
  const inVR = state.renderer?.xr?.isPresenting;

  const roomCfg = state.rooms[targetRoomId];
  const roomLabel = roomCfg?.label || 'room';

  let vrBlackout = null;

  if (inVR) {
    vrBlackout = createVRBlackout(`Entering ${roomLabel}\u2026`);
    state.camera.add(vrBlackout.group);
  } else {
    const overlay = document.getElementById('loading-overlay');
    const status = document.getElementById('loading-status');
    const bar = document.getElementById('loading-bar');
    overlay.classList.remove('fade-out', 'assets-phase');
    overlay.style.display = 'flex';
    overlay.style.opacity = '1';
    status.textContent = `Entering ${roomLabel}\u2026`;
    bar.style.width = '30%';
  }

  await new Promise((r) => setTimeout(r, 500));

  const currentRoom = state.activeRoom;
  if (currentRoom) disposeRoom(currentRoom);

  resetVideoLoadPromises();
  loadRoom(targetRoomId);

  if (!inVR) {
    document.getElementById('loading-bar').style.width = '70%';
  }

  await allVideosReady();

  if (inVR) {
    updateVRBlackoutText(vrBlackout, 'Loading room assets\u2026');
  } else {
    const bar = document.getElementById('loading-bar');
    const status = document.getElementById('loading-status');
    bar.style.width = '100%';
    status.textContent = 'Loading room assets\u2026';
  }

  if (state.renderer) state.renderer.compile(state.scene, state.camera);

  if (targetPos) {
    const aim = lookAt || { x: targetPos.x, y: targetPos.y, z: targetPos.z - 2 };
    if (inVR) {
      state.dolly.position.set(targetPos.x, VR_DOLLY_Y, targetPos.z);
      const dx = aim.x - targetPos.x;
      const dz = aim.z - targetPos.z;
      state.dolly.rotation.y = Math.atan2(-dx, -dz);
    } else {
      const { camera, controls, dolly } = state;
      dolly.rotation.y = 0;
      camera.position.set(targetPos.x, targetPos.y, targetPos.z);
      // Orbit around a point just ahead of the camera so a mouse drag spins in place.
      const dx = aim.x - targetPos.x;
      const dy = aim.y - targetPos.y;
      const dz = aim.z - targetPos.z;
      const len = Math.hypot(dx, dy, dz) || 1;
      const reach = 1;
      controls.target.set(
        targetPos.x + (dx / len) * reach,
        targetPos.y + (dy / len) * reach,
        targetPos.z + (dz / len) * reach,
      );
      controls.update();
    }
  }

  detectRoom(targetPos);

  await new Promise((r) => setTimeout(r, inVR ? 4000 : 2000));

  if (inVR) {
    state.camera.remove(vrBlackout.group);
    disposeVRBlackout(vrBlackout);
  } else {
    const overlay = document.getElementById('loading-overlay');
    overlay.classList.add('fade-out');
    setTimeout(() => { overlay.style.display = 'none'; }, 700);
  }
}
