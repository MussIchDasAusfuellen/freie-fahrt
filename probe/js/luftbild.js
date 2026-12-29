// Feines Luftbild für Schwaikheim: amtliche 20-cm-Orthofotos (LGL-BW, Datenlizenz Deutschland – Namensnennung 2.0),
// kachelweise rund um das Fahrzeug direkt vom Kartendienst des Landes geladen. Fehlt das Netz, bleibt das gespeicherte 1-m-Bild.
import * as THREE from './three.js';
import { U } from './material.js';
import { clamp } from './util.js';

const X0 = -46133.17, Y0 = 6301219.54, OST = 526040, NORD = 5413540, STUFEN = 6; // Kachelraster ADV_25832_Quad; Weltmitte in UTM 32
const DIENST = 'https://owsproxy.lgl-bw.de/owsproxy/ows/WMTS_LGL-BW_ATKIS_DOP_20_C?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=DOP_20_C&STYLE=default&FORMAT=image/jpeg&TILEMATRIXSET=ADV_25832_Quad&TILEMATRIX=ADV_25832_Quad:';

export class Luftbild {
  constructor(r, q) {
    this.r = r; this.z = q.dopZ; this.n = Math.min(q.dopN, Math.floor(r.capabilities.maxTextureSize / 256)); this.S = 533.1823959624465 * 0.00028 * 2 ** (15 - this.z) * 256; const n = this.n, gl = r.getContext(), t = this.t = new THREE.Texture();
    this.g0 = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); r.state.bindTexture(gl.TEXTURE_2D, this.g0); gl.texStorage2D(gl.TEXTURE_2D, STUFEN, gl.SRGB8_ALPHA8, n * 256, n * 256);
    for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.REPEAT], [gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_MAX_LEVEL, STUFEN - 1]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    const an = gl.getExtension('EXT_texture_filter_anisotropic'); if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, r.capabilities.getMaxAnisotropy())); const p = r.properties.get(t); p.__webglTexture = this.g0; p.__webglInit = true; r.state.unbindTexture();
    const k0 = Math.floor((OST - X0) / this.S / n) * n, r0 = Math.floor((Y0 - NORD) / this.S / n) * n; U.uDop.value = t; U.uDopA.value.set(k0 * this.S + X0 - OST, NORD - Y0 + r0 * this.S, 1 / (this.S * n), (n / 2 - 1) * this.S);
    this.platz = new Map(); this.da = new Map(); this.lauf = new Set(); this.fertig = []; this.leer = Array.from({ length: STUFEN }, (_, i) => new Uint8Array((256 >> i) ** 2 * 4)); this.fehler = 0; this.pause = 0; this.an = true; this.ein = 0; this.geladen = 0;
    this.arb = [0, 1].map(() => { const w = new Worker(new URL('./luftbild-arbeiter.js', import.meta.url)); w.onmessage = e => { const d = e.data; this.lauf.delete(d.id); if (d.f) { this.fehler++; this.weg = this.weg || new Map(); this.weg.set(d.id, performance.now() + 15000); if (this.fehler > 6) { this.pause = performance.now() + 60000; this.fehler = 0; } } else { this.fehler = 0; this.fertig.push(d); } }; w.onerror = () => { this.pause = Infinity; }; return w; }); this.wa = 0;
  }
  static geht() { return typeof Worker !== 'undefined' && typeof OffscreenCanvas !== 'undefined' && typeof createImageBitmap !== 'undefined'; }
  hoch(id, L) { // Kachel in ihr Feld der umlaufenden Textur schreiben
    const [k, r] = id.split('_').map(Number), n = this.n, gl = this.r.getContext(), st = this.r.state; gl.activeTexture(gl.TEXTURE0); st.bindTexture(gl.TEXTURE_2D, this.g0);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    for (let i = 0; i < STUFEN; i++) { const s = 256 >> i; gl.texSubImage2D(gl.TEXTURE_2D, i, (k % n) * s, (r % n) * s, s, s, gl.RGBA, gl.UNSIGNED_BYTE, L ? new Uint8Array(L[i]) : this.leer[i]); } st.unbindTexture();
  }
  update(x, z, dt) {
    const M = U.uDopM.value, n = this.n; this.ein = clamp(this.ein + (this.an ? dt : -dt) * 1.5, 0, 1); M.set(x, z, this.ein); if (!this.an) return;
    const tu = (x + OST - X0) / this.S, tv = (Y0 - NORD + z) / this.S, ku = Math.round(tu - n / 2), rv = Math.round(tv - n / 2), drin = id => { const [k, r] = id.split('_').map(Number); return k >= ku && k < ku + n && r >= rv && r < rv + n; };
    for (let m = 0; m < 2 && this.fertig.length; ) { const d = this.fertig.shift(); if (!drin(d.id)) continue; const [k, r] = d.id.split('_').map(Number), s = (r % n) * n + k % n; this.hoch(d.id, d.L); this.da.set(s, d.id); this.geladen++; m++; }
    if (ku !== this.ku || rv !== this.rv) { this.ku = ku; this.rv = rv; const W = []; for (let r = rv; r < rv + n; r++) for (let k = ku; k < ku + n; k++) { const s = (r % n) * n + k % n, id = k + '_' + r, a = this.da.get(s); if (a === id) continue; if (a) { this.hoch(id, null); this.da.delete(s); } const d = Math.hypot(k + 0.5 - tu, r + 0.5 - tv); if (d < n / 2 + 0.7) W.push([d, id]); } W.sort((a, b) => b[0] - a[0]); this.warte = W.map(a => a[1]); this.nach = 0; }
    this.nach = (this.nach || 0) + dt; if (this.nach > 16 && !this.warte.length) this.ku = null; // Fehlgeschlagene Kacheln erneut versuchen
    const t = performance.now(); if (t < this.pause) return; while (this.lauf.size < 6 && this.warte && this.warte.length) { const id = this.warte.pop(); if (this.lauf.has(id) || this.fertig.some(f => f.id === id) || this.weg && this.weg.get(id) > t) continue; const [k, r] = id.split('_'); this.lauf.add(id); this.arb[this.wa++ & 1].postMessage({ id, url: DIENST + this.z + '&TILEROW=' + r + '&TILECOL=' + k }); }
  }
}
