# VR-Thing

A WebXR virtual reality memory room built with Three.js and served via Vite. Users enter VR on a Meta Quest headset through the browser and explore themed rooms containing family photos, videos, 3D models, and interactive exhibits.

## Tech Stack

- **Three.js** (v0.157) -- 3D rendering, WebXR, hand/controller tracking, TransformControls
- **Vite** (v8) -- dev server and bundler
- **@vitejs/plugin-basic-ssl** -- self-signed HTTPS (required for WebXR)
- **jsmediatags** (v3.9) -- MP3 ID3 tag reading for album art extraction
- **ES modules** -- `"type": "module"` in package.json, all imports are ESM

## Running

```bash
npm install
npm run dev        # starts Vite HTTPS dev server on https://localhost:5173
npm run build      # production build to dist/
npm run preview    # preview production build
```

The `--host` flag is set in the dev script so the Quest headset can reach the server at `https://<PC-LAN-IP>:5173/`. Windows Firewall port 5173 must be open.

**IMPORTANT**: The dev server MUST run on port 5173. It is bookmarked on both desktop and VR headset browsers. Changing the port breaks VR access.

## File Structure

```
vr-thing/
  index.html                 Entry HTML, loads src/main.js, UI overlays, control legends
  vite.config.js             Vite config: basic-ssl, host: true, media watcher ignores
  package.json               Dependencies and scripts
  AGENTS.md                  This file -- project architecture reference
  src/
    main.js        (~140 lines)  Orchestrator: renderer, scene, camera, dolly, render loop
    state.js       (~15 lines)   Shared mutable state object
    room.js        (~167 lines)  createRoom(), createDoor(), createExitButton(), room constants
    content.js     (~854 lines)  All content factories (photos, videos, plaques, slideshows, etc.)
    interaction.js (~335 lines)  Raycasting, click handlers, hover effects, gaze reticle
    locomotion.js  (~170 lines)  WASD/controller movement, hand models, room clamping
    editMode.js    (~286 lines)  Desktop edit mode with TransformControls gizmo
    rooms/
      mainRoom.js    (~143 lines)  Main room: family videos, Our Family wall, doors
      dadsHistory.js (~797 lines)  Dave's Room: childhood photos, stereo art, music, PDF viewer
      laurasRoom.js  (~188 lines)  Laura's Room: tribute wall, cakes slideshow, Bailey award
  originals/                 Unconvertible source files (e.g. SpencerAngel.AVI)
  public/                    All served media (copied to dist/ on build)
    images/                  Photos (~145 files)
      thumbnails/            Static video thumbnail JPGs (auto-matched by filename)
      dad/childhood/         Childhood photos with narration audio references
      dad/Art/               Digital art, stereo pairs, anaglyphs
      dad/portfolio/         PDF-to-JPEG pages (page_01.jpg -- page_26.jpg)
      Laura/childhood/       Laura childhood photos
      Laura/tribute/         Tribute Road Race content (medallion, article, cutout)
      Laura/cakes/           Birthday cake photos (14 images, used in slideshow)
      Laura/bailey/          George Bailey Award content
    video/                   MP4/MOV videos (~32 files, H.264 Quest-compatible)
      Dave/                  Hackathon videos (2022, 2023, 2025)
      Laura/                 Laura tribute award video
    audio/dad/music/         MP3 tracks for stereo music player (~12 songs)
    models/                  GLB/GLTF 3D models (~13 files)
    textures/                Tileable wall/floor textures (~14 files across 7 dirs)
```

**Important**: Browsers cannot play AVI. Raw AVIs go in `originals/`, converted MP4s go directly in `public/video/`. Portrait videos may need rotation correction with ffmpeg's `transpose` filter. All servable media lives in `public/`.

**Vite watcher**: `vite.config.js` ignores large media file extensions (mp4, glb, jpg, mp3, etc.) and the `originals/` directory to prevent dev server crashes on media file changes.

## Architecture

### Module Dependency Graph

```
main.js (entry point, no exports)
  ├── state.js              (shared mutable state)
  ├── locomotion.js         (imports state, editMode)
  ├── interaction.js        (imports state, locomotion, editMode)
  ├── editMode.js           (imports state, TransformControls)
  ├── content.js            (imports state)
  ├── rooms/mainRoom.js     (imports state, room, content, dadsHistory, laurasRoom)
  ├── rooms/dadsHistory.js  (imports room, content, state, jsmediatags)
  └── rooms/laurasRoom.js   (imports room, content, state)
      room.js               (imports state, content for makeTextTexture)
```

