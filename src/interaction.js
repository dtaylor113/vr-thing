import {
  Group,
  Vector2,
  Vector3,
  Mesh,
  MeshBasicMaterial,
  RingGeometry,
  CircleGeometry,
  Raycaster,
  AdditiveBlending,
} from 'three';
import { state } from './state.js';
import { detectRoom } from './locomotion.js';
import { isEditMode } from './editMode.js';
import { transitionToRoom, VR_DOLLY_Y } from './roomManager.js';
import { pickStereoSlider, moveStereoSlider } from './content.js';

const raycaster = new Raycaster();
const tempDir = new Vector3();
const tempPos = new Vector3();
const mouse = new Vector2();

let controller0, controller1;
let markerGroup;
let gazeReticle;
let lastClickTime = 0;
const CLICK_COOLDOWN = 500;
let mouseDownPos = { x: 0, y: 0 };
const DRAG_THRESHOLD = 5;

function raycastFromController(ctrl) {
  ctrl.getWorldPosition(tempPos);
  ctrl.getWorldDirection(tempDir);
  tempDir.negate();
  raycaster.set(tempPos, tempDir);
}

function raycastFromGaze() {
  const { camera } = state;
  camera.getWorldPosition(tempPos);
  camera.getWorldDirection(tempDir);
  raycaster.set(tempPos, tempDir);
}

function raycastFromMouse(event) {
  const { camera, renderer } = state;
  mouse.x = (event.clientX / renderer.domElement.clientWidth) * 2 - 1;
  mouse.y = -(event.clientY / renderer.domElement.clientHeight) * 2 + 1;
  raycaster.setFromCamera(mouse, camera);
}

function desktopTeleport(standPos, lookAt) {
  const { camera, controls } = state;
  camera.position.set(standPos.x, lookAt.y, standPos.z);
  controls.target.set(lookAt.x, lookAt.y, lookAt.z);
  controls.update();
}

function stopActiveFrame() {
  if (state.activeFrame && state.activeFrame.stop) {
    state.activeFrame.stop();
  }
  state.activeFrame = null;
}

function tryExitVR() {
  if (raycaster.intersectObjects(state.allExitBtns).length > 0) {
    const session = state.renderer.xr.getSession();
    if (session) session.end();
    return true;
  }
  return false;
}

let transitioning = false;

function tryDoorTeleport(isDesktop) {
  if (transitioning) return false;
  const panels = state.doorTargets.map((d) => d.panel);
  const hits = raycaster.intersectObjects(panels);
  if (hits.length > 0) {
    const door = state.doorTargets.find((d) => d.panel === hits[0].object);
    if (door) {
      if (door.targetRoomId && door.targetRoomId !== state.activeRoom) {
        transitioning = true;
        transitionToRoom(door.targetRoomId, door.target, door.lookAt).then(() => {
          transitioning = false;
        });
      } else {
        stopActiveFrame();
        if (isDesktop) {
          desktopTeleport(door.target, new Vector3(door.target.x, door.target.y, door.target.z - 2));
        } else {
          state.dolly.position.set(door.target.x, VR_DOLLY_Y, door.target.z);
        }
        detectRoom(door.target);
      }
      return true;
    }
  }
  return false;
}

function isWorldVisible(obj) {
  let o = obj;
  while (o) {
    if (!o.visible) return false;
    o = o.parent;
  }
  return true;
}

function tryFrameTeleport(isDesktop) {
  const meshes = state.allFrameTargets.filter((f) => isWorldVisible(f.mesh)).map((f) => f.mesh);
  const hits = raycaster.intersectObjects(meshes);
  if (hits.length > 0) {
    const hitFrames = hits.map((h) => state.allFrameTargets.find((f) => f.mesh === h.object)).filter(Boolean);
    const frame = hitFrames.find((f) => f.isSubControl) || hitFrames[0];
    if (frame) {
      if (state.activeFrame === frame && frame.isPlaying()) {
        stopActiveFrame();
      } else if (frame.keepActiveFrame && frame.isPlaying()) {
        if (frame.stop) frame.stop();
      } else if (frame.isSubControl && frame.isPlaying()) {
        if (frame.play) frame.play();
      } else if (!frame.target && frame.isPlaying()) {
        if (frame.stop) frame.stop();
        state.activeFrame = null;
      } else {
        if (!frame.keepActiveFrame) stopActiveFrame();
        if (frame.target) {
          if (isDesktop) {
            desktopTeleport(frame.target, frame.contentPos);
          } else {
            const frameY = frame.contentPos ? frame.contentPos.y : frame.target.y;
            const dollyY = Math.max(VR_DOLLY_Y, frameY - 1.5);
            state.dolly.position.set(frame.target.x, dollyY, frame.target.z);
          }
        }
        if (frame.play) {
          frame.play();
          if (!frame.keepActiveFrame) state.activeFrame = frame;
        }
      }
      return true;
    }
  }
  return false;
}

