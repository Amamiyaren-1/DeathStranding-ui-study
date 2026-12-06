/* A synthesized score for the 32.000–40.500 s excerpt. Times below are relative
   to f768. The score and the live controls use the same short resonators. */
(() => {
  'use strict';

  const rate = 32000;
  const tau = Math.PI * 2;
  const scoreLength = 8.5;
  const scoreGain = .87;
  const clamp = (n, low, high) => Math.min(high, Math.max(low, n));

  function stereo(seconds) {
    const size = Math.ceil(seconds * rate);
    return [new Float32Array(size), new Float32Array(size)];
  }

  // Each contact has a fundamental and two faster-dying, inharmonic modes.
  // The pitched body can hold briefly while its harder leading edge dies away.
  function strike(channels, at, hz, length, level, pan, shape = {}) {
    const { attack = .0035, release = .017, decay = .5, edge = .14,
      bend = .025, spread = 2.17, grain = 0 } = shape;
    const start = Math.round(at * rate);
    const count = Math.min(Math.round(length * rate), channels[0].length - start);
    const angle = (pan + 1) * Math.PI / 4;
    const left = Math.SQRT2 * Math.cos(angle) * level;
    const right = Math.SQRT2 * Math.sin(angle) * level;
    const firstMode = hz * spread < rate * .46 ? 1 : 0;
    const secondMode = hz * 3.59 < rate * .46 ? .48 : 0;
    for (let i = 0; i < count; i++) {
      const t = i / rate;
      const front = 1 - Math.exp(-t / .012);
      const phase = tau * hz * (t + bend * .012 * front);
      const gate = Math.min(1, t / attack, (length - t) / release);
      const envelope = (.5 - .5 * Math.cos(Math.PI * gate)) * Math.exp(-decay * t / length);
      const edgeGain = edge * Math.exp(-t / .024);
      const modes = Math.sin(phase + grain * Math.sin(phase * .433 + 3 * front))
        + edgeGain * (firstMode * Math.sin(spread * phase) + secondMode * Math.sin(3.59 * phase + .21));
      const sample = modes * envelope;
      channels[0][start + i] += left * sample;
      channels[1][start + i] += right * sample;
    }
  }

  function makeScore(cut) {
    const a = stereo(cut ? cut.frames / cut.fps : scoreLength);
    const bedEnd = cut ? cut.blackoutFrame / cut.fps : scoreLength;
    const exitDelay = cut ? cut.exitFrame / cut.fps - 7.5 : 0;
    const bedTail = cut ? .49 : .065;
    let seed = 0x30fe942d;
    let low = 0, mid = 0, side = 0;
    function noise() {
      seed ^= seed << 13;
      seed ^= seed >>> 17;
      seed ^= seed << 5;
      return seed / 2147483648;
    }
    for (let i = 0; i < a[0].length; i++) {
      const t = i / rate;
      const n = noise();
      low += .017 * (n - low);
      mid += .081 * (n - mid);
      side += .052 * (noise() - side);
      const gate = clamp((t - .1) / .17, 0, 1) * clamp((bedEnd - t) / bedTail, 0, 1);
      const bed = (mid - low) * .169 + .0065 * Math.sin(tau * 96.3 * t);
      a[0][i] = gate * (bed + .041 * side);
      a[1][i] = gate * (bed - .041 * side);
    }

    // The band cuts across two dry catches. Its space before the higher reply
    // survives at full speed. The far field has its own quieter timing.
    const contacts = [
      [.511, 1110, .068, .70, -.22], [.628, 1105, .071, .62, -.18],
      [.807, 1778, .089, .53, -.27], [.903, 1773, .038, .27, -.23],
      [.950, 1779, .063, .20, -.19], [1.098, 1786, .094, .57, -.21],
      [2.722, 1783, .095, .67, .06],
      [3.775, 1779, .148, .49, .30], [4.066, 1793, .094, .50, .20],
      [4.391, 1784, .091, .63, .24], [4.517, 1788, .083, .39, .21]
    ];
    for (const [at, hz, length, level, pan] of contacts) {
      strike(a, at, hz, length, level, pan, { edge: .11, bend: .012, decay: .34 });
    }
    for (const [at, length, level] of [[.539, .058, .115], [.609, .085, .19], [.739, .092, .13]]) {
      strike(a, at, 3858, length, level, -.15, { attack: .003, release: .012, edge: .045 });
    }
    for (let at = .102; at < 7.51 + exitDelay; at += 2 / 3) {
      strike(a, at, 3869, .091, .038, -.08, { attack: .006, release: .018, edge: .07 });
    }

    // Drier, broken contacts at the right silhouette and the final retraction.
    // A little frequency modulation spreads these very short bursts.
    const shell = [
      [.716, 4704, .035, .19, -.18], [.742, 5514, .039, .13, -.15],
      [2.883, 5480, .064, .28, .43], [3.147, 4140, .073, .15, .38],
      [3.386, 4234, .062, .23, .42], [3.431, 6043, .044, .15, .37],
      [3.48, 4241, .067, .31, .40], [3.569, 7091, .061, .30, .39],
      [7.965, 3634, .058, .22, .34], [7.998, 6902, .054, .21, .28],
      [8.043, 7110, .075, .31, .26], [8.23, 6197, .044, .15, .15],
      [8.279, 4239, .054, .18, .12], [8.404, 5107, .033, .067, .08]
    ];
    for (const [at, hz, length, level, pan] of shell) {
      const onset = at < 7.5 ? at : at + exitDelay;
      strike(a, onset, hz, length, level, pan, {
        attack: .0025, release: .012, decay: .9, edge: .035, bend: -.105, grain: 1.25
      });
    }
    if (cut) addAlertVoices(a, cut);
    for (const channel of a) {
      for (let i = 0; i < channel.length; i++) channel[i] *= scoreGain;
    }
    return a;
  }

  // Pick and settle keep their own envelopes and never run an idle loop.
  // Cool is a harder, higher contact; nav has a shorter, rounder attack.
  function makeTouch(id, kind) {
    const cool = id === 'cool';
    const end = kind === 'settle';
    const confirm = kind === 'confirm';
    const duration = end ? .142 : confirm ? .037 : .062;
    const a = stereo(duration);
    if (end) {
      strike(a, 0, cool ? 1342 : 1093, .049, .32, 0, { decay: 1.1, bend: -.095 });
      strike(a, .034, cool ? 756 : 627, duration - .034, .26, 0, {
        attack: .005, release: .045, decay: 2.5, edge: .07, bend: -.12
      });
    } else {
      strike(a, 0, cool ? 1952 : 1485, duration, confirm ? .25 : .51, 0, {
        attack: .0027, release: .014, decay: cool ? 1.8 : 2.1,
        bend: cool ? -.055 : .067, edge: cool ? .23 : .13
      });
      strike(a, .003, cool ? 694 : 562, duration - .003, confirm ? .06 : .14, 0, {
        attack: .003, release: .018, decay: 2.6, edge: .035
      });
    }
    return a;
  }

  function makeNavContact(kind) {
    const connected = kind === 'connect';
    const duration = connected ? .078 : .115;
    const a = stereo(duration);
    if (connected) {
      // A single soft-edged contact, with a little air on the remote end of the rod.
      strike(a, 0, 742, duration, .18, .10, {
        attack: .004, release: .029, decay: 2.4, edge: .06, bend: .025
      });
      strike(a, .009, 1188, .033, .040, .26, {
        attack: .005, release: .013, decay: 2.8, edge: .025
      });
    } else {
      strike(a, 0, 526, duration, .20, .10, {
        attack: .004, release: .046, decay: 2.2, edge: .045, bend: -.035
      });
      strike(a, .003, 791, .055, .05, .15, {
        attack: .006, release: .025, decay: 2.4, edge: .035
      });
    }
    return a;
  }

  function addAlertVoices(a, cut) {
    const connect = cut.connectFrame / cut.fps, read = cut.settleFrame / cut.fps;
    const close = cut.closeFrame / cut.fps, fold = cut.foldFrame / cut.fps;
    const exit = cut.exitFrame / cut.fps;

    // The near reader takes up the opening pair's pitch. The quieter,
    // opposite-side responses keep the parent instrument audible behind it.
    const relays = [
      [connect-.55, 1110, .080, .23, -.27],
      [connect-.39, 1778, .115, .14, .27],
      [connect+.17, 1110, .090, .16, -.25],
      [connect+.51, 1778, .110, .11, .31],
      [read+.34,    1110, .092, .17, -.26],
      [read+.73,    1778, .130, .11, .28],
      [close+.11,   1110, .075, .14, -.25],
      [fold+.12,     889, .115, .11, .22]
    ];
    for (const [at, hz, length, level, pan] of relays) {
      strike(a, at, hz, length, level, pan, {
        attack: .005, release: .030, decay: 1.15, edge: .075, bend: .009
      });
    }

    // The sweep has a soft low register under the contacts. The ring opens
    // into it, holds with a slight stereo drift and sheds its overtones on
    // the return stroke. Its fundamental shares the 1110 Hz rail's register.
    const begin = connect-.64, end = exit+.19;
    const fundamental = 1110 / 4;
    let phase = 0;
    for (let i=Math.round(begin*rate); i<Math.round(end*rate); i++) {
      const t = i/rate, age = t-begin;
      const attack = clamp(age/.68, 0, 1);
      const release = clamp((end-t)/.66, 0, 1);
      const sweep = clamp((t-connect)/.94, 0, 1) * clamp((fold-t)/(fold-close), 0, 1);
      const gate = attack*attack*(3-2*attack) * release*release*(3-2*release);
      const cycle = .5+.5*Math.cos(tau*1.5*(t-.102));
      phase += tau*fundamental*(1 + .006*sweep + .0007*Math.sin(tau*.43*age)) / rate;
      const near = .039*Math.sin(phase) + (.010+.013*sweep)*Math.sin(2*phase+.24);
      const far = .009*Math.sin(3*phase+.58*Math.sin(tau*.35*age));
      const level = gate*(.65+.35*cycle);
      a[0][i] += level*(.81*near+far);
      a[1][i] += level*(near+.38*far);
    }

    for (const [at, kind] of [[connect,'connect'], [read,'read']]) {
      const contact = makeNavContact(kind), offset = Math.round(at*rate);
      for (let channel=0; channel<2; channel++) {
        const source = contact[channel], target = a[channel];
        for (let i=0; i<source.length; i++) target[offset+i] += source[i];
      }
    }
    // The needle returns, the flange seats, then the contact on the mast
    // releases. The original shell-retraction phrase follows on the far side.
    strike(a, close, 627, .21, .15, .18, {
      attack:.014, release:.071, decay:1.7, edge:.045, bend:.105
    });
    strike(a, cut.needleHome / cut.fps, 443, .105, .16, .12, {
      attack:.005, release:.041, decay:2.1, edge:.07, bend:.055
    });
    strike(a, fold+.22, 371, .15, .18, -.06, {
      attack:.005, release:.050, decay:2.5, edge:.07, bend:.085
    });
    strike(a, exit, 278, .19, .15, -.23, {
      attack:.008, release:.076, decay:2.4, edge:.06, bend:.055
    });
  }

  class BureauSound {
    constructor() {
      this.muted = true;
      this.volume = 1;
      this.cache = new Map();
      this.voices = new Map();
      this.pending = null;
    }

    setMuted(muted) {
      this.muted = Boolean(muted);
      if (this.muted) {
        this.stop();
        return;
      }
      if (!this.ctx) {
        const Audio = window.AudioContext || window.webkitAudioContext;
        if (!Audio) return;
        this.ctx = new Audio({ latencyHint: 'interactive' });
        this.master = this.ctx.createGain();
        this.master.gain.value = this.volume;
        this.master.connect(this.ctx.destination);
      }
      if (this.ctx.state !== 'running') return this.ctx.resume().catch(() => {});
    }

    setVolume(volume) {
      if (!Number.isFinite(volume)) return;
      this.volume = clamp(volume, 0, 1);
      if (this.ctx) this.master.gain.setTargetAtTime(this.volume, this.ctx.currentTime, .007);
    }

    buffer(key, build) {
      if (!this.cache.has(key)) {
        const channels = build();
        const buffer = this.ctx.createBuffer(2, channels[0].length, rate);
        channels.forEach((data, channel) => buffer.copyToChannel(data, channel));
        this.cache.set(key, buffer);
      }
      return this.cache.get(key);
    }

    retire(bus) {
      const voice = this.voices.get(bus);
      if (!voice) return;
      this.voices.delete(bus);
      const time = this.ctx.currentTime;
      // The trim is independent of the envelope, including its initial ramp.
      voice.trim.gain.setValueAtTime(1, time);
      voice.trim.gain.linearRampToValueAtTime(0, time + .007);
      voice.source.stop(time + .008);
    }

    play(bus, buffer, offset, duration, pan) {
      this.retire(bus);
      const ctx = this.ctx;
      const start = ctx.currentTime;
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      const envelope = ctx.createGain();
      const trim = ctx.createGain();
      const position = ctx.createStereoPanner();
      position.pan.value = clamp(pan, -.85, .85);
      const slope = Math.min(.005, duration / 3);
      envelope.gain.setValueAtTime(0, start);
      envelope.gain.linearRampToValueAtTime(1, start + Math.min(.002, slope));
      envelope.gain.setValueAtTime(1, start + duration - slope);
      envelope.gain.linearRampToValueAtTime(0, start + duration);
      source.connect(envelope).connect(position).connect(trim).connect(this.master);
      const voice = { source, trim };
      this.voices.set(bus, voice);
      source.onended = () => {
        if (this.voices.get(bus) === voice) this.voices.delete(bus);
        source.disconnect();
        envelope.disconnect();
        position.disconnect();
        trim.disconnect();
      };
      source.start(start, offset, duration);
    }

    score(localSeconds = 0, endSeconds = scoreLength) {
      this.stop();
      if (this.muted || !this.ctx) return;
      const start = this.ctx.currentTime;
      const buffer = this.buffer('score', makeScore);
      const offset = clamp(localSeconds + (this.ctx.currentTime - start), 0, scoreLength);
      const length = clamp(endSeconds, 0, scoreLength) - offset;
      if (length > .001) this.play('score', buffer, offset, length, 0);
    }

    alertBuffer() {
      return this.buffer('alert-score', () => makeScore(window.BureauAlertCut));
    }

    alertScore(localSeconds = 0) {
      this.stop();
      if (this.muted || !this.ctx) return;
      const start = this.ctx.currentTime;
      const buffer = this.alertBuffer();
      const offset = clamp(localSeconds + (this.ctx.currentTime-start), 0, buffer.duration);
      if (buffer.duration-offset > .001) this.play('score', buffer, offset, buffer.duration-offset, 0);
    }

    // Re-arm the landing without replaying the press when resuming mid-swap.
    arm(id) {
      this.pending = id;
    }

    pick(id, repeated = false, pan = 0) {
      if (this.muted || !this.ctx || !['cool', 'nav'].includes(id)) return;
      this.arm(repeated ? null : id);
      const kind = repeated ? 'confirm' : 'pick';
      const buffer = this.buffer(id + kind, () => makeTouch(id, kind));
      this.play('touch', buffer, 0, buffer.duration, pan);
    }

    settle(id, pan = 0) {
      if (this.muted || !this.ctx || this.pending !== id) return;
      this.pending = null;
      const buffer = this.buffer(id + 'settle', () => makeTouch(id, 'settle'));
      this.play('touch', buffer, 0, buffer.duration, pan);
    }

    navContact(kind) {
      if (this.muted || !this.ctx) return;
      const buffer = this.buffer('nav-' + kind, () => makeNavContact(kind));
      this.play('nav-scrub', buffer, 0, buffer.duration, 0);
    }

    navConnect() { this.navContact('connect'); }
    navRead() { this.navContact('read'); }
    navCancel() { this.retire('nav-scrub'); }

    stop() {
      this.pending = null;
      this.retire('score');
      this.retire('touch');
      this.navCancel();
    }
  }
  window.BureauSound = BureauSound;
})();
