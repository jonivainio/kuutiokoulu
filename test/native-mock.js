// Valekuutio natiivikerroksen kautta: tekee mock.js:n laitteesta BleClient-liitännäisen kaltaisen,
// ja installNativeBluetooth korvaa navigator.bluetoothin. Näin testi kulkee iOS-äpin polkua.
import { installNativeBluetooth } from '../src/native-ble.js';
const hex = (v) => [...new Uint8Array(v.buffer, v.byteOffset, v.byteLength)].map((b) => b.toString(16).padStart(2, '0')).join('');
const asDV = (h) => new DataView(new Uint8Array(h.match(/../g).map((x) => parseInt(x, 16))).buffer);
const dev = await navigator.bluetooth.requestDevice();
const svc = (await (await dev.gatt.connect()).getPrimaryServices())[0];
// Valmistajadata kuten iOS-liitännäinen: avain on yrityskoodi desimaalina, arvo erillisessä puskurissa (offset ≠ 0)
const padded = (bytes) => { const b = new Uint8Array(bytes.length + 3); b.set(bytes, 3); return new DataView(b.buffer, 3, bytes.length); };
const adv = { '1': padded([0, 0, 0, 0x22, 0x11, 0, 0x34, 0x12, 0xab]) };
const chars = {};
const ch = async (s, c) => (chars[c] ??= await svc.getCharacteristic(c));
let calls = [];
const fake = {
  initialize: async () => {}, isEnabled: async () => true,
  requestLEScan: async (_o, cb) => { calls.push('scan'); setTimeout(() => cb({ device: { deviceId: 'x' }, localName: 'GANi3test', rssi: -50 }), 10); setTimeout(() => cb({ device: { deviceId: 'x' }, localName: 'GANi3test', rssi: -48, manufacturerData: adv }), 30); },
  stopLEScan: async () => {},
  connect: async (id, onDis) => { calls.push('connect'); dev.addEventListener('gattserverdisconnected', onDis); },
  disconnect: async () => {},
  getServices: async () => [{ uuid: svc.uuid.toUpperCase(), characteristics: [
    { uuid: '28BE4A4A-CD67-11E9-A32F-2A2AE2DBCCE4', properties: { write: true, writeWithoutResponse: true } },
    { uuid: '28BE4CB6-CD67-11E9-A32F-2A2AE2DBCCE4', properties: { notify: true } }] }],
  startNotifications: async (_id, s, c, cb) => { const x = await ch(s, c); x.addEventListener('characteristicvaluechanged', () => cb(asDV(hex(x.value)))); await x.startNotifications(); },
  stopNotifications: async () => {},
  // Kaksi ensimmäistä kirjoitusta epäonnistuu: yhteyden pitää silti syntyä tilan uudelleenpyynnöllä
  write: async (_id, s, c, v) => { calls.push('write'); if (calls.filter((x) => x === 'write').length <= 2) throw new Error('write failed'); (await ch(s, c)).writeValue(new Uint8Array(v.buffer, v.byteOffset, v.byteLength)); },
  writeWithoutResponse: async () => { throw new Error('väärä kirjoitustapa'); },
};
installNativeBluetooth(fake);
window.nativeCalls = calls;
