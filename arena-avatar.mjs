// Character model shared by the match renderer and the shop showcase.
// Faces -Z (three.js forward for the game camera); feet at y = 0, top of head ≈ 1.9.
import * as THREE from './vendor/three.module.js';
import { getSkin } from './arena-skins.mjs';

const cube = new THREE.BoxGeometry(1, 1, 1);
const roundShape = new THREE.Shape().moveTo(-.41, -.41).lineTo(.41, -.41).lineTo(.41, .41).lineTo(-.41, .41).closePath();
const rounded = new THREE.ExtrudeGeometry(roundShape, { depth: .82, bevelSize: .09, bevelThickness: .09, bevelSegments: 2 }).center();
const cylinder = new THREE.CylinderGeometry(.5, .5, 1, 12);
const spike = new THREE.ConeGeometry(.5, 1, 4);
const ball = new THREE.SphereGeometry(.5, 12, 10);

function add(parent, geometry, material, [w, h, d], [x, y, z], [rx = 0, ry = 0, rz = 0] = []) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.scale.set(w, h, d);
  mesh.position.set(x, y, z);
  mesh.rotation.set(rx, ry, rz);
  parent.add(mesh);
  return mesh;
}

function palette(skin) {
  const made = [];
  const mat = (color, options = {}) => {
    const material = new THREE.MeshStandardMaterial({ color, roughness: .78, metalness: .05, ...options });
    made.push(material);
    return material;
  };
  const glow = color => mat(color, { emissive: color, emissiveIntensity: .85, roughness: .4 });
  return {
    made,
    skin: mat(skin.skin, { roughness: .9 }),
    top: mat(skin.top),
    pants: mat(skin.pants),
    boots: mat(skin.boots),
    gloves: mat(skin.gloves),
    accent: skin.glow ? glow(skin.accent) : mat(skin.accent),
    hair: mat(skin.hair || '#3b2a1e', { roughness: .95 }),
    hat: mat(skin.hat || skin.top, { roughness: .6, metalness: skin.head === 'robot' ? .5 : .08 }),
    visor: glow(skin.visor || '#7fe3ff'),
    goggles: glow(skin.goggles || '#7fe3ff'),
    pack: mat(skin.pack || '#555'),
    eye: mat('#1a1d26', { roughness: .3 }),
    white: mat('#ffffff'),
    dark: mat('#1e2430', { roughness: .5, metalness: .3 }),
    metal: mat('#8c96a3', { roughness: .35, metalness: .7 }),
    wood: mat('#9a6a3a', { roughness: .9 }),
    tan: mat('#c7a06a', { roughness: .6 }),
    potion: mat('#3fa9ff', { emissive: '#1f7fff', emissiveIntensity: .7, transparent: true, opacity: .9, roughness: .15 }),
  };
}

