// Arena geometry, building grid and collision.
//
// Building grid (genre-style): the court is split into TILE×TILE cells stacked in LEVELS of RISE height.
// - floor  → one per cell per level (key f,col,row,level)
// - ramp / cone → share one "slope" slot per cell per level (key s,col,row,level), so a ramp and a cone can
//   never sit inside each other
// - wall   → lives on a cell EDGE, not inside the cell (key w<axis>,col,row,level). turn 0 = edge along X at
//   z = row*TILE, turn 1 = edge along Z at x = col*TILE. Two neighbouring cells share the same edge, so two walls
//   can never overlap either.
export const WIDTH = 64, LENGTH = 48, TILE = 4, RISE = 3, LEVELS = 6;
export const COLS = WIDTH / TILE, ROWS = LENGTH / TILE;
export const AVATAR_HEIGHT = 1.88, CONE_RISE = 1.4, FLOOR_TOP = .18;
export const BUILD_TYPES = ['wall', 'floor', 'ramp', 'cone'];
export const PIECE_HP = { wall: 150, floor: 140, ramp: 140, cone: 140 };
export const MAX_PIECES = 60;
// Cone editado: se escolheres uma fila inteira de 3 quadrados (frente, trás, esquerda ou direita) o cone vira uma rampa
// que sobe para esse lado. Bits da grelha 3x3: linha*3+coluna (linha 0 = lado -Z da peça, coluna 0 = lado -X).
export const CONE_RAMP = RISE / 2;
export const CONE_RAMPS = { 7: [0, -1], 448: [0, 1], 73: [-1, 0], 292: [1, 0] };
// Rebindable controls (KeyboardEvent.code values). Esc is reserved for pause.
export const DEFAULT_BINDS = { forward: 'KeyW', back: 'KeyS', left: 'KeyA', right: 'KeyD', jump: 'Space', sprint: 'ShiftLeft', reload: 'KeyR',
  pickaxe: 'Digit1', shotgun: 'Digit2', scar: 'Digit3', mini: 'Digit4', wall: 'KeyQ', floor: 'KeyE', ramp: 'KeyF', cone: 'KeyC', edit: 'KeyG' };
export const BIND_LABELS = { forward: 'Andar em frente', back: 'Andar para trás', left: 'Esquerda', right: 'Direita', jump: 'Saltar', sprint: 'Correr', reload: 'Recarregar',
  pickaxe: 'Picareta', shotgun: 'Shotgun', scar: 'SCAR', mini: 'Mini', wall: 'Parede', floor: 'Chão', ramp: 'Rampa', cone: 'Cone', edit: 'Editar peças' };
export const COVER = [
  [12, 16, 5, 2.2, 3], [52, 32, 5, 2.2, 3],
  [16, 34, 3, 1.35, 4], [48, 14, 3, 1.35, 4],
];
// Facing directions for turn 0..3: north (-Z), east (+X), south (+Z), west (-X).
export const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];
export const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
export const direction = (yaw, pitch = 0) => [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)];
export const facing = yaw => ((Math.round(yaw / (Math.PI / 2)) % 4) + 4) % 4;
export const pieceKey = ({ type, col, row, level, turn }) =>
  type === 'wall' ? `w${turn},${col},${row},${level}` : `${type === 'floor' ? 'f' : 's'},${col},${row},${level}`;
export const center = ({ col, row }) => [(col + .5) * TILE, (row + .5) * TILE];
export function pieceCenter(piece) {
  if (piece.type !== 'wall') return center(piece);
  return piece.turn === 0 ? [(piece.col + .5) * TILE, piece.row * TILE] : [piece.col * TILE, (piece.row + .5) * TILE];
}

export function validPiece(piece) {
  if (!piece || !BUILD_TYPES.includes(piece.type) || ![piece.col, piece.row, piece.level, piece.turn].every(Number.isInteger)) return false;
  if (piece.level < 0 || piece.level >= LEVELS) return false;
  if (piece.type === 'wall') {
    if (piece.turn === 0) {
      if (piece.col < 0 || piece.col >= COLS || piece.row < 0 || piece.row > ROWS) return false;
      return piece.level > 0 || (piece.row > 0 && piece.row < ROWS); // the arena fence already covers level 0
    }
    if (piece.turn !== 1 || piece.col < 0 || piece.col > COLS || piece.row < 0 || piece.row >= ROWS) return false;
    return piece.level > 0 || (piece.col > 0 && piece.col < COLS);
  }
  return piece.col >= 0 && piece.col < COLS && piece.row >= 0 && piece.row < ROWS && piece.turn >= 0 && piece.turn < 4;
}