const EYE_HEIGHT = 2.2;

function tryTeleport() {
  const hits = raycaster.intersectObjects(state.allFloors);
  if (hits.length > 0) {
    const pt = hits[0].point;
    state.dolly.position.set(pt.x, VR_DOLLY_Y, pt.z);
    return true;
  }
  return false;
}

function updateTeleportMarker(ctrl) {
  raycastFromController(ctrl);
  const hits = raycaster.intersectObjects(state.allFloors);
  if (hits.length > 0) {
    markerGroup.position.copy(hits[0].point);
    markerGroup.position.y += 0.01;
    markerGroup.visible = true;
  } else {
    markerGroup.visible = false;
  }
}

function createGazeReticle() {
  const group = new Group();
  const outerRing = new Mesh(
    new RingGeometry(0.018, 0.028, 32),
    new MeshBasicMaterial({
      color: 0x44aaff,
      transparent: true,
      opacity: 0.85,
      depthTest: false,
      blending: AdditiveBlending,
    }),
  );
  group.add(outerRing);
  const innerDot = new Mesh(
    new CircleGeometry(0.008, 16),
    new MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.95,
      depthTest: false,
      blending: AdditiveBlending,
    }),
  );
  innerDot.position.z = 0.001;
  group.add(innerDot);
  group.renderOrder = 999;
  group.visible = false;
  state.scene.add(group);
  return group;
}

let lastVRClickTime = 0;
let sliderDrag = null;
let sliderConsumed = false;
const sliderOrigin = new Vector3();
const sliderNormal = new Vector3();

function pointOnSlider(slider) {
  const hits = raycaster.intersectObject(slider.hit, false);
  if (hits.length) return hits[0].point;
  slider.hit.getWorldPosition(sliderOrigin);
  sliderNormal.set(0, 0, 1).transformDirection(slider.hit.matrixWorld);
  const denom = sliderNormal.dot(raycaster.ray.direction);
  if (Math.abs(denom) < 1e-5) return null;
  const t = sliderNormal.dot(sliderOrigin.clone().sub(raycaster.ray.origin)) / denom;
  if (t < 0) return null;
  return raycaster.ray.origin.clone().addScaledVector(raycaster.ray.direction, t);
}

function onSelectStart(event) {
  const ctrl = event.target;
  if (!ctrl?.getWorldDirection) return;
  raycastFromController(ctrl);
  const hit = pickStereoSlider(raycaster);
  if (!hit) return;
  sliderDrag = { source: ctrl, slider: hit.slider };
  sliderConsumed = true;
  moveStereoSlider(hit.slider, hit.point);
}

function onSelectEnd(event) {
  if (sliderDrag?.source === event.target) sliderDrag = null;
}

function onSelect(event) {
  if (sliderConsumed) {
    sliderConsumed = false;
    sliderDrag = null;
    return;
  }
  const now = performance.now();
  if (now - lastVRClickTime < CLICK_COOLDOWN) return;
  lastVRClickTime = now;
  const ctrl = event?.target;
  if (ctrl?.getWorldDirection) raycastFromController(ctrl);
  else raycastFromGaze();
  if (tryExitVR()) return;
  if (tryDoorTeleport(false)) return;
  if (tryFrameTeleport(false)) return;
  tryTeleport();
}

function tryDesktopFloorTeleport() {
  const hits = raycaster.intersectObjects(state.allFloors);
  if (hits.length > 0) {
    const pt = hits[0].point;
    const { camera, controls } = state;
    const dir = new Vector3();
    camera.getWorldDirection(dir);
    dir.y = 0;
    dir.normalize();
    const eyeY = pt.y + EYE_HEIGHT;
    camera.position.set(pt.x, eyeY, pt.z);
    controls.target.set(pt.x + dir.x, eyeY, pt.z + dir.z);
    controls.update();
    return true;
  }
  return false;
}

function onMouseDown(event) {
  mouseDownPos.x = event.clientX;
  mouseDownPos.y = event.clientY;
  if (state.renderer.xr.isPresenting || isEditMode()) return;
  raycastFromMouse(event);
  const hit = pickStereoSlider(raycaster);
  if (!hit) return;
  sliderDrag = { source: 'mouse', slider: hit.slider };
  sliderConsumed = true;
  if (state.controls) state.controls.enabled = false;
  moveStereoSlider(hit.slider, hit.point);
}

