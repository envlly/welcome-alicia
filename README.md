# envlly — Creative Digital Universe

Page d’accueil interactive avec un fond 3D, une introduction caméra et un seul écran de bienvenue.

## Lancer dans VS Code
Les modules ES6 exigent un serveur HTTP (pas de double-clic sur `index.html`).
1. Installe l’extension **Live Server**.
2. Clic droit sur `index.html` → **Open with Live Server**.
3. La caméra fonctionne sur `localhost` et en HTTPS (donc sur GitHub Pages).

## Publier sur GitHub Pages
Dans les paramètres GitHub du dépôt, sélectionne **Settings → Pages → Deploy from a branch → main / (root)**. Le site utilise des chemins relatifs.

## Confidentialité
La caméra ne démarre qu’après un clic. Elle sert uniquement à détecter une présence dans le navigateur : aucune image n’est envoyée ni enregistrée, et le micro reste coupé.

## Dépendances (CDN)
Three.js 0.160.0 et MediaPipe Tasks Vision 0.10.14 (jsDelivr), modèle BlazeFace (Google Storage).