export function localPoint(piece, x, z) {
  const [cx, cz] = center(piece);
  const dx = x - cx, dz = z - cz;
  return [[dx, dz], [dz, -dx], [-dx, -dz], [-dz, dx]][piece.turn];
}

// Editing: while IGNORE_HOLES is on (aim trace of the edit tool) holes still count as solid, so a hole can be closed again.
let IGNORE_HOLES = false;
export function traceEdit(origin, vector, pieces, maxDistance = 8) {
  IGNORE_HOLES = true;
  try { return trace(origin, vector, pieces, [], maxDistance); } finally { IGNORE_HOLES = false; }
}
// Which of the piece's 9 panels (bit index) is at a world point. Walls: row 0 = bottom. Others: top-down grid in the piece's own frame.
export function tileAt(piece, point) {
  const [x, y, z] = point, third = TILE / 3;
  if (piece.type === 'wall') {
    const along = piece.turn === 0 ? x : z, start = (piece.turn === 0 ? piece.col : piece.row) * TILE;
    return tileOf(y - piece.level * RISE, RISE / 3) * 3 + tileOf(along - start, third);
  }
  const [side, depth] = localPoint(piece, x, z);
  return tileOf(depth + TILE / 2, third) * 3 + tileOf(side + TILE / 2, third);
}

// Walkable top of a cell piece at (x, z), or null when outside it.
function surface(piece, x, z) {
  if (piece.type === 'wall') return null;
  const [side, depth] = localPoint(piece, x, z);
  if (Math.abs(side) > TILE / 2 || Math.abs(depth) > TILE / 2) return null;
  const rampDir = piece.type === 'cone' ? CONE_RAMPS[piece.holes | 0] : undefined;
  if (!rampDir && !IGNORE_HOLES && (piece.holes | 0) >> (tileOf(depth + TILE / 2, TILE / 3) * 3 + tileOf(side + TILE / 2, TILE / 3)) & 1) return null;
  const base = piece.level * RISE;
  if (piece.type === 'floor') return base + FLOOR_TOP;
  // Escada: 12 degraus, o chão é mesmo o topo de cada degrau (por isso não afundas nos degraus).
  if (piece.type === 'ramp') return base + (clamp(Math.floor((TILE / 2 - depth) / (TILE / 12)), 0, 11) + 1) * RISE / 12;
  if (rampDir) return base + (TILE / 2 + rampDir[0] * side + rampDir[1] * depth) / TILE * CONE_RAMP;
  return base + (1 - Math.max(Math.abs(side), Math.abs(depth)) / (TILE / 2)) * CONE_RISE;
}return base + (1 - Math.max(Math.abs(side), Math.abs(depth)) / (TILE / 2)) * CONE_RISE;


function support(x, z, limit, pieces) {
  let floor = 0;
  for (const piece of pieces.values()) {
    const height = surface(piece, x, z);
    if (height !== null && height <= limit) floor = Math.max(floor, height);
  }
  for (const [cx, cz, width, height, depth] of COVER) {
    if (height <= limit && Math.abs(x - cx) < width / 2 && Math.abs(z - cz) < depth / 2) floor = Math.max(floor, height);
  }
  return floor;
}

// Lowest underside of any piece above the given head height.
function ceiling(x, z, head, pieces) {
  let top = Infinity;
  for (const piece of pieces.values()) {
    const height = surface(piece, x, z);
    if (height !== null && height - .3 >= head - .05) top = Math.min(top, height - .3);
  }
  return top;
}

const tileOf = (value, size) => clamp(Math.floor(value / size), 0, 2);
// True when every panel touched by a body (feet..head, ±.3 sideways) is a hole.
function wallOpen(piece, along, feet, head) {
  const holes = piece.holes | 0;
  if (!holes) return false;
  const start = (piece.turn === 0 ? piece.col : piece.row) * TILE, base = piece.level * RISE;
  for (let c = tileOf(along - .3 - start, TILE / 3); c <= tileOf(along + .3 - start, TILE / 3); c++)
    for (let r = tileOf(feet - base, RISE / 3); r <= tileOf(head - base, RISE / 3); r++)
      if (!(holes >> (r * 3 + c) & 1)) return false;
  return true;
}
// Bullets: is this exact point inside a hole?
function wallHole(piece, x, y, z) {
  const holes = piece.holes | 0;
  if (!holes || IGNORE_HOLES) return false;
  const along = piece.turn === 0 ? x : z, start = (piece.turn === 0 ? piece.col : piece.row) * TILE;
  return Boolean(holes >> (tileOf(y - piece.level * RISE, RISE / 3) * 3 + tileOf(along - start, TILE / 3)) & 1);
}

