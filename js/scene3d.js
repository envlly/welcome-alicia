import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

const rnd = (a, b) => a + Math.random() * (b - a);

function canvasTex(w, h, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const blob = (g, x, y, r, rgb, a) => {
  const gr = g.createRadialGradient(x, y, 2, x, y, r);
  gr.addColorStop(0, `rgba(${rgb},${a})`);
  gr.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = gr;
  g.fillRect(x - r, y - r, r * 2, r * 2);
};

/** Reflets ciel bleu + prairie pour le chrome et le verre. */
function skyEnvironment(renderer) {
  const env = new THREE.Scene();
  const geo = new THREE.SphereGeometry(50, 32, 16);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const top = new THREE.Color(0x1f7bff);
  const horizon = new THREE.Color(0xeaf9ff);
  const grass = new THREE.Color(0x55c02e);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const h = pos.getY(i) / 50;
    if (h > 0) c.copy(horizon).lerp(top, h ** 0.6);
    else c.copy(horizon).lerp(grass, Math.min(1, -h * 3));
    c.toArray(colors, i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  env.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  const sun = new THREE.Mesh(new THREE.SphereGeometry(7, 16, 8), new THREE.MeshBasicMaterial());
  sun.material.color.setScalar(8);
  sun.position.set(25, 30, 20);
  env.add(sun);
  return new THREE.PMREMGenerator(renderer).fromScene(env, 0.02).texture;
}

/** Étoile chromée à longues pointes courbes (comme la référence). */
function spikyStarGeometry() {
  let geo = new THREE.SphereGeometry(1, 128, 96);
  geo.deleteAttribute('uv');
  geo.deleteAttribute('normal');
  geo = mergeVertices(geo);
  const dirs = [[0, 1, 0.15], [1, 0.25, 0], [-0.9, 0.35, 0.5], [0.3, -0.8, 0.6], [-0.4, -0.6, -0.7], [0.6, 0.3, -0.85], [0.1, 0.2, 1], [-0.2, 0.9, -0.5]].map((d) => new THREE.Vector3(...d).normalize());
  const lens = [2.2, 1.8, 1.9, 1.6, 1.7, 1.5, 1.9, 1.4];
  const p = geo.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize();
    let r = 0.32;
    dirs.forEach((d, k) => { r += lens[k] * Math.max(0, v.dot(d)) ** 40; });
    v.multiplyScalar(r);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}

function makeFish() {
  const mat = new THREE.MeshStandardMaterial({ color: 0xff8a1f, roughness: 0.35 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8).scale(1, 0.55, 0.4), mat);
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.5, 0.9, 6).rotateZ(-Math.PI / 2).translate(-1.3, 0, 0), mat);
  const fish = new THREE.Group();
  fish.add(body, tail);
  return fish;
}

