import fs from "node:fs";
import vtpbf from "vt-pbf";
import { tile } from "./geo.js";
for (let x = 9579; x <= 9583; x++)
  for (let y = 5522; y <= 5526; y++) {
    const path = "public/tiles/" + x + "-" + y + ".pbf";
    const t = tile(fs.readFileSync(path)),
      layer = t.layers.building;
    if (!layer || layer.feature(0).properties.bid) continue;
    const features = [];
    for (let i = 0; i < layer.length; i++) {
      const f = layer.feature(i);
      const rings = f.loadGeometry().map((r) => r.map(({ x, y }) => [x, y]));
      const geo = f.toGeoJSON(x, y, 14).geometry;
      let offset = 0;
      for (const polygon of geo.type === "Polygon"
        ? [geo.coordinates]
        : geo.coordinates) {
        features.push({
          type: 3,
          tags: {
            ...f.properties,
            bid:
              (x - 9579) * 1000000 + (y - 5522) * 100000 + features.length + 1,
          },
          geometry: rings.slice(offset, offset + polygon.length),
        });
        offset += polygon.length;
      }
    }
    const next = new vtpbf.GeoJSONWrapper(features, { extent: layer.extent });
    Object.assign(next, { name: "building", extent: layer.extent, version: 2 });
    t.layers.building = next;
    const bytes = vtpbf(t);
    if (tile(bytes).layers.building.length !== features.length)
      throw Error(path);
    fs.writeFileSync(path, bytes);
  }