function wallSlab(piece, x, z) {
  const along = piece.turn === 0 ? x : z;
  const start = (piece.turn === 0 ? piece.col : piece.row) * TILE;
  const across = piece.turn === 0 ? z - piece.row * TILE : x - piece.col * TILE;
  return { inside: along > start - .3 && along < start + TILE + .3 && Math.abs(across) < .45, across };
}

// Walls block movement into them; an actor already overlapping a wall (e.g. one just built on top of
// them) can still walk out, so nobody gets stuck inside a structure.
function blocked(px, pz, x, h, z, pieces) {
  for (const [cx, cz, width, height, depth] of COVER) {
    if (h < height - .02 && Math.abs(x - cx) < width / 2 + .28 && Math.abs(z - cz) < depth / 2 + .28) return true;
  }
  for (const piece of pieces.values()) {
    if (piece.type === 'wall') {
      const base = piece.level * RISE;
      if (h >= base + RISE || h + AVATAR_HEIGHT <= base) continue;
      const next = wallSlab(piece, x, z);
      if (!next.inside) continue;
      if (wallOpen(piece, piece.turn === 0 ? x : z, h, h + AVATAR_HEIGHT)) continue;
      const previous = wallSlab(piece, px, pz);
      const crossed = previous.across !== 0 && Math.sign(next.across) !== Math.sign(previous.across);
      if (!previous.inside || crossed || Math.abs(next.across) < Math.abs(previous.across) - 1e-5) return true;
    } else {
      // Ramps, cones and floors are solid from the side and from underneath.
      const height = surface(piece, x, z);
      if (height !== null && height > h + .42 && height - .3 < h + AVATAR_HEIGHT - .05) {
        const before = surface(piece, px, pz);
        if (before === null || before <= h + .42 || before - .3 >= h + AVATAR_HEIGHT - .05) return true;
      }
    }
  }
  return false;
}

export function move(actor, dx, dz, jump, dt, pieces) {
  actor.moving = Math.hypot(dx, dz) > .01;
  const moveAxis = (nextX, nextZ) => {
    const nextFloor = support(nextX, nextZ, actor.h + (actor.grounded ? .42 : .02), pieces);
    if (blocked(actor.x, actor.z, nextX, Math.max(actor.h, nextFloor), nextZ, pieces)) return;
    actor.x = nextX;
    actor.z = nextZ;
    if (actor.grounded && Math.abs(nextFloor - actor.h) <= .42) actor.h = nextFloor;
  };
  moveAxis(clamp(actor.x + dx, .4, WIDTH - .4), actor.z);
  moveAxis(actor.x, clamp(actor.z + dz, .4, LENGTH - .4));

  if (jump && actor.grounded) {
    actor.vy = 7.6;
    actor.grounded = false;
  }
  actor.vy -= 19 * dt;
  let nextHeight = actor.h + actor.vy * dt;
  if (actor.vy > 0) {
    const top = ceiling(actor.x, actor.z, actor.h + AVATAR_HEIGHT, pieces);
    if (nextHeight + AVATAR_HEIGHT > top) { nextHeight = Math.max(actor.h, top - AVATAR_HEIGHT); actor.vy = 0; }
  }
  const floor = support(actor.x, actor.z, actor.h + .02, pieces);
  actor.grounded = actor.vy <= 0 && nextHeight <= floor;
  actor.h = actor.grounded ? floor : nextHeight;
  if (actor.grounded) actor.vy = 0;
}

const cellOf = (x, z) => [Math.floor(x / TILE), Math.floor(z / TILE)];

