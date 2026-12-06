/* The two values of slot are the original coolant and navigation sockets.
   Model-space coordinates face the pilot. The canvas and hit test mirror them once. */
(() => {
  "use strict";
  const clamp = n => Math.max(0, Math.min(1, n));
  const mix = (a, b, u) => a + (b - a) * u;
  const ease = u => u * u * (3 - 2 * u);
  const seats = [
    { x: 559.5, y: 680.5, dx: 76, dy: 261, bend: 3, aspect: .86, scale: .85 },
    { x: 618.5, y: 661, dx: 130, dy: 247, bend: 5, aspect: .9, scale: 1 }
  ];
  const home = { cool: 0, nav: 1 };
  const ids = Object.keys(home);
  const duration = 680;

  function project(id, slot, lift, swing, stretch) {
    const side = seats[0], read = seats[1], original = seats[home[id]];
    const angle = mix(Math.atan2(side.dy, side.dx), Math.atan2(read.dy, read.dx), slot) + swing;
    const magnification = mix(side.scale, read.scale, slot) / original.scale;
    const length = Math.hypot(original.dx, original.dy) * magnification;
    return {
      id, slot, lift, swing, stretch,
      x: mix(side.x, read.x, slot),
      y: mix(side.y, read.y, slot) + 2.5 * Math.sin(Math.PI * slot) + lift,
      dx: slot === home[id] && !swing ? original.dx : Math.cos(angle) * length,
      dy: (slot === home[id] && !swing ? original.dy : Math.sin(angle) * length) * stretch,
      bend: mix(side.bend, read.bend, slot) + swing * 14,
      aspect: mix(side.aspect, read.aspect, slot),
      width: (1 + (magnification - 1) * .75),
      parallax: 8 + (slot - home[id]) * 3 - lift * .045
    };
  }

  class BureauExchange {
    static duration = duration;
    constructor() { this.reset(); }
    reset() {
      this.selected = null;
      this.move = null;
      this.accent = null;
    }
    select(id, time) {
      if (!Object.hasOwn(home, id)) throw new RangeError("Unknown diagnostic record");
      const current = this.pose(time);
      const item = current.nodes.find(node => node.id === id);
      const repeated = this.selected === id || (!current.active && item.slot === 1);
      this.selected = id;
      this.accent = { time, repeated };
      if (repeated) return "confirm";
      this.move = { time, from: current.nodes, target: id };
      return "move";
    }
    pose(time) {
      const move = this.move;
      const age = move ? Math.max(0, time - move.time) : Infinity;
      const active = age < duration;
      const accentAge = this.accent ? time - this.accent.time : Infinity;
      const nodes = ids.map((id, i) => {
        const target = move ? Number(id === move.target) : home[id];
        let slot = target, lift = 0, swing = 0, stretch = 1;
        if (active) {
          const from = move.from[i], incoming = id === move.target;
          // The outgoing bead clears the lip first. The selected one travels
          // below it. This opens space between both sets of glyphs at crossing.
          const u = clamp((age - (incoming ? 84 : 72)) / (incoming ? 493 : 446));
          const phase = ease(u), arc = Math.sin(Math.PI * phase);
          slot = mix(from.slot, target, phase);
          lift = from.lift * (1 - phase) + (incoming ? 26 : -21) * arc;
          // The vacating strip turns edge-on early, while its bead is still
          // at the socket. Its tail fans right; the incoming tail passes left.
          const hinge = ease(clamp((age-72)/136)) * (1-ease(clamp((age-293)/254)));
          swing = from.swing * (1 - phase) + (incoming ? -.15*arc : .53*hinge);
          stretch = mix(from.stretch, 1, phase);
          // One exposed frame at 24 fps, then two frames of recovery.
          if (incoming && age >= 554) {
            stretch += .063 * (1 - clamp((age - 596) / 84));
          }
        }
        const node = project(id, slot, lift, swing, stretch);
        node.pulse = id === this.selected ? 1 - clamp(accentAge / 150) : 0;
        node.travel = active && id === move.target ? clamp((age - 80) / 465) : 0;
        node.settle = move && id === move.target && age >= duration ? 1 - clamp((age - duration) / 110) : 0;
        node.yielding = active && id !== move.target ? Math.sin(Math.PI * clamp(age / duration)) : 0;
        return node;
      });
      return { nodes, selected: this.selected, active, animating: active || accentAge < 160 || age < duration + 115 };
    }
  }
  window.BureauExchange = BureauExchange;
})();
