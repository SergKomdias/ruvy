import { polygons, tile, footprint } from "./geo.js";
import { places } from "./places.js";
import fs from "node:fs";
const buildings = [];
for (let x = 9580; x <= 9581; x++)
  for (let y = 5523; y <= 5525; y++)
    buildings.push(
      ...polygons(
        tile(fs.readFileSync("public/tiles/" + x + "-" + y + ".pbf")).layers
          .building,
        x,
        y,
      ),
    );
const features = {};
for (const p of places.filter((p) => [1, 2, 4, 7, 10, 11].includes(p.id))) {
  const f = footprint(buildings, p.xy, 22);
  console.log(
    p.name,
    p.xy,
    footprint(buildings, p.xy).length,
    f.map((a) => a.properties.bid),
  );
  if (f.length) features[p.id] = f;
}
fs.writeFileSync("footprints.json", JSON.stringify(features));