/** Crée la scène 3D. Retourne null si WebGL est indisponible (le fond CSS prend le relais). */
export function createScene(canvas, { reducedMotion = false } = {}) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  } catch (err) {
    console.warn('WebGL indisponible', err);
    return null;
  }
  const coarse = matchMedia('(pointer: coarse)').matches;
  const small = coarse || innerWidth < 760;
  renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 1.25 : 1.75));

  const scene = new THREE.Scene();
  scene.environment = skyEnvironment(renderer);
  scene.background = canvasTex(4, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    [[0, '#0a4fd0'], [0.5, '#2f8df0'], [0.8, '#a9dcff'], [1, '#e8f8ff']].forEach(([s, col]) => gr.addColorStop(s, col));
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
  });
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 100);
  camera.position.set(0, 0, 9);

  scene.add(new THREE.HemisphereLight(0xcfeeff, 0x6fd23c, 1));
  const sunLight = new THREE.DirectionalLight(0xfff3d0, 2.2);
  sunLight.position.set(6, 8, 6);
  const cursorLight = new THREE.PointLight(0xffffff, 70, 30); // suit la souris
  scene.add(sunLight, cursorLight);

  // Collines style Bliss (dégradé d'herbe)
  const hill = (r, sx, sy, sz, x, y, z, top, base) => {
    const geo = new THREE.SphereGeometry(r, 64, 32);
    const p = geo.attributes.position;
    const cols = new Float32Array(p.count * 3);
    const a = new THREE.Color(top);
    const b = new THREE.Color(base);
    const c = new THREE.Color();
    for (let i = 0; i < p.count; i++) c.copy(b).lerp(a, Math.min(1, Math.max(0, p.getY(i) / r))).toArray(cols, i * 3);
    geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 }));
    mesh.scale.set(sx, sy, sz);
    mesh.position.set(x, y, z);
    scene.add(mesh);
  };
  hill(14, 1.7, 0.33, 0.55, -3, -5.6, -7, 0x7be02a, 0x2b8f12);
  hill(12, 1.5, 0.3, 0.5, 10, -5.6, -10, 0x5cc21f, 0x1f7a10);

  // Eau avec vagues
  const waterGeo = new THREE.PlaneGeometry(50, 22, 60, 26).rotateX(-Math.PI / 2);
  const water = new THREE.Mesh(waterGeo, new THREE.MeshPhysicalMaterial({ color: 0x19b4ff, transparent: true, opacity: 0.88, roughness: 0.06, clearcoat: 1, envMapIntensity: 1.4 }));
  water.position.set(0, -2.5, -2);
  scene.add(water);
  const wp = waterGeo.attributes.position;
  const wx = Float32Array.from({ length: wp.count }, (_, i) => wp.getX(i));
  const wz = Float32Array.from({ length: wp.count }, (_, i) => wp.getZ(i));

  // Soleil et nuages
  const soft = canvasTex(128, 128, (g) => blob(g, 64, 64, 62, '255,255,255', 0.95));
  const sunGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: soft, color: 0xfff3b0, blending: THREE.AdditiveBlending, depthWrite: false }));
  sunGlow.position.set(7, 6, -14);
  sunGlow.scale.setScalar(16);
  scene.add(sunGlow);
  const cloudMat = new THREE.SpriteMaterial({ map: soft, transparent: true, opacity: 0.85, depthWrite: false });
  const clouds = [];
  for (let i = 0; i < (small ? 6 : 10); i++) {
    const cloud = new THREE.Group();
    for (let k = 0; k < 5; k++) {
      const puff = new THREE.Sprite(cloudMat);
      puff.position.set(k * 2.4 - 4.8, rnd(-0.5, 0.8), rnd(-0.5, 0.5));
      puff.scale.set(rnd(6, 9), rnd(4, 6), 1);
      cloud.add(puff);
    }
    cloud.position.set(rnd(-20, 20), rnd(1.5, 7), rnd(-15, -10));
    scene.add(cloud);
    clouds.push(cloud);
  }

  // Étoile chromée héroïne + globe terrestre dans une bulle
  const chrome = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 1, roughness: 0.1 });
  const starGeo = spikyStarGeometry();
  const star = new THREE.Mesh(starGeo, chrome);
  scene.add(star);

  const earthTex = canvasTex(512, 256, (g, w, h) => {
    const ocean = g.createLinearGradient(0, 0, 0, h);
    ocean.addColorStop(0, '#1d6fd6');
    ocean.addColorStop(1, '#1a9be0');
    g.fillStyle = ocean;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 45; i++) blob(g, rnd(0, w), rnd(h * 0.15, h * 0.85), rnd(14, 46), '70,160,60', 0.95);
    for (let i = 0; i < 25; i++) blob(g, rnd(0, w), rnd(0, h), rnd(16, 40), '255,255,255', 0.4);
  });
  const earth = new THREE.Group();
  earth.add(
    new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), new THREE.MeshStandardMaterial({ map: earthTex, roughness: 0.6 })),
    new THREE.Mesh(new THREE.SphereGeometry(1.08, 48, 32), new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.2, roughness: 0.02, iridescence: 1, clearcoat: 1, depthWrite: false })),
  );
  scene.add(earth);

  const floaters = [];
  const add = (obj) => {
    obj.position.set(rnd(-9, 9), rnd(-1, 5), rnd(-6, 2));
    scene.add(obj);
    floaters.push({ obj, base: obj.position.clone(), speed: rnd(0.2, 0.6), phase: rnd(0, 6.28), spin: rnd(-0.3, 0.3) });
    return obj;
  };

  // Bulles irisées avec poissons
  const bubbleGeo = new THREE.SphereGeometry(1, 24, 18);
  const bubbleMat = new THREE.MeshPhysicalMaterial({ color: 0xe6f8ff, transparent: true, opacity: 0.25, roughness: 0.03, iridescence: 1, clearcoat: 1, envMapIntensity: 1.8, depthWrite: false });
  const fishes = [];
  for (let i = 0; i < (small ? 12 : 22); i++) {
    const bubble = new THREE.Group();
    bubble.add(new THREE.Mesh(bubbleGeo, bubbleMat));
    if (i < (small ? 3 : 5)) {
      const fish = makeFish();
      fish.scale.setScalar(0.28);
      bubble.add(fish);
      fishes.push({ fish, a: rnd(0, 6.28), s: rnd(0.5, 1.1) });
    }
    add(bubble).scale.setScalar(rnd(0.3, 0.8));
  }
  for (let i = 0; i < (small ? 2 : 4); i++) add(new THREE.Mesh(starGeo, chrome)).scale.setScalar(rnd(0.2, 0.35));
  const jellyColors = [0xff6fc6, 0xa4f03a, 0x3cc8ff];
  const jellyGeo = new RoundedBoxGeometry(1, 1, 1, 4, 0.18);
  for (let i = 0; i < (small ? 2 : 4); i++) {
    const jelly = new THREE.MeshPhysicalMaterial({ color: jellyColors[i % 3], transparent: true, opacity: 0.8, roughness: 0.08, clearcoat: 1, ior: 1.4, iridescence: 0.5 });
    add(new THREE.Mesh(jellyGeo, jelly)).scale.setScalar(rnd(0.4, 0.7));
  }

  // Particules lumineuses
  const count = small ? 150 : 350;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < positions.length; i += 3) {
    positions[i] = rnd(-10, 10);
    positions[i + 1] = rnd(-2, 6);
    positions[i + 2] = rnd(-6, 3);
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ size: 0.07, color: 0xffffff, transparent: true, opacity: 0.9, depthWrite: false }));
  scene.add(dust);

  const mouse = new THREE.Vector2();
  const target = new THREE.Vector2();
  let lastMove = -1;
  let viewW = 1;
  let viewH = 1;
  let heroK = 1;

  const onMove = (e) => {
    target.set((e.clientX / innerWidth) * 2 - 1, -((e.clientY / innerHeight) * 2 - 1));
    lastMove = performance.now();
  };
  const resize = () => {
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    viewH = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * (camera.position.z - 3);
    viewW = viewH * camera.aspect;
    heroK = Math.min(1, camera.aspect / 1.6); // recentre les objets sur écran étroit
    const sc = Math.max(0.6, heroK);
    star.position.set(-4.6 * heroK, 1.1, -2);
    star.scale.setScalar(1.5 * sc);
    earth.position.set(5.2 * heroK, 2.6, -5);
    earth.scale.setScalar(2.2 * sc);
  };

  const clock = new THREE.Clock();
  const speed = reducedMotion ? 0.2 : 1;
  let raf = 0;
  const frame = () => {
    raf = requestAnimationFrame(frame);
    if (document.hidden) return;
    const t = clock.getElapsedTime() * speed;
    // Animation automatique tant qu'aucun mouvement (ou sur mobile après 4 s d'inactivité)
    const idle = lastMove < 0 || (coarse && performance.now() - lastMove > 4000);
    if (idle && !reducedMotion) target.set(Math.sin(t * 0.5) * 0.7, Math.cos(t * 0.37) * 0.45);
    mouse.lerp(target, 0.06);

    cursorLight.position.set((mouse.x * viewW) / 2, (mouse.y * viewH) / 2, 3);
    camera.position.x += (mouse.x * 0.9 - camera.position.x) * 0.05;
    camera.position.y += (mouse.y * 0.6 - camera.position.y) * 0.05;
    camera.lookAt(0, 0, 0);

    for (let i = 0; i < wp.count; i++) wp.setY(i, Math.sin(wx[i] * 0.5 + t) * 0.1 + Math.cos(wz[i] * 0.6 + t * 0.8) * 0.08);
    wp.needsUpdate = true;
    waterGeo.computeVertexNormals();

    for (const f of floaters) {
      f.obj.position.y = f.base.y + Math.sin(t * f.speed + f.phase) * 0.5;
      f.obj.position.x = f.base.x + Math.cos(t * f.speed * 0.7 + f.phase) * 0.3;
      f.obj.rotation.y += f.spin * 0.01 * speed;
      f.obj.rotation.z += f.spin * 0.005 * speed;
    }
    for (const f of fishes) {
      const a = f.a + t * f.s;
      f.fish.position.set(Math.cos(a) * 0.45, Math.sin(a * 1.7) * 0.12, Math.sin(a) * 0.45);
      f.fish.rotation.y = -a - Math.PI / 2;
    }
    for (const cloud of clouds) {
      cloud.position.x += 0.004 * speed;
      if (cloud.position.x > 22) cloud.position.x = -22;
    }
    star.rotation.y = t * 0.15 + mouse.x * 0.6;
    star.rotation.x = mouse.y * 0.35;
    star.position.y = 1.1 + Math.sin(t * 0.5) * 0.15;
    earth.rotation.y = t * 0.06;
    earth.position.y = 2.6 + Math.sin(t * 0.4) * 0.12;
    dust.rotation.y = t * 0.02;
    renderer.render(scene, camera);
  };

  window.addEventListener('pointermove', onMove, { passive: true });
  window.addEventListener('resize', resize);
  resize();
  frame();

  return {
    destroy() {
      cancelAnimationFrame(raf);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('resize', resize);
      renderer.dispose();
    },
  };
}
