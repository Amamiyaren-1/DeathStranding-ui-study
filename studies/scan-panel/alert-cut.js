/* All times below are local 24 fps frames
   from the beginning of the 32.000 s source excerpt. */
(() => {
  "use strict";

  const fps = 24, frames = 252;
  const navCue = 128, rimEntry = 131;
  const connectFrame = 132, dialOpen = 138, sweepStart = 142, settleFrame = 156;
  const closeFrame = 186, needleHome = 198, foldFrame = 200, exitFrame = 212;
  const liveReady = 180, lastSource = 203, blackoutFrame = 242;
  const lastRail = exitFrame + lastSource - liveReady;
  const exchange = new BureauExchange();
  exchange.select("nav", navCue * 1000/fps);

  function progressAt(frame) {
    if (frame < rimEntry - 1) return 0;
    // Endpoints, one rim exposure, one empty exposure, then the working face.
    if (frame === rimEntry - 1) return .025;
    if (frame === rimEntry) return .06;
    if (frame < dialOpen) return .106 + .144*(frame-connectFrame)/(dialOpen-connectFrame);
    if (frame <= sweepStart) return .25;
    if (frame >= exitFrame) return 0;
    if (frame >= foldFrame) return .25 * (exitFrame-frame)/(exitFrame-foldFrame);
    if (frame >= needleHome) return .25;
    if (frame >= closeFrame) {
      const remaining = (needleHome-frame)/(needleHome-closeFrame);
      return .25 + (BureauNavScrub.peak-.25)*remaining;
    }
    if (frame >= settleFrame) return BureauNavScrub.peak;
    // The sampled reading already supplies the acceleration and deceleration.
    return .25 + (BureauNavScrub.peak-.25)*(frame-sweepStart)/(settleFrame-sweepStart);
  }

  function draw(ctx, frame) {
    const f = Math.max(0, Math.min(frames-1, Math.floor(frame)));
    if (f >= blackoutFrame) {
      CopyScenes.bureau(ctx, 32);
      return;
    }
    const sourceFrame = Math.min(f, liveReady) + Math.max(0, f-exitFrame);
    const sourceTime = 32 + Math.min(lastSource, sourceFrame)/fps;
    if (f < navCue) {
      CopyScenes.bureau(ctx, sourceTime);
      return;
    }
    const pose = exchange.pose(f*1000/fps);
    CopyScenes.bureau(ctx, sourceTime, {exchange:pose});
    if (f >= exitFrame) {
      // Play the source withdrawal, including its returning yellow core and
      // low grey rail, before the short final fade of the surviving marks.
      if (f > lastRail) {
        ctx.save();
        ctx.globalAlpha = (f-lastRail)/(blackoutFrame-lastRail);
        ctx.fillStyle = "#131313";
        ctx.fillRect(0,0,1440,1080);
        ctx.restore();
      }
      return;
    }
    const nav = pose.nodes.find(node => node.id === "nav");
    const source = {x:1440-nav.x, y:nav.y};
    const view = BureauNavScrub.view(source, progressAt(f), {
      entryAge:(f-rimEntry)*1000/fps
    });
    const trackOpacity = Math.max(0, Math.min(1, (f-settleFrame)/8, (exitFrame-f)/6));
    BureauNavArt.draw(ctx, view, {trackOpacity});
  }

  window.BureauAlertCut = {
    fps, frames, connectFrame, settleFrame, closeFrame, needleHome, foldFrame,
    exitFrame, blackoutFrame, progressAt, draw
  };
})();
