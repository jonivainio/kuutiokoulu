import { chromium } from 'playwright';
import { fileURLToPath, pathToFileURL } from 'node:url';
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] });
const p = await b.newPage({ viewport: { width: 390, height: 700 } });
p.on('pageerror', (e) => console.log('VIRHE', e.message));
await p.goto(pathToFileURL(fileURLToPath(new URL('../dist/index.html', import.meta.url))).href);
await p.click('#demo'); await p.click('[data-go="1"]'); await p.click('#rnd'); await p.click('#ok');
const want = new Set(['U', "U'", 'F', 'R', "L'", 'D', "B'"]); let n = 0;
for (let i = 0; i < 600; i++) {
  const h = await p.evaluate(() => [document.querySelector('h2')?.textContent, document.querySelector('.chips .n')?.textContent]);
  if (h[0]?.includes('Ratkaisit')) { console.log('demo ratkaistu'); break; }
  if (h[0]) { await p.click('#ok'); continue; }
  if (want.delete(h[1])) { await p.waitForTimeout(700); await p.screenshot({ path: `/tmp/d${n++}.png` }); }
  await p.click('#chips');
}
console.log(n); await b.close();
