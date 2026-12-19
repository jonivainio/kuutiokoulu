import { connectGanCube, cubeTimestampLinearFit } from 'gan-web-bluetooth';
import { CubeView } from './view.js';
import { Guide, SOLVED, apply, average, fmt, invertAlg, tokenText } from './logic.js';
import { LEVELS, NAMES, STAGES, frame, nextStep, progress, toBody } from './coach.js';
import workerSource from 'worker:solver';
import { Capacitor } from '@capacitor/core';
import { BleClient } from '@capacitor-community/bluetooth-le';
import { KeepAwake } from '@capacitor-community/keep-awake';
import { installNativeBluetooth } from './native-ble.js';

// iOS-äppi: Web Bluetooth tulee natiivin Bluetooth-liitännäisen kautta
const NATIVE = Capacitor.isNativePlatform();
if (NATIVE) installNativeBluetooth(BleClient);

const $ = (id) => document.getElementById(id);
const panel = $('panel');
const HEX = { U: '#f4f4f0', R: '#d8232f', F: '#0fa958', D: '#ffd21f', L: '#ff7a1a', B: '#1c5fe0' };
const START = frame('U', 'F');
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/* ---- Tallennus ---- */
let db = { seen: {}, done: {}, times: [], mac: {}, hide: false, intro: false };
try { db = { ...db, ...JSON.parse(localStorage.getItem('kuutiokoulu') || '{}') }; } catch { /* ei tallennusta */ }
const save = () => { try { localStorage.setItem('kuutiokoulu', JSON.stringify(db)); } catch { /* ei tallennusta */ } };

/* ---- Kuution tila ---- */
const view = new CubeView(document.querySelector('canvas'));
let conn = null, demo = false, state = SOLVED, lastSerial = -1, syncTimer = 0, gotState = false;
let screen = {}; // { move(event), sync(), leave() }

function onMove(e) {
  const dir = e.direction, face = 'URFDLB'[e.face];
  lastSerial = e.serial;
  state = apply(state, face + (dir ? "'" : ''));
  view.move(face, dir, state);
  screen.move?.(face, dir, e);
  clearTimeout(syncTimer);
  if (conn) syncTimer = setTimeout(() => conn?.sendCubeCommand({ type: 'REQUEST_FACELETS' }).catch(() => {}), 900);
}
function onEvent(e) {
  if (e.type === 'MOVE' && gotState) onMove(e);
  else if (e.type === 'GYRO') {
    if (!view.gyro && !view.raw) { view.setHold(view.hold); view.setGyro(true); $('center').hidden = false; }
    view.onGyro(e.quaternion);
  } else if (e.type === 'FACELETS') {
    const first = !gotState;
    gotState = true;
    // Korjaa tila, jos jokin siirto jäi matkalla väliin
    if (first || ((e.serial === lastSerial || lastSerial < 0) && e.facelets !== state)) {
      state = e.facelets; view.setState(state);
      if (!first) screen.sync?.();
    }
    if (first) resolveFirst?.();
  } else if (e.type === 'BATTERY') $('bat').textContent = `${e.batteryLevel} %`;
  else if (e.type === 'DISCONNECT') {
    conn = null; gotState = false; view.setGyro(false); view.raw = null; $('center').hidden = true; $('bat').textContent = '';
    welcome('Yhteys kuutioon katkesi. Käännä kuutiota, niin se herää.');
  }
}
let resolveFirst, sub;

const askMac = () => new Promise((res) => {
  show({ title: 'Kuution osoite' }, `<h2>Anna kuution MAC-osoite</h2>
    ${NATIVE ? '<p>Kuutio ei kertonut osoitettaan itse. Kirjoita se tähän.</p>' : '<p>Selain ei saanut osoitetta itse. Bluefyssa auttaa asetus <b>Enable BLE Advertisements</b>.</p>'}
    <input id="mac" placeholder="AB:12:34:…" autocapitalize="characters" autocomplete="off" aria-label="MAC-osoite">
    <button class="main" id="ok">Jatka</button>`);
  $('ok').onclick = () => {
    const v = $('mac').value.trim();
    if (/^([0-9a-f]{2}[:-]){5}[0-9a-f]{2}$/i.test(v)) { panel.innerHTML = '<p>Yhdistän kuutioon…</p>'; res(v); } else $('mac').focus();
  };
});

