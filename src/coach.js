// Valmentaja: katsoo kuution tilan ja kertoo seuraavan pienen askeleen.
// Oppilas pitää keltaista (D) ylhäällä. Valkoinen kerros (U) on alhaalla.
import { FACES, FACELETS, FWD, MOVES, NORMALS, SOLVED, apply, cross, dot, faceOfNormal, simplify } from './logic.js';

export const NAMES = { U: 'valkoinen', R: 'punainen', F: 'vihreä', D: 'keltainen', L: 'oranssi', B: 'sininen' };
const SIDES = ['F', 'R', 'B', 'L'];

/** Ote: oppilaan kirjaimet -> rungon sivut. */
export function frame(up, front) {
  const u = NORMALS[up], f = NORMALS[front], r = cross(u, f);
  const neg = (v) => v.map((x) => -x + 0);
  return { U: up, F: front, R: faceOfNormal(r.map((x) => x + 0)), D: faceOfNormal(neg(u)), B: faceOfNormal(neg(f)), L: faceOfNormal(neg(r)) };
}
const FR = Object.fromEntries(SIDES.map((f) => [f, frame('D', f)]));
export const toBody = (alg, fr) => alg.split(' ').filter(Boolean).map((m) => fr[m[0]] + m.slice(1)).join(' ');
const turn = (n) => ['', 'U', 'U2', "U'"][n % 4];
const join = (...a) => simplify(a.filter(Boolean).join(' '));

/* ---- Palat ---- */
const PIECES = {};
FACELETS.forEach((x, i) => { (PIECES[x.pos.join()] ??= []).push(i); });
const SLOTS = Object.values(PIECES).filter((p) => p.length > 1);
export const pieceKey = (s, i) => PIECES[FACELETS[i].pos.join()].map((j) => s[j]).sort().join('');
const sortKey = (c) => [...c].sort().join('');
/** Palauttaa palan tarrat muodossa {väri: paikka}. */
function locate(s, colors) {
  const k = sortKey(colors);
  const slot = SLOTS.find((p) => p.length === k.length && p.map((i) => s[i]).sort().join('') === k);
  return Object.fromEntries(slot.map((i) => [s[i], i]));
}
const home = (s, colors) => Object.entries(locate(s, colors)).every(([c, i]) => FACELETS[i].face === c);
const onLayer = (i, f) => dot(FACELETS[i].pos, NORMALS[f]) === 1;

const WE = SIDES.map((c) => 'U' + c);
const PAIRS = [['F', 'R'], ['R', 'B'], ['B', 'L'], ['L', 'F']];
const WC = PAIRS.map((p) => 'U' + p.join(''));
const ME = PAIRS.map((p) => p.join(''));
const YE = SIDES.map((c) => 'D' + c);
const YC = PAIRS.map((p) => 'D' + p.join(''));
const cnt = (s, list) => list.filter((c) => home(s, c)).length;
const petal = (s, c) => FACELETS[locate(s, c).U].face === 'D';
const petals = (s) => WE.filter((c) => home(s, c) || petal(s, c)).length;
const yellowUp = (s, list) => list.filter((c) => FACELETS[locate(s, c).D].face === 'D').length;
const placed = (s, c) => Object.values(locate(s, c)).every((i) => c.includes(FACELETS[i].face));
/** Oppilaan ote, jossa sivujen a ja b välinen kulma on edessä oikealla. */
const slotFrame = (a, b) => (FR[a].R === b ? a : b);

/* ---- Viimeisen kerroksen haku ---- */
// Etsii lyhimmän ketjun kaavoja. Palauttaa vain ensimmäisen kaavan.
function lastLayer(s, algs, goal, prefer, depth = 3) {
  let level = [{ s, first: null }];
  for (let d = 0; d < depth; d++) {
    const next = [];
    for (const n of level) for (const a of algs) for (const f of [prefer, ...SIDES.filter((x) => x !== prefer)]) {
      const t = apply(n.s, toBody(a.alg, FR[f]));
      const first = n.first ?? { ...a, front: f };
      for (let k = 0; k < 4; k++) {
        if (goal(apply(t, toBody(turn(k), FR[f])))) {
          return { ...first, alg: d === 0 ? join(first.alg, turn(k)) : first.alg, more: d };
        }
      }
      next.push({ s: t, first });
    }
    level = next;
  }
  return null;
}

