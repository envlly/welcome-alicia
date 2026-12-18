import { startCamera, stopCamera, createFaceDetector, watchPresence } from './camera.js';
import { AsciiRenderer } from './ascii.js';
import { createScene } from './scene3d.js';
import { fetchAllRepos, renderProjects, renderSkills } from './github.js';

// ✧ Textes modifiables : n'ajoute que ce que tu veux partager.
const CONFIG = {
  user: 'envlly',
  profileUrl: 'https://github.com/envlly',
  about: [
    'Écris ici ta présentation : modifie CONFIG.about dans js/main.js.',
    'Ajoute ton parcours, tes centres d’intérêt ou tes outils favoris, uniquement ce que tu souhaites montrer.',
  ],
  contact: {
    note: 'Pour l’instant, le plus simple pour me joindre est GitHub. Tu peux ajouter ton e-mail dans CONFIG.contact.email.',
    email: '',
  },
  featured: {
    'lilies-flowers-project-ascii-art': 'https://envlly.github.io/lilies-flowers-project-ascii-art/',
    'projet-parcoursup': 'https://envlly.github.io/projet-parcoursup/',
  },
};

const $ = (id) => document.getElementById(id);
const on = (id, type, fn) => $(id)?.addEventListener(type, fn);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- Scène 3D (fond partagé intro + portfolio) ---------- */
const scene = createScene($('bg3d'), { reducedMotion: reduced });
document.body.classList.toggle('no-webgl', !scene);

/* ---------- Halo qui suit le curseur ---------- */
const halo = $('halo');
window.addEventListener('pointermove', (e) => {
  if (!halo) return;
  halo.style.opacity = '1';
  halo.style.transform = `translate3d(${e.clientX}px,${e.clientY}px,0)`;
}, { passive: true });
document.addEventListener('pointerdown', (e) => {
  if (e.target instanceof Element && e.target.closest('button, a.btn')) halo?.classList.add('is-dimmed');
});
const restoreHalo = () => halo?.classList.remove('is-dimmed');
window.addEventListener('pointerup', restoreHalo);
window.addEventListener('pointercancel', restoreHalo);
window.addEventListener('blur', restoreHalo);

/* ---------- Apparition au scroll + parallaxe ---------- */
const revealObserver = new IntersectionObserver((entries) => {
  for (const entry of entries) {
    if (!entry.isIntersecting) continue;
    entry.target.classList.add('in');
    revealObserver.unobserve(entry.target);
  }
}, { threshold: 0.12 });
const observeReveals = () => document.querySelectorAll('.reveal:not(.in)').forEach((n) => revealObserver.observe(n));

if (!reduced) {
  let ticking = false;
  window.addEventListener('scroll', () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      document.documentElement.style.setProperty('--sy', window.scrollY);
      ticking = false;
    });
  }, { passive: true });
}

/* ---------- Intro : caméra → présence → ASCII → continuer ---------- */
let ascii = null;
let stopWatch = null;
let detector = null;
let verified = false; // vrai seulement après une détection de visage

function setStatus(text, state) {
  $('status').textContent = text;
  $('dot').dataset.state = state;
}

function showContinue() {
  if (verified) $('enterBtn').hidden = false;
}

function haltCamera() {
  stopWatch?.();
  stopWatch = null;
  ascii?.stop();
  ascii = null;
  stopCamera($('cam'));
  verified = false;
  $('enterBtn').hidden = true;
  $('ascii').hidden = true;
  $('presence').hidden = true;
  $('greeting').hidden = false;
  document.body.classList.remove('ascii-on');
}

async function onCameraClick() {
  $('camBtn').disabled = true;
  setStatus('Demande d’autorisation…', 'wait');
  try {
    await startCamera($('cam'));
  } catch (err) {
    const denied = err?.name === 'NotAllowedError';
    setStatus(denied
      ? 'Autorisation refusée : la caméra est nécessaire pour entrer. Autorise-la dans les réglages du navigateur, puis réessaie.'
      : 'Caméra indisponible : utilise un navigateur récent, en HTTPS ou sur localhost, avec une caméra branchée.', 'error');
    $('camBtn').textContent = 'Réessayer';
    $('camBtn').disabled = false;
    return;
  }
  $('camBtn').hidden = true;
  $('camBtn').disabled = false;
  $('stopBtn').hidden = false;
  setStatus('Caméra activée : recherche d’une présence…', 'on');
  try {
    detector = detector ?? (await createFaceDetector());
  } catch (err) {
    console.warn('Détecteur indisponible', err);
    detector = null;
    haltCamera();
    $('stopBtn').hidden = true;
    $('camBtn').hidden = false;
    $('camBtn').textContent = 'Réessayer';
    setStatus('Le modèle de détection n’a pas pu se charger : vérifie ta connexion, puis réessaie.', 'error');
    return;
  }
  stopWatch = watchPresence($('cam'), detector, onPresence);
}

