import fs from "node:fs";
import { VectorTile } from "@mapbox/vector-tile";
import { PbfReader } from "pbf";
import vtpbf from "vt-pbf";

const source = (
  await (await fetch("https://tiles.openfreemap.org/planet")).json()
).tiles[0];
const parse = (bytes) => new VectorTile(new PbfReader(new Uint8Array(bytes)));
await import("./index-buildings.mjs");
const buildings = [];
for (let x = 9579; x <= 9583; x++)
  for (let y = 5522; y <= 5526; y++) {
    const layer = parse(fs.readFileSync("public/tiles/" + x + "-" + y + ".pbf"))
      .layers.building;
    for (let i = 0; i < (layer?.length || 0); i++) {
      const f = layer.feature(i),
        g = f.loadGeometry();
      buildings.push({
        x,
        y,
        g,
        bid: f.properties.bid,
        h: f.properties.render_height || 10,
      });
    }
  }
await import("./build-footprints.mjs");
for (let z of [12, 13]) {
  const m = 2 ** (14 - z);
  for (let x = Math.floor(9580 / m); x <= Math.floor(9582 / m); x++)
    for (let y = Math.floor(5522 / m); y <= Math.floor(5526 / m); y++) {
      let url = source.replace("{z}", z).replace("{x}", x).replace("{y}", y);
      let r = await fetch(url);
      if (!r.ok) throw Error(r.status);
      let t = parse(await r.arrayBuffer());
      delete t.layers.building;
      for (let k of Object.keys(t.layers))
        if (
          ![
            "water",
            "water_name",
            "transportation",
            "transportation_name",
            "landuse",
            "landcover",
          ].includes(k)
        )
          delete t.layers[k];
      let features = buildings
        .filter((b) => Math.floor(b.x / m) === x && Math.floor(b.y / m) === y)
        .map((b) => ({
          type: 3,
          tags: { bid: b.bid, render_height: b.h },
          geometry: b.g.map((r) =>
            r.map((p) => [p.x + (b.x % m) * 4096, p.y + (b.y % m) * 4096]),
          ),
        }));
      let layer = new vtpbf.GeoJSONWrapper(features, { extent: m * 4096 });
      layer.name = "building";
      layer.version = 2;
      layer.extent = m * 4096;
      t.layers.building = layer;
      fs.writeFileSync("public/tiles/" + x + "-" + y + ".pbf", vtpbf(t));
    }
}