/* ---- Kaavat ---- */
const R4 = "R U R' U'";
const EDGE_R = "U R U' R' U' F' U F", EDGE_L = "U' L' U L U F U' F'";
const CROSS = [{ alg: "F R U R' U' F'", name: 'Ristikaava' }];
const SUNE = [{ alg: "R U R' U R U2 R'", name: 'Sune' }];
const NIKLAS = [{ alg: "U R U' L' U R' U' L", name: 'Kulmien kierto' }];
export const OCLL = [
  { name: 'Sune', alg: "R U R' U R U2 R'" },
  { name: 'Antisune', alg: "R U2 R' U' R U' R'" },
  { name: 'H-kuvio', alg: "R U R' U R U' R' U R U2 R'" },
  { name: 'Pi-kuvio', alg: "R U2 R2 U' R2 U' R2 U2 R" },
  { name: 'Ajovalot', alg: "R2 D R' U2 R D' R' U2 R'" },
  { name: 'T-kuvio', alg: "L F R' F' L' F R F'" },
  { name: 'Rusetti', alg: "F' L F R' F' L' F R" },
];
const PT = { name: 'T-permutaatio', alg: "R U R' U' R' F R2 U' R' U' R U R' F'" };
const PY = { name: 'Y-permutaatio', alg: "F R U' R' U' R U R' F' R U R' U' R' F R F'" };
export const EPLL = [
  { name: 'Ua-permutaatio', alg: "R U' R U R U R U' R' U' R2" },
  { name: 'Ub-permutaatio', alg: "R2 U R U R' U' R' U' R' U R'" },
  { name: 'H-permutaatio', alg: "R2 U2 R U2 R2 U2 R2 U2 R U2 R2" },
  { name: 'Z-permutaatio', alg: "R' U' R U' R U R U' R' U R U R2 U' R'" },
];
export const PLL = [...EPLL, PT, PY,
  { name: 'Aa-permutaatio', alg: "R' F R' B2 R F' R' B2 R2" },
  { name: 'Ab-permutaatio', alg: "R2 B2 R F R' B2 R F' R" },
  { name: 'E-permutaatio', alg: "R B' R' F R B R' F' R B R' F R B' R' F'" },
  { name: 'F-permutaatio', alg: "R' U' F' R U R' U' R' F R2 U' R' U' R U R' U R" },
  { name: 'Ga-permutaatio', alg: "R2 U R' U R' U' R U' R2 U' D R' U R D'" },
  { name: 'Gb-permutaatio', alg: "R' U' R U D' R2 U R' U R U' R U' R2 D" },
  { name: 'Gc-permutaatio', alg: "R2 U' R U' R U R' U R2 U D' R U' R' D" },
  { name: 'Gd-permutaatio', alg: "R U R' U' D R2 U' R U' R' U R' U R2 D'" },
  { name: 'Ja-permutaatio', alg: "R' U L' U2 R U' R' U2 R L" },
  { name: 'Jb-permutaatio', alg: "R U R' F' R U R' U' R' F R2 U' R'" },
  { name: 'Na-permutaatio', alg: "R U R' U R U R' F' R U R' U' R' F R2 U' R' U2 R U' R'" },
  { name: 'Nb-permutaatio', alg: "R' U R U' R' F' U' F R U R' F R' F' R U' R" },
  { name: 'Ra-permutaatio', alg: "R U' R' U' R U R D R' U' R D' R' U2 R'" },
  { name: 'Rb-permutaatio', alg: "R2 F R U R U' R' F' R U2 R' U2 R" },
  { name: 'V-permutaatio', alg: "R' U R' U' B' R' B2 U' B' U B' R B R" },
];

