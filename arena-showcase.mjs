// 3D skin showcase for the shop (live rotating preview) and portrait thumbnails.
import * as THREE from './vendor/three.module.js';
import { buildAvatar, poseAvatar } from './arena-avatar.mjs';

function studio() {
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight('#f4fbff', '#3a4a66', 2.2));
  const key = new THREE.DirectionalLight('#fff1dc', 2.4);
  key.position.set(-2.5, 4, -4);
  scene.add(key);
  const rim = new THREE.DirectionalLight('#8ce8ff', 1.6);
  rim.position.set(3, 2.5, 3);
  scene.add(rim);
  return scene;
}

function place(scene, skinId, slot) {
  const model = buildAvatar(skinId);
  const outer = new THREE.Group();
  outer.add(model.root);
  scene.add(outer);
  poseAvatar(model, { slot, pitch: 0, moving: false, grounded: true, time: 0 });
  return { model, outer };
}

export function renderPortraits(skins, width = 180, height = 220) {
  const canvas = document.createElement('canvas');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setPixelRatio(1);
  renderer.setSize(width, height, false);
  const scene = studio();
  const camera = new THREE.PerspectiveCamera(30, width / height, .1, 30);
  camera.position.set(-.9, 1.55, -3.1);
  camera.lookAt(0, 1.08, 0);
  const portraits = {};
  for (const skin of skins) {
    const { model, outer } = place(scene, skin.id, 'scar');
    outer.rotation.y = -.35;
    renderer.render(scene, camera);
    portraits[skin.id] = canvas.toDataURL('image/png');
    scene.remove(outer);
    model.dispose();
  }
  renderer.dispose();
  renderer.forceContextLoss?.();
  return portraits;
}

export function createShowcase(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  const scene = studio();
  const camera = new THREE.PerspectiveCamera(28, 1, .1, 40);
  camera.position.set(0, 1.25, -5);
  camera.lookAt(0, .95, 0);
  const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(.75, .85, .12, 32), new THREE.MeshStandardMaterial({ color: '#1b2c52', roughness: .5, metalness: .2 }));
  pedestal.position.y = -.06;
  scene.add(pedestal);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(.8, .025, 8, 48), new THREE.MeshBasicMaterial({ color: '#8ce8ff' }));
  ring.rotation.x = Math.PI / 2;
  scene.add(ring);
  let current = null, frame = 0, active = false, slots = ['scar', 'pickaxe', 'shotgun'], slotIndex = 0, nextSwap = 0;

  function show(skinId, accent = '#8ce8ff') {
    if (current) { scene.remove(current.outer); current.model.dispose(); }
    current = place(scene, skinId, slots[slotIndex]);
    ring.material.color.set(accent);
  }

  function resize() {
    const width = canvas.clientWidth || 300, height = canvas.clientHeight || 300;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }

  function loop(timestamp) {
    if (!active) return;
    const time = timestamp / 1000;
    if (current) {
      if (time > nextSwap) { slotIndex = (slotIndex + 1) % slots.length; nextSwap = time + 3.2; }
      current.outer.rotation.y = Math.sin(time * .7) * .9;
      const swing = slots[slotIndex] === 'pickaxe' ? (time % 1.6) / .42 : -1;
      poseAvatar(current.model, { slot: slots[slotIndex], pitch: 0, moving: false, grounded: true, time, swing: swing <= 1 ? swing : -1 });
      current.outer.position.y = Math.sin(time * 2) * .02;
    }
    resize();
    renderer.render(scene, camera);
    frame = requestAnimationFrame(loop);
  }

  return {
    show,
    start() { if (!active) { active = true; frame = requestAnimationFrame(loop); } },
    stop() { active = false; cancelAnimationFrame(frame); },
  };
}
