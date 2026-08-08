import {
  Raycaster, Vector2, Vector3, BoxHelper, Color, Plane,
} from 'three';
import { TransformControls } from 'three/addons/controls/TransformControls.js';
import { state } from './state.js';

let active = false;
let selected = null;
let helper = null;
let hudEl = null;
let bannerEl = null;
let navEl = null;
let editEl = null;
let gizmo = null;
let currentMode = 'translate';

const MAX_UNDO = 20;
const undoStack = [];

const sessionOriginals = new Map();
const sessionModified = new Set();

const raycaster = new Raycaster();
const mouse = new Vector2();

export function isEditMode() { return active; }

function findTopGroup(obj) {
  let current = obj;
  while (current.parent && current.parent !== state.scene) {
    current = current.parent;
  }
  return current;
}

function isDescendant(child, ancestor) {
  let c = child;
  while (c) {
    if (c === ancestor) return true;
    c = c.parent;
  }
  return false;
}

function isRoomStructure(obj) {
  if (state.allFloors.includes(obj)) return true;
  if (obj.name === 'floor' || obj.name === 'exitBtn') return true;
  if (obj.isMesh && !obj.name && obj.parent === state.scene) {
    const geo = obj.geometry?.type;
    if (geo === 'PlaneGeometry' || geo === 'BoxGeometry') return true;
  }
  if (obj.isLight || obj.isSpotLight || obj.isPointLight) return true;
  return false;
}

function isObjectVisible(obj) {
  let c = obj;
  while (c) {
    if (c.visible === false) return false;
    c = c.parent;
  }
  return true;
}

function isGizmoPart(obj) {
  if (!gizmo) return false;
  let c = obj;
  while (c) {
    if (c === gizmo) return true;
    c = c.parent;
  }
  return false;
}

function getObjectLabel(obj) {
  if (obj.name) return obj.name;
  if (obj.userData?.src) return obj.userData.src;
  if (obj.type === 'Mesh' && obj.geometry?.type) return `Mesh (${obj.geometry.type})`;
  if (obj.type === 'Group') return `Group (${obj.children.length} children)`;
  return obj.type || 'unknown';
}

function saveSnapshot(obj) {
  undoStack.push({
    obj,
    pos: obj.position.clone(),
    rot: obj.rotation.clone(),
    scl: obj.scale.clone(),
  });
  if (undoStack.length > MAX_UNDO) undoStack.shift();
  if (!sessionOriginals.has(obj)) {
    sessionOriginals.set(obj, {
      pos: obj.position.clone(),
      rot: obj.rotation.clone(),
      scl: obj.scale.clone(),
    });
  }
  sessionModified.add(obj);
}

function undo() {
  if (undoStack.length === 0) return;
  const snap = undoStack.pop();
  snap.obj.position.copy(snap.pos);
  snap.obj.rotation.copy(snap.rot);
  snap.obj.scale.copy(snap.scl);
  if (selected === snap.obj) {
    if (helper) helper.update();
    updateHUD();
  }
}

function selectObject(obj) {
  deselectObject();
  selected = obj;
  helper = new BoxHelper(obj, new Color(0x00ff88));
  state.scene.add(helper);
  gizmo.attach(obj);
  updateHUD();
}

function deselectObject() {
  if (helper) {
    state.scene.remove(helper);
    helper.dispose();
    helper = null;
  }
  if (gizmo) gizmo.detach();
  selected = null;
  updateHUD();
}

function setMode(mode) {
  currentMode = mode;
  if (gizmo) gizmo.setMode(mode);
  updateHUD();
}

function updateHUD() {
  if (!hudEl) return;
  if (!selected) {
    hudEl.style.display = 'none';
    return;
  }
  hudEl.style.display = 'block';
  const p = selected.position;
  const r = selected.rotation;
  const s = selected.scale;
  const label = getObjectLabel(selected);

  const modeLabels = { translate: 'MOVE', rotate: 'ROTATE', scale: 'SCALE' };
  const modeColors = { translate: '#4af', rotate: '#fa4', scale: '#4f4' };

  hudEl.innerHTML =
    `<b>${label}</b><br>` +
    `<span style="color:${modeColors[currentMode]};font-weight:bold">${modeLabels[currentMode]}</span><br>` +
    `pos: (${p.x.toFixed(2)}, ${p.y.toFixed(2)}, ${p.z.toFixed(2)})<br>` +
    `rot: (${r.x.toFixed(2)}, ${r.y.toFixed(2)}, ${r.z.toFixed(2)})<br>` +
    `scl: (${s.x.toFixed(3)}, ${s.y.toFixed(3)}, ${s.z.toFixed(3)})<br>` +
    `<span style="color:#888;font-size:11px">` +
    `<kbd>G</kbd> Move  <kbd>R</kbd> Rotate  <kbd>S</kbd> Scale  <kbd>U</kbd> Undo (${undoStack.length})<br>` +
    `<kbd>X</kbd><kbd>Y</kbd><kbd>Z</kbd> Axis  <kbd>Enter</kbd> Log  <kbd>Esc</kbd> Deselect` +
    `</span>`;
}

