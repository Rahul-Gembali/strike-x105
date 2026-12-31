# Rahul Gembali

Personal portfolio with a real-time Three.js portrait adapted from Rahul's [Mecha Lab](https://github.com/Rahul-Gembali/strike-x105) viewer. All required assets and modules are local. No build, API keys, database or package installation is required.

## Run

From this directory, run `python -m http.server 8000` and open http://localhost:8000. ES modules require HTTP. Use HTTPS on a phone for motion sensors. Tap Tilt while holding the phone comfortably. Use the target to recenter. The full viewer opens separately from Explore 3D.

## GitHub Pages

Upload the contents of this directory to the root of a repository. In Settings → Pages select Deploy from a branch, main, /(root). The site uses relative paths and works under a project subdirectory. Public deployment reveals the email address and links in the footer.

## Editing

- Edit the introduction, timeline, contact information and education in index.html. The estimated graduation year is 2030.
- app.js contains the selected work, case studies, archive and milestones. Preview media in assets/ comes from the owner's existing projects. Live projects only launch after a click.
- Milestones display expandable summaries. To publish a certificate, remove sensitive identifiers, save an image in assets/ and add an image field such as `image:'assets/ignite.webp'` to the corresponding milestone in app.js. This enables the zoomable certificate viewer. The original files are not bundled.
- The mecha/ directory contains the original geometry, shader, tilt and renderer modules. portrait.js adapts the camera and moves one canvas between the hero and milestone section. The scene pauses outside the viewport or under a dialog. Local WebP portraits cover initial loading and rendering failures.
- Space Grotesk, IBM Plex Mono and Three.js license files are included. The robot is an unofficial fan interpretation of the Strike Gundam. The character and associated designs belong to their respective rights holders.
