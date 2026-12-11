// Voices: a babble of made-up syllables while words are typed out in a conversation. Not
// speech, only its tune: each speaker a pitch of their own (from their name), every syllable
// a short buzz through one of a few vowel shapes, bending up or down. Under the effects'
// volume; the Voices setting turns it off.

const VOWELS = [[700, 1200], [400, 2000], [300, 900], [550, 1700], [350, 2300]]; // a, e, o, eh, i: two formants each
const hash = (s) => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };

export function createBabble(audio) {
  let on = true, gain = 0.5;
  const voiceOf = (name, you) => {
    const h = hash(name);
    // a pitch between a low murmur and a high chirp, and how much it wanders
    return { f: you ? 210 : 110 + (h % 230), wander: 0.08 + ((h >> 9) % 10) / 60, buzz: (h >> 5) & 1 ? 'sawtooth' : 'square' };
  };
  // one syllable
  function blip(name, you = false) {
    const ctx = audio.ctx;
    if (!on || !ctx || ctx.state !== 'running' || !audio.sfx) return;
    const v = voiceOf(name, you), t = ctx.currentTime + 0.005;
    const len = 0.05 + Math.random() * 0.05;
    const f = v.f * (1 + (Math.random() * 2 - 1) * v.wander);
    const o = ctx.createOscillator();
    o.type = v.buzz;
    o.frequency.setValueAtTime(f, t);
    o.frequency.exponentialRampToValueAtTime(f * (Math.random() < 0.5 ? 0.82 : 1.18), t + len);
    const [f1, f2] = VOWELS[Math.floor(Math.random() * VOWELS.length)];
    const mix = ctx.createGain(); mix.gain.value = 1;
    for (const [fq, g] of [[f1, 1], [f2, 0.5]]) {
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = fq; bp.Q.value = 6;
      const bg = ctx.createGain(); bg.gain.value = g;
      o.connect(bp); bp.connect(bg); bg.connect(mix);
    }
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(gain * (you ? 0.6 : 1), t + 0.008);
    env.gain.exponentialRampToValueAtTime(0.0001, t + len);
    mix.connect(env); env.connect(audio.sfx);
    o.start(t); o.stop(t + len + 0.02);
    o.onended = () => env.disconnect();
  }
  return {
    blip,
    set on(v) { on = !!v; },
    get on() { return on; },
    set gain(v) { gain = v; },
  };
}
