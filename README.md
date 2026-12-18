# Alicia — Welcome

An interactive welcome page with an animated image background and a camera-based introduction.

## Run locally in VS Code
ES modules require an HTTP server; do not open `index.html` directly from disk.
1. Install the **Live Server** extension.
2. Right-click `index.html` and select **Open with Live Server**.
3. Camera access works on `localhost` and over HTTPS, including GitHub Pages.

## Publish with GitHub Pages
In the repository settings, select **Settings → Pages → Deploy from a branch → main / (root)**. The site uses relative paths.

## Privacy
The camera starts only after a click and is used only to detect a face in the browser. No images are sent or stored, and the microphone stays off.

## CDN dependencies
MediaPipe Tasks Vision 0.10.14 and the BlazeFace model are loaded from jsDelivr and Google Storage.
