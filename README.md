# Strike X105

[Open the interactive Three.js portrait](https://rahul-gembali.github.io/strike-x105/)

Move the cursor or drag one finger. The red optical cores lead the motion, then the helmet, chest, arms and equipment catch up at different rates. The hips shift, the thighs pivot about the knees and the feet stay planted. At the edge of the screen the chest turns about 26 degrees and banks about 9 degrees, with opposite shoulder lifts and delayed arm movement.

| Control | Action |
| --- | --- |
| Full body, Torso, Head or 1–3 | Select a camera view |
| Wheel, pinch, slider or + and − | Adjust zoom |
| Arrow keys | Aim |
| Tracking or T | Toggle movement |
| F | Toggle fullscreen when supported |
| Home or 0 | Reset framing and aim |

## How it works

The model is a front-view reconstruction using the supplied artwork as a texture atlas. The side walls, bevels, cross sections, joint cylinders and pivots are modeled in code. The silhouette and camera range are designed around that single view. Hidden surfaces are approximations. This is an interactive portrait with a limited range of motion.

- **armor.js** builds the articulated mesh and the eye and armor shaders. Front elevation coordinates correspond to pixels on the 1151 × 2048 atlas.
- **viewer.js** owns the camera, pointer input, touch gestures, animation and resize handling.
- **three.js** is a local bundle of Three.js r180. The page also bundles Anton and IBM Plex Mono with their license notices.

Serve this folder over HTTP, for example with `python -m http.server 8000`, and open [localhost](http://localhost:8000). GitHub Pages serves the repository root on main. No API keys, backend or external runtime downloads are needed.

The default renderer uses WebGL 2. When it is unavailable, software.js projects and depth-tests the same Three.js triangles on the CPU with simplified lighting. The supplied reference is shown only if initialization fails. Reduced motion disables idle movement and camera easing.

Unofficial fan project. Gundam and its associated designs belong to their respective rights holders.
