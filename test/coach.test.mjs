import Cube from 'cubejs';
import { apply, SOLVED, MOVES, Guide } from '../src/logic.js';
import { nextStep, progress, LEVELS, PLL, OCLL, toBody, frame } from '../src/coach.js';

// Siirrot samat kuin riippumattomassa cubejs-kirjastossa
for (const m of MOVES) {
  const c = new Cube(); c.move("R U F' L2 D B"); c.move(m);
  if (apply(SOLVED, "R U F' L2 D B " + m) !== c.asString()) throw new Error('siirto ' + m);
}
// Jokainen kaava säilyttää kaksi alinta kerrosta
const fr = frame('D', 'F');
for (const a of [...PLL, ...OCLL]) {
  const t = apply(SOLVED, toBody(a.alg, fr));
  const p = progress(t, 1).index;
  if (p < 4) console.log('RIKKOO F2L:', a.name);
}
const N = +process.argv[2] || 3000;
for (const { id, stages } of LEVELS) {
  let max = 0, tot = 0, slow = 0; const used = new Set();
  for (let i = 0; i < N; i++) {
    let s = Cube.random().asString(), front = 'F', moves = 0, steps = 0, last = -1;
    while (s !== SOLVED) {
      const t0 = performance.now();
      const p = nextStep(s, id, front);
      slow = Math.max(slow, performance.now() - t0);
      if (!p || !p.alg) throw new Error(`taso ${id}: ei askelta, ${JSON.stringify(p)} ${s}`);
      if (p.score < last) throw new Error(`taso ${id}: edistyminen laski ${p.stage} ${s}`);
      last = p.score; if (p.name) used.add(p.name);
      const g = new Guide(p.body);
      for (const m of p.body.split(' ')) for (let k = 0; k < (m[1] === '2' ? 2 : 1); k++) g.move(m[0], m[1] === "'" ? 1 : 0);
      if (!g.done) throw new Error('opas jäi kesken');
      s = apply(s, p.body); front = p.front; moves += p.body.split(' ').length;
      if (++steps > 60) throw new Error(`taso ${id}: silmukka ${p.stage} ${s}`);
    }
    tot += moves; max = Math.max(max, moves);
  }
  console.log(`taso ${id}: ${N} ratkaisua ok, ka ${(tot / N).toFixed(0)} siirtoa, max ${max}, hitain askel ${slow.toFixed(0)} ms, kaavoja ${used.size}`);
  if (id === 3) console.log('PLL käyttämättä:', PLL.filter((a) => !used.has(a.name)).map((a) => a.name));
}
