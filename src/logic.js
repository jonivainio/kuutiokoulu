// Puhdas kuutiologiikka: ei DOMia, ei Bluetoothia. Testattavissa Nodessa.
// Tila on 54 merkin jono järjestyksessä URFDLB. Runkokoordinaatit: U valkoinen, F vihreä, R punainen.
export const FACES = 'URFDLB';
export const OPP = { U: 'D', D: 'U', R: 'L', L: 'R', F: 'B', B: 'F' };
export const SOLVED = 'UUUUUUUUURRRRRRRRRFFFFFFFFFDDDDDDDDDLLLLLLLLLBBBBBBBBB';

const V = {
  U: (r, c) => [[c - 1, 1, r - 1], [0, 1, 0]],
  R: (r, c) => [[1, 1 - r, 1 - c], [1, 0, 0]],
  F: (r, c) => [[c - 1, 1 - r, 1], [0, 0, 1]],
  D: (r, c) => [[c - 1, -1, 1 - r], [0, -1, 0]],
  L: (r, c) => [[-1, 1 - r, c - 1], [-1, 0, 0]],
  B: (r, c) => [[1 - c, 1 - r, -1], [0, 0, -1]],
};
export const FACELETS = [];
for (const f of FACES) for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
  const [pos, normal] = V[f](r, c);
  FACELETS.push({ face: f, pos, normal });
}
export const NORMALS = Object.fromEntries([...FACES].map((f) => [f, V[f](1, 1)[1]]));
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const keyOf = (p, n) => p.map((x) => x + 1).join('') + n.map((x) => x + 1).join('');
const INDEX = Object.fromEntries(FACELETS.map((x, i) => [keyOf(x.pos, x.normal), i]));
export const faceOfNormal = (n) => [...FACES].find((f) => dot(NORMALS[f], n) === 1);

/** FWD[siirto][i]: mihin paikkaan tarra i menee. */
export const FWD = {};
for (const f of FACES) {
  const n = NORMALS[f];
  const rot = (v) => { const c = cross(n, v), d = dot(n, v); return v.map((_, i) => n[i] * d - c[i] + 0); };
  const one = FACELETS.map((x, i) => (dot(x.pos, n) === 1 ? INDEX[keyOf(rot(x.pos), rot(x.normal))] : i));
  FWD[f] = one;
  FWD[f + '2'] = one.map((i) => one[i]);
  FWD[f + "'"] = FWD[f + '2'].map((i) => one[i]);
}
export const MOVES = Object.keys(FWD);
export function apply(s, alg) {
  for (const m of typeof alg === 'string' ? alg.split(' ').filter(Boolean) : alg) {
    const out = new Array(54), p = FWD[m];
    for (let i = 0; i < 54; i++) out[p[i]] = s[i];
    s = out.join('');
  }
  return s;
}

/* ---- Siirtojonot ---- */
const SUFFIX = { 1: '', 2: '2', 3: "'" };
export const tokenText = (t) => t.face + SUFFIX[t.need];
export const parseAlg = (alg) =>
  alg.trim().split(/\s+/).filter(Boolean).map((m) => ({ face: m[0], need: m[1] === '2' ? 2 : m[1] === "'" ? 3 : 1 }));
export const invertAlg = (alg) =>
  parseAlg(alg).reverse().map((t) => tokenText({ face: t.face, need: 4 - t.need })).join(' ');
/** Yhdistää peräkkäiset saman sivun siirrot. */
export function simplify(alg) {
  const out = [];
  for (const t of parseAlg(alg)) {
    const last = out[out.length - 1];
    if (last?.face === t.face) { last.need = (last.need + t.need) % 4; if (!last.need) out.pop(); } else out.push(t);
  }
  return out.map(tokenText).join(' ');
}

/** Seuraa siirtoja. Väärä siirto lisää korjauksen jonon alkuun. */
export class Guide {
  constructor(alg) { this.queue = parseAlg(alg); this.tokens = parseAlg(alg); }
  move(face, dir) {
    const d = dir ? 3 : 1, q = this.queue;
    let i = -1;
    if (q[0]?.face === face) i = 0;
    else if (q[1]?.face === face && q[0].face === OPP[face] && !q[0].fix) i = 1;
    if (i >= 0) {
      q[i].need = (q[i].need - d + 4) % 4;
      if (!q[i].need) q.splice(i, 1);
    } else q.unshift({ face, need: 4 - d, fix: true });
  }
  get done() { return !this.queue.length; }
  get fixes() { return this.queue.filter((t) => t.fix); }
  get position() { return this.tokens.length - this.queue.filter((t) => !t.fix).length; }
}

/* ---- Tilastot ---- */
export function average(times, n) {
  if (times.length < n) return null;
  const a = times.slice(-n).sort((x, y) => x - y).slice(1, -1);
  return a.reduce((s, x) => s + x, 0) / a.length;
}
export function fmt(ms) {
  if (ms === null || ms === undefined || !isFinite(ms)) return '–';
  const cs = Math.floor(ms / 10), m = Math.floor(cs / 6000);
  const s = Math.floor((cs % 6000) / 100), h = String(cs % 100).padStart(2, '0');
  return m ? `${m}.${String(s).padStart(2, '0')},${h}` : `${s},${h}`;
}
