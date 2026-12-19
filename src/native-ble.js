// navigator.bluetooth -kerros iOS-äppiin: gan-web-bluetooth kutsuu Web Bluetoothia,
// ja tämä toteuttaa siitä tarvittavan osan @capacitor-community/bluetooth-le:n päälle.
// iOS ei kerro kuution MAC-osoitetta, joten se luetaan mainospaketin valmistajadatasta.

const PREFIXES = ['GAN', 'MG', 'AiCube'];
const SCAN_MS = 15000;

// Kirjasto lukee .buffer-kentän suoraan, joten jokaisella DataViewllä on oma tiukka puskuri.
const tight = (v) => {
  const u = v instanceof DataView ? new Uint8Array(v.buffer, v.byteOffset, v.byteLength) : new Uint8Array(v.buffer ?? v, v.byteOffset ?? 0, v.byteLength);
  return new DataView(u.slice().buffer);
};
const toMap = (obj) => new Map(Object.entries(obj ?? {}).map(([k, v]) => [Number(k), tight(v)]));
const notFound = (msg) => Object.assign(new Error(msg), { name: 'NotFoundError' });

class Characteristic extends EventTarget {
  constructor(ble, deviceId, service, info) {
    super();
    Object.assign(this, { ble, deviceId, service, uuid: info.uuid, properties: info.properties ?? {}, value: null });
  }
  async startNotifications() {
    await this.ble.startNotifications(this.deviceId, this.service.uuid, this.uuid, (v) => {
      this.value = tight(v);
      this.dispatchEvent(new Event('characteristicvaluechanged'));
    });
    return this;
  }
  async stopNotifications() { await this.ble.stopNotifications(this.deviceId, this.service.uuid, this.uuid); return this; }
  async writeValue(bytes) {
    const v = tight(bytes);
    const p = this.properties;
    if (p.writeWithoutResponse && !p.write) return this.ble.writeWithoutResponse(this.deviceId, this.service.uuid, this.uuid, v);
    return this.ble.write(this.deviceId, this.service.uuid, this.uuid, v);
  }
  async readValue() { this.value = tight(await this.ble.read(this.deviceId, this.service.uuid, this.uuid)); return this.value; }
}

class Service {
  constructor(ble, deviceId, info) {
    Object.assign(this, { ble, deviceId, uuid: info.uuid.toLowerCase(), info });
  }
  async getCharacteristic(uuid) {
    const c = this.info.characteristics.find((x) => x.uuid.toLowerCase() === uuid.toLowerCase());
    if (!c) throw notFound(`Characteristic ${uuid} not found`);
    return new Characteristic(this.ble, this.deviceId, this, { ...c, uuid: c.uuid.toLowerCase() });
  }
}

class Gatt {
  constructor(device) { this.device = device; this.connected = false; }
  async connect() {
    const d = this.device;
    await d.ble.connect(d.id, () => {
      this.connected = false;
      d.dispatchEvent(new Event('gattserverdisconnected'));
    }, { timeout: 15000 });
    this.connected = true;
    return this;
  }
  disconnect() {
    this.connected = false;
    this.device.ble.disconnect(this.device.id).catch(() => {});
  }
  async getPrimaryServices() {
    const list = await this.device.ble.getServices(this.device.id);
    return list.map((s) => new Service(this.device.ble, this.device.id, s));
  }
  async getPrimaryService(uuid) {
    const s = (await this.getPrimaryServices()).find((x) => x.uuid === uuid.toLowerCase());
    if (!s) throw notFound(`Service ${uuid} not found`);
    return s;
  }
}

class Device extends EventTarget {
  constructor(ble, result) {
    super();
    this.ble = ble;
    this.id = result.device.deviceId;
    this.name = result.localName || result.device.name || '';
    this.adv = result.manufacturerData && Object.keys(result.manufacturerData).length ? result.manufacturerData : null;
    this.gatt = new Gatt(this);
  }
  // Lähettää advertisementreceived-tapahtuman, kun valmistajadata on saatu.
  async watchAdvertisements({ signal } = {}) {
    const fire = (data) => {
      const ev = new Event('advertisementreceived');
      ev.manufacturerData = toMap(data);
      ev.device = this;
      this.dispatchEvent(ev);
    };
    if (this.adv) { setTimeout(() => fire(this.adv), 0); return; }
    let done = false;
    const stop = () => { if (!done) { done = true; this.ble.stopLEScan().catch(() => {}); } };
    signal?.addEventListener('abort', stop);
    await this.ble.requestLEScan({ allowDuplicates: true }, (r) => {
      if (done || r.device.deviceId !== this.id || !r.manufacturerData || !Object.keys(r.manufacturerData).length) return;
      this.adv = r.manufacturerData;
      stop();
      fire(this.adv);
    });
  }
}

export function installNativeBluetooth(ble) {
  let ready = null;
  const init = () => (ready ??= ble.initialize().catch((e) => {
    ready = null;
    const m = String(e?.message ?? e);
    throw new Error(/permission|unauthori/i.test(m) ? 'Salli Bluetooth Kuutiokoululle: Asetukset → Kuutiokoulu → Bluetooth'
      : /unsupported/i.test(m) ? 'Tämä laite ei tue Bluetoothia' : m);
  }));
  const bluetooth = {
    async getAvailability() { await init(); return ble.isEnabled(); },
    // Etsii lähimmän GAN-kuution. Odottaa hetken valmistajadataa, jotta MAC saadaan heti.
    async requestDevice() {
      await init();
      if (!(await ble.isEnabled())) throw Object.assign(new Error('Bluetooth on pois päältä. Laita se päälle asetuksista.'), { name: 'NotAllowedError' });
      return new Promise((resolve, reject) => {
        const seen = new Map();
        let settle = 0, done = false;
        const finish = (err) => {
          if (done) return;
          done = true;
          clearTimeout(timer); clearTimeout(settle);
          ble.stopLEScan().catch(() => {});
          if (err) return reject(err);
          const best = [...seen.values()].sort((a, b) => (!!b.manufacturerData - !!a.manufacturerData) || ((b.rssi ?? -999) - (a.rssi ?? -999)))[0];
          resolve(new Device(ble, best));
        };
        const timer = setTimeout(() => finish(seen.size ? null : notFound('Kuutiota ei löytynyt')), SCAN_MS);
        ble.requestLEScan({ allowDuplicates: true }, (r) => {
          const name = r.localName || r.device.name || '';
          if (done || !PREFIXES.some((p) => name.startsWith(p))) return;
          const old = seen.get(r.device.deviceId);
          const hasData = r.manufacturerData && Object.keys(r.manufacturerData).length;
          seen.set(r.device.deviceId, { ...old, ...r, manufacturerData: hasData ? r.manufacturerData : old?.manufacturerData });
          // Valmistajadata löytyi: odota vielä hetki, ettei lähempi kuutio jää huomaamatta.
          if (hasData && !settle) settle = setTimeout(() => finish(), 800);
        }).catch(finish);
      });
    },
  };
  Object.defineProperty(navigator, 'bluetooth', { value: bluetooth, configurable: true });
  return bluetooth;
}
