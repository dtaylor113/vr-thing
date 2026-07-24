import { Vector3, TextureLoader, PlaneGeometry, MeshBasicMaterial, Mesh, SRGBColorSpace } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { state } from '../state.js';
import { createRoom, createDoor, createExitButton, ROOM_W, ROOM_D, ROOM_H } from '../room.js';
import { createVideoScreen, createFramedPhoto } from '../content.js';
import { HIST_X } from './dadsHistory.js';
import { LAURA_X } from './laurasRoom.js';

export function buildMainRoom() {
  const origin = new Vector3(0, 0, 0);

  createRoom(origin, [
    { label: '',                  x: 0,          z: -ROOM_D / 2, w: ROOM_W, ry: 0 },
    { label: 'Our Family',         x: ROOM_W / 2, z: 0,           w: ROOM_D, ry: -Math.PI / 2 },
    { label: '',                  x: 0,          z: ROOM_D / 2,  w: ROOM_W, ry: Math.PI },
    { label: '',                  x: -ROOM_W / 2, z: 0,          w: ROOM_D, ry: Math.PI / 2 },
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

  // Back wall "Kids" (z = -5)
  const kz = -ROOM_D / 2 + 0.04;

  // Top row
  createVideoScreen('/video/Reese_Running.mp4', 0.8,
    new Vector3(-3.5, 2.8, kz), 0);

  createVideoScreen('/video/ReeseDoraBoots.mp4', 1.2,
    new Vector3(-1.5, 3.0, kz), 0);

  createVideoScreen('/video/ReeseSledingSloMo.mp4', 1.45,
    new Vector3(0.50, 3.00, kz), 0);

  createVideoScreen('/video/ReeseSellingCookies.mp4', 0.88,
    new Vector3(3.50, 2.80, kz), 0);

  // Bottom row
  createVideoScreen('/video/SpencerAngel.mp4', 1.2,
    new Vector3(-3.5, 1.2, kz), 0);

  createVideoScreen('/video/Mason_Spencer_In_A_Tree.mp4', 0.8,
    new Vector3(-1.20, 1.30, kz), 0);

  createVideoScreen('/video/Spencer_Mason_Wrestling.mp4', 1.32,
    new Vector3(0.60, 1.30, kz), 0);

  createVideoScreen('/video/Reese_Flying_A_Kite.MP4', 1.45,
    new Vector3(3.20, 1.20, kz), 0);

  // Left wall "Kids" (x = -5, rotY = PI/2)
  const lx = -ROOM_W / 2 + 0.04;

  // Top row
  createVideoScreen('/video/ReeseJumping.mp4', 0.8,
    new Vector3(lx, 2.7, -3), Math.PI / 2);

  createVideoScreen('/video/ReeseSinging.mp4', 0.8,
    new Vector3(-4.96, 2.70, 1.05), Math.PI / 2);

  createVideoScreen('/video/ReeseYoutubeVideo.MP4', 1.45,
    new Vector3(-4.96, 2.75, 2.90), Math.PI / 2);

  // Bottom row
  createVideoScreen('/video/MasonCrash.MP4', 1.2,
    new Vector3(-4.96, 1.00, -1.00), Math.PI / 2);

  createVideoScreen('/video/2010SpencerFootball.mp4', 1.17,
    new Vector3(-4.96, 1.00, 1.00), Math.PI / 2);

  createVideoScreen('/video/MasonCrazyNarration.MP4', 1.2,
    new Vector3(lx, 1.0, 3), Math.PI / 2);

  // Additional left wall
  createVideoScreen('/video/2010MasonFlagFootball.mp4', 1.29,
    new Vector3(-4.96, 2.75, -1.00), Math.PI / 2);

  createVideoScreen('/video/2010MasonSoccer.mp4', 1.29,
    new Vector3(-4.96, 1.05, -3.00), Math.PI / 2);

  // 3D Picture frame + pedestal (Mom/Dad wall)
  const gltfLoader = new GLTFLoader();

  gltfLoader.load('/models/pedestal.glb', (gltf) => {
    const pedestal = gltf.scene;
    pedestal.name = 'pedestal';
    pedestal.scale.setScalar(1.24);
    pedestal.position.set(3.95, 0.57, 0.65);
    pedestal.rotation.y = -2.35;
    state.scene.add(pedestal);
  });

  gltfLoader.load('/models/frame.glb', (gltf) => {
    const frame = gltf.scene;
    frame.name = 'picture_frame';
    frame.scale.setScalar(0.8);
    frame.position.set(4.22, 1.19, 0.36);
    frame.rotation.y = 1.451;
    state.scene.add(frame);
  });

  // Wedding photo on Our Family wall (separate photo + wooden frame, like Dave's room)
  const usTex = new TextureLoader().load('/images/us.gif');
  usTex.colorSpace = SRGBColorSpace;
  const usPhoto = new Mesh(
    new PlaneGeometry(1.4, 1.87),
    new MeshBasicMaterial({ map: usTex }),
  );
  usPhoto.name = 'us_photo';
  usPhoto.position.set(4.96, 2.33, -0.06);
  usPhoto.rotation.y = -Math.PI / 2;
  state.scene.add(usPhoto);

  gltfLoader.load('/models/simple_wooden_picture_frame.glb', (gltf) => {
    const wframe = gltf.scene;
    wframe.name = 'us_wooden_frame';
    wframe.scale.setScalar(0.02);
    wframe.position.set(4.97, 2.33, 0.73);
    wframe.rotation.y = -Math.PI / 2;
    wframe.rotation.z = Math.PI / 2;
    state.scene.add(wframe);
  });

  // Wedding invitation on Our Family wall
  createFramedPhoto('/images/invitation.png', 1.2, 1.2,
    new Vector3(4.96, 2.40, -1.60), -Math.PI / 2);

  // South wall (front, z = +5)
  const sz = ROOM_D / 2 - 0.04;

  // Top row
  createVideoScreen('/video/ReeseLeavingHospital.mp4', 1.2,
    new Vector3(-3.5, 3.0, sz), Math.PI);

  createVideoScreen('/video/MasonsGeckoBirthday.mp4', 1.2,
    new Vector3(-1.15, 3.00, sz), Math.PI);

  createVideoScreen('/video/MasonLamb.mp4', 1.2,
    new Vector3(1.25, 3.00, sz), Math.PI);

  createVideoScreen('/video/OldeHomeDayBattle.mp4', 1.2,
    new Vector3(3.5, 3.0, sz), Math.PI);

  // Bottom row
  createVideoScreen('/video/Reese1stDayHome.mp4', 1.2,
    new Vector3(-3.5, 1.2, sz), Math.PI);

  createVideoScreen('/video/ReeseDance.mp4', 1.2,
    new Vector3(-1.20, 1.20, sz), Math.PI);

  createVideoScreen('/video/SpencerMasonDisneyPool.mp4', 1.2,
    new Vector3(1.30, 1.20, sz), Math.PI);

  createVideoScreen('/video/BabyReese.mp4', 1.2,
    new Vector3(3.5, 1.2, sz), Math.PI);

  // EXIT VR button (South wall, center)
  createExitButton(new Vector3(0, 1.2, ROOM_D / 2 - 0.15), Math.PI);

  // Door to Dave's Room (Our Family wall, left side)
  createDoor(
    "Dave's Room",
    new Vector3(ROOM_W / 2 - 0.05, 1.0, -3),
    -Math.PI / 2,
    new Vector3(HIST_X, 2.2, 0),
  );

  // Door to Laura's Room (Our Family wall, right side)
  createDoor(
    "Laura's Room",
    new Vector3(ROOM_W / 2 - 0.05, 1.0, 3),
    -Math.PI / 2,
    new Vector3(LAURA_X, 2.2, 0),
  );
}