/* ---- Taso 1: askeleet ---- */
function daisy(s, prefer) {
  const base = petals(s);
  const start = WE.flatMap((c) => { const p = locate(s, c); return [p.U, p[c[1]]]; });
  const good = (t) => {
    let n = 0;
    for (let i = 0; i < 4; i++) {
      const f = FACELETS[t[2 * i]].face;
      if (f === 'D' || (f === 'U' && FACELETS[t[2 * i + 1]].face === SIDES[i])) n++;
    }
    return n > base;
  };
  const dfs = (t, left, last, path) => {
    if (good(t)) return path;
    if (!left) return null;
    for (const m of MOVES) {
      if (m[0] === last) continue;
      const r = dfs(t.map((i) => FWD[m][i]), left - 1, m[0], [...path, m]);
      if (r) return r;
    }
    return null;
  };
  let path;
  for (let d = 1; d < 7 && !path; d++) path = dfs(start, d, '', []);
  // Valitse ote, jossa käännökset osuvat eteen, oikealle ja ylös
  const score = (f) => path.reduce((n, m) => n + ({ B: 4, D: 2, L: 1 }[letter(m[0], f)] ?? 0), f === prefer ? 0 : 0.5);
  const front = [...SIDES].sort((a, b) => score(a) - score(b))[0];
  return { front, alg: path.map((m) => letter(m[0], front) + m.slice(1)).join(' '),
    say: 'Nosta yksi valkoinen reunapala keltaisen keskipalan viereen. Valkoinen puoli osoittaa ylös.' };
}
const letter = (face, front) => Object.keys(FR[front]).find((k) => FR[front][k] === face);

function flip(s) {
  let best;
  for (const c of WE) {
    if (!petal(s, c)) continue;
    const side = c[1];
    for (let k = 0; k < 4; k++) {
      const t = apply(s, toBody(turn(k), FR[side]));
      if (FACELETS[locate(t, c)[side]].face !== side) continue;
      const cost = k === 3 ? 1 : k;
      if (!best || cost < best.cost) best = { cost, front: side, alg: join(turn(k), 'F2'),
        say: `Etsi reunapala, jossa on valkoinen ja ${NAMES[side]}. Vie se samanvärisen keskipalan kohdalle ja käännä etusivu kaksi kertaa.` };
    }
  }
  return best;
}

function corner(s) {
  let best;
  const consider = (p) => { p.len = p.alg.split(' ').length; if (!best || p.len < best.len) best = p; };
  for (const c of WC) {
    if (home(s, c)) continue;
    const front = slotFrame(c[1], c[2]);
    for (let k = 0; k < 4; k++) {
      const t = apply(s, toBody(turn(k), FR[front]));
      // Palan pitää olla oman paikkansa yläpuolella tai jo omassa kolossaan
      const at = Object.values(locate(t, c)).map((i) => FACELETS[i].face);
      if (!at.includes(c[1]) || !at.includes(c[2])) continue;
      if (at.includes('U') && k) continue;
      let u = t;
      for (let n = 1; n < 6; n++) {
        u = apply(u, toBody(R4, FR[front]));
        if (home(u, c)) {
          consider({ front, reps: n, alg: join(turn(k), Array(n).fill(R4).join(' ')),
            say: `Kulmapala ${c.slice(1).split('').map((x) => NAMES[x]).join('–')}–valkoinen kuuluu eteen oikealle alas. ${k ? 'Vie se ensin paikkansa yläpuolelle. Tee sitten kaava' : 'Tee kaava'} ${n === 1 ? 'kerran' : n + ' kertaa'}.` });
          break;
        }
      }
    }
  }
  if (best) return best;
  const bad = WC.find((c) => !home(s, c));
  const at = Object.values(locate(s, bad)).map((i) => FACELETS[i].face).filter((f) => f !== 'U');
  return { front: slotFrame(...at), alg: R4, reps: 1, say: 'Tämä kulmapala on väärässä kolossa. Nosta se ensin ylös yhdellä kaavalla.' };
}

