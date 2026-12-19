import Cube from 'cubejs';
import { GanGen2CubeEncrypter } from '../node_modules/gan-web-bluetooth/src/gan-cube-encrypter.ts';
import { apply, SOLVED } from '../src/logic.js';
import { NAMES, frame } from '../src/coach.js';
const MAC = 'AB:12:34:00:11:22';
const enc = new GanGen2CubeEncrypter(
  new Uint8Array([1, 2, 0x42, 0x28, 0x31, 0x91, 0x16, 7, 0x20, 5, 0x18, 0x54, 0x42, 0x11, 0x12, 0x53]),
  new Uint8Array([0x11, 3, 0x32, 0x28, 0x21, 1, 0x76, 0x27, 0x20, 0x95, 0x78, 0x14, 0x32, 0x12, 2, 0x43]),
  new Uint8Array(MAC.split(':').map((x) => parseInt(x, 16)).reverse()));
let state = SOLVED, serial = 5, last = performance.now(), recent = [];
const stateCh = new EventTarget(), device = new EventTarget();
function send(fields) {
  const bits = new Array(160).fill(0);
  for (const [at, len, v] of fields) for (let i = 0; i < len; i++) bits[at + i] = (v >> (len - 1 - i)) & 1;
  const msg = new Uint8Array(20).map((_, i) => parseInt(bits.slice(i * 8, i * 8 + 8).join(''), 2));
  stateCh.value = new DataView(enc.encrypt(msg).buffer);
  stateCh.dispatchEvent(new Event('characteristicvaluechanged'));
}
const gyro = (w, x, y, z) => { const q = (v) => (v < 0 ? 0x8000 : 0) | Math.round(Math.abs(v) * 0x7fff); send([[0, 4, 1], [4, 16, q(w)], [20, 16, q(x)], [36, 16, q(y)], [52, 16, q(z)]]); };
function facelets() {
  const c = Cube.fromString(state), f = [[0, 4, 4], [4, 8, serial]];
  for (let i = 0; i < 7; i++) f.push([12 + i * 3, 3, c.cp[i]], [33 + i * 2, 2, c.co[i]]);
  for (let i = 0; i < 11; i++) f.push([47 + i * 4, 4, c.ep[i]], [91 + i, 1, c.eo[i]]);
  send(f);
}
Object.assign(stateCh, { startNotifications: async () => {}, stopNotifications: async () => {} });
const cmd = { writeValue: async (b) => {
  const m = enc.decrypt(new Uint8Array(b.buffer ?? b));
  setTimeout(() => { if (m[0] === 4) facelets(); if (m[0] === 9) send([[0, 4, 9], [8, 8, 56]]); gyro(1, 0, 0, 0); }, 5);
} };
const service = { uuid: '6e400001-b5a3-f393-e0a9-e50e24dc4179', getCharacteristic: async (u) => (u.startsWith('28be4a4a') ? cmd : stateCh) };
Object.assign(device, { name: 'GANi3test', id: 'x', gatt: { connected: true, connect: async () => ({ getPrimaryServices: async () => [service] }), disconnect() {} },
  watchAdvertisements: async () => { setTimeout(() => {
    const ev = new Event('advertisementreceived');
    ev.manufacturerData = new Map([[0x0001, new DataView(new Uint8Array([0, 0, 0, 0x22, 0x11, 0, 0x34, 0x12, 0xab]).buffer)]]);
    device.dispatchEvent(ev); }, 20); } });
Object.defineProperty(navigator, 'bluetooth', { value: { requestDevice: async () => device }, configurable: true });
window.mock = {
  turn(alg) {
    for (const t of alg.split(' ').filter(Boolean)) for (let k = 0; k < (t[1] === '2' ? 2 : 1); k++) {
      const m = t[1] === '2' ? t[0] : t; state = apply(state, m); serial = (serial + 1) & 255;
      const now = performance.now(); recent.unshift(['URFDLB'.indexOf(m[0]), m[1] ? 1 : 0, Math.max(1, Math.round(now - last))]); last = now; recent.length = Math.min(recent.length, 7);
      const f = [[0, 4, 2], [4, 8, serial]];
      recent.forEach(([a, d, e], i) => f.push([12 + 5 * i, 4, a], [16 + 5 * i, 1, d], [47 + 16 * i, 16, e & 0xffff]));
      send(f);
    }
  },
  silent(m) { state = apply(state, m); },
  state: () => state, gyro,
  frame() {
    const el = document.getElementById('hold'); if (!el) return frame('U', 'F');
    const [u, f] = [...el.querySelectorAll('b')].map((x) => Object.keys(NAMES).find((k) => NAMES[k] === x.textContent));
    return frame(u, f);
  },
};
