import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const rnd = (a, b) => a + Math.random() * (b - a);

/** Environnement ciel + prairie : donne leurs reflets bleus et verts au chrome et au verre. */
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

function softTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const g = canvas.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 4, 64, 64, 62);
  grad.addColorStop(0, 'rgba(255,255,255,.95)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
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
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 100);
  camera.position.set(0, 0, 9);

  scene.add(new THREE.HemisphereLight(0xcfeeff, 0x6fd23c, 1));
  const cursorLight = new THREE.PointLight(0xffffff, 70, 30); // suit la souris
  const rimA = new THREE.PointLight(0x9fe8ff, 35, 40);
  rimA.position.set(-8, 4, 2);
  const rimB = new THREE.PointLight(0xfff1a8, 35, 40);
  rimB.position.set(8, -2, 3);
  scene.add(cursorLight, rimA, rimB);

  // Prairie : deux collines vertes brillantes
  const hill = (color, r, sx, sy, sz, x, y, z) => {
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(r, 48, 24),
      new THREE.MeshPhysicalMaterial({ color, roughness: 0.5, clearcoat: 0.4 }),
    );
    mesh.scale.set(sx, sy, sz);
    mesh.position.set(x, y, z);
    scene.add(mesh);
  };
  hill(0x58c92e, 14, 1.6, 0.32, 0.6, -4, -7.2, -4);
  hill(0x7fdc5a, 12, 1.4, 0.3, 0.6, 9, -8, -7);

  // Arc-en-ciel
  const rainbowGeo = new THREE.TorusGeometry(12, 0.35, 8, 72, Math.PI);
  const rp = rainbowGeo.attributes.position;
  const rc = new Float32Array(rp.count * 3);
  const col = new THREE.Color();
  for (let i = 0; i < rp.count; i++) {
    const d = Math.hypot(rp.getX(i), rp.getY(i));
    col.setHSL(1 - Math.min(1, Math.max(0, (d - 11.65) / 0.7)) * 0.75, 0.9, 0.65).toArray(rc, i * 3);
  }
  rainbowGeo.setAttribute('color', new THREE.BufferAttribute(rc, 3));
  const rainbow = new THREE.Mesh(rainbowGeo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.3, depthWrite: false }));
  rainbow.position.set(2, -4, -15);
  scene.add(rainbow);

  // Soleil et nuages (sprites doux)
  const soft = softTexture();
  const sunGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: soft, color: 0xfff3b0, blending: THREE.AdditiveBlending, depthWrite: false }));
  sunGlow.position.set(7, 6, -14);
  sunGlow.scale.setScalar(16);
  scene.add(sunGlow);
  const cloudMat = new THREE.SpriteMaterial({ map: soft, transparent: true, opacity: 0.9, depthWrite: false });
  const clouds = [];
  for (let i = 0; i < (small ? 5 : 8); i++) {
    const cloud = new THREE.Group();
    for (let k = 0; k < 4; k++) {
      const puff = new THREE.Sprite(cloudMat);
      puff.position.set(k * 2.2 - 3.3, rnd(-0.5, 0.7), rnd(-0.5, 0.5));
      puff.scale.setScalar(rnd(5, 8));
      cloud.add(puff);
    }
    cloud.position.set(rnd(-18, 18), rnd(0, 7), rnd(-13, -9));
    scene.add(cloud);
    clouds.push(cloud);
  }

  // Grande sphère de verre aqua posée sur l'herbe
  const sphereMat = small
    ? new THREE.MeshPhysicalMaterial({ color: 0xcdf3ff, transparent: true, opacity: 0.3, roughness: 0.04, iridescence: 1, clearcoat: 1 })
    : new THREE.MeshPhysicalMaterial({ color: 0xe4f8ff, transmission: 1, thickness: 1.2, roughness: 0.04, ior: 1.25, iridescence: 1, clearcoat: 1 });
  const bigSphere = new THREE.Mesh(new THREE.SphereGeometry(2.6, 64, 48), sphereMat);
  scene.add(bigSphere);

  const floaters = [];
  const add = (obj) => {
    obj.position.set(rnd(-9, 9), rnd(-3, 5), rnd(-6, 2));
    scene.add(obj);
    floaters.push({ obj, base: obj.position.clone(), speed: rnd(0.2, 0.6), phase: rnd(0, 6.28), spin: rnd(-0.3, 0.3) });
    return obj;
  };

  // Bulles irisées, certaines avec un poisson rouge à l'intérieur
  const bubbleGeo = new THREE.SphereGeometry(1, 24, 18);
  const bubbleMat = new THREE.MeshPhysicalMaterial({ color: 0xe6f8ff, transparent: true, opacity: 0.25, roughness: 0.03, iridescence: 1, clearcoat: 1, envMapIntensity: 1.8, depthWrite: false });
  const fishes = [];
  for (let i = 0; i < (small ? 12 : 22); i++) {
    const bubble = new THREE.Group();
    bubble.add(new THREE.Mesh(bubbleGeo, bubbleMat));
    if (i < (small ? 3 : 6)) {
      const fish = makeFish();
      fish.scale.setScalar(0.28);
      bubble.add(fish);
      fishes.push({ fish, a: rnd(0, 6.28), s: rnd(0.5, 1.1) });
    }
    add(bubble).scale.setScalar(rnd(0.3, 0.8));
  }

  // Étoiles chromées pointues
  const star = new THREE.Shape();
  for (let i = 0; i < 8; i++) {
    const r = i % 2 ? 0.14 : 1;
    const a = (i * Math.PI) / 4;
    star[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
  }
  star.closePath();
  const starGeo = new THREE.ExtrudeGeometry(star, { depth: 0.2, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.08, bevelSegments: 3 });
  starGeo.center();
  const chrome = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 1, roughness: 0.1 });
  for (let i = 0; i < (small ? 4 : 7); i++) {
    const chromeStar = new THREE.Group();
    const a = new THREE.Mesh(starGeo, chrome);
    const b = a.clone();
    b.rotation.y = Math.PI / 2;
    chromeStar.add(a, b);
    add(chromeStar).scale.setScalar(rnd(0.4, 0.8));
  }

  // Cubes de gelée glossy et blobs aqua
  const jellyColors = [0xff6fc6, 0xa4f03a, 0x3cc8ff];
  const jellyGeo = new RoundedBoxGeometry(1, 1, 1, 4, 0.18);
  for (let i = 0; i < (small ? 4 : 7); i++) {
    const jelly = new THREE.MeshPhysicalMaterial({ color: jellyColors[i % 3], transparent: true, opacity: 0.8, roughness: 0.08, clearcoat: 1, ior: 1.4, iridescence: 0.5 });
    add(new THREE.Mesh(jellyGeo, jelly)).scale.setScalar(rnd(0.4, 0.8));
  }
  const blob = new THREE.IcosahedronGeometry(1, 3);
  const bp = blob.attributes.position;
  for (let i = 0; i < bp.count; i++) {
    const k = 1 + 0.18 * Math.sin(bp.getX(i) * 3 + bp.getY(i) * 2) * Math.cos(bp.getZ(i) * 3);
    bp.setXYZ(i, bp.getX(i) * k, bp.getY(i) * k, bp.getZ(i) * k);
  }
  blob.computeVertexNormals();
  const blobMat = new THREE.MeshPhysicalMaterial({ color: 0x4fd2ff, transparent: true, opacity: 0.85, roughness: 0.1, iridescence: 1, clearcoat: 1 });
  for (let i = 0; i < 4; i++) add(new THREE.Mesh(blob, blobMat)).scale.setScalar(rnd(0.3, 0.6));

  // Fleurs
  const petalGeo = new THREE.SphereGeometry(1, 16, 10).scale(0.45, 1, 0.14).translate(0, 1, 0);
  const centerGeo = new THREE.SphereGeometry(0.18, 12, 12);
  const centerMat = new THREE.MeshStandardMaterial({ color: 0xffe14d, roughness: 0.3 });
  const petalColors = [0xffffff, 0xffb3d9, 0xfff08a];
  for (let i = 0; i < (small ? 3 : 6); i++) {
    const flower = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color: petalColors[i % 3], roughness: 0.35 });
    for (let p = 0; p < 5; p++) {
      const petal = new THREE.Mesh(petalGeo, mat);
      petal.rotation.z = (p * Math.PI * 2) / 5;
      petal.scale.setScalar(0.6);
      flower.add(petal);
    }
    flower.add(new THREE.Mesh(centerGeo, centerMat));
    add(flower).scale.setScalar(rnd(0.5, 0.9));
  }

  // Particules lumineuses
  const count = small ? 150 : 350;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < positions.length; i += 3) {
    positions[i] = rnd(-10, 10);
    positions[i + 1] = rnd(-4, 6);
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
      if (cloud.position.x > 20) cloud.position.x = -20;
    }
    bigSphere.position.set(mouse.x * 0.4, -0.1 + mouse.y * 0.3, -1);
    bigSphere.rotation.y = t * 0.1;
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