function onMouseUp() {
  if (sliderDrag?.source === 'mouse') {
    sliderDrag = null;
    if (state.controls) state.controls.enabled = true;
  }
}

function wasDrag(event) {
  const dx = event.clientX - mouseDownPos.x;
  const dy = event.clientY - mouseDownPos.y;
  return Math.sqrt(dx * dx + dy * dy) > DRAG_THRESHOLD;
}

function onMouseClick(event) {
  if (sliderConsumed) {
    sliderConsumed = false;
    return;
  }
  if (state.renderer.xr.isPresenting) return;
  if (isEditMode()) return;
  if (wasDrag(event)) return;
  const now = performance.now();
  if (now - lastClickTime < CLICK_COOLDOWN) return;
  lastClickTime = now;
  raycastFromMouse(event);
  if (tryDoorTeleport(true)) return;
  if (tryFrameTeleport(true)) return;
  tryDesktopFloorTeleport();
}

function onMouseMove(event) {
  if (sliderDrag?.source === 'mouse') {
    raycastFromMouse(event);
    const point = pointOnSlider(sliderDrag.slider);
    if (point) moveStereoSlider(sliderDrag.slider, point);
    return;
  }
  if (state.renderer.xr.isPresenting) return;
  if (isEditMode()) {
    if (markerGroup) markerGroup.visible = false;
    state.renderer.domElement.style.cursor = '';
    return;
  }
  raycastFromMouse(event);

  const canvas = state.renderer.domElement;
  let hovering = false;

  for (const d of state.doorTargets) {
    const hit = raycaster.intersectObject(d.panel).length > 0;
    d.hoverSpot.intensity = hit ? 21 : 0;
    if (hit) hovering = true;
  }

  for (const f of state.allFrameTargets) {
    if (!isWorldVisible(f.mesh)) { if (f.borderMat) f.borderMat.emissiveIntensity = 0; continue; }
    const hit = raycaster.intersectObject(f.mesh).length > 0;
    const active = f.isPlaying && f.isPlaying();
    if (f.borderMat) f.borderMat.emissiveIntensity = hit ? 0.7 : (active ? 0.4 : 0);
    if (hit) hovering = true;
  }

  // Floor teleport marker
  if (!hovering && markerGroup) {
    const floorHits = raycaster.intersectObjects(state.allFloors);
    if (floorHits.length > 0) {
      markerGroup.position.copy(floorHits[0].point);
      markerGroup.position.y += 0.01;
      markerGroup.visible = true;
      hovering = true;
    } else {
      markerGroup.visible = false;
    }
  }

  canvas.style.cursor = hovering ? 'pointer' : '';
}

export function setupInteraction(ctrl0, ctrl1) {
  controller0 = ctrl0;
  controller1 = ctrl1;

  markerGroup = new Group();
  const ring = new Mesh(
    new RingGeometry(0.25, 0.3, 32),
    new MeshBasicMaterial({ color: 0x44aaff, opacity: 0.7, transparent: true }),
  );
  ring.rotation.x = -Math.PI / 2;
  markerGroup.add(ring);
  const dot = new Mesh(
    new CircleGeometry(0.08, 16),
    new MeshBasicMaterial({ color: 0x44aaff, opacity: 0.9, transparent: true }),
  );
  dot.rotation.x = -Math.PI / 2;
  dot.position.y = 0.001;
  markerGroup.add(dot);
  markerGroup.visible = false;
  state.scene.add(markerGroup);

  gazeReticle = createGazeReticle();
  gazeReticle.userData.noHit = true;
  markerGroup.userData.noHit = true;

  controller0.addEventListener('selectstart', onSelectStart);
  controller1.addEventListener('selectstart', onSelectStart);
  controller0.addEventListener('selectend', onSelectEnd);
  controller1.addEventListener('selectend', onSelectEnd);
  controller0.addEventListener('select', onSelect);
  controller1.addEventListener('select', onSelect);

  state.renderer.domElement.addEventListener('mousedown', onMouseDown);
  state.renderer.domElement.addEventListener('mouseup', onMouseUp);
  window.addEventListener('mouseup', onMouseUp);
  state.renderer.domElement.addEventListener('click', onMouseClick);
  state.renderer.domElement.addEventListener('mousemove', onMouseMove);
}

