import { VectorTile } from "@mapbox/vector-tile";
import { PbfReader } from "pbf";
export const tile = (bytes) =>
  new VectorTile(new PbfReader(new Uint8Array(bytes)));
export function polygons(layer, x, y) {
  const out = [];
  for (let i = 0; i < (layer?.length || 0); i++) {
    const f = layer.feature(i).toGeoJSON(x, y, 14);
    for (const coordinates of f.geometry.type === "Polygon"
      ? [f.geometry.coordinates]
      : f.geometry.coordinates) {
      const ring = coordinates[0];
      let minX = Infinity,
        minY = Infinity,
        maxX = -Infinity,
        maxY = -Infinity;
      for (const [a, b] of ring) {
        minX = Math.min(minX, a);
        minY = Math.min(minY, b);
        maxX = Math.max(maxX, a);
        maxY = Math.max(maxY, b);
      }
      out.push({
        minX,
        minY,
        maxX,
        maxY,
        feature: {
          type: "Feature",
          properties: {
            bid: f.properties.bid,
            render_height: f.properties.render_height || 7,
          },
          geometry: { type: "Polygon", coordinates },
        },
      });
    }
  }
  return out;
}
export function footprint(buildings, [x, y], radius = 0) {
  let best = Infinity,
    result;
  for (const { minX, minY, maxX, maxY, feature } of buildings) {
    if (
      x < minX - radius / 71000 ||
      x > maxX + radius / 71000 ||
      y < minY - radius / 111000 ||
      y > maxY + radius / 111000
    )
      continue;
    let inside = false,
      d = Infinity;
    for (const ring of feature.geometry.coordinates)
      for (let i = 1; i < ring.length; i++) {
        const [a, b] = ring[i - 1],
          [c, e] = ring[i];
        if (b > y !== e > y && x < ((c - a) * (y - b)) / (e - b) + a)
          inside = !inside;
        const dx = (c - a) * 71000,
          dy = (e - b) * 111000,
          X = (x - a) * 71000,
          Y = (y - b) * 111000;
        const t = Math.max(
          0,
          Math.min(1, (dx * X + dy * Y) / (dx * dx + dy * dy || 1)),
        );
        d = Math.min(d, Math.hypot(X - dx * t, Y - dy * t));
      }
    if (inside) d = -d;
    if (d <= radius && d < best) {
      best = d;
      result = feature;
    }
  }
  if (!result) return [];
  // Include smaller roof volumes contained by the same outer footprint.
  const outer = buildings.find((b) => b.feature === result);
  const enclosed = buildings.filter(
    (b) =>
      b !== outer &&
      b.minX >= outer.minX &&
      b.maxX <= outer.maxX &&
      b.minY >= outer.minY &&
      b.maxY <= outer.maxY &&
      b.feature.properties.render_height >= result.properties.render_height,
  );
  return [result, ...enclosed.map((b) => b.feature)];
}
