import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const rnd = (a, b) => a + Math.random() * (b - a);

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
  renderer.toneMapping = THREE.ACESFilmicToneMapping;

  const scene = new THREE.Scene();
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 100);
  camera.position.set(0, 0, 9);

  scene.add(new THREE.HemisphereLight(0xffffff, 0xffc8e8, 0.9));
  const cursorLight = new THREE.PointLight(0xffffff, 70, 30); // suit la souris
  scene.add(cursorLight);
  const rimA = new THREE.PointLight(0x9fe8ff, 35, 40);
  rimA.position.set(-8, 4, 2);
  const rimB = new THREE.PointLight(0xffb6d9, 35, 40);
  rimB.position.set(8, -4, 2);
  scene.add(rimA, rimB);

  const sphereMat = small
    ? new THREE.MeshPhysicalMaterial({ color: 0xdff6ff, transparent: true, opacity: 0.28, roughness: 0.04, iridescence: 1, clearcoat: 1 })
    : new THREE.MeshPhysicalMaterial({ color: 0xffffff, transmission: 1, thickness: 1.2, roughness: 0.04, ior: 1.25, iridescence: 1, clearcoat: 1 });
  const bigSphere = new THREE.Mesh(new THREE.SphereGeometry(2.6, 64, 48), sphereMat);
  bigSphere.position.z = -1;
  scene.add(bigSphere);

  const floaters = [];
  const add = (obj) => {
    obj.position.set(rnd(-9, 9), rnd(-5, 5), rnd(-6, 2));
    scene.add(obj);
    floaters.push({ obj, base: obj.position.clone(), speed: rnd(0.2, 0.6), phase: rnd(0, 6.28), spin: rnd(-0.3, 0.3) });
    return obj;
  };

  const bubbleGeo = new THREE.SphereGeometry(1, 24, 18);
  const bubbleMat = new THREE.MeshPhysicalMaterial({ color: 0xd8f1ff, transparent: true, opacity: 0.32, roughness: 0.03, iridescence: 1, clearcoat: 1, envMapIntensity: 1.6 });
  for (let i = 0; i < (small ? 12 : 24); i++) add(new THREE.Mesh(bubbleGeo, bubbleMat)).scale.setScalar(rnd(0.2, 0.7));

  const star = new THREE.Shape();
  for (let i = 0; i < 8; i++) {
    const r = i % 2 ? 0.22 : 1;
    const a = (i * Math.PI) / 4;
    star[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
  }
  star.closePath();
  const starGeo = new THREE.ExtrudeGeometry(star, { depth: 0.25, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.08, bevelSegments: 3 });
  starGeo.center();
  const chrome = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 1, roughness: 0.12 });
  for (let i = 0; i < (small ? 5 : 9); i++) add(new THREE.Mesh(starGeo, chrome)).scale.setScalar(rnd(0.3, 0.6));

  const blob = new THREE.IcosahedronGeometry(1, 3);
  const bp = blob.attributes.position;
  for (let i = 0; i < bp.count; i++) {
    const k = 1 + 0.18 * Math.sin(bp.getX(i) * 3 + bp.getY(i) * 2) * Math.cos(bp.getZ(i) * 3);
    bp.setXYZ(i, bp.getX(i) * k, bp.getY(i) * k, bp.getZ(i) * k);
  }
  blob.computeVertexNormals();
  const blobMat = new THREE.MeshPhysicalMaterial({ color: 0xffc2dc, roughness: 0.15, metalness: 0.1, iridescence: 1, clearcoat: 1 });
  for (let i = 0; i < 4; i++) add(new THREE.Mesh(blob, blobMat)).scale.setScalar(rnd(0.3, 0.6));

  const petalGeo = new THREE.SphereGeometry(1, 16, 10).scale(0.45, 1, 0.14).translate(0, 1, 0);
  const centerGeo = new THREE.SphereGeometry(0.18, 12, 12);
  const centerMat = new THREE.MeshStandardMaterial({ color: 0xfff1b8, roughness: 0.3 });
  const petalColors = [0xffc1d9, 0xffd3bd, 0xd9ccff];
  for (let i = 0; i < (small ? 4 : 8); i++) {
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

  const count = small ? 150 : 350;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < positions.length; i += 3) {
    positions[i] = rnd(-10, 10);
    positions[i + 1] = rnd(-6, 6);
    positions[i + 2] = rnd(-6, 3);
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ size: 0.07, color: 0xffffff, transparent: true, opacity: 0.85, depthWrite: false }));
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
    bigSphere.position.set(mouse.x * 0.4, mouse.y * 0.3, -1);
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
