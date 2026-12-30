// Abgleich der Profile zwischen Geräten über eine Textdatei in einem eigenen GitHub-Repository.
// Zum Schreiben braucht GitHub einen Zugriffsschlüssel. Er steht nicht im Spiel, sondern wird je Gerät einmal eingegeben und bleibt in dessen Browser.
export const SPEICHER = 'https://api.github.com/repos/MussIchDasAusfuellen/freie-fahrt-spielstaende/contents/profile.json';
const KEY = 'freie-fahrt-github', TE = new TextEncoder();
const b64 = t => { let s = ''; for (const b of TE.encode(t)) s += String.fromCharCode(b); return btoa(s); }, un64 = s => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\s/g, '')), c => c.charCodeAt(0)));
const ordne = o => Array.isArray(o) ? o.map(ordne) : o && typeof o === 'object' ? Object.fromEntries(Object.keys(o).filter(k => o[k] !== undefined).sort().map(k => [k, ordne(o[k])])) : o;
const text = o => JSON.stringify(ordne(o), null, 1) + '\n';
const FEHLT = { 401: 'GitHub erkennt den Schlüssel nicht (mehr). Vielleicht ist er abgelaufen oder nicht vollständig kopiert.', 403: 'Der Schlüssel darf dort nicht schreiben. Er braucht „Contents: Read and write“.', 404: 'Der Schlüssel hat keinen Zugriff auf „freie-fahrt-spielstaende“.' };
export class Abgleich {
  constructor(sp, url = SPEICHER) {
    this.sp = sp; this.url = url; this.schl = ''; this.zustand = 'aus'; this.zeit = 0; this.sha = ''; this.etag = ''; this.zuletzt = ''; this.fehler = ''; try { this.schl = localStorage.getItem(KEY) || ''; } catch (e) { /* ohne Speicher */ }
    sp.neues = () => this.bald(); this.bald(300); addEventListener('online', () => this.bald(500)); document.addEventListener('visibilitychange', () => { if (document.hidden) { if (this.w) this.lauf(1); } else this.bald(200); }); setInterval(() => document.hidden || this.bald(100), 60000);
  }
  get an() { return !!this.schl; }
  get link() { return `${location.origin}${location.pathname}#schluessel=${this.schl}`; }
  melde(z, f = '') { this.zustand = z; this.fehler = f; for (const h of this.hoerer || []) h(); }
  bald(ms = 5000) { if (!this.schl || this.zustand === 'gesperrt') return; clearTimeout(this.w); this.w = setTimeout(() => this.lauf(), ms); }
  async ruf(art, S, body, kurz) {
    const b = body && JSON.stringify(body), r = await fetch(this.url, { method: art, body: b, headers: { Authorization: 'Bearer ' + S, ...(b ? { 'Content-Type': 'application/json' } : this.etag ? { 'If-None-Match': this.etag } : {}) }, keepalive: !!kurz && (!b || b.length < 60000), cache: 'no-store', signal: AbortSignal.timeout ? AbortSignal.timeout(15000) : undefined });
    if (r.status === 304) return { s: 304 }; const d = await r.json().catch(() => ({})); return { s: r.status, d, etag: r.headers.get('ETag') || '' };
  }
  // holen, einarbeiten und nur dann zurückschreiben, wenn sich etwas unterscheidet
  lauf(kurz) { clearTimeout(this.w); this.w = 0; if (!this.schl) return Promise.resolve(''); if (this.dran) { this.noch = 1; return this.dran; } return this.dran = this.durch(kurz).catch(e => { this.melde('offline', e.message); return 'GitHub ist gerade nicht erreichbar. Alles bleibt auf diesem Gerät und wird später übertragen.'; }).finally(() => { this.dran = null; if (this.noch) { this.noch = 0; this.bald(1500); } }); }
  async durch(kurz) {
    const S = this.schl; this.melde('läuft');
    for (let n = 0; n < 6; n++) {
      const r = await this.ruf('GET', S, null, kurz); if (this.schl !== S) return '';
      if (r.s === 200) { const t = un64(r.d.content || ''); let d; try { d = JSON.parse(t); } catch (e) { d = {}; } this.sp.einarbeiten(d); this.zuletzt = t; this.sha = r.d.sha; this.etag = r.etag; } else if (r.s === 404) { this.sha = ''; this.etag = ''; this.zuletzt = ''; } else if (r.s !== 304) return this.weg(r);
      const t = text(this.sp.stand()); if (t === this.zuletzt && !this.probe) break; const w = await this.ruf('PUT', S, { message: 'Spielstand ' + (this.sp.p ? this.sp.p.name : ''), content: b64(t), ...(this.sha ? { sha: this.sha } : {}) }, kurz); if (this.schl !== S) return '';
      if (w.s === 200 || w.s === 201) { this.sha = w.d.content.sha; this.etag = ''; this.zuletzt = t; this.probe = 0; if (text(this.sp.stand()) !== t) this.noch = 1; break; }
      if (w.s !== 409 && w.s !== 422) return this.weg(w); this.etag = ''; if (n === 5) throw new Error('zu viele gleichzeitige Änderungen'); await new Promise(f => setTimeout(f, 300 + Math.random() * 900 * (n + 1)));
    }
    this.zeit = Date.now(); this.melde('ok'); return '';
  }
  weg(r) { if (r.s === 403 && /rate limit/i.test(r.d.message || '') || !FEHLT[r.s]) throw new Error('GitHub ' + r.s); this.melde('gesperrt', FEHLT[r.s]); return FEHLT[r.s]; }
  // Schlüssel eintragen. Fahrten von diesem Gerät kommen mit, leere Platzhalter nicht. Gibt eine Fehlermeldung oder '' zurück.
  async verbinde(roh) {
    const s = String(roh || ''), S = (/github_pat_\w+|ghp_\w+/.exec(s) || [''])[0]; if (!S) return 'Das ist kein GitHub-Schlüssel. Er beginnt mit „github_pat_“.';
    if (this.dran) await this.dran; const alt = this.schl; this.etag = ''; let r; try { r = await this.ruf('GET', S); } catch (e) { return 'GitHub ist gerade nicht erreichbar. Bitte später noch einmal versuchen.'; } if (r.s === 401 || r.s === 403) return FEHLT[r.s]; const sp = this.sp;
    if (r.s === 200) sp.L = sp.L.filter(p => p.geld || p.buch.length || Object.keys(p.fertig).length || Object.keys(p.best).length || !/^Fahrer \d+$/.test(p.name));
    this.zustand = 'bereit'; this.schl = S; this.sha = this.zuletzt = ''; this.probe = 1; const f = await this.lauf(); if (f && this.zustand === 'gesperrt') { this.schl = alt; this.sha = this.etag = this.zuletzt = ''; this.probe = 0; this.melde(alt ? 'bereit' : 'aus'); if (alt) this.bald(100); return f; }
    try { localStorage.setItem(KEY, S); } catch (e) { /* ohne Speicher */ } return f;
  }
  trenne() { this.schl = ''; this.sha = this.etag = this.zuletzt = ''; clearTimeout(this.w); this.w = 0; try { localStorage.removeItem(KEY); } catch (e) { /* ohne Speicher */ } this.melde('aus'); }
}
