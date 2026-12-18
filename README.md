# envlly — Creative Digital Universe

Portfolio 3D (Three.js) : intro caméra → portrait ASCII → portfolio, projets GitHub chargés automatiquement.

## Lancer dans VS Code
Les modules ES6 exigent un serveur HTTP (pas de double-clic sur `index.html`).
1. Installe l’extension **Live Server**.
2. Clic droit sur `index.html` → **Open with Live Server**.
3. La caméra fonctionne sur `localhost` et en HTTPS (donc sur GitHub Pages).

## Publier sur GitHub Pages
1. Place le contenu de ce dossier à la racine d’un dépôt (ex. `envlly.github.io` ou `portfolio`).
2. `git add . && git commit -m "Portfolio" && git push`
3. Sur GitHub : **Settings → Pages → Deploy from a branch → main / (root)**.
4. Le site apparaît à `https://envlly.github.io/` (ou `/portfolio/`). Tous les chemins sont relatifs.

## Personnaliser
`js/main.js` → `CONFIG` : textes About, note et e-mail de contact (vide par défaut), projets mis en avant.

## Confidentialité
La caméra est obligatoire pour entrer : elle ne démarre qu’après clic, vidéo seule (pas de micro), et le bouton CONTINUER n’apparaît qu’après détection d’un visage. Détection de présence locale (MediaPipe), aucune image envoyée ni enregistrée, pistes coupées en quittant l’intro.

## Dépendances (CDN)
Three.js 0.160.0 et MediaPipe Tasks Vision 0.10.14 (jsDelivr), modèle BlazeFace (Google Storage).
