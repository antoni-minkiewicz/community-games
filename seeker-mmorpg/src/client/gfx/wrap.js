import * as THREE from 'three';

// A texture that wraps round the camera: two numbers (r, g) for each square of `step` metres,
// over `size` squares each way. Texel i holds every square whose index is i modulo size, so as
// the camera moves only the band it moves into is filled again, a few rows a frame, and the
// rest stays. A shader reads it at pos.xz / area.w, with the texture repeating.
//
//   const w = createWrap({ size, step, fill(x, z, out) })   fill: out[0], out[1] at (x, z), metres
//   w.update(x, z)   follow the camera (metres); call each frame
//   w.texture        the texture (half floats, filtered)
//   w.area           a Vector4: the middle of what it holds (x, z, metres), how far from the
//                    middle it may be read (0 until it is first filled), and its width
//
// The first fill (and one after a jump) is done at once; after that a band at a time, a few
// rows a frame. The band being filled is kept out of the readable square, so a band filled
// over several frames is never read half done.

export function createWrap({ size = 256, step, fill, budget = 1024 }) {
  const data = new Uint16Array(size * size * 2), mask = size - 1;
  const texture = new THREE.DataTexture(data, size, size, THREE.RGFormat, THREE.HalfFloatType);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = texture.minFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;
  const band = size / 16, half = size / 2, reach = (half - band - 1) * step;
  const area = new THREE.Vector4(0, 0, 0, size * step);
  const out = [0, 0], toHalf = THREE.DataUtils.toHalfFloat;
  let cx = 0, cz = 0, job = null, started = false;

  // fill squares x0..x1 by z0..z1 (the ends left out), a row at a time; then the middle is (mx, mz)
  const start = (x0, x1, z0, z1, mx, mz) => { job = { x0, x1, z0, z1, z: z0, mx, mz }; };
  function work() {
    let left = job && job.x1 - job.x0 === size && job.z1 - job.z0 === size ? Infinity : budget;
    while (job && left > 0) {
      const z = job.z, row = (z & mask) * size;
      for (let x = job.x0; x < job.x1; x++) {
        fill((x + 0.5) * step, (z + 0.5) * step, out);
        const k = (row + (x & mask)) * 2;
        data[k] = toHalf(out[0]);
        data[k + 1] = toHalf(out[1]);
      }
      left -= job.x1 - job.x0;
      if (++job.z < job.z1) continue;
      cx = job.mx; cz = job.mz;
      area.set((cx + 0.5) * step, (cz + 0.5) * step, reach, size * step);
      texture.needsUpdate = true;
      job = null;
    }
  }

  function update(x, z) {
    const tx = Math.floor(x / step), tz = Math.floor(z / step);
    const far = Math.max(Math.abs(tx - cx), Math.abs(tz - cz));
    if (!started || far > half / 2) {
      // a jump, or the first frame: all of it again
      if (!job || job.x1 - job.x0 < size || Math.max(Math.abs(tx - job.mx), Math.abs(tz - job.mz)) > half / 2) {
        started = true;
        area.z = 0;
        start(tx - half, tx + half, tz - half, tz + half, tx, tz);
      }
    } else if (!job) {
      // one band further on, on whichever side the camera has gone past
      if (tx - cx >= band) start(cx + half, cx + half + band, cz - half, cz + half, cx + band, cz);
      else if (cx - tx >= band) start(cx - half - band, cx - half, cz - half, cz + half, cx - band, cz);
      else if (tz - cz >= band) start(cx - half, cx + half, cz + half, cz + half + band, cx, cz + band);
      else if (cz - tz >= band) start(cx - half, cx + half, cz - half - band, cz - half, cx, cz - band);
    }
    work();
  }

  return { texture, area, update };
}
