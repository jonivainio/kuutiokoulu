import Cube from 'cubejs/lib/cube.js';
import 'cubejs/lib/solve.js';

let ready = false;
self.onmessage = ({ data }) => {
  if (!ready) { Cube.initSolver(); ready = true; }
  if (data.type === 'warm') return;
  if (data.type === 'random') {
    // Satunnainen tila, ei satunnaisia siirtoja
    const sol = Cube.random().solve();
    self.postMessage({ id: data.id, alg: Cube.inverse(sol) });
  } else {
    const c = Cube.fromString(data.facelets);
    self.postMessage({ id: data.id, alg: c.isSolved() ? '' : c.solve() });
  }
};