function middle(s) {
  let best;
  for (const e of ME) {
    if (home(s, e)) continue;
    const p = locate(s, e);
    const top = [...e].find((c) => FACELETS[p[c]].face === 'D');
    if (!top) continue;
    const side = e.replace(top, '');
    for (let k = 0; k < 4; k++) {
      const t = apply(s, toBody(turn(k), FR[side]));
      if (FACELETS[locate(t, e)[side]].face !== side) continue;
      const right = FR[side].R === top, cost = k === 3 ? 1 : k;
      if (!best || cost < best.cost) best = { cost, front: side, alg: join(turn(k), right ? EDGE_R : EDGE_L), core: right ? EDGE_R : EDGE_L,
        say: `Reunapalan sivussa on ${NAMES[side]}. Vie se samanvärisen keskipalan päälle. Pala kuuluu ${right ? 'oikealle' : 'vasemmalle'}, joten käytä ${right ? 'oikeaa' : 'vasenta'} kaavaa.` };
    }
  }
  if (best) return best;
  const bad = ME.find((e) => !home(s, e));
  const at = Object.values(locate(s, bad)).map((i) => FACELETS[i].face);
  return { front: slotFrame(...at), alg: EDGE_R, core: EDGE_R, say: 'Oikea reunapala on jumissa väärässä kolossa. Nosta se ylös oikealla kaavalla.' };
}

function yellowCross(s, prefer) {
  const n = yellowUp(s, YE);
  const p = lastLayer(s, CROSS, (t) => yellowUp(t, YE) === 4, prefer);
  const shape = n === 0 ? 'Ylhäällä näkyy vain keltainen piste.' : p.more === 0 ? 'Ylhäällä on keltainen viiva. Pidä se vaakatasossa.' : 'Ylhäällä on keltainen kulma. Pidä se takana vasemmalla.';
  return { ...p, say: `${shape} Tee ristikaava.` };
}
function yellowEdges(s, prefer) {
  const goal = (t) => cnt(t, YE) === 4;
  for (let k = 1; k < 4; k++) if (goal(apply(s, toBody(turn(k), FR[prefer])))) {
    return { front: prefer, alg: turn(k), say: 'Reunat ovat oikeassa järjestyksessä. Käännä vain yläkerros kohdalleen.' };
  }
  const p = lastLayer(s, SUNE, goal, prefer, 2);
  return { ...p, say: p.more ? 'Kaksi vastakkaista reunaa on oikein. Tee kaava kerran, niin saat vierekkäisen parin.' : 'Kaksi vierekkäistä reunaa on oikein. Pidä ne takana ja oikealla. Tee sitten kaava.' };
}
function yellowCorners(s, prefer) {
  const p = lastLayer(s, NIKLAS, (t) => YC.every((c) => placed(t, c)) && cnt(t, YE) === 4, prefer);
  return { ...p, say: YC.some((c) => placed(s, c)) ? 'Yksi kulma on jo oikealla paikalla. Pidä se edessä oikealla. Muut kolme kulmaa vaihtavat paikkaa.' : 'Mikään kulma ei ole oikealla paikalla. Tee kaava kerran, niin yksi kulma löytää paikkansa.' };
}
function twist(s, prefer) {
  const fr = FR[prefer], parts = [];
  let t = s;
  for (let i = 0; i < 4; i++) {
    const at = PIECES[[0, 1, 2].map((k) => NORMALS.D[k] + NORMALS[fr.F][k] + NORMALS[fr.R][k]).join()];
    const top = at.find((j) => FACELETS[j].face === 'D');
    while (t[top] !== 'D') { parts.push("R' D' R D"); t = apply(t, toBody("R' D' R D", fr)); }
    parts.push('U'); t = apply(t, toBody('U', fr));
  }
  return { front: prefer, alg: join(...parts),
    say: 'Toista kaavaa, kunnes etukulmassa on keltainen ylhäällä. Käännä sitten vain yläkerrosta. Kuutio näyttää välillä sekaiselta, ja se kuuluu asiaan.' };
}

