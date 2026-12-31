// Internetradio: feste Senderauswahl, Suche im offenen Verzeichnis radio-browser.info, Merkliste und Lautstärke.
// Fällt eine Adresse aus, wird im Verzeichnis eine andere Adresse desselben Senders gesucht.
const $ = i => document.getElementById(i), VERZ = ['https://de1.api.radio-browser.info', 'https://at1.api.radio-browser.info', 'https://nl1.api.radio-browser.info', 'https://all.api.radio-browser.info'];
const el = (t, p, a = {}, tx) => { const e = document.createElement(t); for (const k in a) k === 'on' ? e.addEventListener('click', a[k]) : k === 'c' ? e.className = a[k] : e.setAttribute(k, a[k]); if (tx !== undefined) e.textContent = tx; p.append(e); return e; };
const SENDER = [
  ['Pop und Rock', [['SWR3', 'https://liveradio.swr.de/sw282p3/swr3/play.mp3'], ['antenne 1', 'https://stream.antenne1.de/a1stg/livestream2.mp3'], ['Bayern 3', 'https://dispatcher.rndfnk.com/br/br3/live/mp3/mid'], ['Antenne Bayern', 'https://stream.antenne.de/antenne/stream/mp3'], ['Classic Rock Live', 'https://stream.antenne.de/classic-rock-live/stream/mp3', 'Antenne Bayern Classic Rock'], ['Radio Paradise', 'https://stream-dc1.radioparadise.com/mp3-192']]],
  ['Oldies und Schlager', [['80er Rock', 'https://stream.antenne.de/antenne-bayern-80er-rock/stream/mp3', 'Antenne Bayern 80er'], ['70er Rock', 'https://stream.antenne.de/antenne-bayern-70er-rock/stream/mp3', 'Antenne Bayern 70er'], ['SWR4', 'https://dispatcher.rndfnk.com/swr/swr4/ko/mp3/128/stream.mp3'], ['hr1', 'https://dispatcher.rndfnk.com/hr/hr1/rheinmain/high']]],
  ['Ruhig und klassisch', [['Klassik Radio', 'https://live.streams.klassikradio.de/klassikradio-deutschland/stream/mp3'], ['Groove Salad', 'https://ice1.somafm.com/groovesalad-128-aac', 'SomaFM Groove Salad'], ['Indie Pop Rocks', 'https://ice1.somafm.com/indiepop-128-mp3', 'SomaFM Indie Pop']]],
  ['Nachrichten', [['Deutschlandfunk', 'https://st01.sslstream.dlf.de/dlf/01/128/mp3/stream.mp3']]] ];
