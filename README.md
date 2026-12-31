# Strike X105

[Open the interactive Three.js portrait](https://rahul-gembali.github.io/strike-x105/)

Move the cursor or drag one finger to aim. The eyes respond first. A critically damped neck follows the gaze independently, with about 31° of yaw each way relative to the chest. The collar extends when looking down, and paired tie rods follow the helmet. The slower torso and hip response carries the movement into the stance. The pelvis shifts toward the target. Knees and thighs turn independently as weight transfers through the ankles. Diagonal upward input lifts the unloaded heel, with a small recovery step toward the target and ground clearance calculated from the modeled boot sole. At full side angles the weight shift continues along the depth axis. The rifle turns around the grip in the fist. The shield swings on a forearm bearing. The elbows open as the robot crouches to leave room for the knees. In full view the camera follows the equipment when it approaches the edge of the frame.

| Control | Action |
| --- | --- |
| Left, Front, Right, Back or Q, W, E, B | Face a side, the front or the rear |
| Tilt on touchscreens | Hold the phone comfortably and tap Tilt. Allow motion if prompted. Tilt to aim, or tap Tilt again to restore pointer and touch aiming. |
| Target beside Tilt | Use the current angle as the new center |
| Rotation slider | Inspect any angle from −180° to +180° |
| Cube icon or C | Toggle unpainted geometry inspection |
| Shield icon or G | Hide or show the rifle and shield together |
| Full body, Torso, Head or 1–3 | Select a camera view |
| Wheel, pinch, slider or + and − | Adjust zoom |
| Arrow keys | Aim when tilt is off |
| Tracking or T | Toggle movement |
| F | Toggle fullscreen when supported |
| Home or 0 | Reset to the front, full body and centered aim |

Phone tilt is opt-in for each session. While enabled, aiming uses motion sensors exclusively. Pointer movement, drags, taps and arrow keys cannot override the tilt pose. Pinch zoom, rotation and view buttons remain available. It uses local orientation readings or the gravity vector from motion events. Tilt the phone down to look down and up to look up. Tilt about 20–23° for full movement. A small dead zone filters hand tremor. Screen rotation and returning to the page reset the center. Pausing tracking switches tilt off. Touch remains available if the browser blocks sensor access.

## How it works

The current model is built entirely from articulated geometry in Three.js. The reference photograph guides proportions and paint colors. No photograph, profile image, or external model is loaded at runtime. The side and rear mechanisms are an interpretation of the front reference. The robot is a visual model, so its joints do not simulate mechanical stops or armor collisions.

- **foundry.js** generates machined polygon profiles, variable-section casings, shafts, face borders and paint finishes. It batches static pieces into one triangle mesh per moving group.
- **armor.js** assembles the skeleton, moving optics, helmet, torso, backpack, waist and hip guards.
- **limbs.js** models the shoulders, arm mechanisms, finger segments, leg and foot assemblies.
- **equipment.js** builds the shield from folded armor panels, a faceted crest and internal braces. It models the rifle housing, grip, sight and barrel and forms the identification markings from strokes.
- **occlusion.js** creates sixteen depth maps in the neutral pose for local shading. Moving parts keep this shading as they articulate. This approximates ambient occlusion and does not simulate light transport between moving parts.
- **viewer.js** handles aim, turntable, framing, boot contact, tracking and gestures. Its perspective projection is applied in the vertex shader and mirrored in the canvas renderer.
- **three.js** is a local bundle of Three.js r180. The page also bundles Anton and IBM Plex Mono with their license notices.

The archived profile tools and reference images remain in the repository for comparison with previous versions.

Serve this folder over HTTP, for example with `python -m http.server 8000`, and open [localhost](http://localhost:8000). GitHub Pages serves the repository root on main. No API keys, backend or external runtime downloads are needed.

The WebGL 2 renderer uses a depth prepass, dynamic key shadows, GGX highlights, satin enamel on colored and white armor, selective brushed metal on mechanical fittings and gold trim, directional studio reflections, and subtle enamel wear. It reduces filter samples during motion if rendering slows. When it is unavailable, software.js projects and depth-tests the same Three.js triangles on the CPU with interpolated metallic studio lighting and simplified shading. Reduced motion disables idle movement and camera easing.

Unofficial fan project. Gundam and its associated designs belong to their respective rights holders.
