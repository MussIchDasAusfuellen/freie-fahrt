// Fahrzeugdateien lesen und Texturen auspacken; läuft im Hintergrund (ladewerk.js), notfalls im Hauptprogramm
export async function lies(url) { // Behälter: Länge, Kopf (JSON), Daten; gzip-gepackt
  const r = await fetch(url); if (!r.ok) throw new Error('HTTP ' + r.status); const b = await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(), l = new DataView(b).getUint32(0, true); return [JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, l))), b, 4 + l];
}
export async function stapel(tx, S, keys, pause) { // Farbe/Rauheit und Relief/Metall/Lackmaske als Ebenen; Ebene 0 ist neutral
  const n = tx.length + 1, A = new Uint8Array(S * S * 4 * n), B = keys ? new Uint8Array(S * S * 4 * n) : null, c = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(S, S) : document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d', { willReadFrequently: true }); A.fill(255, 0, S * S * 4); if (B) for (let i = 0; i < S * S * 4; i += 4) { B[i] = B[i + 1] = 128; B[i + 2] = B[i + 3] = 255; }
  const px = async u => { const im = await createImageBitmap(new Blob([u], { type: 'image/webp' })); g.drawImage(im, 0, 0, S, S); im.close(); return g.getImageData(0, 0, S, S).data; };
  for (let i = 0; i < tx.length; i++) { const f = await px(tx[i].f), d = await px(tx[i].d), m = B ? await px(tx[i].b) : null, o = (i + 1) * S * S * 4; for (let k = 0; k < S * S * 4; k += 4) { A[o + k] = f[k]; A[o + k + 1] = f[k + 1]; A[o + k + 2] = f[k + 2]; if (B) { A[o + k + 3] = d[k]; B[o + k] = m[k]; B[o + k + 1] = m[k + 1]; B[o + k + 2] = d[k + 1]; B[o + k + 3] = d[k + 2]; } else A[o + k + 3] = d[k + 2]; } if (pause) await new Promise(r => setTimeout(r)); }
  return { A, B, n };
}
export async function hole(url, S, keys, pause) { // tx: alle Texturen der Datei hintereinander; l0: erste Ebene je Modell
  const [h, b, o] = await lies(url), tx = [], l0 = {}, nimm = L => { for (const t of L) tx.push(Object.fromEntries(Object.entries(t).map(([k, v]) => [k, new Uint8Array(b, o + v[0], v[1])]))); }; if (h.tex) nimm(h.tex); else for (const k in h) { l0[k] = tx.length; nimm(h[k].tex); } return { h, b, o, l0, ...await stapel(tx, S, keys, pause) };
}