function logSelected() {
  if (!selected) return;
  const p = selected.position;
  const r = selected.rotation;
  const s = selected.scale;
  const label = getObjectLabel(selected);
  const uniform = (s.x === s.y && s.y === s.z);
  const scaleStr = uniform
    ? `scale: ${s.x}`
    : `scale: (${s.x.toFixed(4)}, ${s.y.toFixed(4)}, ${s.z.toFixed(4)})`;
  console.log(
    `[${label}] pos: (${p.x.toFixed(2)}, ${p.y.toFixed(2)}, ${p.z.toFixed(2)})  rot: (${r.x.toFixed(4)}, ${r.y.toFixed(4)}, ${r.z.toFixed(4)})  ${scaleStr}`,
  );
}

function buildOverridesJSON() {
  const overrides = {};
  for (const obj of sessionModified) {
    const label = getObjectLabel(obj);
    const p = obj.position;
    const r = obj.rotation;
    const s = obj.scale;
    const uniform = (s.x === s.y && s.y === s.z);
    overrides[label] = {
      pos: [+p.x.toFixed(4), +p.y.toFixed(4), +p.z.toFixed(4)],
      rot: [+r.x.toFixed(4), +r.y.toFixed(4), +r.z.toFixed(4)],
      scale: uniform ? +s.x.toFixed(4) : [+s.x.toFixed(4), +s.y.toFixed(4), +s.z.toFixed(4)],
    };
  }
  return overrides;
}

async function saveEdits() {
  if (sessionModified.size === 0) {
    alert('No objects were modified.');
    return;
  }
  const overrides = buildOverridesJSON();
  const json = JSON.stringify(overrides, null, 2);
  try {
    const resp = await fetch('/api/save-edits', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: json,
    });
    if (resp.ok) {
      const count = Object.keys(overrides).length;
      console.log(`Saved ${count} edit(s) to edit-overrides.json`);
      updateBannerStatus(`Saved ${count} edit(s)`);
      sessionOriginals.clear();
      sessionModified.clear();
      undoStack.length = 0;
      const countEl = bannerEl?.querySelector('.edit-count');
      if (countEl) countEl.textContent = '';
    } else {
      console.error('Save failed:', resp.statusText);
      updateBannerStatus('Save failed: ' + resp.statusText);
    }
  } catch (e) {
    console.error('Save error:', e);
    updateBannerStatus('Save error!');
  }
}

function cancelEdits() {
  for (const [obj, orig] of sessionOriginals) {
    obj.position.copy(orig.pos);
    obj.rotation.copy(orig.rot);
    obj.scale.copy(orig.scl);
  }
  sessionOriginals.clear();
  sessionModified.clear();
  undoStack.length = 0;
  if (helper) helper.update();
  updateHUD();
  const countEl = bannerEl?.querySelector('.edit-count');
  if (countEl) countEl.textContent = '';
  updateBannerStatus('Changes reverted');
}

function updateBannerStatus(msg) {
  if (!bannerEl) return;
  const statusEl = bannerEl.querySelector('.edit-status');
  if (statusEl) {
    statusEl.textContent = msg;
    setTimeout(() => { statusEl.textContent = ''; }, 3000);
  }
}

function updateMouse(event) {
  mouse.x = (event.clientX / state.renderer.domElement.clientWidth) * 2 - 1;
  mouse.y = -(event.clientY / state.renderer.domElement.clientHeight) * 2 + 1;
  raycaster.setFromCamera(mouse, state.camera);
}

let pointerDownPos = new Vector2();
let pointerWasOnGizmo = false;

function onEditPointerDown(event) {
  if (!active || state.renderer.xr.isPresenting) return;
  if (event.button !== 0) return;
  pointerDownPos.set(event.clientX, event.clientY);
  pointerWasOnGizmo = gizmo && gizmo.axis !== null;
}

function onEditPointerUp(event) {
  if (!active || state.renderer.xr.isPresenting) return;
  if (event.button !== 0) return;
  if (pointerWasOnGizmo) return;
  if (gizmo && gizmo.dragging) return;

  const dx = event.clientX - pointerDownPos.x;
  const dy = event.clientY - pointerDownPos.y;
  if (dx * dx + dy * dy > 25) return;

  updateMouse(event);
  const hits = raycaster.intersectObjects(state.scene.children, true);

  for (const hit of hits) {
    if (isGizmoPart(hit.object)) continue;
    if (helper && isDescendant(hit.object, helper)) continue;
    if (isDescendant(hit.object, state.dolly)) continue;
    if (!isObjectVisible(hit.object)) continue;

    const top = findTopGroup(hit.object);
    if (top === state.dolly || top === helper) continue;
    if (isRoomStructure(top) || isRoomStructure(hit.object)) continue;
    if (isGizmoPart(top)) continue;

    selectObject(top);
    return;
  }

  deselectObject();
}