async function connect() {
  if (!navigator.bluetooth) {
    return welcome('Tämä selain ei osaa Bluetoothia. Avaa sivu iPhonessa Bluefylla tai tietokoneella Chromella.');
  }
  let id;
  try {
    const c = await connectGanCube(async (device, last) => {
      id = device.id || device.name;
      panel.innerHTML = '<p>Yhdistän kuutioon…</p>';
      if (db.mac[id]) return db.mac[id];
      return last ? askMac() : null;
    });
    gotState = false; lastSerial = -1;
    const first = new Promise((ok, no) => { resolveFirst = ok; setTimeout(() => no(new Error('mac')), 9000); });
    sub = c.events$.subscribe(onEvent);
    conn = c; demo = false;
    // Komennon epäonnistuminen ei kaada yhteyttä: kuution tila ratkaisee. Pyydetään tilaa uudelleen, kunnes se tulee.
    const send = (type) => c.sendCubeCommand({ type }).catch((err) => console.warn(type, err));
    await send('REQUEST_HARDWARE');
    await send('REQUEST_FACELETS');
    await send('REQUEST_BATTERY');
    const retry = setInterval(() => { if (!gotState) send('REQUEST_FACELETS'); }, 1500);
    await first.finally(() => clearInterval(retry));
    db.mac[id] = c.deviceMAC; save();
    if (NATIVE) KeepAwake.keepAwake().catch(() => {});
    else navigator.wakeLock?.request('screen').catch(() => {});
    calibrate();
  } catch (e) {
    // Pura puolivalmis yhteys aina, ettei kuutio liiku ruudulla yhdistä-näkymän takana
    if (e.message === 'mac') { delete db.mac[id]; save(); }
    const c = conn; conn = null; gotState = false; resolveFirst = null;
    sub?.unsubscribe(); sub = null; c?.disconnect().catch(() => {});
    view.setGyro(false); view.raw = null; $('center').hidden = true; $('bat').textContent = '';
    welcome(e.name === 'NotFoundError' ? '' : e.message === 'mac'
      ? 'Kuutio ei vastannut oikein. Sulje GANin sovellus ja yritä uudelleen.'
      : `Yhteys ei onnistunut. Käännä kuutiota ja yritä uudelleen. (${e.message})`);
  }
}

/* ---- Näkymien runko ---- */
function show(s, html) {
  screen.leave?.();
  screen = s;
  $('title').textContent = s.title ?? 'Kuutiokoulu';
  $('back').hidden = !s.back;
  $('back').onclick = s.back ?? null;
  view.setArrow(null);
  view.setLit(s.lit ?? null);
  view.setHold(s.hold ?? START);
  panel.innerHTML = html;
  panel.scrollTop = 0;
}
$('center').onclick = () => view.center();

function welcome(err = '') {
  show({}, `<h2>Opi ratkaisemaan kuutio</h2>
    <p>Pidä oikeaa kuutiota kädessä. Ohjelma näkee sen ja kertoo aina seuraavan siirron.</p>
    ${err ? `<p class="err" role="alert">${esc(err)}</p>` : ''}
    <button class="main" id="go">Yhdistä kuutio</button>
    <button class="quiet" id="demo" style="width:100%;margin-top:6px">Kokeile ilman kuutiota</button>`);
  $('go').onclick = connect;
  $('demo').onclick = () => { demo = true; gotState = true; state = SOLVED; view.setState(state); home(); };
}

const holdHtml = (h) => `<span class="sw" style="background:${HEX[h.U]}"></span><b>${NAMES[h.U]}</b> ylhäällä
  <span class="sw" style="background:${HEX[h.F]}"></span><b>${NAMES[h.F]}</b> edessä`;

function calibrate() {
  show({ title: 'Aloitusasento' }, `<h2>Pidä kuutio näin</h2>
    <p class="hold">${holdHtml(START)}</p>
    <p>Näin ruudun kuutio kääntyy samoin kuin omasi. Jos kuva myöhemmin vinoutuu, paina ylhäältä Keskitä.</p>
    <button class="main" id="ok">Valmis</button>`);
  $('ok').onclick = () => { view.setHold(START); view.center(); home(); };
}

