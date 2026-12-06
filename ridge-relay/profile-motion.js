/* Match elevation traces at surviving waypoints, including across an interior insertion or undo. */
(() => {
  "use strict";
  const ranges = new WeakMap();
  const mix = (a, b, t) => a + (b - a) * t;

  function range(profile) {
    if (ranges.has(profile)) return ranges.get(profile);
    const low = profile.points.reduce((m, p) => Math.min(m, p.elevation), Infinity);
    const high = profile.points[profile.peakIndex].elevation;
    const step = high - low > 200 ? 100 : high - low > 50 ? 25 : 5;
    const floor = Math.floor(low / step) * step;
    const result = {floor, ceiling:Math.max(floor + step, Math.ceil(high / step) * step)};
    ranges.set(profile, result);
    return result;
  }

  function elevationAt(points, distance, first = 0, last = points.length - 1) {
    let lo = first, hi = last;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (points[mid].distance <= distance) lo = mid;
      else hi = mid;
    }
    const a = points[lo], b = points[hi], span = b.distance - a.distance;
    return span > 0 ? mix(a.elevation, b.elevation, (distance - a.distance) / span) : a.elevation;
  }

  function prepare(effect) {
    const old = effect.old, next = effect.group;
    if (!old?.nodes.length || !next?.path || effect.kind === "focus") return null;
    const from = old.path || {points:[{distance:0, elevation:window.RidgeLand.heightAt(...old.nodes[0].ground)}],
      length:0, peakIndex:0, nodeIndices:[0]};
    const to = next.path, anchors = [[0, 0]];
    function anchor(i, j) {
      const prev = anchors.at(-1);
      if (prev[0] !== i || prev[1] !== j) anchors.push([i, j]);
    }
    const oldStops = new Map(old.nodes.map((n, i) => [n.id, from.nodeIndices[i]]));
    next.nodes.forEach((n, i) => {
      if (oldStops.has(n.id)) anchor(oldStops.get(n.id), to.nodeIndices[i]);
    });
    anchor(from.points.length - 1, to.points.length - 1);

    const pairs = [], points = [], targetIndices = [];
    for (let span = 1; span < anchors.length; span++) {
      const [a, b] = anchors[span - 1], [endA, endB] = anchors[span];
      const a0 = from.points[a].distance, a1 = from.points[endA].distance;
      const b0 = to.points[b].distance, b1 = to.points[endB].distance;
      // Use both samplings. A shared bend therefore stays sharp through the entire blend.
      const fractions = new Set([0, 1]), targetAt = new Map();
      for (let i = a; i <= endA; i++) {
        if (a1 > a0) fractions.add((from.points[i].distance - a0) / (a1 - a0));
      }
      for (let i = b; i <= endB; i++) {
        const u = b1 > b0 ? (to.points[i].distance - b0) / (b1 - b0) : 0;
        fractions.add(u);
        if (!targetAt.has(u)) targetAt.set(u, []);
        targetAt.get(u).push(i);
      }
      for (const u of [...fractions].sort((x, y) => x - y)) {
        if (u !== 0 || span === 1) {
          const dA = mix(a0, a1, u), dB = mix(b0, b1, u);
          pairs.push([dA, elevationAt(from.points, dA, a, endA), dB, elevationAt(to.points, dB, b, endB)]);
          points.push({distance:0, elevation:0});
        }
        for (const i of targetAt.get(u) || []) targetIndices[i] = points.length - 1;
      }
    }
    const fromRange = range(from), toRange = range(to);
    const indices = to.nodeIndices.map(i => targetIndices[i]);
    return {at(t) {
      pairs.forEach(([dA, hA, dB, hB], i) => {
        points[i].distance = mix(dA, dB, t);
        points[i].elevation = mix(hA, hB, t);
      });
      return {points, indices, length:from.length ? mix(from.length, to.length, t) : to.length,
        floor:mix(fromRange.floor, toRange.floor, t), ceiling:mix(fromRange.ceiling, toRange.ceiling, t)};
    }};
  }

  window.RidgeProfileMotion = {range, prepare, elevationAt};
})();
