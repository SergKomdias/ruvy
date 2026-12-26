import test from "node:test";
import assert from "node:assert/strict";
import vt from "vt-pbf";
import { verify } from "./check-route.js";
import { directions, places } from "./places.js";
const world = (x, y) => [
  ((9581 + x / 4096) * 360) / 16384 - 180,
  (Math.atan(Math.sinh(Math.PI * (1 - (2 * (5524 + y / 4096)) / 16384))) *
    180) /
    Math.PI,
];
const line = [[world(1800, 2000), world(2200, 2000)]];
const check = (building, road) =>
  verify(line, async () =>
    vt.fromGeojsonVt(
      {
        building: {
          features: building
            ? [
                {
                  type: 3,
                  tags: { render_height: 15 },
                  geometry: [
                    [
                      [1930, 1900],
                      [2100, 1900],
                      [2100, 2100],
                      [1930, 2100],
                      [1930, 1900],
                    ],
                  ],
                },
              ]
            : [],
        },
        transportation: {
          features: road
            ? [
                {
                  type: 2,
                  tags: road,
                  geometry: [
                    [
                      [1800, 2000],
                      [2200, 2000],
                    ],
                  ],
                },
              ]
            : [],
        },
      },
      { version: 2, extent: 4096 },
    ),
  );
test("Отклоняет пеший путь через стену", async () =>
  assert.equal((await check(true)).conflict, "building"));
test("Отклоняет пеший путь по трассе", async () =>
  assert.equal(
    (await check(false, { class: "motorway" })).conflict,
    "highway",
  ));
test("Пропускает обозначенный подземный переход", async () =>
  assert.deepEqual(
    await check(true, {
      class: "path",
      subclass: "footway",
      brunnel: "tunnel",
    }),
    { conflict: null, passage: true },
  ));
test("Не считает закрытый тоннель открытым", async () =>
  assert.equal(
    (await check(true, { class: "path", access: "private", brunnel: "tunnel" }))
      .conflict,
    "building",
  ));
test("Google Maps сохраняет порядок трёх остановок с возвратом", () => {
  const stops = places.slice(0, 3),
    url = new URL(directions(stops, [30.52, 50.45], false, true)),
    p = url.searchParams;
  assert.equal(p.get("travelmode"), "walking");
  assert.equal(p.get("destination"), p.get("origin"));
  assert.equal(
    p.get("waypoints"),
    stops.map((s) => s.xy.toReversed().join(",")).join("|"),
  );
});