/* ---- Alku ---- */
function home() {
  const next = !db.intro ? 0 : !db.done[1] ? 1 : !db.done[2] ? 2 : 3;
  const label = next === 0 ? 'Aloita alusta' : `Jatka: ${LEVELS[next - 1].name}`;
  show({}, `<button class="main" id="next">${label}</button>
    <ul class="list" style="margin-top:8px">
    <li><button data-go="0"><div><b>Palat ja käännökset</b><span>Kirjaimet haltuun viidessä minuutissa.</span></div>${db.intro ? '<i>Valmis</i>' : ''}</button></li>
    ${LEVELS.map((l) => `<li><button data-go="${l.id}"><div><b>${l.name}</b><span>${l.desc}</span></div>${db.done[l.id] ? `<i>${db.done[l.id]} × ratkaistu</i>` : ''}</button></li>`).join('')}
    <li><button data-go="t"><div><b>Ajanotto</b><span>Kello käy ensimmäisestä siirrosta viimeiseen.</span></div></button></li></ul>`);
  const go = (k) => (k === '0' ? intro(0) : k === 't' ? timer() : openLevel(+k));
  $('next').onclick = () => go(String(next));
  panel.querySelectorAll('[data-go]').forEach((b) => { b.onclick = () => go(b.dataset.go); });
}

/* ---- Siirtojen näyttö ---- */
const WORDS = {
  U: ['Yläkerros vasemmalle', 'Yläkerros oikealle'], D: ['Alakerros oikealle', 'Alakerros vasemmalle'],
  R: ['Oikea sivu ylös', 'Oikea sivu alas'], L: ['Vasen sivu alas', 'Vasen sivu ylös'],
  F: ['Etusivu myötäpäivään', 'Etusivu vastapäivään'], B: ['Takasivu vastapäivään edestä katsottuna', 'Takasivu myötäpäivään edestä katsottuna'],
};
const toUser = (t, h) => ({ ...t, face: Object.keys(h).find((k) => h[k] === t.face) });
const words = (t) => WORDS[t.face][t.need === 3 ? 1 : 0] + (t.need === 2 ? ', kaksi kertaa' : '');

/** Piirtää siirrot ja nuolen. Kahdeksan siirtoa kerrallaan. */
function drawMoves(guide, h) {
  const box = $('chips'), say = $('say');
  if (!box) return;
  const cur = guide.queue[0];
  view.setArrow(cur ?? null);
  if (!cur) { box.innerHTML = ''; say.textContent = ''; return; }
  const fixes = guide.fixes;
  if (fixes.length) {
    box.innerHTML = fixes.slice(0, 8).map((t, i) => `<span class="${i ? '' : 'n'}">${tokenText(toUser(t, h))}</span>`).join('');
    say.textContent = `Väärä siirto. Peru se: ${words(toUser(cur, h)).toLowerCase()}`;
  } else {
    const pos = guide.position, from = Math.floor(pos / 8) * 8;
    box.innerHTML = guide.tokens.slice(from, from + 8).map((t, i) => {
      const k = from + i, now = k === pos;
      return `<span class="${now ? 'n' : k < pos ? 'd' : ''}">${tokenText(toUser(now ? cur : t, h))}</span>`;
    }).join('');
    const left = guide.tokens.length - from - 8;
    say.textContent = words(toUser(cur, h)) + (left > 0 ? ` (vielä ${left + 8 - (pos - from)} siirtoa)` : '');
  }
  if (demo) box.firstElementChild.parentElement.onclick = () => demoStep(guide);
}
function demoStep(guide) {
  const t = guide.queue[0];
  if (t) onMove({ face: 'URFDLB'.indexOf(t.face), direction: t.need === 3 ? 1 : 0, serial: 0, cubeTimestamp: performance.now(), localTimestamp: performance.now() });
}
const demoHint = () => (demo ? '<p class="soft">Kokeilutila: napauta siirtoja, niin kuutio kääntyy.</p>' : '');

