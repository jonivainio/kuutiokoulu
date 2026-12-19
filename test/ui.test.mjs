// Ajaa koko sovelluksen selaimessa. Valekuutio lähettää aidosti salattuja Gen2-paketteja.
import { chromium } from 'playwright';
import { build } from 'esbuild';
import { createServer } from 'node:http';
import { readFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { apply, SOLVED } from '../src/logic.js';
mkdirSync('/tmp/shots', { recursive: true });
const srv = createServer((q, r) => { r.setHeader('content-type', 'text/html'); r.end(readFileSync('dist/index.html')); }).listen(8123);
const mock = (await build({ entryPoints: [fileURLToPath(new URL('./mock.js', import.meta.url))], bundle: true, write: false, format: 'iife' })).outputFiles[0].text;
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] });
const p = await b.newPage({ viewport: { width: 390, height: 760 }, deviceScaleFactor: 1.5 });
const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
await p.addInitScript(mock);
// NATIVE=1 ajaa saman testin iOS-äpin Bluetooth-kerroksen läpi
if (process.env.NATIVE) await p.addInitScript((await build({ entryPoints: [fileURLToPath(new URL('./native-mock.js', import.meta.url))], bundle: true, write: false, format: 'esm' })).outputFiles[0].text.replace(/^/, '(async()=>{').concat('})();'));
await p.goto('http://localhost:8123/');
let n = 0; const shot = async (x) => { await p.waitForTimeout(450); await p.screenshot({ path: `/tmp/shots/${String(++n).padStart(2, '0')}-${x}.png` }); };
await shot('alku');
await p.click('#go'); await p.waitForSelector('text=Pidä kuutio näin'); await p.click('#ok'); await shot('koti');
const turn = async (alg) => p.evaluate((a) => window.mock.turn(a), alg);
await p.click('[data-go="0"]'); await shot('alkeet');
for (let i = 0; i < 3; i++) await p.click('#ok');
for (const m of ['R', "R'", "U U'", "F F'", "L L' D D'", 'R2 R2', "R U R' U'"]) {
  if (m === 'R') await shot('R');
  await turn(m); await p.waitForTimeout(60);
  if (await p.textContent('#ok') !== 'Seuraava') throw new Error('alkeet ' + m);
  await p.click('#ok');
}
// Taso 1 alusta loppuun
await p.waitForSelector('text=Sekoita kuutio'); await turn("R U2 F' L D2 B R' U F2 L' B2 D R U' F L2 B' D'"); await p.click('#ok');
const seen = new Set(); let wrong = false;
async function play(level, done) {
  for (let i = 0; i < 400; i++) {
    const t = await p.evaluate(() => ({ h2: document.querySelector('h2')?.textContent, title: document.getElementById('title').textContent,
      chip: document.querySelector('.chips .n')?.textContent, body: window.mock.frame() }));
    if (t.h2?.includes('Ratkaisit')) return;
    if (t.h2) { if (!seen.has(t.h2)) { seen.add(t.h2); await shot('oppi'); } await p.click('#ok'); continue; }
    if (!seen.has('v' + t.title)) { seen.add('v' + t.title); await shot('valmentaja'); }
    if (!wrong && t.title === 'Keskikerros') { wrong = true; const m = t.chip[0] === 'U' ? 'R' : 'U'; await turn(await map(m, t.body)); await shot('vaara'); continue; }
    await turn(await map(t.chip, t.body)); await p.waitForTimeout(8);
  }
  throw new Error('taso ei valmistunut');
}
const map = async (m, h) => h[m[0]] + m.slice(1);
await play(1); await shot('ratkaistu');
console.log('taso 1 ok');
for (const l of ['2', '3']) {
  await p.click('#back'); await p.click(`[data-go="${l}"]`); await turn("F2 U R' D B2 L U' R F D2 L2 B U2 R D' F' L"); await p.click('#ok'); await play(+l); console.log(`taso ${l} ok`);
}
// Ajanotto: seuraa sekoitusta, ratkaise kääntäen
await p.click('#back'); await p.click('[data-go="t"]');
await p.waitForSelector('.chips .n', { timeout: 60000 }); await shot('sekoitus');
const seq = [];
while (!(await p.textContent('#say')).startsWith('Valmis')) { const c = await p.textContent('.chips .n'); seq.push(c); await turn(c); await p.waitForTimeout(10); }
const inv = seq.reverse().map((m) => (m[1] === '2' ? m : m[1] ? m[0] : m + "'"));
for (const m of inv) { await turn(m); await p.waitForTimeout(40); }
await p.waitForTimeout(200); const t = await p.textContent('#time'); if (t === '0,00') throw new Error('aika puuttuu');
console.log('ajanotto ok', t); await shot('aika');
// Väliin jäänyt siirto korjautuu tilakyselyllä
await p.evaluate(() => window.mock.silent('R')); await turn('U'); await p.waitForTimeout(1200);
if (process.env.NATIVE) { const c = await p.evaluate(() => window.nativeCalls); console.log('natiivikerros:', c.includes('connect') && c.includes('write') ? 'ok' : 'EI KÄYTÖSSÄ ' + c); }
console.log('tila täsmää:', await p.evaluate(() => window.mock.state() === window.__state?.()));
const w = await p.evaluate(() => [document.documentElement.scrollWidth, innerWidth]); console.log('leveys', w, 'virheet', errs);
await p.emulateMedia({ colorScheme: 'dark' }); await p.click('#back'); await shot('tumma');
await b.close(); srv.close();