function headgear(head, skin, m) {
  const face = () => {
    add(head, cube, m.eye, [.05, .065, .02], [-.075, .2, -.163]);
    add(head, cube, m.eye, [.05, .065, .02], [.075, .2, -.163]);
    add(head, cube, m.eye, [.08, .018, .015], [0, .1, -.163]);
  };
  const hairCut = () => {
    add(head, rounded, m.hair, [.37, .11, .36], [0, .35, 0]);
    add(head, cube, m.hair, [.36, .24, .07], [0, .22, .15]);
    add(head, cube, m.hair, [.37, .07, .07], [.02, .3, -.15], [0, 0, -.12]);
    add(head, cube, m.hair, [.05, .14, .2], [-.18, .25, .04]);
    add(head, cube, m.hair, [.05, .14, .2], [.18, .25, .04]);
  };
  switch (skin.head) {
    case 'cap':
      face(); hairCut();
      add(head, rounded, m.hat, [.38, .13, .37], [0, .38, 0]);
      add(head, cube, m.hat, [.32, .03, .19], [0, .33, -.25], [-.12, 0, 0]);
      add(head, cube, m.accent, [.08, .06, .02], [0, .38, -.19]);
      break;
    case 'bandana':
      face(); hairCut();
      add(head, rounded, m.hat, [.38, .13, .37], [0, .33, 0]);
      add(head, cube, m.hat, [.07, .18, .04], [.06, .2, .2], [.3, 0, .3]);
      add(head, cube, m.hat, [.07, .16, .04], [-.04, .2, .21], [.3, 0, -.3]);
      add(head, cube, m.accent, [.06, .06, .02], [-.12, .34, -.19]);
      break;
    case 'helmet':
      add(head, rounded, m.hat, [.42, .43, .41], [0, .2, 0]);
      add(head, rounded, m.visor, [.33, .14, .04], [0, .21, -.2]);
      add(head, cube, m.accent, [.05, .13, .14], [-.22, .18, 0]);
      add(head, cube, m.accent, [.05, .13, .14], [.22, .18, 0]);
      add(head, cube, m.dark, [.2, .05, .03], [0, .06, -.2]);
      break;
    case 'crest':
      add(head, rounded, m.hat, [.42, .43, .41], [0, .2, 0]);
      add(head, rounded, m.visor, [.33, .13, .04], [0, .22, -.2]);
      add(head, cube, m.accent, [.05, .2, .42], [0, .47, .02]);
      add(head, spike, m.accent, [.06, .2, .06], [-.22, .36, 0], [0, 0, .5]);
      add(head, spike, m.accent, [.06, .2, .06], [.22, .36, 0], [0, 0, -.5]);
      break;
    case 'mask':
      add(head, rounded, m.hair, [.37, .37, .35], [0, .18, 0]);
      add(head, cube, m.skin, [.29, .075, .02], [0, .21, -.176]);
      add(head, cube, m.eye, [.05, .045, .02], [-.075, .21, -.184]);
      add(head, cube, m.eye, [.05, .045, .02], [.075, .21, -.184]);
      add(head, rounded, m.accent, [.39, .1, .37], [0, .03, 0]);
      add(head, cube, m.accent, [.1, .34, .04], [.07, -.1, .2], [.25, 0, .15]);
      add(head, cube, m.accent, [.36, .04, .35], [0, .3, 0]);
      break;
    case 'dino':
      add(head, rounded, m.hat, [.43, .43, .42], [0, .2, .01]);
      add(head, cube, m.skin, [.27, .2, .02], [0, .17, -.205]);
      add(head, cube, m.eye, [.05, .06, .02], [-.07, .2, -.215]);
      add(head, cube, m.eye, [.05, .06, .02], [.07, .2, -.215]);
      for (let index = 0; index < 5; index++) add(head, spike, m.white, [.04, .06, .04], [-.1 + index * .05, .3, -.215], [Math.PI, 0, 0]);
      for (let index = 0; index < 3; index++) add(head, spike, m.accent, [.09, .14, .09], [0, .44 - index * .08, -.04 + index * .13], [-.5 * index, Math.PI / 4, 0]);
      add(head, ball, m.accent, [.07, .07, .07], [-.14, .41, -.1]);
      add(head, ball, m.accent, [.07, .07, .07], [.14, .41, -.1]);
      break;
    case 'robot':
      add(head, rounded, m.hat, [.39, .36, .37], [0, .18, 0]);
      add(head, cube, m.dark, [.33, .12, .02], [0, .21, -.19]);
      add(head, cube, m.visor, [.28, .05, .02], [0, .21, -.2]);
      add(head, cube, m.dark, [.18, .06, .02], [0, .07, -.19]);
      add(head, cylinder, m.metal, [.025, .2, .025], [.1, .44, 0]);
      add(head, ball, m.visor, [.06, .06, .06], [.1, .55, 0]);
      add(head, cylinder, m.dark, [.08, .04, .08], [-.21, .18, 0], [0, 0, Math.PI / 2]);
      add(head, cylinder, m.dark, [.08, .04, .08], [.21, .18, 0], [0, 0, Math.PI / 2]);
      break;
    default: // hair + goggles
      face(); hairCut();
      add(head, cube, m.dark, [.38, .045, .37], [0, .31, 0]);
      add(head, rounded, m.goggles, [.1, .07, .04], [-.08, .315, -.18]);
      add(head, rounded, m.goggles, [.1, .07, .04], [.08, .315, -.18]);
  }
}

