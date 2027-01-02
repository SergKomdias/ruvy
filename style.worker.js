import { graphics } from "./textStyles";
const engine = graphics();
self.onmessage = ({ data: { mask, params, i, key } }) => {
  try {
    const { W, H, field, buildPair } = engine;
    const g = field(W, H, true);
    g.putImageData(mask, 0, 0);
    buildPair(
      i < 2 ? 0 : 2,
      { ...params, mask: g.canvas },
      (_, layer, details) => {
        const bitmap = layer.transferToImageBitmap();
        self.postMessage({ key, bitmap, details }, [bitmap]);
      },
      i,
    );
  } catch {
    self.postMessage({ key, error: true });
  }
};