/* ---- Alkeet ---- */
const E12 = ['UF', 'UR', 'UB', 'UL', 'FR', 'RB', 'BL', 'LF', 'DF', 'DR', 'DB', 'DL'];
const C8 = ['UFR', 'URB', 'UBL', 'ULF', 'DFR', 'DRB', 'DBL', 'DLF'];
const INTRO = [
  { t: 'Keskipalat pysyvät paikallaan', p: 'Keskipala kertoo, minkä värinen sivu on. Valkoinen on aina keltaista vastapäätä.', lit: [] },
  { t: 'Reunapaloissa on kaksi väriä', p: 'Reunapaloja on 12. Reunapala ei koskaan siirry kulmaan.', lit: E12 },
  { t: 'Kulmapaloissa on kolme väriä', p: 'Kulmapaloja on 8. Ratkaiset siis paloja, et yksittäisiä värejä.', lit: C8 },
  { t: 'R on oikea sivu', p: 'Kirjain kertoo sivun. Pelkkä kirjain tarkoittaa neljänneskierrosta myötäpäivään.', m: 'R' },
  { t: 'Pilkku kääntää suunnan', p: "R' on sama sivu toiseen suuntaan.", m: "R'" },
  { t: 'U on yläkerros', p: 'Suunta on myötäpäivään, kun katsot sivua suoraan. Siksi U vie etusivun paloja vasemmalle.', m: "U U'" },
  { t: 'F on etusivu', p: 'F on se sivu, joka osoittaa sinua kohti.', m: "F F'" },
  { t: 'L on vasen ja D alakerros', p: 'Nämä toimivat samalla säännöllä.', m: "L L' D D'" },
  { t: 'Kakkonen on puoli kierrosta', p: 'R2 tarkoittaa kahta käännöstä samaan suuntaan.', m: 'R2 R2' },
  { t: 'Ensimmäinen kaavasi', p: 'Tämä neljän siirron kaava on kuution tärkein. Tee se rauhassa.', m: "R U R' U'" },
];
function intro(i) {
  const s = INTRO[i];
  if (!s) { db.intro = true; save(); return shuffle(1); }
  const next = () => intro(i + 1);
  const guide = s.m ? new Guide(s.m) : null;
  show({ title: `Alkeet ${i + 1}/${INTRO.length}`, back: home, lit: s.lit,
    move(face, dir) {
      if (!guide) return;
      guide.move(face, dir);
      drawMoves(guide, START);
      if (guide.done) { $('say').textContent = 'Hyvin meni!'; $('say').style.color = 'var(--ok)'; $('ok').disabled = false; $('ok').textContent = 'Seuraava'; }
    } },
  `<h2>${s.t}</h2><p>${s.p}</p>${guide ? `<p class="hold">${holdHtml(START)}</p><div class="chips" id="chips"></div><p class="say" id="say"></p>${demoHint()}` : ''}
   <button class="main" id="ok">${guide ? 'Ohita' : 'Seuraava'}</button>`);
  if (guide) drawMoves(guide, START);
  $('ok').onclick = next;
}

/* ---- Taso ja valmentaja ---- */
function openLevel(level) {
  if (state === SOLVED) return shuffle(level);
  coach(level);
}
function shuffle(level) {
  let n = 0;
  const NEED = 15;
  const upd = () => {
    $('n').textContent = n < NEED ? `${n} / ${NEED} käännöstä` : 'Riittää! Jatka, jos haluat sekoittaa lisää.';
    $('ok').disabled = n < NEED;
  };
  show({ title: LEVELS[level - 1].name, back: home, move() { n++; upd(); } },
    `<h2>Sekoita kuutio</h2><p>Käännä sivuja miten haluat. Ohjelma seuraa jokaista käännöstä.</p>
     <p class="say" id="n"></p>${demo ? '<button class="quiet" id="rnd">Sekoita puolestani</button>' : ''}<button class="main" id="ok">Kuutio on sekaisin</button>`);
  upd();
  if (demo) $('rnd').onclick = () => {
    for (let i = 0; i < 20; i++) onMove({ face: Math.floor(Math.random() * 6), direction: i % 2, serial: 0, cubeTimestamp: 0 });
  };
  $('ok').onclick = () => (state === SOLVED ? shuffle(level) : coach(level));
}

const bar = (level, idx) => `<div class="steps" role="img" aria-label="Vaihe ${idx + 1}/${LEVELS[level - 1].stages.length}">${LEVELS[level - 1].stages.map((_, i) => `<i class="${i < idx ? 'd' : i === idx ? 'n' : ''}"></i>`).join('')}</div>`;

function lesson(level, id, idx, front) {
  const d = STAGES[id], f = d.formula ? [d.formula].flat() : [];
  show({ title: LEVELS[level - 1].name, back: home, lit: d.lit, hold: frame('D', front), sync() {} },
    `${bar(level, idx)}<h2>${d.title}</h2><p><b>Tavoite:</b> ${d.goal}</p>
     <ul class="tips">${d.teach.map((t) => `<li>${t}</li>`).join('')}</ul>
     ${f.map((x) => `<div class="formula">${x}</div>`).join('')}
     <button class="main" id="ok" style="margin-top:12px">Tehdään se</button>`);
  $('ok').onclick = () => { db.seen[id] = true; save(); coach(level, front); };
}