function weapons(upper, rightHand, m) {
  const shotgun = new THREE.Group();
  shotgun.position.set(.17, -.07, -.5);
  upper.add(shotgun);
  add(shotgun, cube, m.dark, [.09, .11, .46], [0, 0, -.05]);
  add(shotgun, cylinder, m.metal, [.05, .48, .05], [0, .03, -.48], [Math.PI / 2, 0, 0]);
  add(shotgun, cylinder, m.dark, [.045, .4, .045], [0, -.03, -.42], [Math.PI / 2, 0, 0]);
  add(shotgun, cube, m.wood, [.1, .08, .2], [0, -.05, -.4]);
  add(shotgun, cube, m.wood, [.08, .13, .26], [0, -.04, .27], [.15, 0, 0]);
  add(shotgun, cube, m.dark, [.06, .12, .06], [0, -.1, .06], [.3, 0, 0]);
  add(shotgun, cube, m.accent, [.095, .02, .3], [0, .06, -.08]);

  const scar = new THREE.Group();
  scar.position.set(.17, -.07, -.5);
  upper.add(scar);
  add(scar, cube, m.tan, [.09, .12, .46], [0, 0, -.06]);
  add(scar, cube, m.tan, [.08, .09, .2], [0, -.01, -.38]);
  add(scar, cylinder, m.dark, [.035, .3, .035], [0, .01, -.6], [Math.PI / 2, 0, 0]);
  add(scar, cube, m.dark, [.06, .2, .08], [0, -.15, -.08], [-.2, 0, 0]);
  add(scar, cube, m.tan, [.07, .12, .24], [0, -.02, .28]);
  add(scar, cube, m.dark, [.055, .13, .06], [0, -.11, .1], [.3, 0, 0]);
  add(scar, cube, m.dark, [.06, .06, .2], [0, .1, -.06]);
  add(scar, cube, m.visor, [.04, .04, .01], [0, .1, -.165]);
  add(scar, cube, m.accent, [.092, .02, .16], [0, .04, -.25]);

  const pickaxe = new THREE.Group();
  pickaxe.position.set(0, -.52, 0);
  rightHand.add(pickaxe);
  add(pickaxe, cylinder, m.wood, [.05, .84, .05], [0, 0, -.22], [Math.PI / 2, 0, 0]);
  add(pickaxe, cube, m.accent, [.07, .07, .08], [0, 0, -.5]);
  add(pickaxe, cube, m.metal, [.07, .38, .09], [0, 0, -.64]);
  add(pickaxe, spike, m.metal, [.08, .2, .08], [0, .28, -.64], [0, Math.PI / 4, 0]);
  add(pickaxe, spike, m.metal, [.08, .2, .08], [0, -.28, -.64], [Math.PI, Math.PI / 4, 0]);
  add(pickaxe, cube, m.dark, [.06, .06, .16], [0, 0, .12]);

  const mini = new THREE.Group();
  mini.position.set(0, -.56, -.04);
  rightHand.add(mini);
  add(mini, cylinder, m.potion, [.12, .17, .12], [0, 0, -.06], [Math.PI / 2, 0, 0]);
  add(mini, cylinder, m.white, [.06, .06, .06], [0, 0, -.17], [Math.PI / 2, 0, 0]);
  add(mini, cube, m.white, [.07, .02, .02], [0, -.062, -.05]);
  add(mini, cube, m.white, [.02, .02, .07], [0, -.062, -.05]);
  return { pickaxe, shotgun, scar, mini };
}

