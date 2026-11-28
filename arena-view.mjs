import * as THREE from './vendor/three.module.js';
import { WIDTH, LENGTH, TILE, RISE, COVER, CONE_RISE, PIECE_HP, direction, pieceCenter, pieceKey, trace, CONE_RAMP, CONE_RAMPS } from './arena-physics.mjs';
import { buildAvatar, poseAvatar } from './arena-avatar.mjs';

const boxGeometry = new THREE.BoxGeometry(1, 1, 1);
const standard = color => new THREE.MeshStandardMaterial({ color, roughness: .88 });
const navy = standard('#172d49');
// Three wear levels per material: fresh, damaged, almost broken.
const woodTiers = ['#d9a66b', '#bf8a52', '#94633a'].map(standard);
const beamTiers = ['#86613f', '#6f4f33', '#563b25'].map(standard);
const coneTiers = ['#d29c60', '#b8834c', '#8f5f37'].map(color => new THREE.MeshStandardMaterial({ color, roughness: .9, flatShading: true }));
const ghost = new THREE.MeshBasicMaterial({ color: '#7fe9ff', transparent: true, opacity: .3, depthWrite: false });
const ghostFrame = new THREE.MeshBasicMaterial({ color: '#c6f6ff', transparent: true, opacity: .75, depthWrite: false });
const ghostLine = new THREE.LineBasicMaterial({ color: '#e4fbff', transparent: true, opacity: .9 });
const selectMat = new THREE.MeshBasicMaterial({
  color: '#00e5ff',
  transparent: true,
  opacity: 0.22,
  depthWrite: false,
  side: THREE.DoubleSide
});
const selectLine = new THREE.LineBasicMaterial({ color: '#7fffff', transparent: true, opacity: 0.95 });
const coneLine = new THREE.LineBasicMaterial({ color: '#6b4a2c' });
const coneGeometry = new THREE.ConeGeometry(TILE / 2 * Math.SQRT2, CONE_RISE, 4, 1).rotateY(Math.PI / 4).translate(0, CONE_RISE / 2, 0);
const coneEdges = new THREE.EdgesGeometry(coneGeometry);

function box(parent, material, width, height, depth, x, y, z, geometry = boxGeometry) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.scale.set(width, height, depth);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

function stage(scene) {
  const concrete = standard('#9badbd'), border = standard('#23749a'), panel = standard('#519ccb');
  for (const [x, z, width, height, depth] of COVER) {
    box(scene, concrete, width, height - .15, depth, x, (height - .15) / 2, z);
    box(scene, border, width + .04, .15, depth + .04, x, height - .075, z);
  }
  const court = new THREE.InstancedMesh(boxGeometry, standard('#ffffff'), WIDTH * LENGTH / (TILE * TILE));
  const tile = new THREE.Object3D();
  let index = 0;
  for (let col = 0; col < WIDTH / TILE; col++) for (let row = 0; row < LENGTH / TILE; row++) {
    tile.position.set((col + .5) * TILE, -.13, (row + .5) * TILE);
    tile.scale.set(TILE, .26, TILE);
    tile.updateMatrix();
    court.setMatrixAt(index, tile.matrix);
    court.setColorAt(index++, new THREE.Color((col + row) % 2 ? '#b4c6d2' : '#c5d4de'));
  }
  scene.add(court);
  const lines = [];
  for (let x = 0; x <= WIDTH; x += TILE) lines.push(x, .012, 0, x, .012, LENGTH);
  for (let z = 0; z <= LENGTH; z += TILE) lines.push(0, .012, z, WIDTH, .012, z);
  const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(lines, 3));
  const grid = new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({ color: '#7a99ae', transparent: true, opacity: .5 }));
  scene.add(grid);
  const stripe = standard('#ecfaff'), coral = standard('#f17f67'), cyan = standard('#42a9d7');
  box(scene, stripe, WIDTH, .015, .1, WIDTH / 2, .02, LENGTH / 2);
  for (const [z, color] of [[4, coral], [LENGTH - 4, cyan]]) {
    box(scene, color, WIDTH, .03, .2, WIDTH / 2, .02, z);
    box(scene, color, 3, .03, 1.35, 34, .02, z < 10 ? 10 : 38);
  }
  for (const z of [-.22, LENGTH + .22]) {
    box(scene, border, WIDTH + .8, 3.45, .44, WIDTH / 2, 1.725, z);
    box(scene, stripe, WIDTH + .8, .12, .46, WIDTH / 2, 3.45, z);
    for (let x = 2; x < WIDTH; x += 4) box(scene, panel, 3.83, 3.15, .48, x, 1.66, z);
  }
  for (const x of [-.22, WIDTH + .22]) {
    box(scene, border, .44, 3.45, LENGTH, x, 1.725, LENGTH / 2);
    box(scene, stripe, .46, .12, LENGTH, x, 3.45, LENGTH / 2);
    for (let z = 2; z < LENGTH; z += 4) box(scene, panel, .48, 3.15, 3.83, x, 1.66, z);
  }
  box(scene, standard('#a1c9dc'), 320, 1, 320, WIDTH / 2, -.8, LENGTH / 2);
  const mountain = new THREE.ConeGeometry(1, 1, 5);
  for (let index = 0; index < 20; index++) {
    const angle = index * Math.PI / 10;
    const radius = 55 + index % 3 * 8;
    const height = 9 + (index * 19 % 15);
    const peak = new THREE.Mesh(mountain, standard(index % 2 ? '#7bb6d0' : '#9bcfe3'));
    peak.position.set(WIDTH / 2 + Math.cos(angle) * radius, height / 2 - 1, LENGTH / 2 + Math.sin(angle) * radius);
    peak.scale.set(11 + index % 4 * 2, height, 14);
    peak.rotation.y = angle + .4;
    scene.add(peak);
  }
  const cloudGeometry = new THREE.IcosahedronGeometry(1, 1);
  const cloudMaterial = new THREE.MeshBasicMaterial({ color: '#e4f5ff' });
  for (const [cloudX, cloudY, cloudZ, width] of [[-14, 23, -36, 8], [45, 22, -49, 9], [81, 18, -30, 6], [-12, 23, 78, 9], [69, 19, 85, 7], [102, 24, 30, 8], [-49, 21, 16, 7]]) {
    for (const [offset, height, scale] of [[-.58, 0, .64], [0, .12, 1], [.66, -.03, .57]]) {
      const cloud = new THREE.Mesh(cloudGeometry, cloudMaterial);
      cloud.position.set(cloudX + width * offset, cloudY + width * height, cloudZ);
      cloud.scale.set(width * .72 * scale, width * .23 * scale, width * .34 * scale);
      scene.add(cloud);
    }
  }
  return grid;
}

