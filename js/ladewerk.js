import { hole } from './packung.js';
onmessage = async e => { const { n, url, S, keys } = e.data; try { const r = await hole(url, S, keys); postMessage({ n, r }, [r.b, r.A.buffer, ...(r.B ? [r.B.buffer] : [])]); } catch (x) { postMessage({ n, fehler: String(x && x.message || x) }); } };
