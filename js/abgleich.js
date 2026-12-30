// Abgleich der Profile zwischen Geräten. Alle Geräte einer Gruppe kennen denselben Code. Aus ihm entstehen Kennung und Schlüssel;
// der Server bekommt nur die Kennung und verschlüsselte Daten, also weder Namen noch Code.
export const SPEICHER = '';
const KEY = 'freie-fahrt-gruppe', ABC = '23456789ABCDEFGHJKMNPQRSTUVWXYZ', K = crypto.subtle;
const b64 = u => { let s = ''; for (const b of u) s += String.fromCharCode(b); return btoa(s); }, un64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
export const lesbar = c => c.replace(/(.{4})(?=.)/g, '$1-');
export const codeAus = t => String(t || '').toUpperCase().replace(/[^0-9A-Z]/g, '');
const neuerCode = () => { let s = ''; while (s.length < 12) for (const b of crypto.getRandomValues(new Uint8Array(16))) if (b < 248 && s.length < 12) s += ABC[b % 31]; return s; };
const kan = o => Array.isArray(o) ? '[' + o.map(kan).join() + ']' : o && typeof o === 'object' ? '{' + Object.keys(o).filter(k => o[k] !== undefined).sort().map(k => JSON.stringify(k) + ':' + kan(o[k])).join() + '}' : JSON.stringify(o);
async function gruppe(code) { const s = new Uint8Array(await K.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode('freie-fahrt/profile/1'), iterations: 250000 }, await K.importKey('raw', new TextEncoder().encode(code), 'PBKDF2', false, ['deriveBits']), 512)); return { code, id: [...s.slice(0, 32)].map(b => b.toString(16).padStart(2, '0')).join(''), key: b64(s.slice(32)) }; }
async function strom(u, S) { return new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(S)).arrayBuffer()); }
const schluessel = G => K.importKey('raw', un64(G.key), 'AES-GCM', false, ['encrypt', 'decrypt']);
async function zu(G, t) { const iv = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await K.encrypt({ name: 'AES-GCM', iv }, await schluessel(G), await strom(new TextEncoder().encode(t), new CompressionStream('gzip')))), u = new Uint8Array(12 + c.length); u.set(iv); u.set(c, 12); return b64(u); }
async function auf(G, s) { const u = un64(s); return new TextDecoder().decode(await strom(new Uint8Array(await K.decrypt({ name: 'AES-GCM', iv: u.slice(0, 12) }, await schluessel(G), u.slice(12))), new DecompressionStream('gzip'))); }
export class Abgleich {
  constructor(sp, url = SPEICHER) {
    this.sp = sp; this.url = url; this.G = null; this.zustand = url ? 'bereit' : 'aus'; this.zeit = 0; this.v = 0; this.zuletzt = ''; if (!url) return;
    try { this.G = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { /* ohne Speicher */ }
    this.aus = !!(this.G && this.G.aus); if (this.aus) this.G = null; sp.neues = () => this.bald(); this.bald(300);
    addEventListener('online', () => this.bald(500)); document.addEventListener('visibilitychange', () => { if (document.hidden) { if (this.w) this.lauf(1); } else this.bald(200); }); setInterval(() => document.hidden || this.bald(100), 90000);
  }
  get code() { return this.G ? lesbar(this.G.code) : ''; }
  merke() { try { localStorage.setItem(KEY, JSON.stringify(this.G || { aus: 1 })); } catch (e) { /* ohne Speicher */ } }
  melde(z) { this.zustand = z; for (const f of this.hoerer || []) f(); }
  bald(ms = 2500) { if (!this.url || this.aus) return; clearTimeout(this.w); this.w = setTimeout(() => this.lauf(), ms); }
  async ruf(art, G, body, kurz) { const r = await fetch(`${this.url}/g/${G.id}${art === 'GET' && this.v ? '?v=' + this.v : ''}`, { method: art, body: body && JSON.stringify(body), headers: body ? { 'Content-Type': 'application/json' } : {}, keepalive: !!kurz && (!body || body.d.length < 60000), cache: 'no-store', signal: AbortSignal.timeout ? AbortSignal.timeout(15000) : undefined }); if (![200, 404, 409].includes(r.status)) throw new Error('Speicher ' + r.status); return { s: r.status, ...(await r.json()) }; }
  // holen, einarbeiten, und nur wenn sich etwas unterscheidet, zurückschreiben
  lauf(kurz) { clearTimeout(this.w); this.w = 0; if (this.dran) { this.noch = 1; return this.dran; } return this.dran = this.durch(kurz).catch(e => { this.fehler = e.message; this.melde('offline'); }).finally(() => { this.dran = null; if (this.noch) { this.noch = 0; this.bald(800); } }); }
  async durch(kurz) {
    if (this.aus || !this.G && !this.sp.L.length) return; if (!this.G) { const G = await gruppe(neuerCode()); if (this.aus || this.G) return; this.G = G; this.merke(); this.v = 0; }
    const G = this.G; this.melde('läuft'); let r = await this.ruf('GET', G, null, kurz);
    for (let n = 0; n < 6; n++) {
      if (this.G !== G) return; if (r.s === 404) { this.v = 0; this.zuletzt = ''; } else { if (r.d) { const t = await auf(G, r.d); if (this.G !== G) return; this.sp.einarbeiten(JSON.parse(t)); this.zuletzt = t; } this.v = r.v; }
      const t = kan(this.sp.stand()); if (t === this.zuletzt) break; r = await this.ruf('PUT', G, { v: this.v, d: await zu(G, t) }, kurz); if (r.s === 200) { this.v = r.v; this.zuletzt = t; if (kan(this.sp.stand()) !== t) this.noch = 1; break; }
    }
    this.zeit = Date.now(); this.melde('ok');
  }
  // Mit dem Code eines anderen Geräts verbinden. Fahrten von diesem Gerät kommen mit, leere Platzhalter nicht.
  async verbinde(roh) {
    const c = codeAus(roh); if (c.length !== 12) return 'Der Code hat zwölf Zeichen.'; if (this.G && this.G.code === c) return 'Dieses Gerät ist mit diesem Code schon verbunden.'; const G = await gruppe(c); let r; const v = this.v; this.v = 0; try { r = await this.ruf('GET', G); } catch (e) { this.v = v; return 'Der Speicher ist gerade nicht erreichbar. Bitte später noch einmal versuchen.'; } if (r.s === 404) { this.v = v; return 'Diesen Code gibt es nicht. Bitte noch einmal vergleichen.'; }
    if (this.dran) await this.dran; const alt = this.G, sp = this.sp; const d = JSON.parse(await auf(G, r.d)); if (d.L.length) sp.L = sp.L.filter(p => p.geld || p.buch.length || Object.keys(p.fertig).length || Object.keys(p.best).length || !/^Fahrer \d+$/.test(p.name)); sp.weg = {}; this.aus = false; this.G = G; this.v = 0; this.zuletzt = ''; this.merke(); await this.lauf();
    if (alt) try { this.v = 0; const o = await this.ruf('GET', alt); if (o.s === 200) { const L = JSON.parse(await auf(alt, o.d)).L; if (L.every(p => Object.keys(p.g).every(k => k.startsWith(sp.dev + '.')))) await this.ruf('DELETE', alt); } } catch (e) { /* der alte Stand bleibt einfach liegen */ } finally { this.v = 0; this.bald(100); }
    return '';
  }
  trenne() { this.aus = true; this.G = null; this.v = 0; this.zuletzt = ''; clearTimeout(this.w); this.w = 0; this.merke(); this.melde('aus'); }
  an() { this.aus = false; this.G = null; try { localStorage.removeItem(KEY); } catch (e) { /* ohne Speicher */ } return this.lauf(); }
}
