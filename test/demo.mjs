import { chromium } from 'playwright';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] });
const p = await b.newPage({ viewport: { width: 390, height: 700 } });
p.on('pageerror', (e) => console.log('VIRHE', e.message));
await p.goto('file:///home/claude/kuutio/dist/index.html');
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
