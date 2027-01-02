import { graphics } from "./textStyles";
const engine = graphics(),
  { W, H, lettering, ctx, buildPair } = engine;
const cache = new Map(),
  pending = new Map();
let worker;
async function material(name, i) {
  const key = i + ":" + name;
  if (cache.has(key)) return cache.get(key);
  if (pending.has(key)) return pending.get(key).promise;
  let done;
  const promise = new Promise((resolve) => (done = resolve));
  const finish = (bitmap, details) => {
    pending.delete(key);
    const result = { bitmap, details, params };
    if (cache.size >= 8) cache.delete(cache.keys().next().value);
    cache.set(key, result);
    done(result);
  };
  const { mask, ...params } = lettering(name, i >= 2);
  const fallback = () =>
    buildPair(
      i < 2 ? 0 : 2,
      { ...params, mask },
      (_, layer, d) => finish(layer, d),
      i,
    );
  pending.set(key, { promise, finish, fallback });
  try {
    if (
      !window.OffscreenCanvas ||
      !OffscreenCanvas.prototype.transferToImageBitmap
    )
      throw Error();
    if (!worker) {
      worker = new Worker(new URL("./style.worker.js", import.meta.url), {
        type: "module",
      });
      worker.onmessage = ({ data }) => {
        const entry = pending.get(data.key);
        if (!entry) return;
        if (data.error) entry.fallback();
        else entry.finish(data.bitmap, data.details);
      };
      worker.onerror = () => {
        worker.terminate();
        worker = null;
        for (const job of pending.values()) job.fallback();
      };
    }
    const image = ctx(mask).getImageData(0, 0, W, H);
    worker.postMessage({ key, i, params, mask: image }, [image.data.buffer]);
  } catch {
    fallback();
  }
  return promise;
}
export function drawStyle(canvas, name, type) {
  const i = [-1, 0, 1, 3, 2][type];
  let stopped = false,
    frame,
    visible = false,
    tick,
    prev = 0;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  function loop(t) {
    if (stopped || !visible || !tick) return;
    if (t - prev >= 33 || !prev) {
      tick(t * 0.001);
      prev = t;
    }
    if (!reduced.matches) frame = requestAnimationFrame(loop);
  }
  const observer = new IntersectionObserver(async ([entry]) => {
    visible = entry.isIntersecting;
    cancelAnimationFrame(frame);
    if (!visible || stopped) return;
    if (!tick) {
      await document.fonts.load("900 260px Forma").catch(() => {});
      if (stopped) return;
      const { bitmap, details, params } = await material(name, i);
      if (stopped) return;
      const w = Math.ceil(Math.min(W, params.w + params.u * 0.94)),
        h = Math.ceil(Math.min(H, params.h + params.u * 1.06));
      const scale = Math.min(1, 840 / w);
      canvas.width = Math.ceil(w * scale);
      canvas.height = Math.ceil(h * scale);
      const c = ctx(canvas),
        fx = engine.field(canvas.width, canvas.height);
      fx.scale(scale, scale);
      fx.translate((w - W) / 2, (h - H) / 2);
      const animate = engine.animations[i](fx, details);
      tick = (t) => {
        animate(t);
        c.clearRect(0, 0, canvas.width, canvas.height);
        c.drawImage(
          bitmap,
          (W - w) / 2,
          (H - h) / 2,
          w,
          h,
          0,
          0,
          canvas.width,
          canvas.height,
        );
        c.drawImage(fx.canvas, 0, 0);
      };
    }
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(loop);
  });
  observer.observe(canvas);
  return () => {
    stopped = true;
    observer.disconnect();
    cancelAnimationFrame(frame);
  };
}
