/* Play the stereo instruments reconstructed by tools/build_sound_bank.py. */
(() => {
  "use strict";
  const bank = window.RidgeSoundBank;
  const ringingClips = new Set(["back", "open", "bayTap", "enter"]);
  const cues = {
    bayTap: [{clip:"bayTap", gain:.78}],
    discOpen: [{clip:"open", gain:.64}],
    regionFocus: [{clip:"catch", gain:.51}],
    regionLift: [{clip:"register", gain:.57}, {clip:"open", at:.071, gain:.48}],
    quietOpen: [{clip:"point", gain:.65}, {clip:"open", at:.055, gain:.43}],
    locate: [{clip:"point", gain:.82}],
    read: [{clip:"point"}],
    step: [{clip:"detent", gain:.71}],
    berth: [{clip:"detent"}],
    pin: [{clip:"point"}, {clip:"catch", at:.106, gain:.59}],
    routeStart: [{clip:"catch", gain:.94}],
    routeEnd: [{clip:"point", gain:.76}, {clip:"register", at:.050}],
    remove: [{clip:"back", gain:.72}],
    undo: [{clip:"detent", gain:.85}, {clip:"back", at:.039, from:.081, gain:.67}],
    hold: [{clip:"hold"}],
    chartOpen: [{clip:"open"}],
    prompt: [{clip:"enter", gain:.81}],
    back: [{clip:"back"}],
    sail: [{clip:"enter"}, {clip:"register", at:.125, gain:.70}]
  };

  function create(...buttons) {
    const Device = window.AudioContext || window.webkitAudioContext;
    const available = Boolean(Device && bank);
    const preference = "ridge-relay.sound-muted";
    const buffers = new Map(), active = new Set();
    let muted = false, ctx, requested, ticket = 0;
    let air, occupied = false, panelOpen = false;
    try { muted = localStorage.getItem(preference) === "1"; } catch {}

    function syncButton() {
      for (const button of buttons) {
        button.hidden = !available && !window.HTMLAudioElement;
        button.setAttribute("aria-pressed", String(!muted));
        button.title = muted ? "开启音效" : "关闭音效";
      }
    }
    function cabinAir() {
      if (!ctx || !occupied) return;
      const audible = !muted && !document.hidden;
      if (!air && audible) {
        // Two broad bands of air in the open doorway. Blend the end of each
        // channel into its beginning so the bed can run under long map sessions.
        const rate = 8000, n = 6 * rate, overlap = rate / 2;
        const room = ctx.createBuffer(2, n, rate);
        let seed = 14213;
        for (let ch = 0; ch < 2; ch++) {
          const samples = new Float32Array(n + overlap);
          let slow = 0, fast = 0;
          for (let i = 0; i < samples.length; i++) {
            seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
            const noise = seed / 2147483648 - 1;
            slow += .036 * (noise - slow); fast += .26 * (noise - fast);
            samples[i] = slow * .7 + (fast - slow) * .24;
          }
          const channel = room.getChannelData(ch);
          channel.set(samples.subarray(overlap));
          for (let i = 0; i < overlap; i++) {
            const t = i / overlap;
            channel[n-overlap+i] = samples[n+i] * (1-t) + samples[i] * t;
          }
        }
        const source = ctx.createBufferSource();
        air = ctx.createGain(); air.gain.value = 0;
        source.buffer = room; source.loop = true; source.connect(air).connect(ctx.destination); source.start();
      }
      if (air) air.gain.setTargetAtTime(audible ? (panelOpen ? .037 : .085) : 0, ctx.currentTime, .16);
    }
    function setPanelOpen(open) {
      occupied = true; panelOpen = open; cabinAir();
    }
    function wake() {
      if (!available || muted || document.hidden) return;
      if (!ctx) {
        try { ctx = new Device({latencyHint:"interactive"}); } catch { return; }
      }
      if (ctx.state !== "running") return ctx.resume().then(cabinAir).catch(() => {});
    }
    function bufferFor(id) {
      if (buffers.has(id)) return buffers.get(id);
      const bytes = atob(bank.clips[id]);
      const buffer = ctx.createBuffer(2, bytes.length/4, bank.rate);
      for (let ch = 0; ch < 2; ch++) {
        const out = buffer.getChannelData(ch);
        for (let i = 0, p = ch*2; i < out.length; i++, p += 4) {
          const word = bytes.charCodeAt(p) | (bytes.charCodeAt(p+1) << 8);
          out[i] = (word >= 32768 ? word-65536 : word) / 32768;
        }
      }
      buffers.set(id, buffer);
      return buffer;
    }

    function phrase(name, notes, origin, position) {
      const bus = ctx.createGain(), field = ctx.createStereoPanner?.();
      if (field) {
        field.pan.value = .18 * Math.max(-1, Math.min(1, position));
        bus.connect(field).connect(ctx.destination);
      } else bus.connect(ctx.destination);
      const sources = new Map();
      let fading = false, ringFrom = Infinity;
      const voice = {name, seam:origin + bank.holdLead, stop, interrupt};
      active.add(voice);

      function dispose() {
        bus.disconnect(); field?.disconnect(); active.delete(voice);
      }
      function stop() {
        if (fading) return;
        fading = true;
        const now = ctx.currentTime, end = ctx.state === "running" ? now+.009 : now;
        bus.gain.setValueAtTime(1, now);
        bus.gain.linearRampToValueAtTime(0, end);
        for (const [source, when] of sources) source.stop(when >= now ? now : end);
      }
      function interrupt() {
        const now = ctx.currentTime;
        if (now <= ringFrom) return stop();
        // Keep the decay of notes that have sounded. A later action can still
        // cancel the departure's second strike if it hasn't started yet.
        for (const [source, when] of sources) if (when >= now) source.stop(now);
      }
      for (const note of notes) {
        const target = origin + (note.at || 0);
        const when = Math.max(target, ctx.currentTime);
        const offset = (note.from || 0) + when-target;
        const duration = note.buffer.duration - offset;
        if (duration <= 0) continue;
        const source = ctx.createBufferSource(), level = ctx.createGain();
        source.buffer = note.buffer;
        const gain = note.gain ?? 1;
        level.gain.setValueAtTime(gain, when);
        if (offset > .002) {
          level.gain.setValueAtTime(0, when);
          level.gain.linearRampToValueAtTime(gain, when+Math.min(.003, duration*.2));
        }
        source.connect(level).connect(bus);
        sources.set(source, when);
        if (ringingClips.has(note.clip)) ringFrom = Math.min(ringFrom, when);
        source.onended = () => {
          source.disconnect(); level.disconnect();
          sources.delete(source);
          if (!sources.size) dispose();
        };
        source.start(when, offset, duration);
      }
      if (!sources.size) dispose();
    }

    function stop(only) {
      if (only && requested !== only) return;
      ticket++; requested = null;
      for (const voice of active) if (!only || voice.name === only) voice.stop();
    }
    function play(name, position = 0, holdMs = 0) {
      const time = performance.now();
      // Join the completed hold to the chart on the shared sample clock.
      const join = name === "chartOpen" && requested === "hold"
        ? [...active].find(v => v.name === "hold") : null;
      for (const voice of active) if (voice !== join && voice.name !== "clock") voice.interrupt();
      const id = ++ticket;
      requested = name;
      const ready = wake();
      if (!ctx || muted || document.hidden) return;
      function start() {
        if (id !== ticket || ctx.state !== "running" || document.hidden) return;
        const notes = cues[name].map(note => ({...note, buffer:bufferFor(note.clip)}));
        const elapsed = (performance.now()-time)/1000;
        const now = ctx.currentTime;
        let origin = now;
        if (name === "hold") origin += Math.max(0, holdMs/1000-bank.holdLead) - elapsed;
        else if (join && Math.abs(join.seam-now) < .025) origin = join.seam;
        else if (elapsed > .30) return;
        phrase(name, notes, origin, position);
      }
      if (ctx.state === "running") start();
      else ready?.then(start);
    }

    function clockTick(level) {
      if (!ctx || ctx.state!=="running" || muted || document.hidden) return;
      phrase("clock",[{buffer:bufferFor("clock"),gain:level}],ctx.currentTime,.7);
    }
    syncButton();
    for (const button of buttons) button.addEventListener("click", () => {
      muted = !muted;
      try { localStorage.setItem(preference, muted ? "1" : "0"); } catch {}
      syncButton();
      window.dispatchEvent(new Event("ridge:soundchange"));
      if (muted) stop();
      else { occupied = true; play("locate"); }
      cabinAir();
    });
    for (const event of ["pointerdown", "pointerup", "keydown"]) {
      document.addEventListener(event, wake, {capture:true, passive:true});
    }
    document.addEventListener("visibilitychange", () => { if (document.hidden) stop(); cabinAir(); });
    window.addEventListener("pagehide", () => stop());
    return {play, stop, clockTick, setPanelOpen, get muted() {return muted;}, get context() {return ctx;}, startHold:ms => play("hold", 0, ms)};
  }
  window.RidgeSound = {create};
})();