function onPresence() {
  stopWatch = null;
  verified = true;
  setStatus('Présence détectée ✧', 'ok');
  $('greeting').hidden = true;
  $('presence').hidden = false;
  $('ascii').hidden = false;
  document.body.classList.add('ascii-on');
  ascii = new AsciiRenderer($('cam'), $('ascii'));
  ascii.onRevealed = showContinue;
  ascii.start();
}

function onStopClick() {
  haltCamera();
  $('stopBtn').hidden = true;
  $('camBtn').hidden = false;
  setStatus('Caméra arrêtée', 'wait');
}

function enterSite() {
  if (!verified) return;
  haltCamera();
  document.body.classList.remove('ascii-on');
  $('intro').classList.add('leaving');
  $('site').hidden = false;
  document.body.classList.add('in-site');
  requestAnimationFrame(() => {
    $('site').classList.add('visible');
    observeReveals();
  });
  setTimeout(() => { $('intro').hidden = true; }, 1100);
}

function sparkle(button) {
  if (reduced) return;
  for (let i = 0; i < 8; i++) {
    const spark = document.createElement('i');
    spark.className = 'spark';
    const angle = Math.random() * Math.PI * 2;
    const dist = 40 + Math.random() * 40;
    spark.style.setProperty('--dx', `${Math.cos(angle) * dist}px`);
    spark.style.setProperty('--dy', `${Math.sin(angle) * dist}px`);
    button.append(spark);
    spark.addEventListener('animationend', () => spark.remove(), { once: true });
  }
}

on('camBtn', 'click', onCameraClick);
on('stopBtn', 'click', onStopClick);
on('enterBtn', 'click', enterSite);
on('enterBtn', 'pointerenter', () => sparkle($('enterBtn')));
window.addEventListener('pagehide', haltCamera);

/* ---------- Contenu configurable ---------- */
$('aboutBody').replaceChildren(...CONFIG.about.map((text) => {
  const p = document.createElement('p');
  p.textContent = text;
  return p;
}));
$('contactNote').textContent = CONFIG.contact.note;
const email = CONFIG.contact.email.trim();
if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  const a = document.createElement('a');
  a.className = 'btn ghost';
  a.href = `mailto:${email}`;
  a.textContent = email;
  $('contactLinks').append(a);
}
on('copyBtn', 'click', async () => {
  try {
    await navigator.clipboard.writeText(CONFIG.profileUrl);
    $('copyMsg').textContent = 'Lien copié ✧';
  } catch {
    $('copyMsg').textContent = `Copie impossible, voici le lien : ${CONFIG.profileUrl}`;
  }
});

/* ---------- Projets GitHub ---------- */
let repos = [];
let filter = 'ALL';

function drawProjects() {
  const shown = renderProjects($('projGrid'), repos, { filter, sort: $('sortSel').value, featured: CONFIG.featured });
  $('projStatus').textContent = repos.length && !shown ? 'Aucun projet ne correspond à ce filtre.' : '';
  observeReveals();
}

async function loadProjects() {
  $('projStatus').textContent = 'Chargement des projets…';
  try {
    repos = await fetchAllRepos(CONFIG.user);
    if (!repos.length) $('projStatus').textContent = 'Aucun projet public trouvé.';
    else drawProjects();
    renderSkills($('skillGrid'), repos);
    observeReveals();
  } catch (err) {
    $('projStatus').textContent = `Impossible de charger les projets : ${err.message}. Recharge la page pour réessayer.`;
    $('skillGrid').textContent = 'Compétences indisponibles : l’API GitHub ne répond pas.';
  }
}

document.querySelectorAll('[data-filter]').forEach((button) => {
  button.addEventListener('click', () => {
    filter = button.dataset.filter;
    document.querySelectorAll('[data-filter]').forEach((b) => b.setAttribute('aria-pressed', String(b === button)));
    drawProjects();
  });
});
on('sortSel', 'change', drawProjects);
$('projGrid').addEventListener('pointermove', (e) => {
  const card = e.target.closest?.('.card');
  if (!card) return;
  const rect = card.getBoundingClientRect();
  card.style.setProperty('--mx', `${e.clientX - rect.left}px`);
  card.style.setProperty('--my', `${e.clientY - rect.top}px`);
});

loadProjects();
