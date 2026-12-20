import {
  Group,
  Vector3,
  Mesh,
  BoxGeometry,
  MeshStandardMaterial,
  MeshBasicMaterial,
  PlaneGeometry,
  CanvasTexture,
  TextureLoader,
  SRGBColorSpace,
  CircleGeometry,
  ShaderMaterial,
  ClampToEdgeWrapping,
  SpotLight,
  Shape,
  ShapeGeometry,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import jsmediatags from 'jsmediatags';
import { state, currentRoomId, setCurrentRoomId } from './state.js';

function tagRoom(obj) {
  if (currentRoomId) obj.userData.roomId = currentRoomId;
}

function withRoomId(savedId, fn) {
  const prev = currentRoomId;
  setCurrentRoomId(savedId);
  fn();
  setCurrentRoomId(prev);
}

let videoLoadPromises = [];
let onProgressCallback = null;

export function onVideoLoadProgress(cb) { onProgressCallback = cb; }
export function clearVideoLoadProgress() { onProgressCallback = null; }

export function resetVideoLoadPromises() { videoLoadPromises = []; }

export function allVideosReady() {
  return Promise.all(videoLoadPromises);
}

export function makeTextTexture(text, bg, fg, w = 512, h = 128, fontSize = 56, fontFamily) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = fg;
  const family = fontFamily || 'system-ui, sans-serif';
  const weight = fontFamily ? '600' : 'bold';
  let size = fontSize;
  ctx.font = `${weight} ${size}px ${family}`;
  if (fontFamily) {
    if ('letterSpacing' in ctx) ctx.letterSpacing = '3px';
    while (size > 28 && ctx.measureText(text).width > w - 48) {
      size -= 2;
      ctx.font = `${weight} ${size}px ${family}`;
    }
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, w / 2, h / 2);
  return new CanvasTexture(canvas);
}

