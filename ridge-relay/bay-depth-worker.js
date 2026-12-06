/* Decode Blender's grayscale 16-bit PNG as data. Browser image uploads would
   quantize it to 8 bits. Inflate and undo PNG row filters off the UI thread. */
"use strict";
self.onmessage = async ({data: {url, width, height}}) => {
  try {
    const response = await fetch(url);
    if (!response.ok) throw Error("depth request");
    const buffer = await response.arrayBuffer();
    const png = new Uint8Array(buffer), view = new DataView(buffer), chunks = [];
    if (view.getUint32(0) !== 0x89504e47 || view.getUint32(4) !== 0x0d0a1a0a ||
        view.getUint32(12) !== 0x49484452 || view.getUint32(16) !== width || view.getUint32(20) !== height ||
        png[24] !== 16 || png[25] !== 0 || png[28] !== 0) throw Error("depth format");
    for (let pos = 8; pos+12 <= png.length;) {
      const length = view.getUint32(pos), type = view.getUint32(pos+4);
      if (length > png.length-pos-12) throw Error("depth chunk");
      if (type === 0x49444154) chunks.push(png.subarray(pos+8, pos+8+length));
      pos += length+12;
    }
    const stream = new Blob(chunks).stream().pipeThrough(new DecompressionStream("deflate"));
    const raw = new Uint8Array(await new Response(stream).arrayBuffer());
    const stride = width*2;
    if (raw.length !== height*(stride+1)) throw Error("depth scanlines");
    const w = Math.ceil(width/2), h = Math.ceil(height/2), packed = new Uint8Array(w*h*4);
    let prev = new Uint8Array(stride), row = new Uint8Array(stride);
    for (let y = 0; y < height; y++) {
      const start = y*(stride+1), filter = raw[start];
      if (filter > 4) throw Error("depth filter");
      for (let i = 0; i < stride; i++) {
        const a = i>1 ? row[i-2] : 0, b = prev[i], c = i>1 ? prev[i-2] : 0;
        let prediction = 0;
        switch (filter) {
          case 1: prediction = a; break;
          case 2: prediction = b; break;
          case 3: prediction = (a+b)>>1; break;
          case 4: {
            const da = Math.abs(b-c), db = Math.abs(a-c), dc = Math.abs(a+b-2*c);
            prediction = da<=db && da<=dc ? a : db<=dc ? b : c;
          }
        }
        row[i] = raw[start+1+i] + prediction;
      }
      for (let x = 0; x < width; x++) {
        const hi = row[x*2], lo = row[x*2+1];
        if (!(hi || lo)) continue; // Sky is zero. Never interpolate it into a ridge.
        const at = ((y>>1)*w+(x>>1))*4;
        if (hi>packed[at] || (hi===packed[at] && lo>packed[at+1])) {
          packed[at] = hi; packed[at+1] = lo;
        }
        packed[at+2] = Math.min(255, packed[at+2]+64);
        packed[at+3] = 255;
      }
      const tmp = prev; prev = row; row = tmp;
    }
    self.postMessage({pixels:packed.buffer, width:w, height:h}, [packed.buffer]);
  } catch (err) {
    self.postMessage({error:String(err)});
  }
};