const tierOf = piece => {
  const ratio = (piece.hp ?? PIECE_HP[piece.type]) / PIECE_HP[piece.type];
  return ratio > .66 ? 0 : ratio > .33 ? 1 : 2;
};

function structure(piece, preview) {
  const tier = preview ? 0 : tierOf(piece);
  const group = new THREE.Group();
  const face = preview ? ghost : woodTiers[tier], frame = preview ? ghostFrame : beamTiers[tier];
  const [x, z] = pieceCenter(piece);
  group.position.set(x, piece.level * RISE, z);
  const holes = piece.holes | 0, third = TILE / 3;
  if (piece.type === 'wall') {
    // Walls sit on the cell edge: turn 0 runs along X, turn 1 along Z.
    group.rotation.y = piece.turn === 1 ? Math.PI / 2 : 0;
    if (!holes) {
      for (let index = 0; index < 7; index++) box(group, face, .54, RISE - .12, .16, (index - 3) * .555, RISE / 2, 0);
      for (const height of [.2, 1.5, 2.8]) box(group, frame, 3.9, .14, .24, 0, height, 0);
      for (const side of [-1.9, 1.9]) box(group, frame, .16, RISE, .26, side, RISE / 2, 0);
      const brace = box(group, frame, Math.hypot(3.6, 2.4), .13, .22, 0, 1.5, .01);
      brace.rotation.z = Math.atan2(2.4, 3.6);
    } else {
      // Parede editada: painéis 3x3, os buracos ficam vazios.
      const w = third, h = RISE / 3;
      for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
        if (holes >> (r * 3 + c) & 1) continue;
        const px = (c - 1) * w, py = (r + .5) * h;
        box(group, face, w - .1, h - .1, .16, px, py, 0);
        box(group, frame, w, .1, .24, px, r * h + .05, 0);
        box(group, frame, .1, h, .24, px - w / 2 + .05, py, 0);
        box(group, frame, .1, h, .24, px + w / 2 - .05, py, 0);
        if (r === 2) box(group, frame, w, .1, .24, px, RISE - .05, 0);
      }
    }
  } else if (piece.type === 'cone' && CONE_RAMPS[holes]) {
    // Cone editado numa rampa: sobe para o lado que escolheste.
    group.rotation.y = -piece.turn * Math.PI / 2;
    const dir = CONE_RAMPS[holes], inner = new THREE.Group(), slope = Math.atan2(CONE_RAMP, TILE);
    inner.rotation.y = Math.atan2(-dir[0], -dir[1]);
    group.add(inner);
    box(inner, preview ? ghost : coneTiers[tier], TILE - .1, .16, Math.hypot(CONE_RAMP, TILE), 0, CONE_RAMP / 2 - .08, 0).rotation.x = slope;
    for (const side of [-1.9, 1.9]) box(inner, frame, .14, CONE_RAMP, TILE - .1, side, CONE_RAMP / 4, 0).scale.y = .12;
  } else if (holes && piece.type !== 'wall') {
    // Chão / escada / cone editados: uma laje por quadrado que sobra.
    group.rotation.y = -piece.turn * Math.PI / 2;
    const slope = Math.atan2(RISE, TILE), material = piece.type === 'cone' ? (preview ? ghost : coneTiers[tier]) : face;
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
      if (holes >> (r * 3 + c) & 1) continue;
      const px = (c - 1) * third, pz = (r - 1) * third;
      if (piece.type === 'floor') box(group, material, third - .04, .14, third - .04, px, .11, pz);
            else if (piece.type === 'ramp') {
        // Cada quadrado da escada tem 4 degraus (a escada inteira tem 12).
        for (let k = 0; k < 4; k++) {
          const i = 11 - 4 * r - k;
          box(group, material, third - .04, .16, TILE / 12 + .02, px, (i + 1) * RISE / 12 - .08, TILE / 2 - (i + .5) * TILE / 12);
        }
      }
      else box(group, material, third - .04, .16, third - .04, px, (r === 1 && c === 1 ? 1.1 : (1 - Math.max(Math.abs(px), Math.abs(pz)) / (TILE / 2)) * CONE_RISE) - .08, pz);
    }
  } else if (piece.type === 'floor') {
    for (let index = 0; index < 8; index++) box(group, face, 3.92, .14, TILE / 8 - .03, 0, .11, (index - 3.5) * TILE / 8);
    for (const side of [-1.86, 1.86]) box(group, frame, .16, .16, TILE, side, -.02, 0);
    for (const side of [-1.86, 1.86]) box(group, frame, TILE, .14, .16, 0, -.02, side);
  } else if (piece.type === 'ramp') {
    // Stairs: treads climbing towards local -Z (the direction the builder faced).
    group.rotation.y = -piece.turn * Math.PI / 2;
    const steps = 12;
    for (let index = 0; index < steps; index++) {
      const top = (index + 1) * RISE / steps, depth = TILE / steps;
      box(group, face, 3.6, .16, depth + .04, 0, top - .08, TILE / 2 - (index + .5) * depth);
      box(group, frame, 3.6, RISE / steps, .06, 0, top - RISE / steps / 2, TILE / 2 - index * depth - .02);
    }
    const length = Math.hypot(RISE, TILE);
    for (const side of [-1.86, 1.86]) {
      const rail = box(group, frame, .18, .3, length, side, RISE / 2 - .05, 0);
      rail.rotation.x = Math.atan2(RISE, TILE);
    }
  } else {
    group.rotation.y = -piece.turn * Math.PI / 2;
    group.add(new THREE.Mesh(coneGeometry, preview ? ghost : coneTiers[tier]));
    group.add(new THREE.LineSegments(coneEdges, preview ? ghostLine : coneLine));
    for (const side of [-1.9, 1.9]) {
      box(group, frame, 3.9, .12, .14, 0, .06, side);
      box(group, frame, .14, .12, 3.9, side, .06, 0);
    }
  }
  group.userData.tier = tier;
  return group;
}

