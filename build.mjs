// Rakentaa yhden itsenäisen HTML-tiedoston: dist/index.html
import { build } from 'esbuild';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const opts = { bundle: true, minify: true, write: false, target: 'safari16', legalComments: 'none' };
const worker = { name: 'worker', setup(b) {
  b.onResolve({ filter: /^worker:solver$/ }, () => ({ path: 'solver', namespace: 'worker' }));
  b.onLoad({ filter: /.*/, namespace: 'worker' }, async () => {
    const r = await build({ ...opts, entryPoints: ['src/worker.js'], format: 'iife' });
    return { contents: r.outputFiles[0].text, loader: 'text' };
  });
} };
const r = await build({ ...opts, entryPoints: ['src/app.js'], format: 'esm', plugins: [worker] });
const js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
mkdirSync('dist', { recursive: true });
const html = readFileSync('src/index.html', 'utf8').replace('/*APP*/', () => js);
writeFileSync('dist/index.html', html);
console.log(`dist/index.html ${(html.length / 1024).toFixed(0)} kt`);
