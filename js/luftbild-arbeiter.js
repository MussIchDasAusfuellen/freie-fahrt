// Arbeitet neben dem Spiel: Luftbildkachel laden, entpacken und in kleiner werdenden Stufen zurückgeben
let c, g;
onmessage = async e => {
  const { id, url } = e.data;
  try {
    const r = await fetch(url, { mode: 'cors', credentials: 'omit', referrerPolicy: 'no-referrer' }); if (!r.ok) throw new Error('HTTP ' + r.status);
    const b = await r.blob(); if (!/image/.test(b.type)) throw new Error('kein Bild');
    const im = await createImageBitmap(b); if (!c) { c = new OffscreenCanvas(256, 256); g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; }
    g.drawImage(im, 0, 0, 256, 256); im.close(); let q = g.getImageData(0, 0, 256, 256).data; const L = [q.buffer];
    for (let s = 128; s >= 8; s >>= 1) { const o = new Uint8ClampedArray(s * s * 4), w = s * 2; for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) { const a = (y * 2 * w + x * 2) * 4, z = a + w * 4, k = (y * s + x) * 4; for (let j = 0; j < 3; j++) o[k + j] = (q[a + j] + q[a + 4 + j] + q[z + j] + q[z + 4 + j] + 2) >> 2; o[k + 3] = 255; } L.push(o.buffer); q = o; }
    postMessage({ id, L }, L);
  } catch (x) { postMessage({ id, f: String(x.message || x) }); }
};