### Three Rooms, Horizontal Offsets

All rooms exist in the same Three.js scene at different x offsets. Teleporting between rooms repositions `dolly.position`.

| Room | Offset | Constant | File |
|------|--------|----------|------|
| Main Room | x = 0 | -- | `rooms/mainRoom.js` |
| Dave's Room | x = 20 | `HIST_X` | `rooms/dadsHistory.js` |
| Laura's Room | x = -20 | `LAURA_X` | `rooms/laurasRoom.js` |

### state.js

Thin mutable object holding references that multiple modules need:

- **Scene refs**: `scene`, `dolly`, `camera`, `renderer`, `controls`
- **Registry arrays**: `allFloors[]`, `allVideos[]`, `doorTargets[]`, `allExitBtns[]`, `allFrameTargets[]`
- **Tracking**: `activeFrame` (currently playing frame or null), `roomBounds[]` (registered by `createRoom`), `currentRoomIdx`
- **Stereo/anaglyph**: `_anaglyphUpdaters[]`, `_stereoHit`, `_stereoRingMat`

### main.js (~140 lines)

Entry point and orchestrator. Creates WebGLRenderer, Scene, PerspectiveCamera, dolly Group. Populates `state`, then calls `buildMainRoom()`, `buildDadsHistoryRoom()`, and `buildLaurasRoom()`. Sets up locomotion, interaction, and edit mode. Manages the video loading overlay with progress bar.

**Render loop**:
1. Updates all playing video CanvasTextures (once per frame, before stereo render)
2. Updates anaglyph visibility based on stereo hits
3. If in VR: runs controller locomotion, hover effects
4. If desktop: updates OrbitControls, handles WASD locomotion, clamps camera to room bounds
5. Renders the scene

**Mobile detection**: Detects touch devices; hides info overlay, adjusts controls legend, skips edit mode and VR button setup.

### room.js (~167 lines)

Exports constants `ROOM_W` (10), `ROOM_D` (10), `ROOM_H` (4).

**`createRoom(origin, wallDefs, colors, textures)`** -- Builds floor, ceiling, walls, lighting, and wall title labels at any position. `wallDefs` array: `{ label, x, z, w, ry }` with absolute world coordinates. Optional `colors` for per-room floor/wall/ceiling color theming. Optional `textures` for tileable wall/floor/ceiling textures with repeat settings. Automatically registers AABB in `state.roomBounds`. Returns `{ floor }`.

**`createDoor(label, pos, rotY, teleportTarget)`** -- Door Group (brown panel, dark wood frame, gold handle, text label above, hover spotlight). Auto-registered in `state.doorTargets`.

**`createExitButton(pos, rotY)`** -- Red EXIT VR button, VR-only visibility. Auto-registered in `state.allExitBtns`.

### content.js (~854 lines)

The largest module. All content factory functions that create interactive 3D objects.

**`makeTextTexture(text, bg, fg, w, h, fontSize)`** -- Renders text to a CanvasTexture. Used for wall titles, nameplates, buttons.

**`createBorderFrame(contentW, contentH, borderW)`** -- Group of 4 BoxGeometry bars forming a picture frame. Individual `MeshStandardMaterial` with emissive properties for hover glow.

**`createFramedPhoto(src, photoW, photoH, pos, rotY, opts)`** -- Loads an image, wraps in border frame, adds filename nameplate. Options:
- `audioSrc`: attach narration audio with speaker icon
- `onPlay`/`onStop`: callbacks for click/unclick
- `keepActiveFrame`: prevent `stopActiveFrame()` from hiding parent dynamic wall
- `hideNameplate`: suppress the auto-generated label
- `standoff`: teleport distance from frame
- `transparent`: enable alpha transparency on the material

**`createVideoScreen(src, displayWidth, pos, rotY, opts)`** -- Video player with auto-detected aspect ratio from metadata, manual CanvasTexture updates (prevents VR stereo flicker), and static thumbnail loading via `TextureLoader`. Thumbnail path auto-detected from `/images/thumbnails/{videoName}.jpg`. Clicking teleports and auto-plays. Registered in `state.allVideos`.

**`createMuseumPlaque(paragraphs, displayW, pos, rotY, label, opts)`** -- Newspaper-style text panel on canvas. Options: `masthead` (left/right header text), `byline`, custom `canvasW`/`canvasH`. SpotLight hover glow. Garamond serif body font with word wrapping.

