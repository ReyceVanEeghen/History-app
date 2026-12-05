// The feed's background music, made by the phone itself: no recording, so there is nothing to license and
// nothing to download. Slow, warm chords held under a long reverb, with a quiet bell note now and then.
// HLMusic.play() fades it in, HLMusic.pause() fades it out. Phones allow sound only after a first tap,
// so play() before that tap simply waits for it.
(() => {
  "use strict";
  const AC = window.AudioContext || window.webkitAudioContext;
  const hz = (midi) => 440 * Math.pow(2, (midi - 69) / 12);
  // Four chords in D major, voiced close so each one melts into the next. Lowest note first.
  const CHORDS = [
    [38, 57, 61, 64, 66],   // D major 9
    [35, 57, 62, 64, 66],   // B minor 11
    [43, 57, 59, 62, 66],   // G major 9
    [45, 59, 61, 64, 66],   // A 6/9
  ];
  const BELLS = [74, 76, 78, 81, 83, 86, 88]; // D, E, F sharp, A, B above the chords
  const CHORD = 13, OVERLAP = 5, LEVEL = 0.5;

  // A small seeded random source, so the sample and the app make the same kind of choices.
  function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  // A soft hall: four seconds of fading noise, darker towards the end.
  function hall(ctx) {
    const len = Math.floor(ctx.sampleRate * 4.2), buf = ctx.createBuffer(2, len, ctx.sampleRate), rand = rng(7);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c); let last = 0;
      for (let i = 0; i < len; i++) {
        const t = i / len, soft = 0.25 + 0.6 * t;              // more smoothing as it fades
        last = last * soft + (rand() * 2 - 1) * (1 - soft);
        d[i] = last * Math.pow(1 - t, 2.6);
      }
    }
    const node = ctx.createConvolver(); node.buffer = buf; return node;
  }

  // Builds the instrument on any audio context and returns { out, schedule(until) }.
  function build(ctx, dest) {
    const rand = rng(1906);
    const out = ctx.createGain(); out.gain.value = 0;
    const squash = ctx.createDynamicsCompressor(); squash.threshold.value = -16; squash.ratio.value = 3; squash.attack.value = 0.05; squash.release.value = 0.6;
    const warm = ctx.createBiquadFilter(); warm.type = "lowpass"; warm.frequency.value = 1100; warm.Q.value = 0.3;
    const room = hall(ctx), wet = ctx.createGain(), dry = ctx.createGain(); wet.gain.value = 0.7; dry.gain.value = 0.55;
    warm.connect(dry); warm.connect(room); room.connect(wet); dry.connect(squash); wet.connect(squash); squash.connect(out); out.connect(dest);
    // the tone opens and closes very slowly, like breathing
    const sway = ctx.createOscillator(), depth = ctx.createGain(); sway.frequency.value = 1 / 23; depth.gain.value = 320; sway.connect(depth); depth.connect(warm.frequency); sway.start();

    function voice(midi, at, len, level) {
      const g = ctx.createGain(), end = at + len;
      g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(level, at + OVERLAP); g.gain.setValueAtTime(level, end - OVERLAP); g.gain.linearRampToValueAtTime(0, end);
      g.connect(warm);
      [-5, 4].forEach((cents, i) => { const o = ctx.createOscillator(); o.type = i ? "sine" : "triangle"; o.frequency.value = hz(midi); o.detune.value = cents; o.connect(g); o.start(at); o.stop(end + 0.1); });
    }
    function bell(midi, at) {
      const g = ctx.createGain(), level = 0.03 + rand() * 0.025;
      g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(level, at + 0.03); g.gain.exponentialRampToValueAtTime(0.0004, at + 4.5);
      g.connect(room); g.connect(dry);
      const o = ctx.createOscillator(), h = ctx.createOscillator(), hg = ctx.createGain(); o.type = h.type = "sine";
      o.frequency.value = hz(midi); h.frequency.value = hz(midi) * 2.01; hg.gain.value = 0.18; o.connect(g); h.connect(hg); hg.connect(g);
      o.start(at); h.start(at); o.stop(at + 4.6); h.stop(at + 4.6);
    }
    let chordAt = ctx.currentTime + 0.1, n = 0, bellAt = ctx.currentTime + 6;
    function schedule(until) {
      while (chordAt < until) {
        const notes = CHORDS[n % CHORDS.length];
        notes.forEach((m, i) => voice(m, chordAt, CHORD + OVERLAP, i === 0 ? 0.11 : 0.06));
        voice(notes[0] + 12, chordAt, CHORD + OVERLAP, 0.03); // a little body above the bass
        chordAt += CHORD; n++;
      }
      while (bellAt < until) { bell(BELLS[Math.floor(rand() * BELLS.length)], bellAt); bellAt += 4 + rand() * 7; }
    }
    return { out, schedule };
  }

  let ctx = null, kit = null, timer = 0, wanted = false;
  const ahead = () => { if (kit && ctx.state === "running") kit.schedule(ctx.currentTime + 12); };
  function begin() {
    if (!wanted || !AC) return;
    if (!ctx) { try { ctx = new AC(); kit = build(ctx, ctx.destination); } catch (e) { ctx = null; return; } }
    const go = () => {
      if (!wanted || ctx.state !== "running") return;
      ahead(); clearInterval(timer); timer = setInterval(ahead, 3000);
      const g = kit.out.gain, t = ctx.currentTime; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(LEVEL, t + 2.5);
    };
    if (ctx.state === "running") go(); else ctx.resume().then(go).catch(() => {});
  }
  // The first tap or key press anywhere unlocks sound; if music is wanted by then, it starts.
  ["pointerup", "keydown", "touchend"].forEach((ev) => addEventListener(ev, () => { if (wanted && (!ctx || ctx.state !== "running")) begin(); }, { capture: true, passive: true }));

  window.HLMusic = {
    supported: !!AC,
    play() { wanted = true; begin(); },
    pause() {
      wanted = false; clearInterval(timer);
      if (!ctx || !kit) return;
      const g = kit.out.gain, t = ctx.currentTime; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(0, t + 0.7);
      // once silent, stop the clock: the music picks up from the same bar when it comes back
      setTimeout(() => { if (!wanted && ctx && ctx.state === "running") ctx.suspend().catch(() => {}); }, 4800);
    },
    // Renders a sample of the same music, for listening to outside the app.
    async sample(seconds) {
      const Off = window.OfflineAudioContext || window.webkitOfflineAudioContext, off = new Off(2, Math.floor(44100 * seconds), 44100), k = build(off, off.destination);
      k.out.gain.setValueAtTime(0, 0); k.out.gain.linearRampToValueAtTime(LEVEL, 2.5); k.out.gain.setValueAtTime(LEVEL, seconds - 3); k.out.gain.linearRampToValueAtTime(0, seconds);
      k.schedule(seconds);
      return off.startRendering();
    },
  };
})();