function onKeyDown(event) {
  if (event.code === 'KeyP' && !event.ctrlKey && !event.altKey && !event.metaKey) {
    active = !active;
    bannerEl.style.display = active ? 'block' : 'none';
    if (navEl) navEl.style.display = active ? 'none' : '';
    if (editEl) editEl.style.display = active ? '' : 'none';
    const vrBtn = document.getElementById('VRButton');
    if (vrBtn) vrBtn.style.display = active ? 'none' : '';
    if (gizmo) gizmo.enabled = active;
    if (!active) {
      deselectObject();
      gizmo.visible = false;
    } else {
      gizmo.visible = true;
    }
    return;
  }

  if (!active) return;

  if (event.code === 'Escape') {
    deselectObject();
    event.preventDefault();
    return;
  }

  if (event.code === 'Enter' && selected) {
    logSelected();
    event.preventDefault();
    return;
  }

  if (event.code === 'KeyU') {
    undo();
    event.preventDefault();
    return;
  }

  if (event.code === 'KeyG') {
    setMode('translate');
    event.preventDefault();
    return;
  }
  if (event.code === 'KeyR') {
    setMode('rotate');
    event.preventDefault();
    return;
  }
  if (event.code === 'KeyS') {
    setMode('scale');
    event.preventDefault();
    return;
  }

  if (event.code === 'KeyX' && gizmo) {
    gizmo.showX = true; gizmo.showY = false; gizmo.showZ = false;
    event.preventDefault();
    return;
  }
  if (event.code === 'KeyY' && gizmo) {
    gizmo.showX = false; gizmo.showY = true; gizmo.showZ = false;
    event.preventDefault();
    return;
  }
  if (event.code === 'KeyZ' && gizmo) {
    gizmo.showX = false; gizmo.showY = false; gizmo.showZ = true;
    event.preventDefault();
    return;
  }
  if ((event.code === 'KeyA' || event.code === 'Space') && gizmo) {
    gizmo.showX = true; gizmo.showY = true; gizmo.showZ = true;
    event.preventDefault();
    return;
  }
}

export function setupEditMode() {
  hudEl = document.createElement('div');
  hudEl.id = 'edit-hud';
  hudEl.style.display = 'none';
  document.body.appendChild(hudEl);

  bannerEl = document.createElement('div');
  bannerEl.id = 'edit-banner';
  bannerEl.style.display = 'none';
  bannerEl.innerHTML =
    '<span>EDIT MODE</span>' +
    '<button id="edit-save-btn" style="margin-left:16px;padding:4px 14px;background:#2a2;color:#fff;border:none;border-radius:4px;cursor:pointer;font-weight:bold">Save</button>' +
    '<button id="edit-cancel-btn" style="margin-left:8px;padding:4px 14px;background:#c33;color:#fff;border:none;border-radius:4px;cursor:pointer;font-weight:bold">Cancel</button>' +
    '<span class="edit-status" style="margin-left:12px;color:#ff0;font-size:13px"></span>' +
    '<span class="edit-count" style="margin-left:12px;color:#aaa;font-size:12px"></span>';
  document.body.appendChild(bannerEl);
  bannerEl.querySelector('#edit-save-btn').addEventListener('click', saveEdits);
  bannerEl.querySelector('#edit-cancel-btn').addEventListener('click', cancelEdits);

  navEl = document.getElementById('controls-nav');
  editEl = document.getElementById('controls-edit');

  gizmo = new TransformControls(state.camera, state.renderer.domElement);
  gizmo.setMode('translate');
  gizmo.setSize(0.8);
  gizmo.enabled = false;
  gizmo.visible = false;
  state.scene.add(gizmo);

  gizmo.addEventListener('dragging-changed', (event) => {
    if (event.value && selected) saveSnapshot(selected);
    state.controls.enabled = !event.value;
    if (helper) helper.update();
    updateHUD();
  });

  gizmo.addEventListener('change', () => {
    if (helper) helper.update();
    updateHUD();
    const countEl = bannerEl?.querySelector('.edit-count');
    if (countEl) countEl.textContent = sessionModified.size > 0 ? `(${sessionModified.size} modified)` : '';
  });

  window.addEventListener('keydown', onKeyDown);
  const canvas = state.renderer.domElement;
  canvas.addEventListener('pointerdown', onEditPointerDown);
  canvas.addEventListener('pointerup', onEditPointerUp);
}