**`createStereoPair(leftSrc, rightSrc, displayWidth, pos, rotY, label)`** -- Separate left/right eye meshes on layers 1/2 for VR stereo viewing. Flat fallback for desktop.

**`createAnaglyphStereo(src, displayWidth, pos, rotY)`** -- Shader-based red/cyan split for VR stereo viewing.

**`createDynamicWall({...})`** -- Reusable pattern for trigger-activated wall sections. Creates an invisible hit box that toggles visibility of named scene objects. Shows/hides a wall title and optional content spotlight. Used for "Work" wall in Dave's Room and Tribute/Cakes walls in Laura's Room. Takes `contentNames[]`, `hideNames[]`, `triggerPos`, `titleText`, etc.

**`createSlideshow(imagePaths, displayWidth, pos, rotY, opts)`** -- Canvas-based image carousel with Prev/Next buttons, 3s/5s auto-advance intervals, and slide counter. All buttons registered as `keepActiveFrame` sub-controls.

**`onVideoLoadProgress(cb)` / `allVideosReady()`** -- Video loading progress tracking for the loading overlay.

**Filename nameplates**: Every frame displays a label derived from the filename -- underscores become spaces, camelCase is split (e.g. `ReeseDoraBoots.mp4` → `"Reese Dora Boots"`), rendered in italic serif font with decorative curly quotes.

### interaction.js (~335 lines)

**`setupInteraction(ctrl0, ctrl1)`** -- Creates teleport marker, wires `onSelect` for VR controllers (gaze-based), `onClick` and `onMouseMove` for desktop.

**Click priority** (same for VR and desktop):
1. `tryExitVR` -- checks `state.allExitBtns`
2. `tryDoorTeleport` -- checks `state.doorTargets` panels; stops active media
3. `tryFrameTeleport` -- checks `state.allFrameTargets`:
   - Sub-controls (`isSubControl`): execute without teleporting
   - `keepActiveFrame` items: teleport without stopping active media
   - Same playing frame → stops playback
   - Different frame → stops current, teleports, starts new playback
4. Floor teleport -- checks `state.allFloors`; teleports to clicked floor spot at eye height (1.6m)

**Single-active-media pattern**: `state.activeFrame` tracks the currently playing frame. Only one video or audio can play at a time.

**`updateHoverEffects(now)`** -- Called each VR frame. Updates gaze reticle, door spotlights, frame border emissive glow, exit button pulse, floor teleport marker.

**Desktop hover** (`onMouseMove`): Raycasts from mouse, applies emissive glow to doors and frame borders, shows floor teleport marker (blue ring), changes cursor to pointer on interactive elements.

### locomotion.js (~170 lines)

**`setupLocomotion()`** -- Creates hand models, controller objects. Returns `{ controller0, controller1 }`.

**`handleDesktopLocomotion(dt)`** -- WASD/arrow keys for forward/back/strafe, Q/E for vertical movement. Disabled while edit mode is active.

**`handleControllerLocomotion(dt)`** -- Left thumbstick forward/back/strafe, right thumbstick up/down vertical movement.

**`clampToRoom(pos)`** -- Finds which room the position is in (using `state.roomBounds`) and clamps x/y/z to stay within walls.

**`detectRoom(pos)`** -- Determines which room index a position belongs to. Updates `state.currentRoomIdx`.

**`createVRLegend()`** -- In-VR floating panel showing "Look to aim, Left Stick: Move, Right Stick: Up/Down, Trigger: Select".

### editMode.js (~286 lines)

Desktop-only content placement tool, toggled with the P key.

**`setupEditMode()`** -- Initializes TransformControls gizmo, pointer/keyboard handlers, HUD elements.

**`isEditMode()`** -- Returns whether edit mode is active.

**Key bindings**:
- `P`: Toggle edit mode
- `G`: Translate mode (move)
- `R`: Rotate mode
- `S`: Scale mode
- `X`/`Y`/`Z`: Lock to axis
- `A`: All axes (uniform)
- `U`: Undo (up to 20 steps)
- `Enter`: Log selected object's position/rotation/scale to console
- `Escape`: Deselect

**Features**:
- Click to select any scene object (room structure like floors/walls/lights excluded)
- Hidden objects (e.g. inactive dynamic wall content) are not selectable
- TransformControls gizmo for translate/rotate/scale with per-axis control
- Green "EDIT MODE" banner and HUD showing selected object name + transform values
- Console logging in copy-paste format for hardcoding positions
- Undo stack for last 20 transforms
- Disables OrbitControls during gizmo drag, disables WASD movement while active

