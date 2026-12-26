import { tile, polygons } from "./geo.js";
const X = (lon) => Math.floor(((lon + 180) / 360) * 16384),
  Y = (lat) =>
    Math.floor(
      (1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) * 8192,
    );
function inside([x, y], box) {
  if (x <= box.minX || x >= box.maxX || y <= box.minY || y >= box.maxY)
    return false;
  let hit = false;
  for (const ring of box.feature.geometry.coordinates)
    for (let i = 1; i < ring.length; i++) {
      const [a, b] = ring[i - 1],
        [c, d] = ring[i];
      if (b > y !== d > y && x < a + ((c - a) * (y - b)) / (d - b)) hit = !hit;
    }
  return hit;
}
function near([x, y], path) {
  for (let i = 1; i < path.length; i++) {
    const [a, b] = path[i - 1],
      [c, d] = path[i];
    const dx = (c - a) * 71000,
      dy = (d - b) * 111000,
      X = (x - a) * 71000,
      Y = (y - b) * 111000;
    const t = Math.max(
      0,
      Math.min(1, (X * dx + Y * dy) / (dx * dx + dy * dy || 1)),
    );
    if (Math.hypot(X - dx * t, Y - dy * t) < 2.5) return true;
  }
  return false;
}
export async function verify(lines, read) {
  const cells = new Map();
  let passage = false;
  for (const line of lines)
    for (let i = 1; i < line.length; i++) {
      const [x, y] = line[i - 1],
        dx = line[i][0] - x,
        dy = line[i][1] - y;
      const length = Math.hypot(dx * 71000, dy * 111000),
        count = Math.ceil(length / 3);
      for (let j = 0; j < count; j++) {
        const p = [x + (dx * (j + 0.5)) / count, y + (dy * (j + 0.5)) / count];
        const u = X(p[0]),
          v = Y(p[1]),
          key = u + "-" + v;
        if (u < 9579 || u > 9583 || v < 5522 || v > 5526) continue;
        if (!cells.has(key)) cells.set(key, { u, v, points: [] });
        cells.get(key).points.push([p, length / count, i]);
      }
    }
  for (const [k, { u, v, points }] of cells) {
    const { building, transportation } = tile(await read(k)).layers;
    const houses = polygons(building, u, v).filter(
      (b) => b.feature.properties.render_height > 3,
    );
    const paths = [],
      passages = [];
    for (let i = 0; i < (transportation?.length || 0); i++) {
      const f = transportation.feature(i);
      if (f.type !== 2) continue;
      const covered =
        f.properties.access !== "private" &&
        ((f.properties.brunnel === "tunnel" &&
          ["service", "path", "minor", "pedestrian"].includes(
            f.properties.class,
          )) ||
          (f.properties.class === "path" &&
            f.properties.subclass === "footway" &&
            f.properties.surface === "paved"));
      if (
        !covered &&
        (!["motorway", "trunk"].includes(f.properties.class) ||
          f.properties.brunnel)
      )
        continue;
      const g = f.toGeoJSON(u, v, 14).geometry;
      (covered ? passages : paths).push(
        ...(g.type === "LineString" ? [g.coordinates] : g.coordinates),
      );
    }
    let wall = 0,
      road = 0;
    for (const [p, m] of points) {
      const insideHouse = houses.some((h) => inside(p, h));
      const under = insideHouse && passages.some((l) => near(p, l));
      if (under) passage = true;
      wall = insideHouse && !under ? wall + m : 0;
      road = paths.some((l) => near(p, l)) ? road + m : 0;
      if (wall > 8 || road > 13)
        return { conflict: wall > 8 ? "building" : "highway", point: p };
    }
  }
  return { conflict: null, passage };
}
