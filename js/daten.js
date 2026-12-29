// Datendateien laden und in die gewünschte Form bringen
const B = new URL('../data/', import.meta.url).href;
async function blob(n) { for (let i = 0; ; i++) { try { const r = await fetch(B + n); if (!r.ok) throw new Error('Datei fehlt: ' + n); return await r.blob(); } catch (e) { if (i > 1) throw e; await new Promise(f => setTimeout(f, 600 * (i + 1))); } } } // bei Funklöchern erneut versuchen
export async function load(n, how, size) {
  const b = await blob(n); if (how === 'buf') return b.arrayBuffer(); if (how === 'json') return JSON.parse(await b.text()); if (how === 'blob') return b;
  const im = await createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); if (how === 'img') return im;
  const c = typeof document === 'undefined' ? new OffscreenCanvas(1, 1) : document.createElement('canvas'), w = size && im.width > size ? size : im.width; c.width = w; c.height = im.height * w / im.width; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0, c.width, c.height); if (how === 'canvas') return c;
  const d = x.getImageData(0, 0, c.width, c.height).data, o = new Uint8Array(c.width * c.height); for (let i = 0; i < o.length; i++) o[i] = d[i * 4]; return { data: o, width: c.width, height: c.height };
}