export function updateHoverEffects(now) {
  const pulse = 0.5 + 0.5 * Math.sin(now * 0.003);

  if (sliderDrag && sliderDrag.source !== 'mouse') {
    raycastFromController(sliderDrag.source);
    const point = pointOnSlider(sliderDrag.slider);
    if (point) moveStereoSlider(sliderDrag.slider, point);
  }

  raycastFromGaze();

  // Gaze reticle: position at nearest surface hit
  if (gazeReticle) {
    const gazeHits = raycaster.intersectObjects(state.scene.children, true)
      .filter((h) => {
        const obj = h.object;
        if (obj.parent === gazeReticle || obj === gazeReticle) return false;
        let p = obj;
        while (p) {
          if (p.userData?.noHit) return false;
          p = p.parent;
        }
        if (obj.material && obj.material.visible === false) return false;
        if (!isWorldVisible(obj)) return false;
        return true;
      });
    if (gazeHits.length > 0) {
      gazeReticle.position.copy(gazeHits[0].point);
      const normal = gazeHits[0].face?.normal || tempDir.clone().negate();
      gazeReticle.position.addScaledVector(normal, 0.01);
      gazeReticle.lookAt(tempPos);
      gazeReticle.visible = true;
      const dist = gazeHits[0].distance;
      const s = 0.5 + dist * 0.15;
      gazeReticle.scale.setScalar(s);
    } else {
      gazeReticle.visible = false;
    }
  }

  // Floor teleport marker via gaze
  const floorHits = raycaster.intersectObjects(state.allFloors);
  if (floorHits.length > 0 && markerGroup) {
    markerGroup.position.copy(floorHits[0].point);
    markerGroup.position.y += 0.01;
    markerGroup.visible = true;
  } else if (markerGroup) {
    markerGroup.visible = false;
  }

  const aimed = new Set();
  const aimables = [];
  for (const eb of state.allExitBtns) aimables.push(eb);
  for (const d of state.doorTargets) aimables.push(d.panel);
  for (const f of state.allFrameTargets) {
    if (f.mesh && isWorldVisible(f.mesh)) aimables.push(f.mesh);
  }
  const casts = [() => raycastFromGaze()];
  for (const ctrl of [controller0, controller1]) {
    if (ctrl) casts.push(() => raycastFromController(ctrl));
  }
  for (const cast of casts) {
    cast();
    for (const hit of raycaster.intersectObjects(aimables, false)) aimed.add(hit.object);
  }

  for (const eb of state.allExitBtns) {
    eb.material.emissiveIntensity = 0.2 + 0.3 * pulse;
    eb.scale.setScalar(aimed.has(eb) ? 1.15 : 1.0);
  }

  for (const d of state.doorTargets) {
    d.hoverSpot.intensity = aimed.has(d.panel) ? 21 : 0;
  }

  for (const f of state.allFrameTargets) {
    if (!f.borderMat) continue;
    if (!isWorldVisible(f.mesh)) { f.borderMat.emissiveIntensity = 0; continue; }
    const active = f.isPlaying && f.isPlaying();
    f.borderMat.emissiveIntensity = aimed.has(f.mesh) ? 0.7 : (active ? 0.4 : 0);
  }
}

// Draw each controller line out to the wall, and park a dot on that spot.
export function shortenRays(rays) {
  const skip = new Set();
  for (const entry of rays) {
    skip.add(entry.ray);
    if (entry.dot) skip.add(entry.dot);
  }
  for (const { ctrl, ray, dot, maxLen } of rays) {
    raycastFromController(ctrl);
    const hits = raycaster.intersectObjects(state.scene.children, true).filter((h) => {
      const obj = h.object;
      if (skip.has(obj)) return false;
      let p = obj;
      while (p) {
        if (p.userData?.noHit) return false;
        p = p.parent;
      }
      if (obj.material && obj.material.visible === false) return false;
      if (!isWorldVisible(obj)) return false;
      return true;
    });
    const attr = ray.geometry.attributes.position;
    if (hits.length > 0) {
      attr.setZ(1, -hits[0].distance);
      if (dot) {
        dot.visible = true;
        dot.position.copy(hits[0].point);
        const faceN = hits[0].face?.normal;
        if (faceN) {
          tempDir.copy(faceN).transformDirection(hits[0].object.matrixWorld);
          dot.position.addScaledVector(tempDir, 0.012);
          dot.lookAt(dot.position.clone().add(tempDir));
        } else {
          ctrl.getWorldPosition(tempPos);
          dot.lookAt(tempPos);
        }
      }
    } else {
      attr.setZ(1, -maxLen);
      if (dot) dot.visible = false;
    }
    attr.needsUpdate = true;
  }
}

export function hideMarker() {
  if (markerGroup) markerGroup.visible = false;
}
