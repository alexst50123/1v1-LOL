import { WIDTH, LENGTH, BUILD_TYPES, DEFAULT_BINDS, PIECE_HP, tileAt, traceEdit, MAX_PIECES, clamp, move, placement, pieceKey, trace, validPiece, wallHitsActor, pieceCenter } from './arena-physics.mjs';
import { createView } from './arena-view.mjs';
import { SKINS, getSkin } from './arena-skins.mjs';

const byId = id => document.getElementById(id);
export const SLOTS = ['pickaxe', 'shotgun', 'scar', 'mini'];
const TOOLS = [...SLOTS, ...BUILD_TYPES, 'edit'];
export const WEAPONS = {
  pickaxe: { rate: .42, pellets: 1, spread: 0, body: 20, head: 20, build: 50, range: 2.8 },
  shotgun: { rate: .9, pellets: 9, spread: .06, body: 11, head: 19, build: 22, mag: 5, reload: 1.6, range: 45 },
  scar: { rate: .16, pellets: 1, spread: .004, bloom: .012, bloomMax: .05, body: 33, head: 50, build: 45, mag: 30, reload: 2.1, range: 85 },
};
const MINI = { use: 1.1, amount: 25, cap: 50, count: 6 };
const safeColor = color => /^#[0-9a-f]{6}$/i.test(color) ? color : '#ff7766';
const actor = (id, x, z, yaw, skin, color) => ({
  id, x, z, yaw, skin, color, h: 0, pitch: -.08, vy: 0, hp: 100, shield: 50, score: 0, grounded: true, moving: false, dead: 0,
  slot: 'scar', ammo: { shotgun: WEAPONS.shotgun.mag, scar: WEAPONS.scar.mag }, minis: MINI.count, bloom: 0,
  reloadUntil: 0, reloading: null, useUntil: 0, using: false, swingAt: 0,
});
const respawn = entity => Object.assign(entity, actor(entity.id, 34, entity.id === 'local' ? 38 : 10, entity.id === 'local' ? 0 : Math.PI, entity.skin, entity.color), { score: entity.score, slot: entity.slot });
const unit = vector => {
  const length = Math.hypot(...vector) || 1;
  return vector.map(value => value / length);
};
const jitter = (vector, amount) => unit(vector.map(value => value + (Math.random() - .5) * 2 * amount));
const muzzleOf = shooter => [shooter.x + Math.cos(shooter.yaw) * .25, shooter.h + 1.4, shooter.z + Math.sin(shooter.yaw) * .25];
const isBuild = tool => BUILD_TYPES.includes(tool);
const isBuildLike = tool => isBuild(tool) || tool === 'edit';
const cleanPiece = ({ type, col, row, level, turn, hp, holes }) => ({ type, col, row, level, turn, hp, holes: clamp(Math.floor(Number(holes)) || 0, 0, 511) });
export function createGame({ onExit, onElimination }) {
  const canvas = byId('c'), shell = byId('match'), overlay = byId('match-pause');
  const buttons = [...shell.querySelectorAll('[data-tool]')];
  const touch = matchMedia('(pointer: coarse)').matches;
  const keys = new Set(), localPieces = new Map(), botPieces = new Map(), remote = new Map();
  let edit = null, binds = DEFAULT_BINDS, view, player, bot, room, myPeer, settings, tool = 'scar', lastWeapon = 'scar', running = false, paused = true, unlocked = false;
  let firing = false, trigger = false, jump = false, lastFrame = 0, lastShot = 0, buildAt = 0, botShot = 0, botBuildAt = 0, sent = 0, hudUntil = 0, now = 0;
  let touchSide = 0, touchForward = 0, lookAfter = 0;

  function choose(next) {
    if (!TOOLS.includes(next) || !player) return;
        if (edit && next !== tool) closeEdit(false);
    if (next !== tool) {
      player.using = false;
      player.reloading = null;
      lastShot = Math.max(lastShot, now + .18);
    }
    tool = next;
    player.slot = next === 'edit' ? 'wall' : next;
    if (!isBuildLike(next)) lastWeapon = next;
    for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.tool === tool));
    shell.dataset.tool = isBuildLike(tool) ? 'build' : tool;
    hudUntil = 0;
  }

  function cycle(step) {
    const index = SLOTS.indexOf(isBuildLike(tool) ? lastWeapon : tool);
    choose(SLOTS[(index + step + SLOTS.length) % SLOTS.length]);
  }

  function pause() {
    if (!running) return;
        if (edit) closeEdit(false);
    paused = true;
    keys.clear();
    firing = trigger = jump = false;
    touchSide = touchForward = 0;
    overlay.hidden = false;
    if (document.pointerLockElement === canvas) document.exitPointerLock();
    byId('match-resume').focus();
  }

  function resume() {
    if (!running) return;
    if (touch || unlocked || document.pointerLockElement === canvas) {
      paused = false;
      overlay.hidden = true;
      canvas.focus({ preventScroll: true });
      return;
    }
    try {
      const request = canvas.requestPointerLock();
      if (request?.catch) request.catch(useDrag);
    } catch { useDrag(); }
  }

  function useDrag() {
    if (!running || document.pointerLockElement === canvas) return;
    unlocked = true;
    byId('match-instructions').textContent = 'Arrasta com o botão direito para apontar · clique esquerdo para disparar';
    resume();
  }

  function look(dx, dy) {
    player.yaw = (player.yaw + dx * .0031) % (Math.PI * 2);
    player.pitch = clamp(player.pitch - dy * .0028, -1.12, .94);
  }

  function resetInput() {
    keys.clear();
    firing = trigger = jump = false;
  }

  document.addEventListener('pointerlockchange', () => {
    if (!running) return;
    if (document.pointerLockElement === canvas) { lookAfter = performance.now() + 160; resume(); }
    else if (!touch && !unlocked) pause();
  });
  document.addEventListener('pointerlockerror', useDrag);
  addEventListener('blur', resetInput);
 addEventListener('keydown', event => {
    if (!running) return;
    if (event.code === 'Escape' && !paused) { pause(); return; }
    if (paused) return;
    if (edit) {
      // A editar podes andar, saltar e correr. Enter / tecla de editar confirma, Backspace cancela, tecla de recarregar fecha a peça toda.
      if (event.code === 'Enter' || event.code === binds.edit) { event.preventDefault(); closeEdit(true); return; }
      if (event.code === 'Backspace') { event.preventDefault(); closeEdit(false); return; }
      if (event.code === binds.reload) { edit.holes = 0; return; }
    }
    if ([binds.jump, 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(event.code)) event.preventDefault();
    keys.add(event.code);
    if (event.repeat) return;
    if (event.code === binds.jump) jump = true;
        if (edit) return; // a editar não trocas de ferramenta
    const bound = TOOLS.find(name => binds[name] === event.code);
    if (bound) choose(bound);
    if (event.code === binds.reload) reload();
  });
  addEventListener('keyup', event => keys.delete(event.code));
  addEventListener('wheel', event => {
            if (running && !paused && !edit && Math.abs(event.deltaY) > 2) cycle(event.deltaY > 0 ? 1 : -1);
  }, { passive: true });
  document.addEventListener('mousemove', event => {
    if (!running || paused || performance.now() < lookAfter || Math.max(Math.abs(event.movementX), Math.abs(event.movementY)) > 240) return;
    if (document.pointerLockElement === canvas || (unlocked && event.buttons & 2)) look(event.movementX, event.movementY);
  });
  canvas.addEventListener('contextmenu', event => event.preventDefault());
  canvas.addEventListener('mousedown', event => {
    if (running && !paused && event.button === 0 && !touch) firing = trigger = true;
  });
  addEventListener('mouseup', event => { if (event.button === 0) firing = false; });
  byId('match-resume').addEventListener('click', resume);
  byId('match-exit').addEventListener('click', stop);
  byId('touch-menu').addEventListener('click', pause);
  for (const button of buttons) button.addEventListener('click', () => choose(button.dataset.tool));

  function touchDrag(element, onMove, onEnd) {
    let pointer = null, x, y;
    element.addEventListener('pointerdown', event => {
      if (!running || paused || event.pointerType === 'mouse' || pointer !== null) return;
      pointer = event.pointerId;
      x = event.clientX; y = event.clientY;
      element.setPointerCapture(pointer);
      onMove(0, 0, 0, 0);
    });
    element.addEventListener('pointermove', event => {
      if (pointer !== event.pointerId) return;
      onMove(event.clientX - x, event.clientY - y, event.movementX, event.movementY);
    });
    element.addEventListener('lostpointercapture', event => {
      if (event.pointerId !== pointer) return;
      pointer = null;
      onEnd();
    });
  }

  const stick = byId('touch-stick'), knob = stick.firstElementChild;
  touchDrag(stick, (dx, dy) => {
    const length = Math.max(35, Math.hypot(dx, dy));
    touchSide = dx / length; touchForward = -dy / length;
    knob.style.transform = `translate(${touchSide * 28}px,${-touchForward * 28}px)`;
  }, () => { touchSide = touchForward = 0; knob.style.transform = ''; });
  let aimX = 0, aimY = 0;
  touchDrag(byId('touch-look'), (dx, dy) => {
    look(dx - aimX, dy - aimY);
    aimX = dx; aimY = dy;
  }, () => { aimX = aimY = 0; });
  const fireButton = byId('touch-fire');
  fireButton.addEventListener('pointerdown', event => {
    if (paused) return;
    fireButton.setPointerCapture(event.pointerId);
    firing = trigger = true;
  });
  fireButton.addEventListener('lostpointercapture', () => { firing = false; });
  byId('touch-jump').addEventListener('pointerdown', () => { if (!paused) jump = true; });
  byId('touch-reload').addEventListener('pointerdown', () => { if (!paused) reload(); });

  /* ---------- feedback ---------- */
  const marker = byId('match-hit'), hurt = byId('match-hurt'), numbers = byId('match-numbers');
  function hitFeedback(amount, head, broke) {
    marker.classList.remove('on', 'head');
    void marker.offsetWidth;
    marker.classList.add('on');
    if (head) marker.classList.add('head');
    const number = document.createElement('span');
    number.textContent = amount;
    number.className = head ? 'head' : broke ? 'shield' : '';
    number.style.setProperty('--dx', `${(Math.random() - .5) * 70}px`);
    numbers.appendChild(number);
    setTimeout(() => number.remove(), 750);
  }
  function hurtFeedback() {
    hurt.classList.remove('on');
    void hurt.offsetWidth;
    hurt.classList.add('on');
  }

  /* ---------- world ---------- */
  function activePieces() {
    const merged = new Map(localPieces);
    for (const [key, piece] of botPieces) if (!merged.has(key)) merged.set(key, piece);
    for (const peer of remote.values()) for (const piece of peer.pieces) {
      const key = pieceKey(piece);
      if (!merged.has(key)) merged.set(key, piece);
    }
    return merged;
  }

  function opponents() {
    return bot ? [bot] : [...remote.values()];
  }

  function nextPiece(pieces, enemies) {
    if (!isBuild(tool) || !player.hp) return null;
    const piece = placement(player, tool, pieces);
    if (!piece || pieces.has(pieceKey(piece))) return null;
    if (piece.type === 'wall' && enemies.some(enemy => enemy.hp > 0 && wallHitsActor(piece, enemy))) return null;
    return piece;
  }

    // Ferramenta Editar (como no Fortnite): aponta a uma peça tua e aparece a grelha 3x3 sobre ela.
  // Clica para começar; clica ou arrasta nos quadrados para os abrir/fechar; Enter confirma.
  const editHint = byId('edit-hint');
  let editAimed = null;
  function editPick(pieces) {
    const pose = view.cameraPose(player, pieces), hit = traceEdit(pose.origin, pose.forward, pieces, 12);
    const piece = hit.obstacle && localPieces.get(hit.obstacle);
    // Só peças perto e à tua frente (como no Fortnite), nunca do outro lado do mapa.
    if (!piece || Math.hypot(hit.point[0] - player.x, hit.point[1] - player.h - 1, hit.point[2] - player.z) > 6.5) return null;
    return { piece, bit: tileAt(piece, hit.point) };
  }
  function openEdit(aim) {
    edit = { piece: aim.piece, holes: aim.piece.holes | 0, hover: aim.bit, mode: null, last: aim.bit };
    editHint.hidden = false;
  }
  function closeEdit(apply) {
    if (edit && apply) edit.piece.holes = edit.holes;
    edit = null;
    editHint.hidden = true;
  }
  function updateEdit(aim) {
    if (localPieces.get(pieceKey(edit.piece)) !== edit.piece) { closeEdit(false); return; }
        // Podes andar enquanto editas, mas se te afastares demasiado a edição cancela.
    const [px, pz] = pieceCenter(edit.piece);
    if (Math.hypot(px - player.x, pz - player.z) > 9) { closeEdit(false); return; }
    edit.hover = aim && aim.piece === edit.piece ? aim.bit : -1;
    if (!firing) { edit.mode = null; edit.last = -1; }
    if (edit.hover < 0 || !(trigger || (firing && edit.hover !== edit.last))) return;
    if (edit.mode === null) edit.mode = edit.holes >> edit.hover & 1 ? 0 : 1;
    edit.holes = edit.mode ? edit.holes | 1 << edit.hover : edit.holes & ~(1 << edit.hover);
    edit.last = edit.hover;
  }

  function addPiece(store, piece, pieces) {
    const key = pieceKey(piece);
    const placed = { ...piece, hp: PIECE_HP[piece.type], born: now, holes: piece.holes ?? 0 };
    store.set(key, placed);
    pieces?.set(key, placed);
    const limit = store === botPieces ? 24 : MAX_PIECES;
    while (store.size > limit) {
      const oldest = store.keys().next().value;
      store.delete(oldest);
      pieces?.delete(oldest);
    }
  }

  function damagePiece(key, amount, point) {
    for (const store of [localPieces, botPieces]) {
      const piece = store.get(key);
      if (!piece) continue;
      piece.hp -= amount;
      if (piece.hp <= 0) {
        store.delete(key);
        if (point) for (let index = 0; index < 3; index++) view.chip(point.map(value => value + (Math.random() - .5) * .8), '#c48f55', now);
      }
      return;
    }
  }

  function damage(target, amount, attacker) {
    if (!target.hp) return;
    const absorbed = Math.min(target.shield || 0, amount);
    target.shield = (target.shield || 0) - absorbed;
    target.hp = Math.max(0, target.hp - (amount - absorbed));
    if (target === player) hurtFeedback();
    if (target === bot && attacker === player) botReact();
    if (target.hp) return;
    target.dead = 2.2;
    target.using = false;
    if (attacker === player) {
      player.score++;
      onElimination();
    } else if (attacker === bot) bot.score++;
    else if (target === player && room) room.emit('kill', { to: attacker.id });
  }

  // Resolve a volley (1 bullet, 9 pellets or a pickaxe swing) from `muzzle`.
  function volley(shooter, weaponId, muzzle, shots, pieces, targets, color, applyDamage) {
    const weapon = WEAPONS[weaponId], dealt = new Map();
    let head = false;
    for (const shot of shots) {
      const hit = trace(muzzle, shot, pieces, targets, weapon.range);
      if (weaponId !== 'pickaxe') view.effect(muzzle, hit.point, color, hit.obstacle || hit.target, now);
      else if (hit.obstacle || hit.target) view.chip(hit.point, hit.target ? '#ffffff' : '#e9c48f', now);
      if (hit.target) {
        dealt.set(hit.target, (dealt.get(hit.target) || 0) + (hit.head ? weapon.head : weapon.body));
        head ||= hit.head;
      }
      if (hit.obstacle && hit.obstacle !== 'arena') damagePiece(hit.obstacle, weapon.build, hit.point);
    }
    for (const [target, amount] of dealt) {
      const shielded = (target.shield || 0) > 0;
      if (applyDamage) damage(target, amount, shooter);
      if (shooter === player) hitFeedback(amount, head, shielded);
    }
  }

  function fire(shooter, weaponId, pose, pieces, targets, spread) {
    const weapon = WEAPONS[weaponId];
    const muzzle = weaponId === 'pickaxe' ? [shooter.x, shooter.h + 1.35, shooter.z] : muzzleOf(shooter);
    let base;
    if (weaponId === 'pickaxe') base = pose.forward;
    else {
      const sight = trace(pose.origin, pose.forward, pieces, targets);
      base = unit(sight.point.map((value, index) => value - muzzle[index]));
    }
    const shots = [];
    for (let index = 0; index < weapon.pellets; index++) shots.push(index === 0 && weapon.pellets > 1 ? base : jitter(base, spread));
    shooter.recoil = now + .11;
    const color = shooter === player ? settings.bullet : '#ff966e';
    volley(shooter, weaponId, muzzle, shots, pieces, targets, color, !room || shooter !== player);
    if (room && shooter === player) room.emit('arena-shot', { muzzle, shots, weapon: weaponId, color });
  }

  function reload() {
    const weapon = WEAPONS[tool];
    if (!weapon?.mag || player.reloading || player.ammo[tool] >= weapon.mag || !player.hp) return;
    player.reloading = tool;
    player.reloadUntil = now + weapon.reload;
  }

  function updateWeapon(pieces, enemies) {
    if (player.reloading && now >= player.reloadUntil) {
      player.ammo[player.reloading] = WEAPONS[player.reloading].mag;
      player.reloading = null;
    }
    if (tool === 'mini') {
      if (player.using && now >= player.useUntil) {
        player.using = false;
        player.minis--;
        player.shield = Math.max(player.shield, Math.min(MINI.cap, player.shield + MINI.amount));
      }
      if (trigger && !player.using && player.minis > 0 && player.shield < MINI.cap) {
        player.using = true;
        player.useUntil = now + MINI.use;
      }
      return;
    }
    const weapon = WEAPONS[tool];
    if (tool === 'scar' && !firing) player.bloom = Math.max(0, player.bloom - .1 * (1 / 60));
    if (!(firing || trigger) || now < lastShot) return;
    if (weapon.mag) {
      if (player.reloading) return;
      if (player.ammo[tool] <= 0) { reload(); return; }
      player.ammo[tool]--;
    }
    lastShot = now + weapon.rate;
    if (tool === 'pickaxe') player.swingAt = now;
    const spread = tool === 'scar' ? weapon.spread + player.bloom + (player.moving ? .01 : 0) + (player.grounded ? 0 : .02) : weapon.spread;
    fire(player, tool, view.cameraPose(player, pieces), pieces, enemies, spread);
    if (tool === 'scar') player.bloom = Math.min(weapon.bloomMax, player.bloom + weapon.bloom);
    if (weapon.mag && player.ammo[tool] <= 0) reload();
  }

  /* ---------- training bot ---------- */
  function botReact() {
    if (now < botBuildAt || !bot.hp) return;
    botBuildAt = now + 1.6 + Math.random();
    const pieces = activePieces();
    const wall = placement({ ...bot, pitch: 0 }, 'wall', pieces);
    if (wall && !pieces.has(pieceKey(wall)) && !wallHitsActor(wall, player)) addPiece(botPieces, wall, null);
    if (Math.random() < .35) {
      const ramp = placement({ ...bot, pitch: 0 }, 'ramp', pieces);
      if (ramp && !pieces.has(pieceKey(ramp))) addPiece(botPieces, ramp, null);
    }
  }

  function updateBot(dt, pieces) {
    if (!bot.hp) { bot.dead -= dt; if (bot.dead <= 0) respawn(bot); return; }
    const dx = player.x - bot.x, dz = player.z - bot.z;
    const distance = Math.hypot(dx, dz) || 1;
    bot.yaw = Math.atan2(dx, -dz);
    bot.pitch = Math.atan2(player.h - bot.h, distance);
    bot.slot = distance < 9 ? 'shotgun' : 'scar';
    const advance = distance > 10 ? 4.3 : distance < 5 ? -3.5 : .9;
    const strafe = Math.sin(now * 1.8) * 2.3;
    move(bot, (dx * advance - dz * strafe) / distance * dt, (dz * advance + dx * strafe) / distance * dt, Math.random() < dt * .32, dt, pieces);
    if (now < botShot || !player.hp || distance > 40) return;
    const shotgun = bot.slot === 'shotgun';
    botShot = now + (shotgun ? 1.1 : .5) + Math.random() * .4;
    const origin = [bot.x, bot.h + 1.4, bot.z];
    const forward = unit([player.x - origin[0] + (Math.random() - .5) * 2.2, player.h + 1.1 - origin[1] + (Math.random() - .5) * 1.3, player.z - origin[2] + (Math.random() - .5) * 2.2]);
    fire(bot, bot.slot, { origin, forward }, pieces, [player], shotgun ? .11 : .02);
  }

  /* ---------- online ---------- */
  function sync(list, activeRoom) {
    if (!running || room !== activeRoom) return;
    const present = new Set();
    for (const entry of list) {
      if (entry.isMe && entry.sameTab) { myPeer = entry.peer; continue; }
      const data = entry.presence?.arena;
      if (!data || ![data.x, data.z, data.h, data.yaw, data.pitch, data.hp].every(Number.isFinite)) continue;
      present.add(entry.peer);
      const peer = remote.get(entry.peer) || actor(entry.peer, data.x, data.z, data.yaw, getSkin(data.skin).id, safeColor(data.color));
      peer.moving = Math.hypot(data.x - peer.x, data.z - peer.z) > .08;
      if (data.act && !peer.act) peer.swingAt = performance.now() / 1000;
      Object.assign(peer, { x: clamp(data.x, 0, WIDTH), z: clamp(data.z, 0, LENGTH), h: clamp(data.h, 0, 20),
        yaw: data.yaw, pitch: clamp(data.pitch, -1.2, 1.2), hp: clamp(data.hp, 0, 100), shield: clamp(Number(data.shield) || 0, 0, 100),
        score: clamp(Number(data.score) || 0, 0, 999), grounded: Boolean(data.grounded), color: safeColor(data.color),
        skin: getSkin(data.skin).id, slot: TOOLS.includes(data.slot) ? data.slot : 'scar', using: Boolean(data.using), act: Boolean(data.act) });
      peer.pieces = [];
      if (Array.isArray(data.pieces)) for (const piece of data.pieces.slice(0, MAX_PIECES)) {
        if (!validPiece(piece)) continue;
        peer.pieces.push({ ...cleanPiece(piece), hp: clamp(Number(piece.hp) || PIECE_HP[piece.type], 1, PIECE_HP[piece.type]) });
      }
      remote.set(entry.peer, peer);
    }
    for (const id of remote.keys()) if (!present.has(id)) remote.delete(id);
  }

  function connect(activeRoom) {
    activeRoom.onPeers(event => sync(event.peers, activeRoom));
    sync(activeRoom.peers(), activeRoom);
    activeRoom.on('arena-shot', event => {
      const sender = remote.get(event.peer), data = event.data;
      const vector = value => Array.isArray(value) && value.length === 3 && value.every(Number.isFinite);
      if (!running || room !== activeRoom || !sender || !data || !WEAPONS[data.weapon] || !vector(data.muzzle) ||
        !Array.isArray(data.shots) || !data.shots.length || data.shots.length > WEAPONS[data.weapon].pellets || !data.shots.every(vector)) return;
      if (Math.hypot(data.muzzle[0] - sender.x, data.muzzle[1] - sender.h - 1.4, data.muzzle[2] - sender.z) > 5) return;
      sender.recoil = now + .11;
      volley(sender, data.weapon, data.muzzle, data.shots.map(unit), activePieces(), [player], safeColor(data.color), true);
    });
    activeRoom.on('kill', event => {
      if (running && room === activeRoom && myPeer && event.data?.to === myPeer && remote.has(event.peer)) {
        player.score++;
        onElimination();
      }
    });
  }

  /* ---------- HUD ---------- */
  const hud = {
    hp: byId('match-hp'), hpBar: byId('match-life'), shield: byId('match-shield'), shieldBar: byId('match-shield-bar'),
    score: byId('match-score'), rival: byId('match-rival'), mode: byId('match-mode'),
    progress: byId('match-progress'), progressLabel: byId('match-progress-label'), progressBar: byId('match-progress-bar'),
    ammo: byId('match-ammo'), slots: Object.fromEntries(SLOTS.map(slot => [slot, byId(`slot-${slot}`)])),
  };
  function updateHud(enemies) {
    hud.hp.textContent = player.hp;
    hud.hpBar.style.width = `${player.hp}%`;
    hud.shield.textContent = Math.round(player.shield);
    hud.shieldBar.style.width = `${player.shield}%`;
    hud.score.textContent = String(player.score).padStart(2, '0');
    hud.rival.textContent = String(Math.max(0, ...enemies.map(enemy => enemy.score))).padStart(2, '0');
    hud.mode.textContent = bot ? 'TREINO COM BOT' : enemies.length ? 'DUELO ONLINE' : 'À ESPERA DE RIVAL';
    hud.slots.shotgun.textContent = player.reloading === 'shotgun' ? '…' : `${player.ammo.shotgun}`;
    hud.slots.scar.textContent = player.reloading === 'scar' ? '…' : `${player.ammo.scar}`;
    hud.slots.mini.textContent = `×${player.minis}`;
    hud.slots.pickaxe.textContent = '∞';
    const weapon = WEAPONS[tool];
    hud.ammo.hidden = !weapon?.mag;
    if (weapon?.mag) hud.ammo.innerHTML = `<b>${player.ammo[tool]}</b> / ${weapon.mag}`;
    let label = '', amount = 0;
    if (player.reloading) { label = 'A recarregar'; amount = 1 - (player.reloadUntil - now) / WEAPONS[player.reloading].reload; }
    else if (player.using) { label = 'A beber Mini'; amount = 1 - (player.useUntil - now) / MINI.use; }
    hud.progress.hidden = !label;
    if (label) { hud.progressLabel.textContent = label; hud.progressBar.style.width = `${clamp(amount, 0, 1) * 100}%`; }
  }

  function frame(timestamp) {
    if (!running) return;
    const time = timestamp / 1000, dt = Math.min(.033, time - lastFrame || 0);
    lastFrame = now = time;
    const pieces = activePieces(), enemies = opponents();
    let preview = null;
    if (!paused) {
      if (player.hp) {
        const right = (keys.has(binds.right) || keys.has('ArrowRight') ? 1 : 0) - (keys.has(binds.left) || keys.has('ArrowLeft') ? 1 : 0) + touchSide;
        const forward = (keys.has(binds.forward) || keys.has('ArrowUp') ? 1 : 0) - (keys.has(binds.back) || keys.has('ArrowDown') ? 1 : 0) + touchForward;
        const speed = (keys.has(binds.sprint) ? 8.4 : 6.1) * (player.using ? .5 : 1) * dt / Math.max(1, Math.hypot(right, forward));
        move(player, (right * Math.cos(player.yaw) + forward * Math.sin(player.yaw)) * speed,
          (right * Math.sin(player.yaw) - forward * Math.cos(player.yaw)) * speed, jump, dt, pieces);
       const aim = tool === 'edit' ? editPick(pieces) : null;
        editAimed = edit ? null : aim;
        preview = tool === 'edit' ? null : nextPiece(pieces, enemies);
        if (tool === 'edit') {
          if (edit) updateEdit(aim);
          else if (aim && trigger) openEdit(aim);
        } else if (isBuild(tool)) {
          // Clique para pôr, mantém o clique para construir sem parar.
          if (preview && (trigger || (firing && time >= buildAt))) {
            addPiece(localPieces, preview, pieces);
            buildAt = time + .1;
            preview = nextPiece(pieces, enemies);
          }
        } else updateWeapon(pieces, enemies);
      } else {
        if (edit) closeEdit(false);
        editAimed = null;
        player.dead -= dt;
        if (player.dead <= 0) { respawn(player); choose(tool); }
                if (edit) closeEdit(false);
        editAimed = null;
      }
      jump = trigger = false;
      if (bot) updateBot(dt, pieces);
    }
    if (room && time >= sent) {
      sent = time + .085;
      const { x, z, h, yaw, pitch, hp, shield, score, grounded, color, skin, using } = player;
      room.presence({ arena: { x, z, h, yaw, pitch, hp, shield, score, grounded, color, skin, using, slot: tool,
        act: time - player.swingAt < .3, pieces: [...localPieces.values()].map(cleanPiece) } });
    }
    byId('match-status').hidden = player.hp > 0;
    byId('match-crosshair').hidden = !settings.crosshair || !player.hp || paused;
    if (time >= hudUntil) { hudUntil = time + .08; updateHud(enemies); }
    const editState = paused ? null : edit ? { piece: edit.piece, holes: edit.holes, hover: edit.hover } : editAimed ? { piece: editAimed.piece, holes: editAimed.piece.holes | 0, hover: editAimed.bit } : null;
    view.draw(player, enemies, activePieces(), preview, { grid: settings.grid }, time, editState);
    requestAnimationFrame(frame);
  }

  function start(options, activeRoom) {
    if (running) return;
    view ||= createView(canvas);
    settings = options;
    binds = { ...DEFAULT_BINDS, ...(options.binds || {}) };
    room = activeRoom;
    myPeer = null;
    player = actor('local', 34, 38, 0, getSkin(options.skin).id, safeColor(options.bullet));
    const rivals = SKINS.filter(skin => skin.id !== player.skin);
    bot = room ? null : actor('bot', 34, 10, Math.PI, rivals[Math.floor(Math.random() * rivals.length)].id, '#ff966e');
    localPieces.clear();
    botPieces.clear();
    remote.clear();
    sent = lastShot = lastFrame = hudUntil = buildAt = 0;
    now = performance.now() / 1000;
    botShot = now + 2.5;
    botBuildAt = 0;
    running = true;
    unlocked = false;
    edit = null;
    editAimed = null;
    editHint.hidden = true;
    shell.classList.toggle('touch', touch);
    shell.hidden = false;
    byId('match-instructions').textContent = touch ? 'Comando esquerdo para andar · arrasta à direita para mirar' : 'WASD para andar · rato para mirar · Espaço para saltar';
    choose('scar');
    pause();
    if (room) connect(room);
    requestAnimationFrame(frame);
  }

  function stop() {
    running = false;
    resetInput();
    if (document.pointerLockElement === canvas) document.exitPointerLock();
    shell.hidden = true;
    onExit(player.score);
    room = null;
  }

  return { start, stop };
}