/* ---- Tasot 2 ja 3 ---- */
const EDGE_IDX = FACELETS.map((x, i) => i).filter((i) => FACELETS[i].pos.filter(Boolean).length === 2);
const SMALL = Object.fromEntries(EDGE_IDX.map((i, k) => [i, k]));
let crossTable;
const crossCode = (t) => t.reduce((n, i) => n * 24 + SMALL[i], 0);
function buildCross() {
  const mv = MOVES.map((m) => EDGE_IDX.map((i) => SMALL[FWD[m][i]]));
  const dist = new Int8Array(24 ** 4).fill(-1);
  const start = crossCode(WE.map((c) => locate(SOLVED, c).U));
  dist[start] = 0;
  let level = [start];
  for (let d = 1; level.length; d++) {
    const next = [];
    for (const c of level) {
      const a = (c / 13824) | 0, b = ((c / 576) | 0) % 24, e = ((c / 24) | 0) % 24, f = c % 24;
      for (const m of mv) {
        const n = ((m[a] * 24 + m[b]) * 24 + m[e]) * 24 + m[f];
        if (dist[n] < 0) { dist[n] = d; next.push(n); }
      }
    }
    level = next;
  }
  crossTable = dist;
}
function directCross(s) {
  if (!crossTable) buildCross();
  let t = WE.map((c) => locate(s, c).U);
  const path = [];
  while (crossTable[crossCode(t)] > 0) {
    const d = crossTable[crossCode(t)];
    const m = MOVES.find((x) => crossTable[crossCode(t.map((i) => FWD[x][i]))] === d - 1);
    path.push(m); t = t.map((i) => FWD[m][i]);
  }
  const score = (f) => path.filter((m) => letter(m[0], f) === 'B').length;
  const front = [...SIDES].sort((a, b) => score(a) - score(b))[0];
  return { front, alg: path.map((m) => letter(m[0], front) + m.slice(1)).join(' '),
    say: `Tee risti suoraan alas. Lyhin reitti on ${path.length} ${path.length === 1 ? 'siirto' : 'siirtoa'}. Yritä nähdä reitti ennen ensimmäistä siirtoa.` };
}

