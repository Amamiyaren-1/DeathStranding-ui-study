/* Waypoint feedback follows the planner's immutable snapshots. Geometry stays in ground space. */
(() => {
  "use strict";
  const land = window.RidgeLand;
  const clamp = value => Math.max(0, Math.min(1, value));
  const phase = (ms, a, b) => clamp((ms - a) / (b - a));
  const ease = t => t * t * (3 - 2 * t);

  function edges(group) {
    if (!group?.path) return [];
    const {points, nodeIndices} = group.path;
    return group.nodes.slice(1).map((node, i) => ({
      key: group.nodes[i].id + "/" + node.id,
      from: group.nodes[i].id, to: node.id, points,
      first: nodeIndices[i], last: nodeIndices[i + 1]
    }));
  }

  // A hidden terrain sample always lifts the pen, including at fractional endpoints.
  function trace(path, edge, start = 0, end = 1) {
    if (end <= start) return;
    const {points, first, last} = edge;
    const d0 = points[first].distance, length = points[last].distance - d0;
    const low = d0 + start * length, high = d0 + end * length;
    let down = false;
    for (let i = first + 1; i <= last; i++) {
      const a = points[i - 1], b = points[i];
      if (a.distance >= high) break;
      if (!a.visible || !b.visible || b.distance <= low || b.distance === a.distance) {
        down = false;
        continue;
      }
      const span = b.distance - a.distance;
      const t0 = Math.max(0, (low - a.distance) / span), t1 = Math.min(1, (high - a.distance) / span);
      if (!down) path.moveTo(a.x + t0 * (b.x - a.x), a.y + t0 * (b.y - a.y));
      path.lineTo(a.x + t1 * (b.x - a.x), a.y + t1 * (b.y - a.y));
      down = true;
    }
  }

  function stroke(ctx, path, color, width) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke(path);
  }

  function route(ctx, path, scale, active) {
    stroke(ctx, path, "rgb(6 22 36 / .84)", (active ? 4.3 : 2.7) / scale);
    stroke(ctx, path, active ? "rgb(66 155 204 / .93)" : "rgb(110 173 202 / .68)", (active ? 2.8 : 1.4) / scale);
    if (active) stroke(ctx, path, "rgb(201 235 249 / .84)", .95 / scale);
  }

  function nodeDistance(group, nodeId) {
    const index = group?.nodes.findIndex(n => n.id === nodeId) ?? -1;
    if (index < 0 || !group.path) return null;
    return group.path.points[group.path.nodeIndices[index]].distance;
  }

  function cursor(effect, now) {
    const t = ease(phase(now - effect.start, 0, 140));
    return effect.fromDistance + (effect.toDistance - effect.fromDistance) * t;
  }

  function begin(beforeGroups, afterGroups, before, after, now, running) {
    const oldById = new Map(beforeGroups.map(g => [g.id, g]));
    const newById = new Map(afterGroups.map(g => [g.id, g]));
    const changed = afterGroups.find(g => g.nodes.length !== (oldById.get(g.id)?.nodes.length || 0))
      || beforeGroups.find(g => g.nodes.length && !newById.has(g.id));
    const groupId = changed?.id ?? after.group;
    if (groupId == null) return null;
    const old = oldById.get(groupId), group = newById.get(groupId);
    if (!changed) {
      if (before.group !== groupId || before.nodeId === after.nodeId) return null;
      const from = nodeDistance(group, before.nodeId), to = nodeDistance(group, after.nodeId);
      if (from == null || to == null) return null;
      const takingOver = running?.kind === "focus" && running.group === group && now < running.start + running.duration;
      return {kind:"focus", start:now, duration:140, old, group, groupId,
        oldFocus:before.nodeId, focus:after.nodeId,
        fromDistance:takingOver ? cursor(running, now) : from, toDistance:to};
    }
    const previous = old?.nodes || [], next = group?.nodes || [];
    const oldIds = new Set(previous.map(n => n.id)), newIds = new Set(next.map(n => n.id));
    const added = next.find(n => !oldIds.has(n.id));
    const node = added || previous.find(n => !newIds.has(n.id));
    if (!node) return null;
    const oldEdges = edges(old), newEdges = edges(group);
    const oldKeys = new Set(oldEdges.map(e => e.key)), newKeys = new Set(newEdges.map(e => e.key));
    const stable = new Path2D(), joining = [];
    for (const edge of newEdges) {
      if (oldKeys.has(edge.key)) trace(stable, edge);
      else joining.push(edge);
    }
    return {kind:added ? "place" : "remove", start:now, duration:320,
      old, group, groupId, node, oldFocus:before.nodeId, focus:after.nodeId,
      stable, joining, leaving:oldEdges.filter(e => !newKeys.has(e.key))};
  }

  function changedRoute(ctx, scale, effect, age, active) {
    route(ctx, effect.stable, scale, active);
    const retired = 1 - phase(age, 0, 105);
    if (retired > 0 && effect.leaving.length) {
      const old = new Path2D();
      effect.leaving.forEach(edge => trace(old, edge));
      ctx.save();
      ctx.globalAlpha = retired;
      ctx.setLineDash([3 / scale, 4 / scale]);
      stroke(ctx, old, "rgb(151 194 212 / .76)", 1.5 / scale);
      ctx.restore();
    }

    const t = ease(phase(age, 50, 190));
    const ahead = new Path2D(), ink = new Path2D(), lip = new Path2D();
    for (const edge of effect.joining) {
      // At an interior insertion both neighbours meet at the new diamond.
      const reverse = effect.kind === "place" && edge.from === effect.node.id;
      trace(ahead, edge, reverse ? 0 : t, reverse ? 1 - t : 1);
      trace(ink, edge, reverse ? 1 - t : 0, reverse ? 1 : t);
      const length = edge.points[edge.last].distance - edge.points[edge.first].distance;
      const tail = Math.max(0, t - 21 * land.metersX / (1600 * scale * Math.max(1, length)));
      trace(lip, edge, reverse ? 1 - t : tail, reverse ? 1 - tail : t);
    }
    ctx.save();
    ctx.setLineDash([4 / scale, 5 / scale]);
    stroke(ctx, ahead, "rgb(9 26 39 / .68)", 2.6 / scale);
    stroke(ctx, ahead, "rgb(187 219 233 / .80)", 1.15 / scale);
    ctx.restore();
    route(ctx, ink, scale, active);
    if (t > 0 && t < 1) {
      stroke(ctx, lip, "rgb(103 201 233 / .48)", 4.2 / scale);
      stroke(ctx, lip, "rgb(229 252 255 / .97)", 2 / scale);
    }
  }

  // West, far, east and near corners, in screen pixels. Only the local ground
  // tangent sets the bank. Zooming the map keeps the mark readable.
  function footprint([x, z], center, radius) {
    const dx = 24 / land.metersX, dz = 24 / land.metersZ;
    const west = Math.max(0, x - dx), east = Math.min(1, x + dx);
    const slopeX = (land.project(east, z).y - land.project(west, z).y) / ((east - west) * 1600);
    const slopeZ = (land.project(x, z + dz).y - land.project(x, z - dz).y) / (2 * dz * 1000);
    const bank = radius * Math.max(-.23, Math.min(.23, slopeX));
    const depth = radius * Math.max(.47, Math.min(.67, .55 * slopeZ));
    return [
      {x:center.x - radius, y:center.y - bank}, {x:center.x - radius * .07, y:center.y - depth},
      {x:center.x + radius, y:center.y + bank}, {x:center.x + radius * .07, y:center.y + depth}
    ];
  }

  function edgePath(a, b, from, to, offsetY = 0) {
    const dx = b.x - a.x, dy = b.y - a.y;
    const path = new Path2D();
    path.moveTo(a.x + dx * from, a.y + dy * from + offsetY);
    path.lineTo(a.x + dx * to, a.y + dy * to + offsetY);
    return path;
  }

  // The bright stroke reaches the west/east tips along the near edge.
  const incomingCorner = [3, 0, 3, 2];

  function drawFootprint(ctx, corners, outlet = null, age = Infinity) {
    const preview = outlet === null;
    const close = 1 - ease(phase(age, 0, 94));
    const light = 1 - ease(phase(age, 62, 174));
    const opacity = ctx.globalAlpha;
    ctx.save();
    ctx.lineCap = "butt";
    if (preview) ctx.globalAlpha = opacity * .78;
    for (let i = 0; i < 4; i++) {
      const near = i >= 2;
      const a = corners[i], b = corners[(i + 1) % 4];
      const gap = (preview ? 1.8 : 2.25) / Math.hypot(b.x - a.x, b.y - a.y);
      const path = edgePath(a, b, gap + (i === 2 ? close * .26 : 0), 1 - gap, close * (near ? 2.7 : -1.1));
      const width = preview ? .92 : (near ? 1.55 : .95) + light * (i === 2 ? 1.05 : .36);
      stroke(ctx, path, "rgb(7 22 33 / .82)", width + 1.9);
      stroke(ctx, path, near ? "rgb(180 225 239 / .94)" : "rgb(100 167 195 / .88)", width);
      if (light > 0) {
        ctx.globalAlpha = opacity * light * (near ? .72 : .45);
        stroke(ctx, path, "rgb(225 249 254 / .96)", width);
        ctx.globalAlpha = opacity;
      }
    }
    if (!preview) {
      const tip = corners[outlet];
      if (age < 141) {
        const lead = corners[incomingCorner[outlet]];
        const dx = tip.x - lead.x, dy = tip.y - lead.y;
        const head = .18 + .79 * ease(phase(age, 0, 96));
        const tail = .06 + .90 * ease(phase(age, 36, 140));
        const middle = (head + tail) / 2;
        const lift = Math.sin(Math.PI * phase(age, 0, 116));
        const cx = (corners[0].x + corners[2].x) / 2, cy = (corners[0].y + corners[2].y) / 2;
        const echo = new Path2D();
        echo.moveTo(lead.x + dx * tail, lead.y + dy * tail);
        echo.quadraticCurveTo(lead.x + dx * middle + (lead.x + dx / 2 - cx) * .34 * lift,
          lead.y + dy * middle + (lead.y + dy / 2 - cy) * .72 * lift, lead.x + dx * head, lead.y + dy * head);
        ctx.globalAlpha = opacity * (1 - phase(age, 105, 141));
        stroke(ctx, echo, "rgb(106 199 232 / .92)", 1.1);
        stroke(ctx, edgePath(lead, tip, tail, head), "rgb(235 250 255 / .98)", 2.15);
        ctx.globalAlpha = opacity;
      }
      ctx.beginPath(); ctx.arc(tip.x, tip.y, 1.4, 0, Math.PI * 2);
      ctx.fillStyle = "rgb(195 234 244 / .94)"; ctx.fill();
    }
    ctx.restore();
  }

  window.RidgeWaypointMotion = {begin, phase, ease, cursor, route, changedRoute, footprint, drawFootprint};
})();
