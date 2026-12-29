/** Liquid glass renderer for the intro: metaballs shaded per pixel. No canvas filters, so it works in Safari. */
export type Blob = { x: number; y: number; r: number } | { x: number; y: number; w: number; h: number };

const clamp = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (a: number, b: number, v: number) => {
  const p = clamp((v - a) / (b - a));
  return p * p * (3 - 2 * p);
};

/** Three box-blur passes ≈ gaussian. */
function blur(src: Float32Array, w: number, h: number, r: number) {
  let a = src.slice();
  let b = new Float32Array(a.length);
  const pass = (lines: number, len: number, step: number, stride: number) => {
    for (let l = 0; l < lines; l++) {
      const start = l * stride;
      let sum = 0;
      for (let i = 0; i <= r && i < len; i++) sum += a[start + i * step];
      for (let i = 0; i < len; i++) {
        b[start + i * step] = sum / (2 * r + 1);
        if (i + r + 1 < len) sum += a[start + (i + r + 1) * step];
        if (i - r >= 0) sum -= a[start + (i - r) * step];
      }
    }
    [a, b] = [b, a];
  };
  for (let n = 0; n < 3; n++) {
    pass(h, w, 1, w);
    pass(w, h, w, 1);
  }
  return a;
}

export function createLiquid() {
  const mask = document.createElement("canvas");
  const out = document.createElement("canvas");
  const m = mask.getContext("2d", { willReadFrequently: true })!;
  const o = out.getContext("2d")!;

  return (target: CanvasRenderingContext2D, blobs: Blob[]) => {
    const list = blobs.filter((s) => ("r" in s ? s.r > 0.3 : s.w > 0 && s.h > 0));
    if (!list.length) return;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const s of list) {
      const [l, t, rr, bb] = "r" in s
        ? [s.x - s.r, s.y - s.r, s.x + s.r, s.y + s.r]
        : [s.x - s.w / 2, s.y - s.h / 2, s.x + s.w / 2, s.y + s.h / 2];
      x0 = Math.min(x0, l); y0 = Math.min(y0, t); x1 = Math.max(x1, rr); y1 = Math.max(y1, bb);
    }
    x0 = Math.floor(x0) - 24; y0 = Math.floor(y0) - 24;
    const w = Math.ceil(x1) + 24 - x0, h = Math.ceil(y1) + 24 - y0;
    mask.width = out.width = w;
    mask.height = out.height = h;
    m.fillStyle = "#fff";
    for (const s of list) {
      m.beginPath();
      if ("r" in s) m.arc(s.x - x0, s.y - y0, s.r, 0, Math.PI * 2);
      else {
        const rad = Math.min(s.w, s.h) / 2;
        const l = s.x - s.w / 2 - x0, t = s.y - s.h / 2 - y0;
        m.moveTo(l + rad, t);
        m.arcTo(l + s.w, t, l + s.w, t + s.h, rad);
        m.arcTo(l + s.w, t + s.h, l, t + s.h, rad);
        m.arcTo(l, t + s.h, l, t, rad);
        m.arcTo(l, t, l + s.w, t, rad);
      }
      m.fill();
    }
    const data = m.getImageData(0, 0, w, h).data;
    const src = new Float32Array(w * h);
    for (let i = 0; i < src.length; i++) src[i] = data[i * 4 + 3] / 255;
    const sharp = blur(src, w, h, 4);
    const soft = blur(src, w, h, 11);
    const img = o.createImageData(w, h);
    const d = img.data;
    for (let y = 2; y < h - 2; y++) {
      for (let x = 2; x < w - 2; x++) {
        const i = y * w + x;
        const v = sharp[i];
        if (v < 0.36) continue;
        const nx = (soft[i - 2] - soft[i + 2]) * 5;
        const ny = (soft[i - 2 * w] - soft[i + 2 * w]) * 5;
        const rim = 1 - smooth(0.52, 0.82, v);
        const slope = nx * 0.6 + ny * 0.8;
        const lit = clamp(-slope), back = clamp(slope);
        const col = 26 + 52 * (1 - soft[i]) + 30 * clamp((y + y0) / target.canvas.clientHeight)
          + rim * (70 + 150 * lit + 90 * back) + lit ** 3 * 230;
        d[i * 4] = col;
        d[i * 4 + 1] = col + 4;
        d[i * 4 + 2] = col + 12 + back * 45;
        d[i * 4 + 3] = smooth(0.4, 0.56, v) * 255;
      }
    }
    o.putImageData(img, 0, 0);
    target.drawImage(out, x0, y0);
  };
}
