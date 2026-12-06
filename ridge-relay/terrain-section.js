/* Sample a west–east cut and the terrain behind it for the readout. */
(() => {
  "use strict";
  const land = window.RidgeLand;
  const widthM = 1200, depthM = 640;
  const columns = 48, rows = 16;
  const cache = new WeakMap();
  const mix = (a, b, t) => a + (b - a) * t;

  function sample(ground) {
    if (cache.has(ground)) return cache.get(ground);
    const [cx, cz] = ground;
    const span = widthM / land.metersX;
    const west = Math.max(0, Math.min(1 - span, cx - span / 2));
    const height = Array.from({length:rows + 1}, (_, j) =>
      Array.from({length:columns + 1}, (_, i) => land.heightAt(
        west + span * i / columns, cz - j / rows * depthM / land.metersZ)));
    const low = Math.min(...height.flat()), high = Math.max(...height.flat());
    const interval = [5, 10, 20, 25, 50, 100].find(m => (high - low) / m <= 14) || 200;
    const bands = [];
    for (let j = 0; j < rows; j++) {
      const contours = [], colors = [];
      for (let i = 0; i < columns; i++) {
        const corners = [[i, j, height[j][i]], [i + 1, j, height[j][i + 1]],
          [i + 1, j + 1, height[j + 1][i + 1]], [i, j + 1, height[j + 1][i]]];
        const heights = corners.map(c => c[2]);
        const dx = (heights[1] + heights[2] - heights[0] - heights[3]) / (2 * widthM / columns);
        const dz = (heights[3] + heights[2] - heights[0] - heights[1]) / (2 * depthM / rows);
        const light = Math.max(0, Math.min(1, .52 + (dx * .8 + dz * .55) / Math.hypot(1, dx, dz)));
        colors.push("rgb(" + [9 + 72 * light * light, 48 + 112 * light, 85 + 126 * light].map(Math.round).join(" ") + ")");
        for (let level = Math.ceil(Math.min(...heights) / interval) * interval; level < Math.max(...heights); level += interval) {
          const hits = [];
          corners.forEach((a, k) => {
            const b = corners[(k + 1) % 4];
            if ((a[2] > level) === (b[2] > level)) return;
            const t = (level - a[2]) / (b[2] - a[2]);
            hits.push([mix(a[0], b[0], t), mix(a[1], b[1], t), level]);
          });
          // Disambiguate cells containing a saddle using the height at their centre.
          if (hits.length === 4 && (heights[0] > level) !== (heights.reduce((a, b) => a + b) / 4 > level)) hits.push(hits.shift());
          for (let k = 1; k < hits.length; k += 2) contours.push([hits[k - 1], hits[k], level % (interval * 5) === 0]);
        }
      }
      bands.push({colors, contours});
    }
    const x0 = Math.max(0, cx - 30 / land.metersX), x1 = Math.min(1, cx + 30 / land.metersX);
    const slope = Math.atan2(land.heightAt(x1, cz) - land.heightAt(x0, cz), (x1 - x0) * land.metersX);
    const result = {ground, widthM, height, bands, low, high, slope:slope * 180 / Math.PI,
      u:(cx - west) / span, elevation:land.heightAt(cx, cz)};
    cache.set(ground, result);
    return result;
  }

  function polygon(ctx, points, fill) {
    ctx.beginPath();
    points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  }

  function draw(ctx, w, h, s, opened) {
    ctx.clearRect(0, 0, w, h);
    if (!w || !h) return;
    const left = 8, run = w * .74, shear = w - left * 2 - run;
    const exaggeration = h * .48 / Math.max(85, s.high - s.low);
    const frontBase = col => h * (.91 - .095 * col / columns);
    const rowHeight = col => {
      const i = Math.max(0, Math.min(columns - 1, Math.floor(col)));
      return mix(s.height[0][i], s.height[0][i + 1], col - i);
    };
    const project = (col, row, elevation) => {
      const v = row / rows * opened;
      return [left + run * col / columns + shear * v,
        frontBase(col) - h * (.125 + .245 * v) - (mix(rowHeight(col), elevation, opened) - s.low) * exaggeration];
    };
    const grid = s.height.map((line, j) => line.map((z, i) => project(i, j, z)));
    const front = grid[0];
    const floorL = [left, frontBase(0)], floorR = [left + run, frontBase(columns)];
    const side = grid.map(line => line[columns]);
    polygon(ctx, [...side, [floorR[0] + shear * opened, floorR[1] - h * .245 * opened], floorR], "rgb(20 58 78 / .90)");
    if (opened > .015) {
      for (let j = rows - 1; j >= 0; j--) {
        const far = grid[j + 1], near = grid[j], band = s.bands[j];
        polygon(ctx, [...far, ...near.slice().reverse()], "#255e80");
        for (let i = 0; i < columns; i++) {
          polygon(ctx, [near[i], near[i + 1], far[i + 1], far[i]], band.colors[i]);
        }
        const regular = new Path2D(), index = new Path2D();
        for (const [a, b, major] of band.contours) {
          const path = major ? index : regular;
          path.moveTo(...project(...a)); path.lineTo(...project(...b));
        }
        ctx.strokeStyle = "rgb(152 218 236 / .72)"; ctx.lineWidth = .68; ctx.stroke(regular);
        ctx.strokeStyle = "rgb(201 239 245 / .92)"; ctx.lineWidth = 1.05; ctx.stroke(index);
      }
    }
    const face = new Path2D();
    front.forEach(([x, y], i) => i ? face.lineTo(x, y) : face.moveTo(x, y));
    face.lineTo(...floorR); face.lineTo(...floorL); face.closePath();
    const wash = ctx.createLinearGradient(0, h * .42, 0, h * .94);
    wash.addColorStop(0, "rgb(36 117 156 / .92)"); wash.addColorStop(1, "rgb(10 44 65 / .89)");
    ctx.fillStyle = wash; ctx.fill(face);
    ctx.save(); ctx.clip(face);
    ctx.beginPath();
    for (let x = -h; x < w; x += 4.5) { ctx.moveTo(x, h); ctx.lineTo(x + h * .62, 0); }
    ctx.strokeStyle = "rgb(148 216 236 / .27)"; ctx.lineWidth = .65; ctx.stroke();
    ctx.restore();
    ctx.beginPath(); front.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
    ctx.strokeStyle = "rgb(216 245 252 / .97)"; ctx.lineWidth = 1.4; ctx.stroke();
    const [x, y] = project(s.u * columns, 0, s.elevation);
    ctx.beginPath(); ctx.moveTo(x, y - 10); ctx.lineTo(x, frontBase(s.u * columns) + 2);
    ctx.strokeStyle = "rgb(252 193 109 / .94)"; ctx.lineWidth = 1; ctx.stroke();
    polygon(ctx, [[x, y - 3.3], [x + 3.3, y], [x, y + 3.3], [x - 3.3, y]], "#f6c77e");
  }

  window.RidgeTerrainSection = {sample, draw};
})();