export function buildAvatar(skinId) {
  const skin = getSkin(skinId), m = palette(skin);
  const root = new THREE.Group();
  const legs = [-.12, .12].map(offset => {
    const leg = new THREE.Group();
    leg.position.set(offset, .9, 0);
    root.add(leg);
    add(leg, rounded, m.pants, [.21, .46, .24], [0, -.23, 0]);
    add(leg, rounded, m.pants, [.19, .34, .22], [0, -.6, .01]);
    add(leg, cube, m.accent, [.15, .09, .03], [0, -.44, -.125]);
    add(leg, rounded, m.boots, [.22, .16, .32], [0, -.82, -.04]);
    return leg;
  });
  add(root, rounded, m.pants, [.46, .19, .27], [0, .96, 0]);
  add(root, cube, m.dark, [.48, .07, .29], [0, 1.04, 0]);
  add(root, cube, m.accent, [.08, .06, .02], [0, 1.04, -.15]);
  add(root, rounded, m.top, [.48, .48, .28], [0, 1.3, 0]);
  add(root, cube, m.dark, [.025, .4, .02], [0, 1.3, -.145]);
  add(root, rounded, m.top, [.32, .07, .3], [0, 1.55, 0]);
  if (skin.glow) {
    add(root, cube, m.accent, [.035, .38, .02], [-.13, 1.3, -.148]);
    add(root, cube, m.accent, [.035, .38, .02], [.13, 1.3, -.148]);
    add(root, cube, m.accent, [.46, .03, .02], [0, 1.12, .148]);
  } else {
    add(root, cube, m.accent, [.12, .1, .03], [-.12, 1.38, -.15]);
    add(root, cube, m.dark, [.05, .5, .02], [.12, 1.32, -.15], [0, 0, .5]);
  }
  if (skin.pack) {
    add(root, rounded, m.pack, [.36, .4, .16], [0, 1.3, .21]);
    add(root, rounded, m.pack, [.28, .14, .08], [0, 1.18, .31]);
    add(root, cube, m.accent, [.3, .03, .02], [0, 1.4, .3]);
  }
  if (skin.head === 'dino') {
    for (let index = 0; index < 4; index++) add(root, spike, m.accent, [.1, .16, .1], [0, 1.48 - index * .13, .17], [-1.2, Math.PI / 4, 0]);
    add(root, rounded, m.top, [.16, .16, .34], [0, .98, .26], [-.5, 0, 0]);
  }
  add(root, cube, m.skin, [.14, .08, .14], [0, 1.58, 0]);

  const head = new THREE.Group();
  head.position.y = 1.58;
  root.add(head);
  add(head, rounded, m.skin, [.34, .34, .32], [0, .18, 0]);
  headgear(head, skin, m);

  const upper = new THREE.Group();
  upper.position.set(0, 1.45, 0);
  root.add(upper);
  const arms = [-.31, .31].map(offset => {
    const arm = new THREE.Group();
    arm.rotation.order = 'YXZ';
    arm.position.set(offset, 0, 0);
    upper.add(arm);
    add(arm, rounded, m.top, [.19, .19, .22], [0, -.05, 0]);
    add(arm, rounded, m.top, [.15, .3, .15], [0, -.2, 0]);
    add(arm, rounded, skin.glow ? m.top : m.skin, [.13, .2, .13], [0, -.38, 0]);
    add(arm, rounded, m.gloves, [.15, .13, .16], [0, -.52, 0]);
    if (skin.glow) add(arm, cube, m.accent, [.155, .03, .155], [0, -.3, 0]);
    return arm;
  });
  const held = weapons(upper, arms[1], m);
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(.5, 20), new THREE.MeshBasicMaterial({ color: '#203a52', transparent: true, opacity: .25, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  return {
    root, upper, head, legs, arms, held, shadow, skinId: skin.id,
    dispose() {
      for (const material of m.made) material.dispose();
      shadow.geometry.dispose();
      shadow.material.dispose();
    },
  };
}

const lerp = (from, to, amount) => from + (to - from) * Math.min(1, Math.max(0, amount));

// state: { slot, pitch, moving, grounded, time, swing (0..1 while swinging, else -1), recoil (bool), using (bool) }
export function poseAvatar(model, state) {
  const { slot, pitch = 0, moving, grounded = true, time = 0, swing = -1, recoil, using } = state;
  for (const [name, mesh] of Object.entries(model.held)) mesh.visible = name === slot;
  const stride = moving && grounded ? Math.sin(time * 11) * .6 : 0;
  model.legs[0].rotation.x = stride + (grounded ? 0 : -.35);
  model.legs[1].rotation.x = -stride + (grounded ? 0 : .3);
  model.head.rotation.x = pitch * .45;
  const [left, right] = model.arms;
  const gun = slot === 'shotgun' || slot === 'scar';
  model.upper.rotation.x = gun ? pitch * .8 : pitch * .35;
  model.upper.position.z = recoil && gun ? .05 : 0;
  if (gun) {
    right.rotation.set(1.42 - (recoil ? .12 : 0), .12, 0);
    left.rotation.set(1.5 - (recoil ? .1 : 0), -.62, 0);
  } else if (slot === 'pickaxe') {
    let angle = 1.15;
    if (swing >= 0) angle = swing < .3 ? lerp(1.15, 2.55, swing / .3) : lerp(2.55, .45, (swing - .3) / .5);
    right.rotation.set(angle, .1, 0);
    left.rotation.set(.25 - stride * .5, 0, .12);
  } else if (slot === 'mini') {
    right.rotation.set(using ? 2.55 + Math.sin(time * 9) * .06 : 1.05, using ? -.45 : .1, 0);
    left.rotation.set(.2 - stride * .5, 0, .12);
  } else { // building: both hands forward
    right.rotation.set(1.25, .25, 0);
    left.rotation.set(1.25, -.25, 0);
  }
  model.root.position.y = moving && grounded ? Math.abs(Math.sin(time * 11)) * .035 : 0;
}