// Where the next piece of `type` goes for this actor (or null). The result is always a valid grid slot;
// the caller rejects it if that slot is already taken.
export function placement(actor, type, pieces = new Map()) {
  if (!BUILD_TYPES.includes(type) || actor.h >= RISE * LEVELS) return null;
  const turn = facing(actor.yaw), [fx, fz] = DIRS[turn];
  const [col, row] = cellOf(actor.x, actor.z);
  const baseLevel = Math.max(0, Math.floor((actor.h + .2) / RISE));
  let piece;
  if (type === 'wall') {
    // Wall on the edge of the cell you are standing in, on the side you are facing.
    const edge = [[col, row, 0], [col + 1, row, 1], [col, row + 1, 0], [col, row, 1]][turn];
    const level = actor.pitch > .9 ? baseLevel + 1 : baseLevel;
    piece = { type, col: edge[0], row: edge[1], level, turn: edge[2] };
  } else {
    const [aheadCol, aheadRow] = cellOf(actor.x + fx * 2.6, actor.z + fz * 2.6);
    if (type === 'ramp') {
      // Continue an existing ramp: if the cell behind the target holds a ramp going the same way that we are
      // standing on, stack the new one exactly one level higher so stairs line up.
      let level = baseLevel;
      const behind = pieces.get(pieceKey({ type: 'ramp', col: aheadCol - fx, row: aheadRow - fz, level: baseLevel }))
        || pieces.get(pieceKey({ type: 'ramp', col: aheadCol - fx, row: aheadRow - fz, level: baseLevel - 1 }));
      if (behind && behind.type === 'ramp' && behind.turn === turn && actor.h >= behind.level * RISE - .1) level = behind.level + 1;
      piece = { type, col: aheadCol, row: aheadRow, level, turn };
    } else if (actor.pitch > .55) {
      piece = { type, col, row, level: baseLevel + 1, turn };
    } else if (actor.pitch < -.7) {
      piece = { type, col, row, level: type === 'floor' ? Math.round(actor.h / RISE) : baseLevel, turn };
    } else {
      piece = { type, col: aheadCol, row: aheadRow, level: type === 'floor' ? Math.round(actor.h / RISE) : baseLevel, turn };
    }
  }
  return validPiece(piece) ? piece : null;
}

// True when an actor body overlaps the wall slot (used to stop walls being built through enemies).
export function wallHitsActor(piece, actor) {
  if (piece.type !== 'wall') return false;
  const base = piece.level * RISE;
  if (actor.h >= base + RISE || actor.h + AVATAR_HEIGHT <= base) return false;
  const slab = wallSlab(piece, actor.x, actor.z);
  return slab.inside && Math.abs(slab.across) < .4;
}

function obstacleAt(x, y, z, pieces) {
  if (x < 0 || x > WIDTH || z < 0 || z > LENGTH || y < 0) return 'arena';
  for (const [cx, cz, width, height, depth] of COVER) {
    if (y <= height && Math.abs(x - cx) <= width / 2 && Math.abs(z - cz) <= depth / 2) return 'arena';
  }
  if (!pieces.size) return null;
  const col = Math.floor(x / TILE), row = Math.floor(z / TILE), top = Math.floor(y / RISE);
  const fx = x / TILE - col, fz = z / TILE - row, edge = .04;
  for (const level of [top, top - 1]) {
    if (level < 0 || level >= LEVELS) continue;
    if (level === top) {
      const walls = [];
      if (fz < edge) walls.push(`w0,${col},${row},${level}`);
      if (fz > 1 - edge) walls.push(`w0,${col},${row + 1},${level}`);
      if (fx < edge) walls.push(`w1,${col},${row},${level}`);
      if (fx > 1 - edge) walls.push(`w1,${col + 1},${row},${level}`);
      for (const key of walls) {
        const wall = pieces.get(key);
        if (wall && !wallHole(wall, x, y, z)) return key;
      }
    }
    for (const key of [`f,${col},${row},${level}`, `s,${col},${row},${level}`]) {
      const piece = pieces.get(key);
      if (!piece) continue;
      const height = surface(piece, x, z);
      if (height !== null && y <= height + .02 && y >= height - .3) return key;
    }
  }
  return null;
}

export function trace(origin, vector, pieces, targets = [], maxDistance = 85) {
  const [x, y, z] = origin, [vx, vy, vz] = vector;
  let point = origin;
  for (let distance = .08; distance <= maxDistance; distance += .08) {
    point = [x + vx * distance, y + vy * distance, z + vz * distance];
    const [px, py, pz] = point;
    const obstacle = obstacleAt(px, py, pz, pieces);
    if (obstacle) return { point, obstacle, distance };
    for (const target of targets) {
      const head = py > target.h + 1.5, radius = head ? .27 : .42;
      if (target.hp > 0 && py >= target.h + .05 && py <= target.h + AVATAR_HEIGHT && (px - target.x) ** 2 + (pz - target.z) ** 2 <= radius ** 2) {
        return { point, target, head, distance };
      }
    }
  }
  return { point, distance: maxDistance };
}