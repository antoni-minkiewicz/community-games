# Credits

- **three.js** (MIT): `vendor/three.module.min.js`, license in `licenses/three.js-MIT.txt`.
- **Soundings** (community-games, MIT OR Apache-2.0): the pixel renderer (`src/client/gfx/pixel.js`)
  and the lighting, fog and dither shaders (`src/client/gfx/materials.js`), adapted.
- **Low Pass** (community-games, MIT OR Apache-2.0): the spruce, fir and snag models
  (`src/client/gfx/trees.js`), the fog belt's colors, and all of the sound (`src/client/audio/`),
  copied with the artifact voices left out; the Seeker's model and poses (`src/client/gfx/seeker.js`)
  and the geometry builder (`src/client/gfx/build.js`), themselves from Soundings; the interface's
  plates and key caps (`style.css`); the ships (`src/client/gfx/ship/`): the five hulls, their
  cabins and the way they fly, adapted with larger windows and lighter cabins.
- **The Seeker's fonts** (`assets/fonts/`, by way of Low Pass): its pixel font (CC BY 4.0, license in
  `licenses/The-Seeker-CC-BY-4.0.txt`) and the Tektur typeface (SIL OFL 1.1, `licenses/Tektur-OFL-1.1.txt`).
- **The Seeker** and **the Seeker Codex** (CC BY 4.0 art, MIT OR Apache-2.0 code): the palette and the
  rules of the art style (see `plans/art-style.md`).
- **Land erosion** (`tools/land/erode.js`): our own code, written from two papers: J. Braun and
  S. D. Willett (2013), "A very efficient O(n), implicit and parallel method to solve the stream power
  equation governing fluvial incision and landscape evolution" (the method behind FastScape), and
  R. Barnes, C. Lehman and D. Mulla (2014), "Priority-flood: an optimal depression-filling and
  watershed-labeling algorithm for digital elevation models". No code was copied.
