import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { FACELETS, NORMALS, SOLVED } from './logic.js';
import { pieceKey } from './coach.js';

const COLORS = { U: 0xf4f4f0, R: 0xd8232f, F: 0x0fa958, D: 0xffd21f, L: 0xff7a1a, B: 0x1c5fe0 };
// Katselukulma: edessä olevan sivun lisäksi näkyvät yläpuoli ja oikea sivu
const TILT = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.52, -0.5, 0));
const vec = (f) => new THREE.Vector3(...NORMALS[f]);
/** Asento, jossa oppilaan ote on suorassa katsojaan päin. */
const holdQuat = (h) => new THREE.Quaternion().setFromRotationMatrix(
  new THREE.Matrix4().makeBasis(vec(h.R), vec(h.U), vec(h.F))).invert();

export class CubeView {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(28, 1, 1, 50);
    this.camera.position.z = 12.2;
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0xc9cfda, 2.4));
    const key = new THREE.DirectionalLight(0xffffff, 1.7);
    key.position.set(2, 4, 10);
    this.scene.add(key);

    this.root = new THREE.Group();
    this.root.quaternion.copy(TILT);
    this.scene.add(this.root);
    this.mats = Object.fromEntries(Object.entries(COLORS).map(([k, c]) =>
      [k, new THREE.MeshStandardMaterial({ color: c, roughness: 0.38 })]));
    this.dim = new THREE.MeshStandardMaterial({ color: 0x59616e, roughness: 0.7 });
    this.lit = null;
    const body = new THREE.MeshStandardMaterial({ color: 0x1b1e24, roughness: 0.7 });
    const boxGeo = new RoundedBoxGeometry(0.97, 0.97, 0.97, 3, 0.1);
    const stickerGeo = new RoundedBoxGeometry(0.9, 0.9, 0.05, 3, 0.024);

    this.pieces = new Map();
    for (let x = -1; x < 2; x++) for (let y = -1; y < 2; y++) for (let z = -1; z < 2; z++) {
      if (!x && !y && !z) continue;
      const g = new THREE.Group();
      const b = new THREE.Mesh(boxGeo, body);
      b.position.set(x, y, z);
      g.add(b);
      this.root.add(g);
      this.pieces.set(`${x},${y},${z}`, g);
    }
    const zAxis = new THREE.Vector3(0, 0, 1);
    this.stickers = FACELETS.map(({ pos, normal }) => {
      const m = new THREE.Mesh(stickerGeo, this.mats.U);
      const n = new THREE.Vector3(...normal);
      m.position.set(...pos).addScaledVector(n, 0.48);
      m.quaternion.setFromUnitVectors(zAxis, n);
      this.pieces.get(pos.join(',')).add(m);
      return m;
    });

    this.queue = [];
    this.anim = null;
    this.hold = { U: 'U', F: 'F', R: 'R' };
    this.holdQ = new THREE.Quaternion();
    this.target = TILT.clone();
    this.basis = null;
    this.raw = null;
    this.gyro = false;
    this.buildArrow();
    this.paint(SOLVED);
    new ResizeObserver(() => this.resize()).observe(canvas.parentElement);
    this.resize();
    const loop = (t) => { this.frame(t); requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  }

  resize() {
    const { clientWidth: w, clientHeight: h } = this.canvas.parentElement;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.position.z = w < h ? 12.2 * (h / w) : 12.2;
    this.camera.updateProjectionMatrix();
    this.dirty = true;
  }

  paint(s) {
    this.state = s;
    this.stickers.forEach((m, i) => {
      const center = FACELETS[i].pos.filter(Boolean).length === 1;
      const on = !this.lit || (center ? true : this.lit.has(pieceKey(s, i)));
      m.material = on ? this.mats[s[i]] : this.dim;
    });
    this.dirty = true;
  }

  setState(s) {
    this.queue = [];
    this.endAnim();
    this.paint(s);
  }

  move(face, dir, after) { this.queue.push({ face, dir, after }); }

  endAnim() {
    if (!this.anim) return;
    this.anim.groups.forEach((g) => g.quaternion.identity());
    this.anim = null;
  }

  frame(t) {
    if (!this.anim && this.queue.length) {
      const m = this.queue.shift();
      const n = NORMALS[m.face];
      const groups = [...this.pieces].filter(([k]) => {
        const p = k.split(',').map(Number);
        return p[0] * n[0] + p[1] * n[1] + p[2] * n[2] === 1;
      }).map(([, g]) => g);
      // Jono lyhentää kestoa, jotta kuva ei jää jälkeen
      this.anim = { ...m, groups, axis: new THREE.Vector3(...n), t0: t, ms: 110 / (1 + this.queue.length) };
    }
    if (this.anim) {
      const a = this.anim;
      const p = Math.min(1, (t - a.t0) / a.ms);
      if (p >= 1) { this.endAnim(); this.paint(a.after); }
      else {
        const angle = (a.dir ? 1 : -1) * (Math.PI / 2) * (1 - (1 - p) ** 2);
        a.groups.forEach((g) => g.quaternion.setFromAxisAngle(a.axis, angle));
      }
      this.dirty = true;
    }
    if (this.root.quaternion.angleTo(this.target) > 0.002) {
      this.root.quaternion.slerp(this.target, 0.3);
      this.dirty = true;
    }
    if (this.dirty && this.arrowFor) this.placeArrow();
    if (this.dirty) { this.renderer.render(this.scene, this.camera); this.dirty = false; }
  }

  /** Näytä värit vain näille paloille. null = kaikki. */
  setLit(list) {
    this.lit = list ? new Set(list.map((c) => [...c].sort().join(''))) : null;
    if (!this.anim && !this.queue.length) this.paint(this.state);
  }

  /* ---- Nuoli käännettävän kerroksen ympärillä ---- */
  buildArrow() {
    this.arrow = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial({ color: 0xff2e88 });
    const arc = 1.5, rad = 2.32;
    this.arrow.add(new THREE.Mesh(new THREE.TorusGeometry(rad, 0.075, 10, 48, arc), mat));
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.46, 20), mat);
    tip.position.set(rad * Math.cos(arc), rad * Math.sin(arc), 0);
    tip.rotation.z = arc;
    this.arrow.add(tip);
    this.arrow.children.forEach((c) => { c.geometry.computeBoundingSphere(); });
    this.arrow.visible = false;
    this.arc = arc;
    this.root.add(this.arrow);
  }
  setArrow(token) {
    this.arrowFor = token;
    this.arrow.visible = !!token;
    this.dirty = true;
  }
  placeArrow() {
    const { face, need } = this.arrowFor;
    const n = vec(face);
    // Myötäpäivään sivusta katsottuna = negatiivinen kierto normaalin ympäri
    const z = need === 3 ? n.clone() : n.clone().negate();
    const cam = new THREE.Vector3(0.25, 0.55, 1).applyQuaternion(this.root.quaternion.clone().invert());
    const mid = cam.addScaledVector(n, -cam.dot(n));
    if (mid.lengthSq() < 0.05) mid.set(n.y, n.z, n.x);
    mid.normalize();
    const x = mid.clone().applyAxisAngle(z, -this.arc / 2);
    const y = z.clone().cross(x);
    this.arrow.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
    this.arrow.position.copy(n);
  }

  /* ---- Asento ---- */
  setHold(h) {
    this.hold = h;
    this.holdQ = holdQuat(h);
    if (!this.gyro) this.target.copy(TILT).multiply(this.holdQ);
  }
  onGyro({ x, y, z, w }) {
    // Kuutio: +X punainen, +Y sininen, +Z valkoinen. Näkymä: +Y valkoinen, +Z vihreä.
    this.raw = new THREE.Quaternion(x, z, -y, w).normalize();
    if (!this.gyro) return;
    if (!this.basis) this.center();
    this.pose = this.basis.clone().multiply(this.raw);
    this.target.copy(TILT).multiply(this.pose);
  }
  /** Nykyinen todellinen asento vastaa nyt pyydettyä otetta. */
  center() { if (this.raw) this.basis = this.holdQ.clone().multiply(this.raw.clone().conjugate()); }
  setGyro(on) {
    this.gyro = on; this.basis = null; this.pose = null;
    if (!on) this.target.copy(TILT).multiply(this.holdQ);
  }
  /** true, jos kuutio on kädessä pyydetyssä otteessa. null, jos ei tiedossa. */
  holdOk() {
    if (!this.gyro || !this.pose) return null;
    return vec(this.hold.U).applyQuaternion(this.pose).y > 0.6 && vec(this.hold.F).applyQuaternion(this.pose).z > 0.6;
  }
}