function makeNameplateTexture(text) {
  const label = `\u201C${text}\u201D`;
  const w = 1024;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = '#ddccaa';
  ctx.font = `italic 60px Georgia, "Times New Roman", "Palatino Linotype", serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, w / 2, h / 2);
  return new CanvasTexture(canvas);
}

function makeNameplate(text, w) {
  const tex = makeNameplateTexture(text);
  const mesh = new Mesh(
    new PlaneGeometry(Math.min(w + 0.3, 2.4), 0.22),
    new MeshBasicMaterial({ map: tex, transparent: true }),
  );
  return mesh;
}

function filenameToLabel(src) {
  const name = src.split('/').pop().replace(/\.[^.]+$/, '');
  return name
    .replace(/_/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2');
}

function makeSpeakerIcon() {
  const s = 128;
  const canvas = document.createElement('canvas');
  canvas.width = s;
  canvas.height = s;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#ddaa44';
  ctx.beginPath();
  ctx.arc(s / 2, s / 2, s / 2 - 2, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.moveTo(s * 0.28, s * 0.38);
  ctx.lineTo(s * 0.38, s * 0.38);
  ctx.lineTo(s * 0.52, s * 0.25);
  ctx.lineTo(s * 0.52, s * 0.75);
  ctx.lineTo(s * 0.38, s * 0.62);
  ctx.lineTo(s * 0.28, s * 0.62);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 3.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(s * 0.52, s * 0.5, s * 0.12, -Math.PI * 0.35, Math.PI * 0.35);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(s * 0.52, s * 0.5, s * 0.22, -Math.PI * 0.35, Math.PI * 0.35);
  ctx.stroke();

  const tex = new CanvasTexture(canvas);
  const mesh = new Mesh(
    new CircleGeometry(0.07, 16),
    new MeshBasicMaterial({ map: tex, transparent: true }),
  );
  return mesh;
}

export function createBorderFrame(contentW, contentH, borderW) {
  const mat = new MeshStandardMaterial({
    color: 0x111111, roughness: 0.3, metalness: 0.5,
    emissive: 0x44aaff, emissiveIntensity: 0,
  });
  const g = new Group();
  g.userData.frameMat = mat;
  const hw = contentW / 2 + borderW / 2;
  const hh = contentH / 2 + borderW / 2;
  const depth = 0.02;

  const top = new Mesh(new BoxGeometry(contentW + borderW * 2, borderW, depth), mat);
  top.position.set(0, hh, depth / 2);
  g.add(top);

  const bottom = new Mesh(new BoxGeometry(contentW + borderW * 2, borderW, depth), mat);
  bottom.position.set(0, -hh, depth / 2);
  g.add(bottom);

  const left = new Mesh(new BoxGeometry(borderW, contentH, depth), mat);
  left.position.set(-hw, 0, depth / 2);
  g.add(left);

  const right = new Mesh(new BoxGeometry(borderW, contentH, depth), mat);
  right.position.set(hw, 0, depth / 2);
  g.add(right);

  return g;
}

export function createMuseumPlaque(paragraphs, displayW, pos, rotY, label, { canvasW, canvasH, keepActiveFrame, masthead, byline } = {}) {
  const pw = canvasW || 512, ph = canvasH || 900;
  const canvas = document.createElement('canvas');
  canvas.width = pw;
  canvas.height = ph;
  const ctx = canvas.getContext('2d');

  const bodyFont = 'italic 40px Garamond, "Cormorant Garamond", "Palatino Linotype", "Book Antiqua", serif';
  ctx.fillStyle = '#f0e8d8';
  ctx.font = bodyFont;
  ctx.textBaseline = 'top';
  const margin = 24;
  const lineH = 54;
  const paraGap = 40;
  const maxW = pw - margin * 2;

  let curY = margin;

  if (masthead) {
    const serifStack = 'Georgia, "Times New Roman", Times, serif';
    const centerX = pw / 2;

    ctx.font = `bold 28px ${serifStack}`;
    const rightText = masthead.right || '';
    function drawSpaced(text, x, y, spacing) {
      for (let i = 0; i < text.length; i++) {
        ctx.fillText(text[i], x, y);
        x += ctx.measureText(text[i]).width + spacing;
      }
    }
    let spacedW = 0;
    for (let i = 0; i < rightText.length; i++) {
      spacedW += ctx.measureText(rightText[i]).width + 2;
    }
    spacedW -= 2;

    ctx.font = `normal 28px ${serifStack}`;
    const leftText = masthead.left || '';
    const leftW = ctx.measureText(leftText).width;

    const sep = '  |  ';
    const sepW = ctx.measureText(sep).width;
    const totalW = leftW + sepW + spacedW;

    const scale = totalW > maxW ? maxW / totalW : 1;
    const fontSize = Math.floor(28 * scale);
    ctx.font = `normal ${fontSize}px ${serifStack}`;
    const sLeftW = ctx.measureText(leftText).width;
    const sSepW = ctx.measureText(sep).width;
    ctx.font = `bold ${fontSize}px ${serifStack}`;
    let sSpacedW = 0;
    const spacing = 2 * scale;
    for (let i = 0; i < rightText.length; i++) {
      sSpacedW += ctx.measureText(rightText[i]).width + spacing;
    }
    sSpacedW -= spacing;
    const sTotalW = sLeftW + sSepW + sSpacedW;
    const startX = centerX - sTotalW / 2;

    ctx.fillStyle = '#000000';
    ctx.font = `normal ${fontSize}px ${serifStack}`;
    ctx.fillText(leftText, startX, curY);
    ctx.fillText(sep, startX + sLeftW, curY);

    ctx.font = `bold ${fontSize}px ${serifStack}`;
    drawSpaced(rightText, startX + sLeftW + sSepW, curY, spacing);

    curY += Math.floor(fontSize * 1.6);

    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(margin, curY);
    ctx.lineTo(pw - margin, curY);
    ctx.stroke();
    curY += 16;
  }

  if (byline) {
    ctx.fillStyle = '#000000';
    ctx.font = 'normal 22px Georgia, "Times New Roman", serif';
    ctx.textAlign = 'center';
    ctx.fillText(byline, pw / 2, curY);
    ctx.textAlign = 'left';
    curY += 44;
  }

  ctx.fillStyle = '#f0e8d8';
  ctx.font = bodyFont;

  function wrapText(text, x, startY) {
    const words = text.split(' ');
    let line = '';
    let y = startY;
    for (const word of words) {
      const test = line + word + ' ';
      if (ctx.measureText(test).width > maxW && line) {
        ctx.fillText(line.trim(), x, y);
        line = word + ' ';
        y += lineH;
      } else {
        line = test;
      }
    }
    if (line.trim()) { ctx.fillText(line.trim(), x, y); y += lineH; }
    return y;
  }

  for (let i = 0; i < paragraphs.length; i++) {
    curY = wrapText(paragraphs[i], margin, curY);
    if (i < paragraphs.length - 1) curY += paraGap;
  }

  const tex = new CanvasTexture(canvas);
  const displayH = displayW * (ph / pw);
  const mesh = new Mesh(
    new PlaneGeometry(displayW, displayH),
    new MeshBasicMaterial({ map: tex, transparent: true }),
  );
  mesh.name = 'plaque:' + (label || 'museum');
  mesh.position.copy(pos);
  mesh.rotation.y = rotY;
  tagRoom(mesh);
  state.scene.add(mesh);

  const hoverSpot = new SpotLight(0xeeeeff, 0, 0, Math.PI / 12, 0.7, 0);
  hoverSpot.position.set(pos.x, pos.y + 2.5, pos.z);
  hoverSpot.target = mesh;
  tagRoom(hoverSpot);
  state.scene.add(hoverSpot);
  state.scene.add(hoverSpot.target);

  const glowProxy = { _ei: 0 };
  Object.defineProperty(glowProxy, 'emissiveIntensity', {
    get() { return this._ei; },
    set(v) {
      this._ei = v;
      hoverSpot.intensity = v * 30;
    },
  });

  const standoff = 1.5;
  const target = new Vector3(
    pos.x + Math.sin(rotY) * standoff,
    1.6,
    pos.z + Math.cos(rotY) * standoff,
  );
  const frameEntry = {
    mesh,
    borderMat: glowProxy,
    target,
    contentPos: pos.clone(),
    play: null,
    stop: null,
    isPlaying: () => false,
    roomId: currentRoomId,
  };
  if (keepActiveFrame) frameEntry.keepActiveFrame = true;
  state.allFrameTargets.push(frameEntry);

  return mesh;
}

function registerFrame(mesh, border, contentH, contentW, pos, rotY, play, stop, isPlaying, customStandoff, extraProps) {
  const standoff = customStandoff || 1.5;
  const target = new Vector3(
    pos.x + Math.sin(rotY) * standoff,
    Math.max(0, pos.y - 1.6),
    pos.z + Math.cos(rotY) * standoff,
  );
  state.allFrameTargets.push({
    mesh,
    borderMat: border.userData.frameMat,
    target,
    contentPos: pos.clone(),
    play: play || null,
    stop: stop || null,
    isPlaying: isPlaying || (() => false),
    roomId: currentRoomId,
    ...extraProps,
  });
}

export function createFramedPhoto(src, photoW, photoH, pos, rotY, { audioSrc, hideNameplate, standoff, keepActiveFrame, onPlay, onStop, transparent, noBorder } = {}) {
  const group = new Group();
  group.name = 'photo:' + src.split('/').pop();

  let border = { userData: {} };
  if (!noBorder) {
    border = createBorderFrame(photoW, photoH, 0.07);
    group.add(border);
  }

  const tex = new TextureLoader().load(src);
  tex.colorSpace = SRGBColorSpace;
  const matOpts = { map: tex };
  if (transparent) matOpts.transparent = true;
  const photo = new Mesh(
    new PlaneGeometry(photoW, photoH),
    new MeshBasicMaterial(matOpts),
  );
  photo.position.z = 0.015;
  group.add(photo);

  const hitArea = new Mesh(
    new PlaneGeometry(photoW + 0.16, photoH + 0.16),
    new MeshBasicMaterial({ visible: false }),
  );
  hitArea.position.z = 0.02;
  group.add(hitArea);

  if (!hideNameplate) {
    const nameplate = makeNameplate(filenameToLabel(src), photoW);
    nameplate.position.set(0, -(photoH / 2) - 0.2, 0.05);
    group.add(nameplate);
  }

  group.position.copy(pos);
  group.rotation.y = rotY;
  tagRoom(group);
  state.scene.add(group);

  let play = null;
  let stop = null;
  let isPlaying = () => false;

  if (audioSrc) {
    const audio = new Audio(audioSrc);
    audio.preload = 'auto';
    play = () => {
      audio.currentTime = 0;
      audio.play().catch((e) => console.warn('Audio play failed:', audioSrc, e));
      if (onPlay) onPlay();
    };
    stop = () => {
      audio.pause(); audio.currentTime = 0;
      if (onStop) onStop();
    };
    isPlaying = () => !audio.paused && !audio.ended;

    const speaker = makeSpeakerIcon();
    speaker.position.set(photoW / 2 + 0.22, 0, 0.13);
    group.add(speaker);
  } else if (onPlay || onStop) {
    let active = false;
    play = () => { active = true; if (onPlay) onPlay(); };
    stop = () => { active = false; if (onStop) onStop(); };
    isPlaying = () => active;
  }

  const extraProps = keepActiveFrame ? { keepActiveFrame: true } : undefined;
  registerFrame(hitArea, border, photoH, photoW, pos, rotY, play, stop, isPlaying, standoff, extraProps);

  return group;
}

export function createVideoScreen(src, displayWidth, pos, rotY, { borderWidth, keepActiveFrame, thumbSrc } = {}) {
  const filename = src.split('/').pop().replace(/\.[^.]+$/, '');
  if (!thumbSrc) thumbSrc = '/images/thumbnails/' + filename + '.jpg';

  const vid = document.createElement('video');
  vid.crossOrigin = 'anonymous';
  vid.loop = true;
  vid.playsInline = true;
  vid.preload = 'metadata';
  const group = new Group();
  group.name = 'video:' + src.split('/').pop();
  group.position.copy(pos);
  group.rotation.y = rotY;
  tagRoom(group);
  state.scene.add(group);

  const entry = { vid, playing: false, ctx: null, canvas: null, tex: null, roomId: currentRoomId };
  state.allVideos.push(entry);

  const play = () => {
    vid.preload = 'auto';
    vid.play().catch((e) => {
      if (e.name !== 'AbortError') console.warn('Video play failed:', src, e);
    });
    entry.playing = true;
    if (entry._switchToVideo) entry._switchToVideo();
  };
  const stop = () => {
    vid.pause();
    vid.preload = 'metadata';
    entry.playing = false;
    if (entry._switchToThumb) entry._switchToThumb();
  };
  const isPlaying = () => !vid.paused && !vid.ended;

  let metadataLoaded = false;
  function showErrorPlaceholder() {
    if (metadataLoaded) return;
    const h = displayWidth * 0.75;
    const bw = borderWidth || 0.06;
    const border = createBorderFrame(displayWidth, h, bw);
    group.add(border);

    const errCanvas = document.createElement('canvas');
    errCanvas.width = 512; errCanvas.height = 384;
    const ctx = errCanvas.getContext('2d');
    ctx.fillStyle = '#1a1a1a'; ctx.fillRect(0, 0, 512, 384);
    ctx.fillStyle = '#cc4444'; ctx.font = 'bold 28px sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('Video format not supported', 256, 170);
    ctx.fillStyle = '#888'; ctx.font = '20px sans-serif';
    ctx.fillText(src.split('/').pop(), 256, 210);
    const errTex = new CanvasTexture(errCanvas);
    const screen = new Mesh(new PlaneGeometry(displayWidth, h), new MeshBasicMaterial({ map: errTex }));
    screen.position.z = 0.015;
    group.add(screen);

    const nameplate = makeNameplate(filenameToLabel(src), displayWidth);
    nameplate.position.set(0, -(h / 2) - 0.2, 0.05);
    group.add(nameplate);

    console.warn('Video load failed:', src, vid.error?.message || 'unknown error');
  }

  vid.addEventListener('error', () => showErrorPlaceholder());

  let screenMat = null;

  const thumbTex = new TextureLoader().load(thumbSrc);
  thumbTex.colorSpace = SRGBColorSpace;

  const _savedRid = currentRoomId;
  const ready = new Promise((resolve) => {
    vid.addEventListener('loadedmetadata', () => {
      if (_savedRid && state.activeRoom !== _savedRid) { resolve(); return; }
      withRoomId(_savedRid, () => {
      metadataLoaded = true;
      const vw = vid.videoWidth || 640;
      const vh = vid.videoHeight || 480;
      const aspect = vh / vw;
      const h = displayWidth * aspect;
      const texW = vw > 1000 ? 1024 : 512;
      const texH = Math.max(1, Math.round(texW * aspect));

      const canvas = document.createElement('canvas');
      canvas.width = texW;
      canvas.height = texH;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, texW, texH);

      const tex = new CanvasTexture(canvas);
      tex.colorSpace = SRGBColorSpace;

      entry.ctx = ctx;
      entry.canvas = canvas;
      entry.tex = tex;

      const bw = borderWidth || 0.06;
      const border = createBorderFrame(displayWidth, h, bw);
      group.add(border);

      screenMat = new MeshBasicMaterial({ map: thumbTex });
      const screen = new Mesh(new PlaneGeometry(displayWidth, h), screenMat);
      screen.position.z = 0.015;
      group.add(screen);

      const hitArea = new Mesh(
        new PlaneGeometry(displayWidth + 0.14, h + 0.14),
        new MeshBasicMaterial({ visible: false }),
      );
      hitArea.position.z = 0.02;
      group.add(hitArea);

      const nameplate = makeNameplate(filenameToLabel(src), displayWidth);
      nameplate.position.set(0, -(h / 2) - 0.2, 0.05);
      group.add(nameplate);

      const triSize = Math.min(displayWidth, h) * 0.3;
      const triShape = new Shape();
      triShape.moveTo(-triSize * 0.4, -triSize * 0.5);
      triShape.lineTo(-triSize * 0.4, triSize * 0.5);
      triShape.lineTo(triSize * 0.6, 0);
      triShape.closePath();
      playOverlay = new Mesh(new ShapeGeometry(triShape), new MeshBasicMaterial({
        color: 0xffffff, transparent: true, opacity: 0.45,
      }));
      playOverlay.position.z = 0.025;
      playOverlay.renderOrder = 1;
      playOverlay.raycast = () => {};
      group.add(playOverlay);

      const frameExtra = keepActiveFrame ? { keepActiveFrame: true } : undefined;
      registerFrame(hitArea, border, h, displayWidth, pos, rotY, play, stop, isPlaying, undefined, frameExtra);

      }); // withRoomId
      resolve();
      if (onProgressCallback) onProgressCallback();
    });

    setTimeout(() => {
      if (!metadataLoaded) { resolve(); if (onProgressCallback) onProgressCallback(); }
    }, 10000);
  });
  vid.src = src;
  videoLoadPromises.push(ready);

  let playOverlay = null;
  entry._switchToVideo = () => {
    if (screenMat) screenMat.map = entry.tex;
    if (playOverlay) playOverlay.visible = false;
  };
  entry._switchToThumb = () => {
    if (screenMat) screenMat.map = thumbTex;
    if (playOverlay) playOverlay.visible = true;
  };

  return entry;
}

export function createStereoPair(leftSrc, rightSrc, displayWidth, pos, rotY, label) {
  const loader = new TextureLoader();
  const leftTex = loader.load(leftSrc);
  leftTex.colorSpace = SRGBColorSpace;
  const rightTex = loader.load(rightSrc);
  rightTex.colorSpace = SRGBColorSpace;

  const _savedRid = currentRoomId;
  const img = new Image();
  img.src = leftSrc;
  img.onload = () => {
    if (_savedRid && state.activeRoom !== _savedRid) return;
    withRoomId(_savedRid, () => {
    const aspect = img.height / img.width;
    const h = displayWidth * aspect;
    const geom = new PlaneGeometry(displayWidth, h);

    const leftEye = new Mesh(geom, new MeshBasicMaterial({ map: leftTex }));
    leftEye.layers.set(1);

    const rightEye = new Mesh(geom, new MeshBasicMaterial({ map: rightTex }));
    rightEye.layers.set(2);

    const flatView = new Mesh(geom, new MeshBasicMaterial({ map: leftTex }));
    flatView.layers.set(0);

    const border = createBorderFrame(displayWidth, h, 0.06);
    const nameLabel = label || leftSrc.split('/').pop().replace(/Left/i, '').replace(/\.\w+$/, '');
    const nameplate = makeNameplate(filenameToLabel(nameLabel), displayWidth);
    nameplate.position.set(0, -(h / 2) - 0.2, 0.05);

    const hitArea = new Mesh(
      new PlaneGeometry(displayWidth + 0.14, h + 0.14),
      new MeshBasicMaterial({ visible: false }),
    );
    hitArea.position.z = 0.02;

    const group = new Group();
    group.add(leftEye);
    group.add(rightEye);
    group.add(flatView);
    group.add(border);
    group.add(nameplate);
    group.add(hitArea);
    group.position.copy(pos);
    group.rotation.y = rotY;
    group.name = 'stereo_' + nameLabel;
    tagRoom(group);
    state.scene.add(group);

    registerFrame(hitArea, border, h, displayWidth, pos, rotY);

    function updateVisibility() {
      const inVR = state.renderer?.xr?.isPresenting;
      flatView.visible = !inVR;
      leftEye.visible = inVR;
      rightEye.visible = inVR;
    }
    updateVisibility();

    if (!state._anaglyphUpdaters) state._anaglyphUpdaters = [];
    state._anaglyphUpdaters.push(updateVisibility);
    }); // withRoomId
  };
}

const anaglyphVertexShader = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const anaglyphLeftFragShader = `
  uniform sampler2D uTexture;
  varying vec2 vUv;
  void main() {
    vec4 c = texture2D(uTexture, vUv);
    float lum = c.r;
    gl_FragColor = vec4(lum, lum * 0.7 + c.g * 0.3, lum * 0.7 + c.b * 0.3, 1.0);
  }
`;

const anaglyphRightFragShader = `
  uniform sampler2D uTexture;
  varying vec2 vUv;
  void main() {
    vec4 c = texture2D(uTexture, vUv);
    float lum = (c.g + c.b) * 0.5;
    gl_FragColor = vec4(lum * 0.7 + c.r * 0.3, lum * 0.7 + c.g * 0.3, lum * 0.7 + c.b * 0.3, 1.0);
  }
`;

export function createDynamicWall({
  triggerHitPos,
  triggerHitSize,
  triggerSpotPos,
  triggerSpotTarget,
  title,
  titlePos,
  titleRotY = 0,
  titleColor = '#aabbcc',
  titleWidth = 3.0,
  titleFont,
  contentSpotPos,
  contentSpotTarget,
  contentNames = [],
  hideNames = [],
  onShow,
  onHide,
}) {
  const titleTex = makeTextTexture(title, 'transparent', titleColor, 2048, 128, 72, titleFont);
  const titleMesh = new Mesh(
    new PlaneGeometry(titleWidth, 0.4),
    new MeshBasicMaterial({ map: titleTex, transparent: true }),
  );
  titleMesh.name = 'dynwall_title:' + title.replace(/\s+/g, '_');
  titleMesh.position.copy(titlePos);
  titleMesh.rotation.y = titleRotY;
  titleMesh.visible = false;
  tagRoom(titleMesh);
  state.scene.add(titleMesh);

  let contentSpot = null;
  if (contentSpotPos && contentSpotTarget) {
    contentSpot = new SpotLight(0xffeedd, 0, 6, Math.PI / 10, 0.6, 1);
    contentSpot.position.copy(contentSpotPos);
    contentSpot.target.position.copy(contentSpotTarget);
    tagRoom(contentSpot);
    state.scene.add(contentSpot);
    state.scene.add(contentSpot.target);
  }

  const hoverSpot = new SpotLight(0xeeeeff, 0, 0, Math.PI / 12, 0.7, 0);
  hoverSpot.position.copy(triggerSpotPos);
  hoverSpot.target.position.copy(triggerSpotTarget);
  tagRoom(hoverSpot);
  state.scene.add(hoverSpot);
  state.scene.add(hoverSpot.target);

  const hitBox = new Mesh(
    new BoxGeometry(triggerHitSize.x, triggerHitSize.y, triggerHitSize.z),
    new MeshBasicMaterial({ visible: false }),
  );
  hitBox.position.copy(triggerHitPos);
  tagRoom(hitBox);
  state.scene.add(hitBox);

  const glowProxy = { _ei: 0 };
  Object.defineProperty(glowProxy, 'emissiveIntensity', {
    get() { return this._ei; },
    set(v) {
      this._ei = v;
      hoverSpot.intensity = v * 30;
    },
  });

  setTimeout(() => {
    for (const name of contentNames) {
      const obj = state.scene.getObjectByName(name);
      if (obj) obj.visible = false;
    }
  }, 2000);

  function setVisible(visible) {
    titleMesh.visible = visible;
    if (contentSpot) contentSpot.intensity = visible ? 40 : 0;
    for (const name of contentNames) {
      const obj = state.scene.getObjectByName(name);
      if (obj) obj.visible = visible;
    }
    for (const name of hideNames) {
      const obj = state.scene.getObjectByName(name);
      if (obj) obj.visible = !visible;
    }
    if (visible && onShow) onShow();
    if (!visible && onHide) onHide();
  }

  const frame = {
    mesh: hitBox,
    borderMat: glowProxy,
    target: null,
    contentPos: null,
    play: () => { setVisible(true); },
    stop: () => { setVisible(false); },
    isPlaying: () => titleMesh.visible,
    roomId: currentRoomId,
  };
  state.allFrameTargets.push(frame);

  return { frame, setVisible, isVisible: () => titleMesh.visible };
}

export function createAnaglyphStereo(src, displayWidth, pos, rotY) {
  const loader = new TextureLoader();
  const tex = loader.load(src);
  tex.colorSpace = SRGBColorSpace;

  const _savedRid = currentRoomId;
  const img = new Image();
  img.src = src;
  img.onload = () => {
    if (_savedRid && state.activeRoom !== _savedRid) return;
    withRoomId(_savedRid, () => {
    const aspect = img.height / img.width;
    const h = displayWidth * aspect;
    const geom = new PlaneGeometry(displayWidth, h);

    const leftMat = new ShaderMaterial({
      uniforms: { uTexture: { value: tex } },
      vertexShader: anaglyphVertexShader,
      fragmentShader: anaglyphLeftFragShader,
    });
    const rightMat = new ShaderMaterial({
      uniforms: { uTexture: { value: tex } },
      vertexShader: anaglyphVertexShader,
      fragmentShader: anaglyphRightFragShader,
    });

    const flatMat = new MeshBasicMaterial({ map: tex });

    const leftEye = new Mesh(geom, leftMat);
    leftEye.layers.set(1);

    const rightEye = new Mesh(geom, rightMat);
    rightEye.layers.set(2);

    const flatView = new Mesh(geom, flatMat);
    flatView.layers.set(0);

    const border = createBorderFrame(displayWidth, h, 0.06);
    const nameplate = makeNameplate(filenameToLabel(src), displayWidth);
    nameplate.position.set(0, -(h / 2) - 0.2, 0.05);

    const hitArea = new Mesh(
      new PlaneGeometry(displayWidth + 0.14, h + 0.14),
      new MeshBasicMaterial({ visible: false }),
    );
    hitArea.position.z = 0.02;

    const group = new Group();
    group.add(leftEye);
    group.add(rightEye);
    group.add(flatView);
    group.add(border);
    group.add(nameplate);
    group.add(hitArea);
    group.position.copy(pos);
    group.rotation.y = rotY;
    group.name = 'anaglyph_' + src.split('/').pop().replace(/\.\w+$/, '');
    tagRoom(group);
    state.scene.add(group);

    registerFrame(hitArea, border, h, displayWidth, pos, rotY);

    function updateVisibility() {
      const inVR = state.renderer?.xr?.isPresenting;
      flatView.visible = !inVR;
      leftEye.visible = inVR;
      rightEye.visible = inVR;
    }
    updateVisibility();

    if (!state._anaglyphUpdaters) state._anaglyphUpdaters = [];
    state._anaglyphUpdaters.push(updateVisibility);
    }); // withRoomId
  };
}

export function createSlideshow(imagePaths, displayWidth, pos, rotY, { interval = 3000, keepActiveFrame } = {}) {
  const group = new Group();
  const dirName = imagePaths[0] ? imagePaths[0].split('/').slice(-2, -1)[0] : 'slides';
  group.name = 'slideshow:' + dirName;

  const images = [];
  let currentIdx = 0;
  let timerId = null;
  let currentInterval = interval;
  let playing = false;

  const canvasW = 1024;
  const canvasH = 768;
  const aspect = canvasH / canvasW;
  const displayH = displayWidth * aspect;

  const canvas = document.createElement('canvas');
  canvas.width = canvasW;
  canvas.height = canvasH;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#1a1a1a';
  ctx.fillRect(0, 0, canvasW, canvasH);

  const slideTex = new CanvasTexture(canvas);
  slideTex.colorSpace = SRGBColorSpace;

  const screen = new Mesh(
    new PlaneGeometry(displayWidth, displayH),
    new MeshBasicMaterial({ map: slideTex }),
  );
  screen.position.z = 0.015;
  group.add(screen);

  const border = createBorderFrame(displayWidth, displayH, 0.07);
  group.add(border);

  const hitArea = new Mesh(
    new PlaneGeometry(displayWidth + 0.16, displayH + 0.16),
    new MeshBasicMaterial({ visible: false }),
  );
  hitArea.position.z = 0.02;
  group.add(hitArea);

  const nameplate = makeNameplate(filenameToLabel(imagePaths[0] || 'slideshow'), displayWidth);
  nameplate.position.set(0, -displayH / 2 - 0.18, 0.01);
  group.add(nameplate);

  function drawSlide(idx) {
    ctx.fillStyle = '#1a1a1a';
    ctx.fillRect(0, 0, canvasW, canvasH);
    const img = images[idx];
    if (img && img.complete && img.naturalWidth) {
      const iw = img.naturalWidth, ih = img.naturalHeight;
      const scale = Math.min(canvasW / iw, canvasH / ih);
      const dw = iw * scale, dh = ih * scale;
      ctx.drawImage(img, (canvasW - dw) / 2, (canvasH - dh) / 2, dw, dh);
    }
    slideTex.needsUpdate = true;
    const npTex = makeNameplateTexture(filenameToLabel(imagePaths[idx]));
    nameplate.material.map = npTex;
    nameplate.material.needsUpdate = true;
    updateCounter();
  }

  function advance(delta) {
    currentIdx = (currentIdx + delta + imagePaths.length) % imagePaths.length;
    drawSlide(currentIdx);
    resetTimer();
  }

  function resetTimer() {
    if (timerId) clearInterval(timerId);
    if (playing) {
      timerId = setInterval(() => advance(1), currentInterval);
    }
  }

  function startSlideshow() {
    playing = true;
    drawSlide(currentIdx);
    resetTimer();
  }

  function stopSlideshow() {
    playing = false;
    if (timerId) { clearInterval(timerId); timerId = null; }
  }

  imagePaths.forEach((path, i) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = path;
    img.onload = () => { if (i === 0 && !playing) drawSlide(0); };
    images.push(img);
  });

  // --- Control buttons ---
  const btnY = -displayH / 2 - 0.45;
  const btnH = 0.2;

  function makeBtn(label, w) {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 64;
    const x = c.getContext('2d');
    x.fillStyle = '#333';
    x.fillRect(0, 0, 256, 64);
    x.strokeStyle = '#888';
    x.lineWidth = 2;
    x.strokeRect(2, 2, 252, 60);
    x.fillStyle = '#eee';
    x.font = 'bold 32px system-ui, sans-serif';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillText(label, 128, 32);
    const t = new CanvasTexture(c);
    const m = new Mesh(new PlaneGeometry(w, btnH), new MeshBasicMaterial({ map: t }));
    return { mesh: m, canvas: c, ctx: x, tex: t, label };
  }

  function setActive(btn, active) {
    const x = btn.ctx;
    x.fillStyle = active ? '#225588' : '#333';
    x.fillRect(0, 0, 256, 64);
    x.strokeStyle = active ? '#66bbff' : '#888';
    x.lineWidth = 2;
    x.strokeRect(2, 2, 252, 60);
    x.fillStyle = '#eee';
    x.font = 'bold 32px system-ui, sans-serif';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillText(btn.label, 128, 32);
    btn.tex.needsUpdate = true;
  }

  const prevBtn = makeBtn('\u25C0 Prev', 0.6);
  prevBtn.mesh.position.set(-1.05, btnY, 0.02);
  group.add(prevBtn.mesh);

  const btn3s = makeBtn('3s', 0.35);
  btn3s.mesh.position.set(-0.33, btnY, 0.02);
  group.add(btn3s.mesh);

  const btn5s = makeBtn('5s', 0.35);
  btn5s.mesh.position.set(0.1, btnY, 0.02);
  group.add(btn5s.mesh);

  const nextBtn = makeBtn('Next \u25B6', 0.6);
  nextBtn.mesh.position.set(0.82, btnY, 0.02);
  group.add(nextBtn.mesh);

  const counterCanvas = document.createElement('canvas');
  counterCanvas.width = 256; counterCanvas.height = 64;
  const counterTex = new CanvasTexture(counterCanvas);
  const counterMesh = new Mesh(
    new PlaneGeometry(0.5, btnH),
    new MeshBasicMaterial({ map: counterTex, transparent: true }),
  );
  counterMesh.position.set(1.55, btnY, 0.02);
  group.add(counterMesh);

  function updateCounter() {
    const x = counterCanvas.getContext('2d');
    x.clearRect(0, 0, 256, 64);
    x.fillStyle = '#ccc';
    x.font = '28px system-ui, sans-serif';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillText(`${currentIdx + 1} / ${imagePaths.length}`, 128, 32);
    counterTex.needsUpdate = true;
  }
  updateCounter();
  setActive(btn3s, true);
  setActive(btn5s, false);

  function regBtn(btn, onClick) {
    state.allFrameTargets.push({
      mesh: btn.mesh,
      borderMat: { emissiveIntensity: 0 },
      target: null,
      contentPos: null,
      play: onClick,
      stop: () => {},
      isPlaying: () => false,
      keepActiveFrame: true,
    });
  }

  regBtn(prevBtn, () => advance(-1));
  regBtn(nextBtn, () => advance(1));
  regBtn(btn3s, () => {
    currentInterval = 3000;
    setActive(btn3s, true);
    setActive(btn5s, false);
    resetTimer();
  });
  regBtn(btn5s, () => {
    currentInterval = 5000;
    setActive(btn3s, false);
    setActive(btn5s, true);
    resetTimer();
  });

  group.position.copy(pos);
  group.rotation.y = rotY;
  tagRoom(group);
  state.scene.add(group);

  const extraProps = keepActiveFrame ? { keepActiveFrame: true } : undefined;
  registerFrame(hitArea, border, displayH, displayWidth, pos, rotY,
    startSlideshow, stopSlideshow, () => playing, undefined, extraProps);

  return group;
}

// Anaglyph eyes for the NASA viewer. Each eye sees only its own color,
// and uShift slides those two pictures toward or away from each other.
// Positive uShift pulls them together (red moves right, cyan moves left).
const showLeftFragShader = `
  uniform sampler2D uTexture;
  uniform float uShift;
  varying vec2 vUv;
  void main() {
    vec4 c = texture2D(uTexture, vUv + vec2(-uShift, 0.0));
    float lum = c.r;
    gl_FragColor = vec4(lum, lum * 0.22, lum * 0.22, 1.0);
  }
`;

const showRightFragShader = `
  uniform sampler2D uTexture;
  uniform float uShift;
  varying vec2 vUv;
  void main() {
    vec4 c = texture2D(uTexture, vUv + vec2(uShift, 0.0));
    float lum = (c.g + c.b) * 0.5;
    gl_FragColor = vec4(lum * 0.28, lum * 0.82, lum, 1.0);
  }
`;

const stereoSliders = [];

export function clearStereoSliders() {
  stereoSliders.length = 0;
}

function sliderIsVisible(obj) {
  let o = obj;
  while (o) {
    if (!o.visible) return false;
    o = o.parent;
  }
  return true;
}

export function pickStereoSlider(raycaster) {
  const hits = raycaster.intersectObjects(
    stereoSliders.filter((s) => sliderIsVisible(s.hit)).map((s) => s.hit),
    false,
  );
  if (!hits.length) return null;
  const slider = stereoSliders.find((s) => s.hit === hits[0].object);
  return slider ? { slider, point: hits[0].point } : null;
}

export function moveStereoSlider(slider, point) {
  const local = slider.hit.worldToLocal(point.clone());
  const value = Math.max(-1, Math.min(1, local.x / slider.half));
  slider.setValue(value);
}

// One framed viewer with prev/next. Slides are either red/cyan anaglyphs
// ({ src }) or left/right stereoviews ({ left, right }). The image title
// sits above the frame, the description sits under it, and the arrows
// sit at the bottom of the wall. Anaglyph shows also get a convergence slider.
// The group starts hidden; the room shows it by name.
export function createStereoShow({
  name,
  slides,
  pos,
  rotY,
  maxWidth,
  maxHeight,
}) {
  const group = new Group();
  group.name = name;
  group.position.copy(pos);
  group.rotation.y = rotY;
  group.visible = false;
  tagRoom(group);

  const backing = new Mesh(
    new PlaneGeometry(maxWidth, maxHeight),
    new MeshBasicMaterial({ color: 0x0c0c10 }),
  );
  backing.position.z = 0.005;
  group.add(backing);

  const border = createBorderFrame(maxWidth, maxHeight, 0.055);
  group.add(border);

  const geom = new PlaneGeometry(1, 1);
  const leftMat = new ShaderMaterial({
    uniforms: { uTexture: { value: null }, uShift: { value: 0 } },
    vertexShader: anaglyphVertexShader,
    fragmentShader: showLeftFragShader,
  });
  const rightMat = new ShaderMaterial({
    uniforms: { uTexture: { value: null }, uShift: { value: 0 } },
    vertexShader: anaglyphVertexShader,
    fragmentShader: showRightFragShader,
  });
  const flatMat = new MeshBasicMaterial({ color: 0x111111 });
  const pairLeftMat = new MeshBasicMaterial({ color: 0x111111 });
  const pairRightMat = new MeshBasicMaterial({ color: 0x111111 });

  const leftMesh = new Mesh(geom, leftMat);
  const rightMesh = new Mesh(geom, rightMat);
  const flatMesh = new Mesh(geom, flatMat);
  leftMesh.layers.set(1);
  rightMesh.layers.set(2);
  flatMesh.layers.set(0);
  leftMesh.position.z = rightMesh.position.z = flatMesh.position.z = 0.02;
  group.add(leftMesh, rightMesh, flatMesh);

  const isAnaglyph = !!slides[0]?.src;

  function fit(image) {
    const aspect = image.height / image.width;
    let w = maxWidth * 0.96;
    let h = w * aspect;
    const limitH = maxHeight * 0.96;
    if (h > limitH) {
      h = limitH;
      w = h / aspect;
    }
    leftMesh.scale.set(w, h, 1);
    rightMesh.scale.set(w, h, 1);
    flatMesh.scale.set(w, h, 1);
  }

  function clampTexture(tex) {
    tex.wrapS = ClampToEdgeWrapping;
    tex.wrapT = ClampToEdgeWrapping;
    tex.colorSpace = SRGBColorSpace;
  }

  function applyTexture(tex) {
    clampTexture(tex);
    if (isAnaglyph) {
      leftMat.uniforms.uTexture.value = tex;
      rightMat.uniforms.uTexture.value = tex;
      leftMat.map = tex;
      rightMat.map = tex;
      flatMat.map = tex;
      flatMat.color.set(0xffffff);
      flatMat.needsUpdate = true;
      leftMesh.material = leftMat;
      rightMesh.material = rightMat;
      flatMesh.material = flatMat;
    }
    if (tex.image) fit(tex.image);
  }

  function applyPair(leftTex, rightTex) {
    clampTexture(leftTex);
    clampTexture(rightTex);
    pairLeftMat.map = leftTex;
    pairRightMat.map = rightTex;
    pairLeftMat.color.set(0xffffff);
    pairRightMat.color.set(0xffffff);
    pairLeftMat.needsUpdate = true;
    pairRightMat.needsUpdate = true;
    flatMat.map = leftTex;
    flatMat.color.set(0xffffff);
    flatMat.needsUpdate = true;
    leftMesh.material = pairLeftMat;
    rightMesh.material = pairRightMat;
    flatMesh.material = flatMat;
    if (leftTex.image) fit(leftTex.image);
  }

  const titleH = 0.38;
  const titleCanvas = document.createElement('canvas');
  titleCanvas.width = 1024;
  titleCanvas.height = 128;
  const titleTex = new CanvasTexture(titleCanvas);
  const titleMesh = new Mesh(
    new PlaneGeometry(Math.min(maxWidth, 3.6), titleH),
    new MeshBasicMaterial({ map: titleTex, transparent: true }),
  );
  titleMesh.position.set(0, maxHeight / 2 + 0.07 + titleH / 2, 0.03);
  group.add(titleMesh);

  function drawTitle(text) {
    const ctx = titleCanvas.getContext('2d');
    ctx.clearRect(0, 0, 1024, 128);
    ctx.fillStyle = '#aabbcc';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    let size = 68;
    ctx.font = `bold ${size}px system-ui, sans-serif`;
    while (size > 34 && ctx.measureText(text || '').width > 980) {
      size -= 4;
      ctx.font = `bold ${size}px system-ui, sans-serif`;
    }
    ctx.fillText(text || '', 512, 64);
    titleTex.needsUpdate = true;
  }

  const descCanvas = document.createElement('canvas');
  descCanvas.width = 2048;
  const descTex = new CanvasTexture(descCanvas);
  const descMesh = new Mesh(
    new PlaneGeometry(maxWidth, 1),
    new MeshBasicMaterial({ map: descTex, transparent: true }),
  );
  descMesh.position.z = 0.03;
  group.add(descMesh);

  const BUTTON_WORLD_Y = 0.42;
  const btnY = BUTTON_WORLD_Y - pos.y;

  let sliderGroup = null;
  let sliderControl = null;
  if (isAnaglyph) {
    const half = 0.9;
    sliderGroup = new Group();
    const track = new Mesh(
      new PlaneGeometry(half * 2, 0.045),
      new MeshBasicMaterial({ color: 0x2a2a2e }),
    );
    const hit = new Mesh(
      new PlaneGeometry(half * 2, 0.42),
      new MeshBasicMaterial({ color: 0x88bbff, transparent: true, opacity: 0.02 }),
    );
    hit.position.z = 0.01;
    const handle = new Mesh(
      new PlaneGeometry(0.07, 0.12),
      new MeshBasicMaterial({ color: 0xf4f7fb }),
    );
    handle.position.z = 0.03;
    sliderGroup.add(track, hit, handle);

    function endLabel(text, x) {
      const tex = makeTextTexture(text, 'transparent', '#c9d4e4', 512, 128, 48);
      const mesh = new Mesh(
        new PlaneGeometry(0.55, 0.14),
        new MeshBasicMaterial({ map: tex, transparent: true }),
      );
      mesh.position.set(x, 0, 0.02);
      sliderGroup.add(mesh);
    }
    endLabel('apart', -(half + 0.28));
    endLabel('together', half + 0.32);

    const MAX_SHIFT = 0.16;
    const slider = {
      hit,
      half,
      setValue(value) {
        handle.position.x = value * half;
        leftMat.uniforms.uShift.value = value * MAX_SHIFT;
        rightMat.uniforms.uShift.value = value * MAX_SHIFT;
      },
    };
    slider.setValue(0);
    stereoSliders.push(slider);
    group.add(sliderGroup);
    sliderControl = slider;
  }

  function drawDescription(slide) {
    const measure = descCanvas.getContext('2d');
    const margin = 8;
    const maxText = descCanvas.width - margin * 2;
    measure.font = '58px Palatino, "Palatino Linotype", Georgia, serif';
    const body = wrapCanvasText(measure, slide.description || '', maxText);
    measure.font = 'italic 42px Palatino, "Palatino Linotype", Georgia, serif';
    const credit = slide.credit ? wrapCanvasText(measure, slide.credit, maxText) : [];
    const bodyStep = 72;
    const creditStep = 54;
    const frameBottom = -maxHeight / 2;
    const descTop = frameBottom - 0.06;
    const floorY = sliderGroup ? btnY + 0.46 : btnY + 0.22;
    const maxH = Math.max(0.32, descTop - floorY);
    const naturalPx = 20 + body.length * bodyStep + (credit.length ? 18 + credit.length * creditStep : 0) + 16;
    const maxPx = Math.max(80, Math.floor(maxH * (descCanvas.width / maxWidth)));
    const pixelH = Math.min(naturalPx, maxPx);
    descCanvas.height = pixelH;
    const ctx = descCanvas.getContext('2d');
    ctx.clearRect(0, 0, descCanvas.width, pixelH);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#f4efe4';
    ctx.font = '58px Palatino, "Palatino Linotype", Georgia, serif';
    let y = 8;
    let bodyLines = body;
    const creditBlock = credit.length ? 18 + credit.length * creditStep : 0;
    while (bodyLines.length && 8 + bodyLines.length * bodyStep + creditBlock > pixelH - 8) {
      bodyLines = bodyLines.slice(0, -1);
    }
    for (const line of bodyLines) {
      ctx.fillText(line, margin, y);
      y += bodyStep;
    }
    if (credit.length && y + 18 + creditStep <= pixelH) {
      y += 14;
      ctx.fillStyle = '#d9cbb6';
      ctx.font = 'italic 42px Palatino, "Palatino Linotype", Georgia, serif';
      for (const line of credit) {
        if (y + creditStep > pixelH) break;
        ctx.fillText(line, margin, y);
        y += creditStep;
      }
    }
    descTex.needsUpdate = true;
    const displayH = maxWidth * (pixelH / descCanvas.width);
    descMesh.scale.y = displayH;
    descMesh.position.y = descTop - displayH / 2;
    if (sliderGroup) {
      sliderGroup.position.set(0, descMesh.position.y - displayH / 2 - 0.28, 0.03);
    }
  }

  let index = 0;
  const loaded = slides.map(() => ({}));
  let updateCounter = () => {};

  function show(i) {
    index = (i + slides.length) % slides.length;
    const pack = loaded[index];
    if (isAnaglyph) {
      if (pack.tex) applyTexture(pack.tex);
    } else if (pack.left && pack.right) {
      applyPair(pack.left, pack.right);
    }
    drawTitle(slides[index].title);
    drawDescription(slides[index]);
    updateCounter();
  }

  const loader = new TextureLoader();
  slides.forEach((slide, i) => {
    if (isAnaglyph) {
      loader.load(slide.src, (tex) => {
        loaded[i].tex = tex;
        if (i === index) show(index);
      });
    } else {
      loader.load(slide.left, (tex) => {
        loaded[i].left = tex;
        if (i === index && loaded[i].right) show(index);
      });
      loader.load(slide.right, (tex) => {
        loaded[i].right = tex;
        if (i === index && loaded[i].left) show(index);
      });
    }
  });

  const btnH = 0.22;
  function makeBtn(label, w) {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 64;
    const x = c.getContext('2d');
    x.fillStyle = '#333';
    x.fillRect(0, 0, 256, 64);
    x.strokeStyle = '#888';
    x.lineWidth = 2;
    x.strokeRect(2, 2, 252, 60);
    x.fillStyle = '#eee';
    x.font = 'bold 32px system-ui, sans-serif';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillText(label, 128, 32);
    const t = new CanvasTexture(c);
    const m = new Mesh(new PlaneGeometry(w, btnH), new MeshBasicMaterial({ map: t }));
    return m;
  }

  const prevBtn = makeBtn('\u25C0 Prev', 0.7);
  const nextBtn = makeBtn('Next \u25B6', 0.7);
  const counterCanvas = document.createElement('canvas');
  counterCanvas.width = 256;
  counterCanvas.height = 64;
  const counterTex = new CanvasTexture(counterCanvas);
  const counterMesh = new Mesh(
    new PlaneGeometry(0.55, btnH),
    new MeshBasicMaterial({ map: counterTex, transparent: true }),
  );
  if (sliderGroup) {
    prevBtn.position.set(-1.9, 0, 0.03);
    nextBtn.position.set(1.9, 0, 0.03);
    counterMesh.position.set(0, -0.22, 0.03);
    sliderGroup.add(prevBtn, nextBtn, counterMesh);
  } else {
    prevBtn.position.set(-0.85, btnY, 0.03);
    nextBtn.position.set(0.85, btnY, 0.03);
    counterMesh.position.set(0, btnY, 0.03);
    group.add(prevBtn, nextBtn, counterMesh);
  }

  updateCounter = () => {
    const x = counterCanvas.getContext('2d');
    x.clearRect(0, 0, 256, 64);
    x.fillStyle = '#ddd';
    x.font = '28px system-ui, sans-serif';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillText(`${index + 1} / ${slides.length}`, 128, 32);
    counterTex.needsUpdate = true;
  };

  function regBtn(mesh, onClick) {
    state.allFrameTargets.push({
      mesh,
      borderMat: { emissiveIntensity: 0 },
      target: null,
      contentPos: null,
      play: onClick,
      stop: () => {},
      isPlaying: () => false,
      keepActiveFrame: true,
      roomId: currentRoomId,
    });
  }
  regBtn(prevBtn, () => {
    if (sliderControl) sliderControl.setValue(0);
    show(index - 1);
  });
  regBtn(nextBtn, () => {
    if (sliderControl) sliderControl.setValue(0);
    show(index + 1);
  });
  updateCounter();
  drawTitle(slides[0].title);
  drawDescription(slides[0]);

  const hitArea = new Mesh(
    new PlaneGeometry(maxWidth, maxHeight),
    new MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }),
  );
  hitArea.position.z = 0.04;
  group.add(hitArea);
  registerFrame(
    hitArea,
    border,
    maxHeight,
    maxWidth,
    pos,
    rotY,
    null,
    null,
    () => false,
    Math.max(1.8, maxWidth * 0.62),
    { keepActiveFrame: true },
  );

  function updateEyes() {
    const pack = loaded[index];
    const ready = isAnaglyph ? !!pack?.tex : !!(pack?.left && pack?.right);
    const inVR = !!(state.renderer && state.renderer.xr && state.renderer.xr.isPresenting);
    flatMesh.visible = ready && !inVR;
    leftMesh.visible = ready && inVR;
    rightMesh.visible = ready && inVR;
  }
  if (!state._anaglyphUpdaters) state._anaglyphUpdaters = [];
  state._anaglyphUpdaters.push(updateEyes);

  state.scene.add(group);
  return group;
}

function wrapCanvasText(ctx, text, maxWidth) {
  const words = String(text).split(/\s+/).filter(Boolean);
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

export function createMusicPlayer({
  playlist,
  modelPath,
  modelPos,
  modelScale = 1.0,
  modelRotY = 0,
  modelRot = null,
  hitBoxSize = new Vector3(1.2, 0.5, 1.2),
  displayPos,
  displayRotY = 0,
  displayScale = 1.0,
  skipBtnPos,
  skipBtnRotY = 0,
  skipBtnScale = 1.0,
  label = 'MUSIC',
}) {
  const rid = currentRoomId;
  const gltfLoader = new GLTFLoader();

  let modelHit = null;
  let modelGlow = null;

  gltfLoader.load(modelPath, (gltf) => {
    if (state.activeRoom !== rid) return;
    withRoomId(rid, () => {
    const model = gltf.scene;
    model.name = 'musicplayer_model:' + label.toLowerCase().replace(/\s+/g, '_');
    model.scale.setScalar(modelScale);
    model.position.copy(modelPos);
    if (modelRot) { model.rotation.set(modelRot.x, modelRot.y, modelRot.z); }
    else { model.rotation.y = modelRotY; }
    tagRoom(model);
    state.scene.add(model);

    modelHit = new Mesh(
      new BoxGeometry(hitBoxSize.x, hitBoxSize.y, hitBoxSize.z),
      new MeshBasicMaterial({ visible: false }),
    );
    modelHit.position.copy(model.position);
    modelHit.position.y += hitBoxSize.y / 2;
    tagRoom(modelHit);
    state.scene.add(modelHit);

    const hoverSpot = new SpotLight(0xeeeeff, 0, 0, Math.PI / 12, 0.7, 0);
    hoverSpot.position.set(model.position.x, model.position.y + 2.5, model.position.z);
    hoverSpot.target = model;
    tagRoom(hoverSpot);
    state.scene.add(hoverSpot);
    state.scene.add(hoverSpot.target);

    modelGlow = { _ei: 0 };
    Object.defineProperty(modelGlow, 'emissiveIntensity', {
      get() { return this._ei; },
      set(v) { this._ei = v; hoverSpot.intensity = v * 30; },
    });
    });
  }, undefined, (err) => console.warn(`Music player GLB load error (${label}):`, err));

  function shuffleArray(arr) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  let shuffled = shuffleArray(playlist);
  let trackIdx = 0;
  const audio = new Audio();
  audio.preload = 'none';
  state.allVideos.push({ vid: audio, playing: false, roomId: rid });

  const artCanvas = document.createElement('canvas');
  artCanvas.width = 512;
  artCanvas.height = 512;
  const artCtx = artCanvas.getContext('2d');
  artCtx.fillStyle = '#222';
  artCtx.fillRect(0, 0, 512, 512);
  const artTex = new CanvasTexture(artCanvas);

  let currentAlbumArt = null;
  let currentArtist = '';

  function filenameToTitle(src) {
    let name = src.split('/').pop().replace(/\.\w+$/, '');
    name = name.replace(/^\d+\s*[-.]?\s*/, '');
    name = name.replace(/^Billy Joel - The Stranger - \d+\.\s*/, '');
    return name;
  }

  function drawNowPlaying(title, albumArtImg) {
    artCtx.fillStyle = '#1a1a2e';
    artCtx.fillRect(0, 0, 512, 512);

    if (albumArtImg) {
      const artSize = 380;
      artCtx.drawImage(albumArtImg, (512 - artSize) / 2, 4, artSize, artSize);

      artCtx.fillStyle = '#ffd700';
      artCtx.font = 'bold 22px serif';
      artCtx.textAlign = 'center';
      artCtx.fillText('\u266A NOW PLAYING \u266A', 256, 408);

      artCtx.fillStyle = '#ffffff';
      artCtx.font = 'bold 20px sans-serif';
      let line = '', y = 435;
      for (const word of title.split(' ')) {
        const test = line + word + ' ';
        if (artCtx.measureText(test).width > 440 && line) {
          artCtx.fillText(line.trim(), 256, y); line = word + ' '; y += 24;
        } else { line = test; }
      }
      artCtx.fillText(line.trim(), 256, y);

      if (currentArtist) {
        artCtx.fillStyle = '#aaaacc';
        artCtx.font = 'italic 18px sans-serif';
        artCtx.fillText(currentArtist, 256, y + 24);
      }
    } else {
      artCtx.fillStyle = '#ffd700';
      artCtx.font = 'bold 36px serif';
      artCtx.textAlign = 'center';
      artCtx.fillText('\u266A NOW PLAYING \u266A', 256, 60);

      artCtx.fillStyle = '#ffffff';
      artCtx.font = '28px sans-serif';
      let line = '', y = 220;
      for (const word of title.split(' ')) {
        const test = line + word + ' ';
        if (artCtx.measureText(test).width > 440 && line) {
          artCtx.fillText(line.trim(), 256, y); line = word + ' '; y += 36;
        } else { line = test; }
      }
      artCtx.fillText(line.trim(), 256, y);

      artCtx.fillStyle = '#ffd700';
      artCtx.font = '120px serif';
      artCtx.fillText('\u266B', 256, 430);
    }
    artTex.needsUpdate = true;
  }

  function drawStopped() {
    artCtx.fillStyle = '#1a1a2e';
    artCtx.fillRect(0, 0, 512, 512);
    artCtx.fillStyle = '#666';
    artCtx.font = 'bold 32px sans-serif';
    artCtx.textAlign = 'center';
    artCtx.fillText(label, 256, 220);
    artCtx.fillText('Click to Play / Stop', 256, 270);
    artCtx.fillText('\u23ED to Skip', 256, 320);
    artTex.needsUpdate = true;
  }

  function extractAlbumArt(url) {
    fetch(url)
      .then((res) => res.arrayBuffer())
      .then((buf) => {
        jsmediatags.read(new Blob([buf]), {
          onSuccess(tag) {
            currentArtist = tag.tags.artist || tag.tags.TPE1?.data || '';
            const picture = tag.tags.picture;
            if (picture) {
              const bytes = new Uint8Array(picture.data);
              const blob = new Blob([bytes], { type: picture.format });
              const artUrl = URL.createObjectURL(blob);
              const img = new Image();
              img.onload = () => {
                currentAlbumArt = img;
                drawNowPlaying(filenameToTitle(shuffled[trackIdx]), img);
                URL.revokeObjectURL(artUrl);
              };
              img.src = artUrl;
            } else {
              currentAlbumArt = null;
              drawNowPlaying(filenameToTitle(shuffled[trackIdx]), null);
            }
          },
          onError() { currentAlbumArt = null; },
        });
      })
      .catch(() => { currentAlbumArt = null; });
  }

  function loadTrack(idx) {
    trackIdx = idx;
    audio.src = shuffled[trackIdx];
    audio.load();
    currentAlbumArt = null;
    currentArtist = '';
  }

  function playTrack() {
    if (!audio.src) loadTrack(trackIdx);
    extractAlbumArt(shuffled[trackIdx]);
    drawNowPlaying(filenameToTitle(shuffled[trackIdx]), currentAlbumArt);
    audio.play().catch((e) => console.warn(`${label} play failed:`, e));
  }

  let stopped = true;

  function nextTrack() {
    if (stopped) return;
    trackIdx++;
    if (trackIdx >= shuffled.length) {
      shuffled = shuffleArray(playlist);
      trackIdx = 0;
    }
    loadTrack(trackIdx);
    playTrack();
  }

  audio.addEventListener('ended', nextTrack);
  audio.addEventListener('error', () => {
    if (stopped) return;
    console.warn(`${label} track error, skipping:`, shuffled[trackIdx]);
    nextTrack();
  });
  const artMesh = new Mesh(
    new PlaneGeometry(0.8, 0.8),
    new MeshBasicMaterial({ map: artTex }),
  );
  artMesh.name = 'musicplayer_display:' + label.toLowerCase().replace(/\s+/g, '_');
  artMesh.position.copy(displayPos);
  artMesh.rotation.y = displayRotY;
  artMesh.scale.setScalar(displayScale);
  artMesh.visible = false;
  tagRoom(artMesh);
  state.scene.add(artMesh);

  const skipCanvas = document.createElement('canvas');
  skipCanvas.width = 128;
  skipCanvas.height = 128;
  const skipCtx = skipCanvas.getContext('2d');
  skipCtx.fillStyle = '#333';
  skipCtx.fillRect(0, 0, 128, 128);
  skipCtx.fillStyle = '#ffd700';
  skipCtx.font = 'bold 60px sans-serif';
  skipCtx.textAlign = 'center';
  skipCtx.textBaseline = 'middle';
  skipCtx.fillText('\u23ED', 64, 64);
  const skipTex = new CanvasTexture(skipCanvas);
  const skipBtn = new Mesh(
    new PlaneGeometry(0.3, 0.3),
    new MeshBasicMaterial({ map: skipTex }),
  );
  skipBtn.name = 'musicplayer_skip:' + label.toLowerCase().replace(/\s+/g, '_');
  skipBtn.position.copy(skipBtnPos);
  skipBtn.rotation.y = skipBtnRotY;
  skipBtn.scale.setScalar(skipBtnScale);
  skipBtn.visible = false;
  tagRoom(skipBtn);
  state.scene.add(skipBtn);

  function startPlaying() {
    stopped = false;
    shuffled = shuffleArray(playlist);
    trackIdx = 0;
    loadTrack(0);
    playTrack();
    artMesh.visible = true;
    skipBtn.visible = true;
  }
  function stopPlaying() {
    stopped = true;
    audio.pause();
    audio.currentTime = 0;
    audio.src = '';
    artMesh.visible = false;
    skipBtn.visible = false;
  }
  const isPlaying = () => !audio.paused && !audio.ended;

  const waitForModel = setInterval(() => {
    if (state.activeRoom !== rid) { clearInterval(waitForModel); return; }
    if (modelHit) {
      clearInterval(waitForModel);
      state.allFrameTargets.push({
        mesh: modelHit,
        borderMat: modelGlow,
        target: null,
        contentPos: null,
        keepActiveFrame: true,
        play: startPlaying,
        stop: stopPlaying,
        isPlaying,
        roomId: rid,
      });
    }
  }, 100);

  const displayFrame = {
    mesh: artMesh,
    borderMat: null,
    target: null,
    contentPos: null,
    keepActiveFrame: true,
    play: startPlaying,
    stop: stopPlaying,
    isPlaying,
    roomId: rid,
  };
  state.allFrameTargets.push(displayFrame);

  state.allFrameTargets.push({
    mesh: skipBtn,
    borderMat: null,
    target: null,
    contentPos: null,
    isSubControl: true,
    play: () => { nextTrack(); state.activeFrame = displayFrame; },
    stop: () => {},
    isPlaying,
    roomId: rid,
  });

  return { startPlaying, stopPlaying, isPlaying, nextTrack };
}