const pairHome = (s, p) => home(s, 'U' + p.join('')) && home(s, p.join(''));
function f2l(s) {
  const open = PAIRS.filter((p) => !pairHome(s, p));
  const steps = [];
  for (const p of open) {
    const fr = FR[slotFrame(...p)];
    for (let a = 0; a < 4; a++) for (const k of ['U', 'U2', "U'"]) for (const tr of [`R ${k} R'`, `F' ${k} F`]) {
      const body = toBody(join(turn(a), tr), fr).split(' ');
      steps.push({ body, map: FACELETS.map((_, i) => body.reduce((x, m) => FWD[m][x], i)) });
    }
  }
  let best;
  for (const p of open) {
    const c = locate(s, 'U' + p.join('')), e = locate(s, p.join(''));
    const start = [c.U, c[p[0]], e[p[0]]];
    const c0 = locate(SOLVED, 'U' + p.join('')), e0 = locate(SOLVED, p.join(''));
    const goal = [c0.U, c0[p[0]], e0[p[0]]].join();
    const seen = new Map([[start.join(), { cost: 0, path: [], at: start }]]);
    const open2 = new Set([start.join()]);
    while (open2.size) {
      let k, lo = Infinity;
      for (const x of open2) if (seen.get(x).cost < lo) { lo = seen.get(x).cost; k = x; }
      open2.delete(k);
      const n = seen.get(k);
      if (k === goal || (best && n.cost >= best.cost)) {
        if (k === goal && (!best || n.cost < best.cost)) best = { pair: p, ...n, c, e };
        break;
      }
      for (const st of steps) {
        const at = n.at.map((i) => st.map[i]), key = at.join(), cost = n.cost + st.body.length;
        if (!seen.has(key) || seen.get(key).cost > cost) { seen.set(key, { cost, path: [...n.path, ...st.body], at }); open2.add(key); }
      }
    }
  }
  const front = slotFrame(...best.pair);
  const cu = onLayer(best.c.U, 'D'), eu = onLayer(best.e[best.pair[0]], 'D');
  const why = cu && eu ? 'Molemmat palat ovat ylhäällä. Yhdistä ne pariksi ja laske pari koloon.'
    : cu ? 'Reunapala on kolossa. Nosta se ylös ja yhdistä se kulmaan.'
      : eu ? 'Kulmapala on kolossa. Nosta se ylös ja yhdistä se reunaan.' : 'Molemmat palat ovat koloissa väärin. Nosta ne ensin ylös.';
  return { front, alg: simplify(best.path.map((m) => letter(m[0], front) + m.slice(1)).join(' ')),
    say: `Pari ${best.pair.map((x) => NAMES[x]).join('–')}. ${why}` };
}
const pickLL = (algs, goal, say) => (s, prefer) => {
  for (let k = 1; k < 4; k++) if (goal(apply(s, toBody(turn(k), FR[prefer])))) {
    return { front: prefer, alg: turn(k), say: 'Järjestys on oikea. Käännä vain yläkerros kohdalleen.' };
  }
  const p = lastLayer(s, algs, goal, prefer, 2);
  return { ...p, say: `${p.name}. ${say}` };
};
const cornersOk = (t) => YC.every((c) => home(t, c));
const pllCornersOk = (t) => [0, 1, 2, 3].some((k) => cornersOk(apply(t, toBody(turn(k), FR.F))));