function healthBar(scene) {
  const group = new THREE.Group();
  scene.add(group);
  box(group, navy, .9, .17, .022, 0, 0, 0);
  const shield = box(group, new THREE.MeshBasicMaterial({ color: '#4dc3ff' }), .82, .05, .025, 0, .04, .022);
  const fill = box(group, new THREE.MeshBasicMaterial({ color: '#55e5a5' }), .82, .05, .025, 0, -.03, .022);
  return { group, shield, fill };
}

export function createView(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#8bdafb');
  scene.fog = new THREE.Fog('#a8dcf3', 57, 147);
  scene.add(new THREE.HemisphereLight('#f3fbff', '#7b9aaa', 2.05));
  const sun = new THREE.DirectionalLight('#fff3dc', 2.2);
  sun.position.set(-20, 32, -8);
  scene.add(sun);
  const camera = new THREE.PerspectiveCamera(66, 1, .12, 185);
  const grid = stage(scene);
  const avatars = new Map(), structures = new Map(), effects = [];
     let preview = null, previewKey = '', overlay = null, overlayKey = '';
  const tint = (color, opacity) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthTest: false, depthWrite: false });
  const tiles = { solid: tint('#46b8e8', .32), open: tint('#ff5a5a', .38), hoverSolid: tint('#ffd23f', .6), hoverOpen: tint('#ff9f40', .65) };

  // Grelha 3x3 do editor sobre uma peça: azul = sólido, vermelho = aberto, amarelo/laranja = quadrado apontado.
  function editOverlay(state) {
    const key = state ? `${pieceKey(state.piece)},${state.piece.turn},${state.holes},${state.hover}` : '';
    if (key === overlayKey) return;
    overlayKey = key;
    if (overlay) { scene.remove(overlay); overlay = null; }
    if (!state) return;
    const { piece } = state, group = new THREE.Group(), third = TILE / 3, slope = Math.atan2(RISE, TILE);
    const [x, z] = pieceCenter(piece);
    group.position.set(x, piece.level * RISE, z);
    group.rotation.y = piece.type === 'wall' ? (piece.turn === 1 ? Math.PI / 2 : 0) : -piece.turn * Math.PI / 2;
    for (let index = 0; index < 9; index++) {
      const r = Math.floor(index / 3), c = index % 3, open = state.holes >> index & 1, hover = index === state.hover;
      const material = hover ? (open ? tiles.hoverOpen : tiles.hoverSolid) : open ? tiles.open : tiles.solid;
      const px = (c - 1) * third, pz = (r - 1) * third;
      let tile;
      if (piece.type === 'wall') tile = box(group, material, third - .08, RISE / 3 - .08, .34, px, (r + .5) * RISE / 3, 0);
      else if (piece.type === 'floor') tile = box(group, material, third - .08, .3, third - .08, px, .12, pz);
      else if (piece.type === 'ramp') { tile = box(group, material, third - .08, .3, third / Math.cos(slope), px, (TILE / 2 - pz) / TILE * RISE, pz); tile.rotation.x = slope; }
      else tile = box(group, material, third - .08, .3, third - .08, px, r === 1 && c === 1 ? 1.1 : (1 - Math.max(Math.abs(px), Math.abs(pz)) / (TILE / 2)) * CONE_RISE, pz);
      tile.renderOrder = 10;
    }
    overlay = group;
    scene.add(group);
  }

  function resize() {
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
  }
  resize();
  addEventListener('resize', resize);

  function cameraPose(player, pieces) {
    const forward = direction(player.yaw, player.pitch);
    const right = [Math.cos(player.yaw), 0, Math.sin(player.yaw)];
    const pivot = [player.x, player.h + 1.6, player.z];
    const shoulder = Math.min(.94, .35 + camera.aspect * .43);
    const boom = [right[0] * shoulder - forward[0] * 3.6, .67 - forward[1] * 3.6, right[2] * shoulder - forward[2] * 3.6];
    const length = Math.hypot(...boom);
    const obstacle = trace(pivot, boom.map(value => value / length), pieces, [], length);
    const scale = obstacle.obstacle ? Math.max(.05, (obstacle.distance - .23) / length) : 1;
    const origin = pivot.map((value, index) => value + boom[index] * scale);
    origin[1] = Math.max(.2, origin[1]);
    return { origin, forward, scale };
  }

  function removeAvatar(id) {
    const model = avatars.get(id);
    if (!model) return;
    scene.remove(model.outer, model.shadow);
    if (model.bar) {
      scene.remove(model.bar.group);
      model.bar.shield.material.dispose();
      model.bar.fill.material.dispose();
    }
    model.dispose();
    avatars.delete(id);
  }

  function updateAvatar(entity, local, time) {
    let model = avatars.get(entity.id);
    if (model && model.skinId !== entity.skin) { removeAvatar(entity.id); model = null; }
    if (!model) {
      model = buildAvatar(entity.skin);
      model.outer = new THREE.Group();
      model.outer.add(model.root);
      scene.add(model.outer, model.shadow);
      model.bar = local ? null : healthBar(scene);
      model.skinId = entity.skin;
      avatars.set(entity.id, model);
    }
    const alive = entity.hp > 0;
    model.outer.visible = model.shadow.visible = alive;
    model.outer.position.set(entity.x, entity.h, entity.z);
    model.outer.rotation.y = -entity.yaw;
    const swing = entity.swingAt && time - entity.swingAt < .42 ? (time - entity.swingAt) / .42 : -1;
    poseAvatar(model, { slot: entity.slot, pitch: entity.pitch, moving: entity.moving, grounded: entity.grounded, time,
      swing, recoil: time < (entity.recoil || 0), using: entity.using });
    model.shadow.position.set(entity.x, entity.grounded ? entity.h + .024 : .024, entity.z);
    if (model.bar) {
      model.bar.group.visible = alive;
      model.bar.group.position.set(entity.x, entity.h + 2.15, entity.z);
      model.bar.group.quaternion.copy(camera.quaternion);
      const hp = Math.max(0, entity.hp) / 100, shield = Math.max(0, entity.shield || 0) / 100;
      model.bar.fill.scale.x = .82 * hp || .001;
      model.bar.fill.position.x = (model.bar.fill.scale.x - .82) / 2;
      model.bar.shield.scale.x = .82 * shield || .001;
      model.bar.shield.position.x = (model.bar.shield.scale.x - .82) / 2;
      model.bar.shield.visible = shield > 0;
    }
  }

  function effect(origin, end, color, impact, time) {
    const geometry = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(...origin), new THREE.Vector3(...end)]);
    const material = new THREE.LineBasicMaterial({ color, transparent: true });
    const line = new THREE.Line(geometry, material);
    scene.add(line);
    const spark = impact ? box(scene, new THREE.MeshBasicMaterial({ color, transparent: true }), .14, .14, .14, ...end) : null;
    effects.push({ line, spark, until: time + .12, life: .12 });
  }

  function chip(point, color, time) {
    const spark = box(scene, new THREE.MeshBasicMaterial({ color, transparent: true }), .22, .22, .22, ...point);
    spark.rotation.set(Math.random() * 3, Math.random() * 3, 0);
    effects.push({ spark, until: time + .25, life: .25 });
  }

    function draw(player, opponents, pieces, nextPiece, settings, time, editState = null) {
    grid.visible = settings.grid;
    const pose = cameraPose(player, pieces);
    camera.position.set(...pose.origin);
    camera.lookAt(...pose.origin.map((value, index) => value + pose.forward[index]));
    updateAvatar(player, true, time);
    if (pose.scale < .24) avatars.get(player.id).outer.visible = false;
    const visible = new Set([player.id]);
    for (const opponent of opponents) {
      visible.add(opponent.id);
      updateAvatar(opponent, false, time);
    }
    for (const id of [...avatars.keys()]) if (!visible.has(id)) removeAvatar(id);
    for (const [key, model] of structures) {
      const piece = pieces.get(key);
      if (!piece || piece.turn !== model.userData.turn || (piece.holes | 0) !== model.userData.holes || tierOf(piece) !== model.userData.tier) {
        scene.remove(model);
        structures.delete(key);
      }
    }
    for (const [key, piece] of pieces) {
      let model = structures.get(key);
      if (!model) {
        model = structure(piece, false);
        model.userData.turn = piece.turn;
        model.userData.holes = piece.holes | 0;
        model.userData.born = piece.born && time - piece.born < .2 ? piece.born : -1;
        structures.set(key, model);
        scene.add(model);
      }
      if (model.userData.born >= 0) {
        const grow = Math.min(1, (time - model.userData.born) / .18);
        model.scale.set(1, .15 + .85 * grow, 1);
        if (grow >= 1) model.userData.born = -1;
      }
    }
    const nextKey = nextPiece ? `${pieceKey(nextPiece)},${nextPiece.turn},${nextPiece.holes | 0}` : '';
    if (nextKey !== previewKey) {
      if (preview) scene.remove(preview);
      preview = nextPiece ? structure(nextPiece, true) : null;
      if (preview) scene.add(preview);
      previewKey = nextKey;
    }
    for (let index = effects.length - 1; index >= 0; index--) {
      const { line, spark, until, life } = effects[index];
      if (time >= until) {
        if (line) { scene.remove(line); line.geometry.dispose(); line.material.dispose(); }
        if (spark) { scene.remove(spark); spark.material.dispose(); }
        effects.splice(index, 1);
      } else {
        const fade = (until - time) / life;
        if (line) line.material.opacity = fade;
        if (spark) { spark.material.opacity = fade; spark.position.y += .01; }
      }
    }
    editOverlay(editState);
    renderer.render(scene, camera);
  }

  return { draw, cameraPose, effect, chip };
}
