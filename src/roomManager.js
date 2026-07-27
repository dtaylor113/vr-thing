import { state, setCurrentRoomId } from './state.js';
import { allVideosReady, resetVideoLoadPromises } from './content.js';
import { detectRoom } from './locomotion.js';

function disposeObject(obj) {
  if (obj.geometry) obj.geometry.dispose();
  if (obj.material) {
    const materials = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const mat of materials) {
      if (mat.map) mat.map.dispose();
      if (mat.normalMap) mat.normalMap.dispose();
      if (mat.roughnessMap) mat.roughnessMap.dispose();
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
  if (state._stereoHit) { state._stereoHit = null; state._stereoRingMat = null; }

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

export async function transitionToRoom(targetRoomId, targetPos) {
  const overlay = document.getElementById('loading-overlay');
  const status = document.getElementById('loading-status');
  const bar = document.getElementById('loading-bar');

  const roomCfg = state.rooms[targetRoomId];
  const roomLabel = roomCfg?.label || 'room';

  overlay.classList.remove('fade-out', 'assets-phase');
  overlay.style.display = 'flex';
  overlay.style.opacity = '1';
  status.textContent = `Entering ${roomLabel}\u2026`;
  bar.style.width = '50%';

  await new Promise((r) => setTimeout(r, 400));

  const currentRoom = state.activeRoom;
  if (currentRoom) disposeRoom(currentRoom);

  resetVideoLoadPromises();
  loadRoom(targetRoomId);

  bar.style.width = '80%';

  await allVideosReady();

  bar.style.width = '100%';
  status.textContent = 'Loading assets\u2026';
  overlay.classList.add('assets-phase');

  if (state.renderer) state.renderer.compile(state.scene, state.camera);

  if (targetPos) {
    const inVR = state.renderer?.xr?.isPresenting;
    if (inVR) {
      state.dolly.position.set(targetPos.x, 0.5, targetPos.z);
    } else {
      const { camera, controls } = state;
      camera.position.set(targetPos.x, targetPos.y, targetPos.z);
      controls.target.set(targetPos.x, targetPos.y, targetPos.z - 2);
      controls.update();
    }
  }

  detectRoom(targetPos);

  await new Promise((r) => setTimeout(r, 2500));

  overlay.classList.add('fade-out');
  setTimeout(() => { overlay.style.display = 'none'; }, 700);
}