/* ---- Vaiheet ---- */
// check palauttaa edistymisen; vaihe on valmis, kun se on sama kuin of.
const lit = { white: ['U'], we: WE, wc: WC, me: ME, ye: YE, yc: YC };
const S = {
  daisy: { title: 'Päivänkakkara', of: 4, check: petals, plan: daisy, lit: [...lit.we, 'D'],
    goal: 'Neljä valkoista reunapalaa keltaisen keskipalan ympärille.',
    teach: ['Pidä keltainen keskipala ylhäällä. Etsi reunapaloja, joissa on valkoista.', 'Nosta ne yksi kerrallaan keltaisen viereen, kuin kukan terälehdet.', 'Jos paikalla on jo terälehti, käännä yläkerros ensin pois tieltä.'] },
  cross: { title: 'Valkoinen risti', of: 4, check: (s) => cnt(s, WE), plan: flip, lit: lit.we,
    goal: 'Valkoinen risti alas. Ristin sivut ovat samaa väriä kuin keskipalat.',
    teach: ['Katso terälehden sivuväriä.', 'Käännä yläkerrosta, kunnes sivuväri on samanvärisen keskipalan päällä.', 'Käännä se sivu kaksi kertaa. Terälehti siirtyy alas valkoiselle puolelle.'] },
  corners: { title: 'Valkoiset kulmat', of: 4, check: (s) => cnt(s, WC), plan: corner, lit: [...lit.we, ...lit.wc], formula: R4,
    goal: 'Koko valkoinen kerros valmiiksi.',
    teach: ['Vie valkoinen kulmapala oman paikkansa yläpuolelle.', 'Pidä paikka edessä oikealla. Toista yhtä kaavaa, kunnes pala on oikein päin.', 'Sama kaava toimii aina. Tarvitset sitä 1–5 kertaa.'] },
  middle: { title: 'Keskikerros', of: 4, check: (s) => cnt(s, ME), plan: middle, lit: [...lit.we, ...lit.wc, ...lit.me], formula: [EDGE_R, EDGE_L],
    goal: 'Kaksi alinta kerrosta valmiiksi.',
    teach: ['Etsi yläkerroksesta reunapala, jossa ei ole keltaista.', 'Vie se samanvärisen keskipalan päälle, niin näet pystyviivan.', 'Pala kuuluu oikealle tai vasemmalle. Kummallekin on oma kaava.'] },
  ycross: { title: 'Keltainen risti', of: 4, check: (s) => yellowUp(s, YE), plan: yellowCross, lit: [...lit.we, ...lit.wc, ...lit.me, ...lit.ye], formula: CROSS[0].alg,
    goal: 'Keltainen risti ylös. Sivuväreillä ei ole vielä väliä.',
    teach: ['Katso vain keltaisia reunoja. Näet pisteen, kulman, viivan tai ristin.', 'Kaava vie kuviota eteenpäin: piste, kulma, viiva, risti.', 'Pidä kulma takana vasemmalla ja viiva vaakatasossa.'] },
  yedges: { title: 'Ristin sivut', of: 1, check: (s) => +(cnt(s, YE) === 4), plan: yellowEdges, lit: [...lit.we, ...lit.wc, ...lit.me, ...lit.ye], formula: SUNE[0].alg,
    goal: 'Keltaisen ristin sivuvärit samoiksi kuin keskipalat.',
    teach: ['Käännä yläkerrosta, kunnes kaksi sivua on oikein.', 'Jos ne ovat vierekkäin, pidä ne takana ja oikealla.', 'Kaavan nimi on Sune. Tarvitset sitä myös seuraavalla tasolla.'] },
  ycorners: { title: 'Kulmien paikat', of: 1, check: (s) => +YC.every((c) => placed(s, c)), plan: yellowCorners, lit: null, formula: NIKLAS[0].alg,
    goal: 'Jokainen kulmapala oikeaan kulmaan. Pala saa olla vielä väärin päin.',
    teach: ['Kulma on oikealla paikalla, kun sen kolme väriä ovat samat kuin viereiset keskipalat.', 'Pidä oikea kulma edessä oikealla. Kaava kierrättää muita kolmea.'] },
  twist: { title: 'Viimeiset kulmat', of: 1, check: (s) => +(s === SOLVED), plan: twist, lit: null, formula: "R' D' R D",
    goal: 'Kulmat oikein päin. Kuutio on valmis!',
    teach: ['Pidä sama sivu edessä koko vaiheen ajan.', 'Toista kaavaa, kunnes etukulman keltainen osoittaa ylös. Käännä sitten vain yläkerrosta.', 'Kuutio näyttää välillä rikkoutuvan. Tee jokainen kaava loppuun, niin se korjautuu.'] },

  dcross: { title: 'Risti suoraan', of: 4, check: (s) => cnt(s, WE), plan: directCross, lit: lit.we,
    goal: 'Valkoinen risti alas ilman päivänkakkaraa.',
    teach: ['Jätä päivänkakkara pois ja rakenna risti suoraan pohjalle.', 'Suunnittele ensin koko risti. Siihen riittää aina enintään 8 siirtoa.'] },
  f2l: { title: 'Parit (F2L)', of: 4, check: (s) => PAIRS.filter((p) => pairHome(s, p)).length, plan: f2l, lit: [...lit.we, ...lit.wc, ...lit.me],
    goal: 'Kulma ja reuna samalla kertaa paikoilleen.',
    teach: ['Yhdistä valkoinen kulma ja sen reunapala pariksi yläkerroksessa.', 'Laske valmis pari koloonsa. Teet näin kaksi kerrosta kerralla.', 'Älä opettele näitä ulkoa. Katso, miten palat liikkuvat.'] },
  eoll: { title: 'Keltainen risti', of: 4, check: (s) => yellowUp(s, YE), plan: yellowCross, lit: [...lit.we, ...lit.wc, ...lit.me, ...lit.ye], formula: CROSS[0].alg,
    goal: 'Keltainen risti ylös.', teach: ['Tämä on tuttu kaava tasolta 1.'] },
  ocll: { title: 'Keltainen pinta', of: 1, check: (s) => +(yellowUp(s, YC) === 4), plan: pickLL(OCLL, (t) => yellowUp(t, YC) === 4 && yellowUp(t, YE) === 4, 'Katso kuviota keltaisella puolella ja tee kaava.'), lit: null,
    goal: 'Koko yläpinta keltaiseksi yhdellä kaavalla.',
    teach: ['Kuvioita on seitsemän. Jokaisella on oma kaava.', 'Opettele ensin Sune ja Antisune. Ne tulevat vastaan useimmin.'] },
  cpll: { title: 'Kulmat paikoilleen', of: 1, check: (s) => +pllCornersOk(s), plan: pickLL([PT, PY], pllCornersOk, 'Tämä siirtää kulmat oikeaan järjestykseen.'), lit: null,
    goal: 'Yläkerroksen kulmat oikeaan järjestykseen.',
    teach: ['Etsi sivu, jonka kulmissa on kaksi samaa väriä. Pidä se vasemmalla ja tee T.', 'Jos sellaista sivua ei ole, tee Y.'] },
  epll: { title: 'Viimeiset reunat', of: 1, check: (s) => +(s === SOLVED), plan: pickLL(EPLL, (t) => t === SOLVED, 'Tämä siirtää vain reunoja.'), lit: null,
    goal: 'Kuutio valmiiksi.', teach: ['Jäljellä on enää neljä tapausta: Ua, Ub, H ja Z.'] },
  pll: { title: 'PLL yhdellä kaavalla', of: 1, check: (s) => +(s === SOLVED), plan: pickLL(PLL, (t) => t === SOLVED, 'Tunnista tapaus sivujen väreistä.'), lit: null,
    goal: 'Koko yläkerros valmiiksi yhdellä kaavalla.',
    teach: ['PLL-tapauksia on 21. Osaat niistä jo kuusi.', 'Opettele uusia yksi kerrallaan. Valmentaja nimeää tapauksen.'] },
};
export const LEVELS = [
  { id: 1, name: 'Perusteet', desc: 'Kahdeksan vaihetta. Kaavoja on vähän.', stages: ['daisy', 'cross', 'corners', 'middle', 'ycross', 'yedges', 'ycorners', 'twist'] },
  { id: 2, name: 'Nopeampi tapa', desc: 'CFOP kevyesti: parit ja 14 kaavaa.', stages: ['dcross', 'f2l', 'eoll', 'ocll', 'cpll', 'epll'] },
  { id: 3, name: 'Edistynyt', desc: 'Kaikki 21 PLL-tapausta.', stages: ['dcross', 'f2l', 'eoll', 'ocll', 'pll'] },
];
export const STAGES = S;

/** Ensimmäinen keskeneräinen vaihe. index = vaiheiden määrä, kun kuutio on valmis. */
export function progress(s, level) {
  const st = LEVELS[level - 1].stages;
  if (s === SOLVED) return { index: st.length, count: 0, score: st.length * 10 };
  for (let i = 0; i < st.length; i++) {
    const d = S[st[i]], n = d.check(s);
    if (st[i] === 'daisy' && cnt(s, WE) > 0 && petals(s) === 4) continue;
    if (n < d.of) return { index: i, id: st[i], count: n, score: i * 10 + n };
  }
  return { index: st.length - 1, id: st[st.length - 1], count: 0, score: (st.length - 1) * 10 };
}
/** Seuraava askel. alg on oppilaan kirjaimin, body on rungon siirtoina. */
export function nextStep(s, level, prefer = 'F') {
  const p = progress(s, level);
  if (!p.id) return null;
  const r = S[p.id].plan(s, SIDES.includes(prefer) ? prefer : 'F');
  return { ...r, stage: p.id, index: p.index, score: p.score, frame: FR[r.front], body: toBody(r.alg, FR[r.front]) };
}