export class Radio {
  constructor(cfg, save, sound) {
    this.cfg = cfg; this.save = save; this.sound = sound; const r = cfg.radio = Object.assign({ vol: 0.5, merk: [], letzt: null }, cfg.radio || {}); this.r = r; this.an = false; this.zust = 'aus'; this.s = null; this.vs = 0; this.nr = 0; this.fund = null; const a = this.a = new Audio(); a.preload = 'none'; a.volume = 0.37; this.fest = Math.abs(a.volume - 0.37) > 0.01; // iPhone und iPad lassen die Lautstärke so nicht ändern
    a.addEventListener('playing', () => { clearTimeout(this.uhr); this.setz('an'); }); a.addEventListener('waiting', () => { if (this.an) this.setz('laden'); }); a.addEventListener('error', () => { if (this.an && a.src) this.weiter(); }); a.addEventListener('ended', () => { if (this.an) this.weiter(); }); this.laut();
    document.addEventListener('visibilitychange', () => { if (document.hidden) { if (this.an) { this.pausiert = 1; a.pause(); } } else if (this.pausiert) { this.pausiert = 0; if (this.an) this.spiele(this.s); } }); this.bauen();
  }
  titel() { return this.an ? this.zust === 'an' ? this.s.n : this.s.n + ' …' : ''; }
  laut() { const v = this.r.vol; if (this.gn) this.gn.gain.value = v * v; else if (!this.fest) this.a.volume = v * v; } // quadratisch: gleichmäßiger Regelweg
  setz(z, t) { this.zust = z; this.txt = t || ''; this.zeige(); }
  aus() { this.an = false; clearTimeout(this.uhr); this.nr++; this.a.pause(); this.a.removeAttribute('src'); this.a.load(); this.setz('aus'); }
  spiele(s) { this.s = { n: s.n, u: s.u, q: s.q }; this.r.letzt = this.s; this.save(); this.an = true; this.vs = 0; this.liste = [s.u]; this.nr++; this.start(s.u); }
  start(u) {
    const a = this.a, nr = this.nr; this.setz('laden'); clearTimeout(this.uhr); this.uhr = setTimeout(() => { if (nr === this.nr && this.an && this.zust !== 'an') this.weiter(); }, 12000); a.pause();
    if (this.fest && !this.ohneMisch) { a.crossOrigin = 'anonymous'; if (!this.gn && this.sound.ctx) { const c = this.sound.ctx; this.gn = c.createGain(); c.createMediaElementSource(a).connect(this.gn); this.gn.connect(c.destination); this.laut(); } }
    a.src = u; const p = a.play(); if (p) p.catch(e => { if (nr !== this.nr || !this.an) return; if (e.name === 'NotAllowedError') { this.an = false; this.setz('aus', 'Bitte noch einmal antippen.'); } else if (e.name !== 'AbortError') this.weiter(); });
  }
  async weiter() { // nächste Adresse desselben Senders
    if (this.sucht) return; const nr = this.nr; this.vs++; if (this.vs > 5) { this.an = false; this.setz('fehler', 'Sender gerade nicht erreichbar.'); return; } this.setz('laden');
    if (!this.liste.weitere) { this.sucht = 1; try { const L = await this.frage(this.s.q || this.s.n, 6); if (nr === this.nr) { this.liste.push(...L.map(q => q.u).filter(u => !this.liste.includes(u))); this.liste.weitere = 1; } } catch (e) { /* Verzeichnis nicht erreichbar */ } this.sucht = 0; }
    if (nr !== this.nr || !this.an) return; const u = this.liste[this.vs]; if (u) this.start(u); else { this.an = false; this.setz('fehler', navigator.onLine === false ? 'Keine Internetverbindung.' : 'Sender gerade nicht erreichbar.'); }
  }
  async frage(name, n = 24) {
    const q = `/json/stations/search?name=${encodeURIComponent(name)}&hidebroken=true&is_https=true&order=votes&reverse=true&limit=${n * 2}`; let f; for (const v of this.verz ? [this.verz, ...VERZ] : VERZ) { try { const c = new AbortController(), t = setTimeout(() => c.abort(), 6000), r = await fetch(v + q, { signal: c.signal }); clearTimeout(t); if (!r.ok) throw new Error(r.status); const L = await r.json(); this.verz = v; const da = new Set(); return L.filter(s => /^https:/.test(s.url_resolved || s.url) && !s.hls).map(s => ({ n: String(s.name || '').trim().slice(0, 60), u: s.url_resolved || s.url, l: [s.countrycode, s.bitrate ? s.bitrate + ' kbit/s' : ''].filter(Boolean).join(' · ') })).filter(s => s.n && !da.has(s.u) && da.add(s.u)).slice(0, n); } catch (e) { f = e; } } throw f || new Error('Verzeichnis');
  }
  // ---- Fenster
  bauen() {
    const b = $('bMus'), F = this.F = $('radio'); b.addEventListener('click', e => { e.stopPropagation(); this.auf(F.hidden); }); F.addEventListener('pointerdown', e => e.stopPropagation()); F.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape') this.auf(false); }); $('view').addEventListener('pointerdown', () => this.auf(false));
    const K = el('div', F, { c: 'rK' }); this.play = el('button', K, { c: 'rP', on: () => { if (this.an) this.aus(); else this.spiele(this.s || this.r.letzt || { n: SENDER[0][1][0][0], u: SENDER[0][1][0][1] }); } }); const T = el('div', K, { c: 'rT' }); this.tN = el('b', T); this.tZ = el('span', T, { 'aria-live': 'polite' }); this.stern = el('button', K, { c: 'rS', on: () => { const s = this.s || this.r.letzt; if (!s) return; const M = this.r.merk, i = M.findIndex(q => q.u === s.u); i < 0 ? M.unshift({ n: s.n, u: s.u }) : M.splice(i, 1); this.save(); this.listen(); this.zeige(); } }); el('button', K, { c: 'rS', 'aria-label': 'Schließen', on: () => this.auf(false) }, '✕');
    const V = el('label', F, { c: 'rV' }); el('span', V, {}, 'Lautstärke'); const vr = el('input', V, { type: 'range', min: 0, max: 100, step: 1, 'aria-label': 'Lautstärke der Musik' }), vt = el('b', V), vz = () => { vt.textContent = Math.round(this.r.vol * 100) + ' %'; vr.style.setProperty('--p', this.r.vol * 100 + '%'); }; vr.value = Math.round(this.r.vol * 100); vz(); vr.addEventListener('input', () => { this.r.vol = vr.value / 100; this.laut(); vz(); }); vr.addEventListener('change', () => this.save()); this.hin = el('p', F, { c: 'rH' }); this.hin.hidden = true;
    const S = el('form', F, { c: 'rF' }), i = el('input', S, { type: 'search', placeholder: 'Sender oder Musikrichtung suchen', autocomplete: 'off', 'aria-label': 'Sender suchen' }), k = el('button', S, {}, 'Suchen'); S.addEventListener('submit', async e => { e.preventDefault(); const t = i.value.trim(); if (!t) { this.fund = null; this.listen(); return; } k.disabled = true; try { this.fund = [t, await this.frage(t)]; } catch (x) { this.fund = [t, null]; } k.disabled = false; i.blur(); this.listen(); }); i.addEventListener('input', () => { if (!i.value && this.fund) { this.fund = null; this.listen(); } });
    this.L = el('div', F, { c: 'rL' }); this.listen(); this.zeige();
  }
  auf(an) { if (this.F.hidden === !an) return; this.F.hidden = !an; $('bMus').setAttribute('aria-expanded', an); if (an) this.zeige(); }
  listen() {
    const L = this.L; L.textContent = ''; const gr = (t, S) => { el('h4', L, {}, t); const g = el('div', L, { c: 'rG' }); for (const s of S) { const b = el('button', g, { on: () => this.an && this.s.u === s.u ? this.aus() : this.spiele(s) }); b.dataset.u = s.u; el('span', b, {}, s.n); if (s.l) el('i', b, {}, s.l); } };
    if (this.fund) { if (!this.fund[1]) el('p', L, { c: 'rH' }, 'Das Senderverzeichnis ist gerade nicht erreichbar.'); else if (!this.fund[1].length) el('p', L, { c: 'rH' }, `Kein Sender zu „${this.fund[0]}“ gefunden.`); else gr(`Treffer zu „${this.fund[0]}“`, this.fund[1]); }
    if (this.r.merk.length) gr('Gemerkt', this.r.merk); for (const [t, S] of SENDER) gr(t, S.map(([n, u, q]) => ({ n, u, q }))); this.zeige();
  }
  zeige() {
    if (!this.L) return; const s = this.s || this.r.letzt, z = this.zust; this.tN.textContent = s ? s.n : 'Musik'; this.tZ.textContent = this.txt || { an: 'läuft', laden: 'wird verbunden …', aus: s ? 'aus' : 'Sender wählen', fehler: 'nicht erreichbar' }[z]; this.play.textContent = this.an ? '❚❚' : '▶'; this.play.setAttribute('aria-label', this.an ? 'Musik ausschalten' : 'Musik einschalten'); const m = s && this.r.merk.some(q => q.u === s.u); this.stern.textContent = m ? '★' : '☆'; this.stern.setAttribute('aria-label', m ? 'Aus der Merkliste nehmen' : 'Sender merken'); for (const b of this.L.querySelectorAll('button')) b.classList.toggle('an', !!(this.an && this.s && b.dataset.u === this.s.u)); $('bMus').classList.toggle('an', this.an); this.hin.hidden = !(this.fest && !this.gn && this.an); this.hin.textContent = 'Auf diesem Gerät regeln die Tasten am Gerät die Lautstärke.';
  }
}