### rooms/mainRoom.js (~143 lines)

Main room at origin (0,0,0). Four walls:

- **Back wall (North, z=-5)**: 8 kid videos in two rows + `ReeseSellingMoreCookies`
- **Left wall (West, x=-5)**: 8 more kid videos in two rows
- **Right wall (East, "Our Family")**: Wedding photo (`us.png`, transparent cutout), `familyAsSimpsons.jpg`, `DaveLauraScoutLeaders.jpg`, `invitation.png`, GLTF picture frame on pedestal, doors to Dave's Room and Laura's Room
- **Front wall (South, z=+5)**: 8 videos in two rows, EXIT VR button

Room has redish-fabric wallpaper texture, plank flooring texture, and tinted ceiling.

### rooms/dadsHistory.js (~797 lines)

Dave's Room at x=20. The most complex room. Features:

- **Childhood wall (North)**: 15 photos in a 5×3 grid, some with `.m4a` audio narration that auto-plays on click. Speaker icon indicates audio.
- **Digital Art wall (South)**: Wall title
- **3D Stereo Art wall (West)**: Stereo pairs (left/right eye separation for VR), anaglyphs (red/cyan), with museum plaque
- **Work wall (East)**: Dynamic wall triggered by clicking the retro PC model. Toggles visibility of:
  - Portfolio PDF viewer (26 JPEG pages with prev/next/rewind/close buttons)
  - Hackathon videos (2022, 2023, 2025)
  - "Work" wall title with spotlight
  - Hides Dave photo and wooden frame when active
- **Stereo music player**: `stereo_system.glb` model that plays shuffled MP3 playlist. Album art extracted via `jsmediatags`. Now-playing display with artist/title on CanvasTexture. Click to toggle, hover spotlight, skip/shuffle buttons.
- **Titans of Tennis**: Cartoon photo that opens a popup video player when clicked
- **3D props**: Dave bust on pedestal, mahogany table, AI_Dave model, retro PC on desk

Room has book-pattern-fabric wallpaper, wood flooring, and tinted ceiling.

### rooms/laurasRoom.js (~188 lines)

Laura's Room at x=-20. Features:

- **Default wall (North, "Childhood")**: Two childhood photos shown when no dynamic wall is active
- **Tribute Road Race dynamic wall (North)**: Triggered by clicking a medallion on a table. Shows:
  - "36th Annual Tribute Road Race" wall title
  - FlashMob video, Laura Tribute Award video
  - Newspaper article plaque (Telegram & Gazette) with masthead and byline
  - Laura cutout image (`LauraTaDa.png`, transparent)
  - Family photo
- **Cakes dynamic wall (North)**: Triggered by clicking a birthday cake model on a table. Shows a slideshow of 14 cake photos with auto-advance and navigation controls.
- **George Bailey Award (West wall)**: `bailey-sign.png` photo that, when clicked, reveals an article plaque and award flowers photo via `onPlay`/`onStop` callbacks.
- Exit button and door back to main room on the front wall.

Room uses same textures as main room (redish-fabric walls, plank flooring).

## Key Patterns

### Video Flicker Prevention
Never use `VideoTexture` directly. The render loop draws video frames to a `<canvas>` once per frame, then marks the `CanvasTexture` as `needsUpdate`. This ensures both VR eyes see the same frame.

### Static Video Thumbnails
Videos display pre-generated static JPEG thumbnails loaded via `TextureLoader`. Thumbnail path is auto-detected from `/images/thumbnails/{videoName}.jpg`. When playback starts, the material swaps to the live CanvasTexture. When playback stops, it swaps back to the thumbnail. Generate thumbnails with: `ffmpeg -ss 2 -i video.mp4 -frames:v 1 -update 1 thumbnail.jpg`

### Multi-Room via Offset
Rooms exist in the same scene at different x offsets (main=0, Dave=20, Laura=-20). Teleporting between rooms sets `dolly.position`. Floor teleport and markers work across rooms via `state.allFloors`.

### Camera Room Clamping
Each room registers an AABB in `state.roomBounds` when created. `state.currentRoomIdx` tracks which room the user is in (updated by `detectRoom()` after door teleports). `clampToRoom()` constrains x/y/z to the current room's bounds. Applied after WASD movement, controller locomotion, OrbitControls orbit/pan, and teleportation.

