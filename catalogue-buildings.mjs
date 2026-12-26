import fs from "node:fs";
import { tile, polygons, footprint } from "./geo.js";
const read = (f) => JSON.parse(fs.readFileSync(f + ".json"));
const points = [...read("guides"), ...read("osm")];
const ids = {},
  previews = {};
for (const p of points)
  if (fs.existsSync("public/guide/" + p.id + ".webp")) previews[p.id] = 1;
for (let x = 9579; x <= 9583; x++)
  for (let y = 5522; y <= 5526; y++) {
    const buildings = polygons(
      tile(fs.readFileSync("public/tiles/" + x + "-" + y + ".pbf")).layers
        .building,
      x,
      y,
    );
    for (const p of points) {
      const [a, b] = p.xy;
      if (
        Math.abs(((a + 180) * 16384) / 360 - x - 0.5) > 0.53 ||
        Math.abs(
          (1 - Math.asinh(Math.tan((b * Math.PI) / 180)) / Math.PI) * 8192 -
            y -
            0.5,
        ) > 0.53
      )
        continue;
      if (
        [2, 7, 9].includes(p.category) ||
        [
          "monument",
          "park",
          "viewpoint",
          "artwork",
          "playground",
          "garden",
        ].includes(p.type)
      )
        continue;
      const f = footprint(buildings, p.xy, 12);
      if (f.length)
        ids[p.id] = [
          ...new Set([...(ids[p.id] || []), ...f.map((v) => v.properties.bid)]),
        ];
    }
  }
console.log(Object.keys(ids).length, Object.keys(previews).length);
fs.writeFileSync("buildings.json", JSON.stringify(ids));
fs.writeFileSync("previews.json", JSON.stringify(previews));
