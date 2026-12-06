(() => {
  "use strict";

  const clamp = n => Math.max(0, Math.min(1, n));
  const ease = u => u * u * (3 - 2 * u);
  const opening = .25;
  const peakSample = .6;

  // Same projected cubic as the visor rail, in the viewer's coordinates.
  function rail(t) {
    const u = 1 - t;
    return {
      x: u*u*u*795 + 3*u*u*t*889 + 3*u*t*t*998 + t*t*t*1055,
      y: u*u*u*604 + 3*u*u*t*673 + 3*u*t*t*666 + t*t*t*578
    };
  }
  const join = rail(.1);

  class BureauNavScrub {
    static peak = opening + (1-opening)*peakSample;
    static rimEntry = .055;
    static anchorAt(progress, source) {
      const p = clamp(progress);
      const point = rail(.1 + .9*p);
      // Ease out of the actual socket onto the existing rail, then ride its edge.
      const fromSocket = 1 - ease(clamp(p/opening));
      return {
        x: point.x + (source.x-join.x)*fromSocket,
        y: point.y + (source.y-join.y)*fromSocket
      };
    }
    static projectPoint(point, source) {
      // The handle and the picker use the same slightly bowed rail. Project
      // onto short segments so dragging across the extrema remains continuous.
      let best = 0, nearest = Infinity;
      let a = source;
      const count = 48;
      for (let i=1; i<=count; i++) {
        const b = this.anchorAt(i/count, source);
        const dx = b.x-a.x, dy = b.y-a.y;
        const local = clamp(((point.x-a.x)*dx + (point.y-a.y)*dy)/(dx*dx+dy*dy));
        const distance = (a.x+local*dx-point.x)**2 + (a.y+local*dy-point.y)**2;
        if (distance < nearest) {
          nearest = distance;
          best = (i-1+local)/count;
        }
        a = b;
      }
      return best;
    }
    static view(source, progress, {held=false, entryAge=Infinity, focus=false}={}) {
      const p = clamp(progress), sample = clamp((p-opening)/(1-opening));
      const deviation = sample <= peakSample
        ? 2*ease(sample/peakSample)
        : 2-ease((sample-peakSample)/(1-peakSample));
      const anchorAt = value => this.anchorAt(value, source);
      return {
        progress:p, open:clamp(p/opening), sample, deviation,
        source, grip:anchorAt(p), anchorAt, selected:true, eligible:true, held, entryAge, focus
      };
    }
    constructor() { this.reset(); }
    reset() {
      this.progress = 0;
      this.held = false;
      this.connected = false;
      this.enteredAt = null;
    }
    begin() { this.held = true; }
    release() { this.held = false; }
    setProgress(value, now) {
      const p = clamp(value);
      // A slow drag can remain on the tether for seconds before reaching the
      // dial. The brief exposure starts when the rim can actually be seen.
      if (this.enteredAt === null && p >= BureauNavScrub.rimEntry) this.enteredAt = now;
      const connected = !this.connected && p >= .05;
      if (connected) this.connected = true;
      if (p === 0) {
        this.connected = false;
        this.enteredAt = null;
      }
      this.progress = p;
      return {connected};
    }
    view(source, now, focus=false) {
      return BureauNavScrub.view(source, this.progress, {
        held:this.held, entryAge:this.enteredAt === null ? Infinity : Math.max(0,now-this.enteredAt), focus
      });
    }
  }
  window.BureauNavScrub = BureauNavScrub;
})();