function coach(level, front = 'F') {
  const st = LEVELS[level - 1].stages;
  let p = progress(state, level);
  if (!p.id) return solved(level);
  if (!db.seen[p.id]) return lesson(level, p.id, p.index, front);
  const stageId = p.id, d = STAGES[stageId];
  let step, guide, shown;

  const plan = () => {
    p = progress(state, level);
    // Vaihe valmis: seuraava oppitunti. Takaisin ei hypätä kesken kaavan.
    if (p.id !== stageId) return p.id ? stageDone(level, stageId, p, step?.front ?? front) : solved(level);
    step = nextStep(state, level, step?.front ?? front);
    guide = new Guide(step.body);
    shown = !db.hide;
    draw();
  };
  const draw = () => {
    view.setHold(step.frame);
    $('hold').innerHTML = holdHtml(step.frame);
    $('why').textContent = step.say;
    $('cnt').textContent = d.of > 1 ? `${p.count} / ${d.of} valmiina` : step.name ?? '';
    $('hint').textContent = shown ? 'Piilota siirrot' : 'Näytä siirrot';
    moves();
  };
  const moves = () => {
    if (shown) return drawMoves(guide, step.frame);
    view.setArrow(null);
    $('chips').innerHTML = '';
    $('say').textContent = 'Kokeile itse. Pyydä siirrot, jos jäät jumiin.';
  };
  const tick = setInterval(() => {
    const ok = view.holdOk(), el = $('hold');
    el?.classList.toggle('ok', ok === true);
    el?.classList.toggle('bad', ok === false);
  }, 250);

  show({ title: d.title, back: home, lit: d.lit, hold: frame('D', front), leave: () => clearInterval(tick), sync: plan,
    move(face, dir) {
      guide.move(face, dir);
      const now = progress(state, level);
      // Oppilas pääsi perille omaa reittiään, tai harhautui kauas rikkomatta mitään
      const own = guide.fixes.length && now.score > step.score;
      const far = guide.fixes.length > 5 && now.score >= step.score;
      if (guide.done || own || far) return plan();
      moves();
    } },
  `${bar(level, p.index)}<div class="hold" id="hold"></div><p id="why"></p>
   <div class="chips" id="chips"></div><p class="say" id="say"></p>${demoHint()}
   <div class="row"><button class="quiet" id="hint" style="margin-left:-12px"></button><span class="soft" id="cnt"></span><button class="quiet" id="info" style="margin-right:-12px">Ohje</button></div>`);
  $('hint').onclick = () => { shown = !shown; db.hide = !shown; save(); draw(); };
  $('info').onclick = () => lesson(level, stageId, p.index, step.front);
  plan();
}

function stageDone(level, id, p, front) {
  const next = STAGES[p.id], was = LEVELS[level - 1].stages.indexOf(id);
  if (p.index < was) return coach(level, front);
  show({ title: LEVELS[level - 1].name, back: home, lit: STAGES[id].lit, hold: frame('D', front) },
    `${bar(level, p.index)}<h2>${STAGES[id].title} on valmis</h2><p>Seuraavaksi: <b>${next.title.toLowerCase()}</b>. ${next.goal}</p>
     <button class="main" id="ok">Jatka</button>`);
  $('ok').onclick = () => coach(level, front);
}
function solved(level) {
  db.done[level] = (db.done[level] || 0) + 1; save();
  const n = db.done[level], up = LEVELS[level];
  show({ title: LEVELS[level - 1].name, back: home },
    `<h2>Ratkaisit kuution!</h2><p>${n === 1 ? 'Ensimmäinen ratkaisu tällä tasolla on tehty.' : `Olet ratkaissut kuution ${n} kertaa tällä tasolla.`}
     ${n < 3 ? 'Tee sama uudelleen ja piilota siirrot niissä vaiheissa, jotka jo muistat.' : up ? `Olet valmis tasolle ${up.name}.` : 'Kokeile seuraavaksi ajanottoa.'}</p>
     <button class="main" id="ok">Uusi kierros</button>${n >= 3 && up ? `<button class="quiet" id="up" style="width:100%">${up.name}</button>` : ''}`);
  $('ok').onclick = () => openLevel(level);
  if ($('up')) $('up').onclick = () => openLevel(level + 1);
}