### Click-to-Play Frames
Clicking any frame teleports the user eye-level in front of it. If the frame has media (video or audio narration), it auto-plays. Clicking a different frame stops the current media and switches. Clicking the same playing frame stops playback. The active frame is tracked via `state.activeFrame`.

### Frame Hover Effects
Frame borders glow blue (`emissiveIntensity`) when hovered by VR gaze or desktop mouse. Doors get a spotlight on hover. Desktop cursor changes to pointer on interactive elements.

### Self-Registering Factories
`createRoom()`, `createDoor()`, `createExitButton()`, `createVideoScreen()`, `createFramedPhoto()`, `createMuseumPlaque()`, and `createSlideshow()` all automatically register their objects into the appropriate `state` arrays. Room/content code never needs to manually manage these arrays.

### Dynamic Wall Pattern
`createDynamicWall()` is the reusable pattern for trigger-activated wall sections. A 3D object (medallion, cake model, retro PC) is clicked to toggle visibility of named scene objects. The dynamic wall manages its own title, content spotlight, and show/hide logic. Multiple dynamic walls can share the same physical wall space (e.g. Tribute and Cakes on Laura's North wall) -- activating one hides the other.

### Gaze-Based VR Interaction
VR uses gaze-based pointing (raycast from the camera/headset direction) instead of controller rays. The user looks at objects to highlight them and presses the trigger to select. A small reticle dot indicates the gaze point. Controller ray lines and `shortenRays` were removed for simplicity and performance.

### Edit Mode Workflow
Press P to enter edit mode. Click objects to select, use G/R/S for translate/rotate/scale, lock axes with X/Y/Z. Press Enter to log the object's position/rotation/scale to the console in copy-paste format. These values are then hardcoded into room files for permanent placement.

## Adding New Content

1. Place media in `public/` (images in `public/images/`, video in `public/video/`, audio in `public/audio/`). Convert AVI to MP4 first.
2. For videos, generate a static thumbnail: `ffmpeg -ss 2 -i public/video/Name.mp4 -frames:v 1 -update 1 public/images/thumbnails/Name.jpg`
3. In the room file (e.g. `rooms/mainRoom.js`), call `createFramedPhoto()` or `createVideoScreen()`
4. For narration audio, add `audioSrc: '/audio/dad/filename.m4a'` to the options -- the speaker icon appears automatically
5. Filenames are auto-formatted into nameplates: underscores → spaces, camelCase → split words
6. Wall rotations: Back=0, Right=-PI/2, Front=PI, Left=PI/2
7. Use edit mode (P) to position, then Enter to log coordinates, then hardcode into the room file

## Adding a New Room

1. Create `src/rooms/newRoom.js`
2. Export an offset constant (e.g. `export const NEW_X = 40`)
3. Call `createRoom()` with the offset origin, wall definitions, and optional room-specific colors/textures
4. Call `createExitButton()` and `createDoor()` for navigation
5. Import and call `buildNewRoom()` from `src/main.js`
6. Add a door in an existing room pointing to `new Vector3(NEW_X, 2.2, 0)`

## Quest / VR Notes

- Quest 2 browser requires HTTPS for WebXR (hence the basic-ssl plugin)
- Videos must be H.264 MP4 for Quest browser compatibility; `.MOV` with H.264 also works
- Performance is constrained on Quest standalone -- minimize dynamic lights, avoid shadows, use `MeshBasicMaterial` where lighting isn't needed
- Spotlights are only enabled on hover (not permanently on) to reduce GPU load
- Left controller: thumbstick for forward/back/strafe movement
- Right controller: thumbstick up/down for vertical movement, trigger for select
- Gaze-based interaction replaces controller ray pointing
- Videos use `preload="metadata"` initially (to avoid network congestion), switching to `preload="auto"` only when actively playing
- The loading overlay with progress bar ensures all video metadata is loaded before entering VR

## Desktop / Mobile Notes

- Desktop: OrbitControls for camera orbit/pan/zoom, WASD/Q/E for movement, mouse click for interaction
- `index.html` includes a controls legend (bottom-left) showing keyboard/mouse bindings; auto-hidden in VR
- Mobile: Touch-specific controls legend (pinch/spread/tap), VR button and edit mode hidden, info overlay hidden
- Desktop floor teleport: hovering the mouse over the floor shows a blue ring marker; clicking teleports to eye height
