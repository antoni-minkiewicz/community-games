// A tiny PNG reader and writer for the land's fields. No zlib inside: the caller hands in
// the inflate or deflate, so the same file runs in Node, the browser and a Worker.
//
//   decodePng(bytes, inflate) -> { w, h, depth, channels, data }
//     bytes:   Uint8Array of a whole PNG file.
//     inflate: zlib inflate, Uint8Array -> Uint8Array. In Node pass zlib.inflateSync. In the
//              browser pass inflateBrowser below, which returns a Promise; decodePng then
//              returns a Promise too.
//     data:    the samples, row by row, channels interleaved. Uint16Array when depth is 16,
//              else Uint8Array. A grey field is data[y * w + x].
//   encodePng({ w, h, depth, channels, data }, deflate) -> Uint8Array
//     depth 8 or 16, channels 1 (grey), 3 (RGB) or 4 (RGBA). deflate: zlib.deflateSync.
//   inflateBrowser(bytes) -> Promise<Uint8Array>   DecompressionStream('deflate').
//
// Reads 8 and 16-bit grey, grey with alpha, RGB and RGBA, filter types 0 to 4, no interlace,
// no palette. Writes no colour profile and no gamma, so nothing can change a value.

const SIG = [137, 80, 78, 71, 13, 10, 26, 10];
const COLOR = { 1: 0, 2: 4, 3: 2, 4: 6 }; // channels -> PNG colour type
const CHANNELS = { 0: 1, 4: 2, 2: 3, 6: 4 };

const CRC = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  CRC[n] = c >>> 0;
}
function crc32(buf, start, end) {
  let c = 0xffffffff;
  for (let i = start; i < end; i++) c = CRC[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

export function decodePng(bytes, inflate) {
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  for (let i = 0; i < 8; i++) if (b[i] !== SIG[i]) throw new Error('not a PNG');
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  let w = 0, h = 0, depth = 0, channels = 0;
  const parts = [];
  for (let p = 8; p < b.length;) {
    const len = dv.getUint32(p), type = String.fromCharCode(b[p + 4], b[p + 5], b[p + 6], b[p + 7]);
    const body = b.subarray(p + 8, p + 8 + len);
    if (type === 'IHDR') {
      w = dv.getUint32(p + 8); h = dv.getUint32(p + 12); depth = b[p + 16];
      channels = CHANNELS[b[p + 17]];
      if (!channels || (depth !== 8 && depth !== 16)) throw new Error('PNG kind not supported');
      if (b[p + 20] !== 0) throw new Error('interlaced PNG not supported');
    } else if (type === 'IDAT') parts.push(body);
    else if (type === 'IEND') break;
    p += 12 + len;
  }
  let n = 0;
  for (const q of parts) n += q.length;
  const z = new Uint8Array(n);
  n = 0;
  for (const q of parts) { z.set(q, n); n += q.length; }
  const finish = (raw) => ({ w, h, depth, channels, data: unfilter(raw, w, h, depth, channels) });
  const raw = inflate(z);
  return raw && typeof raw.then === 'function' ? raw.then(finish) : finish(raw);
}

function unfilter(raw, w, h, depth, channels) {
  const bpp = channels * depth / 8, stride = w * bpp;
  const out = new Uint8Array(stride * h);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)], src = y * (stride + 1) + 1, at = y * stride, up = at - stride;
    for (let i = 0; i < stride; i++) {
      const x = raw[src + i];
      const a = i >= bpp ? out[at + i - bpp] : 0;
      const u = y > 0 ? out[up + i] : 0;
      const c = y > 0 && i >= bpp ? out[up + i - bpp] : 0;
      let v;
      switch (f) {
        case 0: v = x; break;
        case 1: v = x + a; break;
        case 2: v = x + u; break;
        case 3: v = x + ((a + u) >> 1); break;
        case 4: v = x + paeth(a, u, c); break;
        default: throw new Error('bad PNG filter ' + f);
      }
      out[at + i] = v;
    }
  }
  if (depth === 8) return out;
  const d = new Uint16Array(w * h * channels); // big-endian samples
  for (let i = 0; i < d.length; i++) d[i] = (out[2 * i] << 8) | out[2 * i + 1];
  return d;
}

function paeth(a, b, c) {
  const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
  return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
}

// Each row takes the filter that gives the smallest sum of bytes (as signed), the usual rule.
export function encodePng({ w, h, depth = 8, channels = 1, data }, deflate) {
  const bpp = channels * depth / 8, stride = w * bpp;
  const px = new Uint8Array(stride * h);
  if (depth === 16) for (let i = 0; i < data.length; i++) { px[2 * i] = data[i] >> 8; px[2 * i + 1] = data[i] & 255; }
  else px.set(data);
  const raw = new Uint8Array((stride + 1) * h);
  const row = new Uint8Array(stride);
  for (let y = 0; y < h; y++) {
    const at = y * stride, up = at - stride;
    let best = Infinity, bestF = 0;
    for (let f = 0; f < 5; f++) {
      let sum = 0;
      for (let i = 0; i < stride; i++) {
        const a = i >= bpp ? px[at + i - bpp] : 0, u = y > 0 ? px[up + i] : 0;
        const c = y > 0 && i >= bpp ? px[up + i - bpp] : 0;
        const pred = f === 0 ? 0 : f === 1 ? a : f === 2 ? u : f === 3 ? (a + u) >> 1 : paeth(a, u, c);
        const v = (px[at + i] - pred) & 255;
        sum += v < 128 ? v : 256 - v;
      }
      if (sum < best) { best = sum; bestF = f; }
    }
    const o = y * (stride + 1);
    raw[o] = bestF;
    for (let i = 0; i < stride; i++) {
      const a = i >= bpp ? px[at + i - bpp] : 0, u = y > 0 ? px[up + i] : 0;
      const c = y > 0 && i >= bpp ? px[up + i - bpp] : 0;
      const pred = bestF === 0 ? 0 : bestF === 1 ? a : bestF === 2 ? u : bestF === 3 ? (a + u) >> 1 : paeth(a, u, c);
      row[i] = (px[at + i] - pred) & 255;
    }
    raw.set(row, o + 1);
  }
  const ihdr = new Uint8Array(13);
  const dv = new DataView(ihdr.buffer);
  dv.setUint32(0, w); dv.setUint32(4, h);
  ihdr[8] = depth; ihdr[9] = COLOR[channels];
  return join([new Uint8Array(SIG), chunk('IHDR', ihdr), chunk('IDAT', deflate(raw)), chunk('IEND', new Uint8Array(0))]);
}

function chunk(type, body) {
  const c = new Uint8Array(12 + body.length);
  const dv = new DataView(c.buffer);
  dv.setUint32(0, body.length);
  for (let i = 0; i < 4; i++) c[4 + i] = type.charCodeAt(i);
  c.set(body, 8);
  dv.setUint32(8 + body.length, crc32(c, 4, 8 + body.length));
  return c;
}

function join(list) {
  let n = 0;
  for (const a of list) n += a.length;
  const out = new Uint8Array(n);
  n = 0;
  for (const a of list) { out.set(a, n); n += a.length; }
  return out;
}

export async function inflateBrowser(bytes) {
  const s = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'));
  return new Uint8Array(await new Response(s).arrayBuffer());
}
