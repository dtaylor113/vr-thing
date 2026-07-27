export let currentRoomId = null;
export function setCurrentRoomId(id) { currentRoomId = id; }

export const state = {
  scene: null,
  dolly: null,
  camera: null,
  renderer: null,
  controls: null,

  allFloors: [],
  allVideos: [],
  doorTargets: [],
  allExitBtns: [],
  allFrameTargets: [],
  activeFrame: null,

  roomBounds: [],
  currentRoomIdx: 0,

  rooms: {},
  activeRoom: null,
};