/* ---- Ajanotto ---- */
let worker, jobs = new Map(), jobId = 0;
function solver(msg) {
  if (!worker) {
    worker = new Worker(URL.createObjectURL(new Blob([workerSource], { type: 'text/javascript' })));
    worker.onmessage = ({ data }) => { jobs.get(data.id)?.(data.alg); jobs.delete(data.id); };
  }
  return new Promise((res) => { jobs.set(++jobId, res); worker.postMessage({ ...msg, id: jobId }); });
}
function timer() {
  let mode = 'wait', guide, goal, moves = [], t0 = 0, raf = 0, alive = true;
  const stats = () => {
    const a = db.times.map((x) => x.t);
    $('nums').innerHTML = [['Paras', a.length ? Math.min(...a) : null], ['5 keskiarvo', average(a, 5)], ['12 keskiarvo', average(a, 12)]]
      .map(([k, v]) => `<div><b>${fmt(v)}</b><span>${k}</span></div>`).join('');
    $('del').hidden = !a.length;
  };
  // Reitti nykytilasta satunnaiseen tilaan, joten kuution ei tarvitse olla ratkaistu
  async function route(fresh) {
    mode = 'wait'; $('chips').innerHTML = ''; view.setArrow(null); $('say').textContent = 'Lasken sekoitusta…';
    if (fresh) goal = await solver({ type: 'random' });
    let from, alg;
    do {
      from = state;
      const back = await solver({ type: 'solve', facelets: from });
      // Nykytila -> ratkaistu -> tavoite, lyhennettynä yhdeksi reitiksi
      alg = invertAlg(await solver({ type: 'solve', facelets: apply(SOLVED, `${back} ${goal}`) }));
      if (!alive) return;
    } while (from !== state);
    guide = new Guide(alg); mode = 'mix'; drawMoves(guide, START);
    if (guide.done) ready();
  }
  const ready = () => { mode = 'ready'; moves = []; view.setArrow(null); $('chips').innerHTML = ''; $('say').textContent = 'Valmis. Kello käynnistyy ensimmäisestä siirrosta.'; };
  const loop = () => { if (mode !== 'run') return; $('time').textContent = fmt(performance.now() - t0); raf = requestAnimationFrame(loop); };
  const finish = () => {
    mode = 'wait';
    let t = performance.now() - t0;
    const timed = moves.filter((m) => m.cubeTimestamp !== null);
    if (timed.length > 1) { const f = demo ? timed : cubeTimestampLinearFit(timed); t = f[f.length - 1].cubeTimestamp - f[0].cubeTimestamp; }
    db.times.push({ t, n: moves.length, at: Date.now() }); db.times = db.times.slice(-1000); save();
    $('time').textContent = fmt(t); stats(); $('stop').hidden = true; route(true);
  };
  const begin = (e) => { mode = 'run'; t0 = performance.now(); moves = [e]; $('say').textContent = ''; $('stop').hidden = false; loop(); };
  show({ title: 'Ajanotto', back: home, leave() { alive = false; mode = 'off'; cancelAnimationFrame(raf); },
    move(face, dir, e) {
      if (mode === 'ready') begin(e);
      else if (mode === 'run') { moves.push(e); if (state === SOLVED) finish(); }
      else if (mode === 'mix') {
        guide.move(face, dir);
        if (guide.done) ready(); else if (guide.fixes.length > 5) route(false); else drawMoves(guide, START);
      }
    },
    sync() { if (mode === 'run' && state === SOLVED) finish(); else if (mode === 'mix' || mode === 'ready') route(false); } },
  `<div class="time" id="time">0,00</div><div class="chips" id="chips"></div><p class="say" id="say" style="text-align:center"></p>
   <div class="nums" id="nums"></div><div class="row"><button class="quiet" id="new">Uusi sekoitus</button><button class="quiet" id="stop" hidden>Keskeytä</button><button class="quiet" id="del">Poista viimeisin</button></div>`);
  stats();
  $('new').onclick = () => { $('stop').hidden = true; route(true); };
  $('stop').onclick = () => { $('stop').hidden = true; $('time').textContent = '0,00'; route(true); };
  $('del').onclick = () => { db.times.pop(); save(); stats(); };
  route(true);
}
window.__state = () => state;
welcome();
