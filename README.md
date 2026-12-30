# Strike X105

[Open the interactive Three.js portrait](https://rahul-gembali.github.io/strike-x105/)

Move the cursor or drag one finger to aim. The eyes respond first. The helmet, chest, shoulders, hips and legs follow a shared motion curve so that turns and reversals stay synchronized. The pelvis shifts toward the target. Knees and thighs turn independently as weight transfers through the ankles. Diagonal upward input lifts the unloaded heel, with a small recovery step toward the target and ground clearance calculated from the modeled boot sole. At full side angles the weight shift continues along the depth axis. The rifle and shield have a small amount of follow-through.

| Control | Action |
| --- | --- |
| Left, Front, Right or Q, W, E | Face left, forward or right |
| Rotation slider | Inspect any angle from −90° to +90° |
| Shield icon or G | Hide or show the rifle and shield together |
| Full body, Torso, Head or 1–3 | Select a camera view |
| Wheel, pinch, slider or + and − | Adjust zoom |
| Arrow keys | Aim |
| Tracking or T | Toggle movement |
| F | Toggle fullscreen when supported |
| Home or 0 | Reset to the front, full body and centered aim |

## How it works

The supplied front image and two AI-generated profiles guide a jointed Three.js reconstruction. The two profiles are estimates of hidden detail. Each major armor assembly is a single closed contoured shell. The front and profile textures blend across shared surfaces throughout the 180° viewing arc. The helmet’s emissive eye tracking is evaluated on the shell itself. Individually traced cross sections shape the hip skirt, thigh, knee crest, calf, ankle cuff and boot. The visor and chest vents use matched landmarks to reduce doubled markings as the viewing angle changes. The unseen details are approximate and some texture transitions may still be visible at oblique angles. There is no rear view.

- **armor.js** builds the articulated mesh and the eye and armor shaders. Front elevation coordinates correspond to pixels on the 1151 × 2048 atlas.
- **continuous.js** builds the closed lofted armor shells, integrated front/side UVs, and separate mechanical joints and equipment. The generated profiles occupy the second section of the texture atlas.
- **viewer.js** owns the camera, pointer input, touch gestures, animation and resize handling.
- **three.js** is a local bundle of Three.js r180. The page also bundles Anton and IBM Plex Mono with their license notices.

Serve this folder over HTTP, for example with `python -m http.server 8000`, and open [localhost](http://localhost:8000). GitHub Pages serves the repository root on main. No API keys, backend or external runtime downloads are needed.

The default renderer uses WebGL 2. When it is unavailable, software.js projects and depth-tests the same Three.js triangles on the CPU with simplified lighting. The supplied reference is shown only if initialization fails. Reduced motion disables idle movement and camera easing.

Unofficial fan project. Gundam and its associated designs belong to their respective rights holders.
