// Piirtää äppikuvakkeen: node assets/gen.mjs (tekee icon.svg ja icon.png nykyiseen kansioon)
import { chromium } from 'playwright';
import { writeFileSync } from 'node:fs';
const C = [512, 548], s = 350, h = s * Math.sin(Math.PI / 6), w = s * Math.cos(Math.PI / 6);
const P = { top: [C[0], C[1] - 2 * h - 30], tl: [C[0] - w, C[1] - h - 30], tr: [C[0] + w, C[1] - h - 30], c: [C[0], C[1] - 30], bl: [C[0] - w, C[1] + h + s - h - 30 ], br: [C[0] + w, C[1] + s - 30], b: [C[0], C[1] + s - 30] };
P.bl = [C[0] - w, C[1] - h - 30 + s];
const faces = [
  { o: P.top, u: [P.tr[0] - P.top[0], P.tr[1] - P.top[1]], v: [P.tl[0] - P.top[0], P.tl[1] - P.top[1]], col: ['#f7f7f2'], shade: 1 },
  { o: P.tl, u: [P.c[0] - P.tl[0], P.c[1] - P.tl[1]], v: [0, s], col: ['#14b062'], shade: 1 },
  { o: P.c, u: [P.tr[0] - P.c[0], P.tr[1] - P.c[1]], v: [0, s], col: ['#e0283a'], shade: 1 },
];
// Yksi tarra vaihtaa väriä: kuutio on "kesken", ja seuraava siirto näkyy nuolena
const special = { '0,2,0': '#ffd21f', '1,2,2': '#ff7a1a', '2,1,0': '#f7f7f2' };
const pt = (f, a, b) => [f.o[0] + f.u[0] * a + f.v[0] * b, f.o[1] + f.u[1] * a + f.v[1] * b];
let poly = '';
const g = 0.07, r = 0.03;
faces.forEach((f, fi) => { for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
  const a0 = i / 3 + g / 2, a1 = (i + 1) / 3 - g / 2, b0 = j / 3 + g / 2, b1 = (j + 1) / 3 - g / 2;
  const q = [pt(f, a0, b0), pt(f, a1, b0), pt(f, a1, b1), pt(f, a0, b1)].map((p) => p.map((x) => x.toFixed(1)).join(',')).join(' ');
  poly += `<polygon points="${q}" fill="${special[`${fi},${i},${j}`] ?? f.col[0]}" stroke="${special[`${fi},${i},${j}`] ?? f.col[0]}" stroke-width="14" stroke-linejoin="round"/>`;
} });
const body = [P.top, P.tr, [P.tr[0], P.tr[1] + s], P.b2 = [P.c[0], P.c[1] + s], [P.tl[0], P.tl[1] + s], P.tl].map((p) => p.join(',')).join(' ');
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
<defs><linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2f6ff0"/><stop offset="1" stop-color="#1546b8"/></linearGradient>
<filter id="sh" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="26" stdDeviation="26" flood-color="#06205e" flood-opacity=".55"/></filter></defs>
<rect width="1024" height="1024" fill="url(#bg)"/>
<g filter="url(#sh)"><polygon points="${body}" fill="#16171c" stroke="#16171c" stroke-width="40" stroke-linejoin="round"/></g>
${poly}
<polygon points="${[P.tl, P.c, [P.c[0], P.c[1] + s], [P.tl[0], P.tl[1] + s]].map((p) => p.join(',')).join(' ')}" fill="#000" opacity=".10"/>
<polygon points="${[P.c, P.tr, [P.tr[0], P.tr[1] + s], [P.c[0], P.c[1] + s]].map((p) => p.join(',')).join(' ')}" fill="#000" opacity=".22"/>
</svg>`;
writeFileSync('icon.svg', svg);
const b = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' });
const p = await b.newPage({ viewport: { width: 1024, height: 1024 } });
await p.setContent(`<body style="margin:0">${svg}</body>`);
await p.screenshot({ path: 'icon.png', omitBackground: false });
await p.setContent(`<body style="margin:0;background:#888;display:flex;gap:30px;padding:30px">${[180,120,60].map(z=>`<div style="width:${z}px;height:${z}px;border-radius:${z*0.225}px;overflow:hidden">${svg.replace('width="1024" height="1024"',`width="${z}" height="${z}"`)}</div>`).join('')}</body>`);
await p.setViewportSize({ width: 480, height: 240 });
await p.screenshot({ path: 'preview.png' });
await b.close();
