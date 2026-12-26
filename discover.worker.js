import { tile, polygons, footprint } from "./geo";
const types = {
  museum: [3, "Музей"],
  theatre: [3, "Театр"],
  gallery: [3, "Галерея"],
  arts_centre: [3, "Центр искусств"],
  cinema: [5, "Кинотеатр"],
  aquarium: [5, "Аквариум"],
  viewpoint: [7, "Смотровая площадка"],
  castle: [8, "Дворец или замок"],
  park: [2, "Парк"],
  sports_centre: [4, "Спортивный центр"],
  playground: [5, "Детская площадка"],
  cafe: [6, "Кофейня"],
  restaurant: [1, "Ресторан"],
  bakery: [1, "Пекарня"],
  ice_cream: [1, "Мороженое"],
  artwork: [7, "Арт-объект"],
  monument: [8, "Памятник"],
};
const cache = new Map();
let current, remote;
const dist = (a, b) =>
  Math.hypot((a[0] - b[0]) * 71000, (a[1] - b[1]) * 111000);
async function load(x, y, signal) {
  const key = x + "-" + y;
  if (cache.has(key)) return cache.get(key);
  let url = "/tiles/" + key + ".pbf";
  if (x < 9579 || x > 9583 || y < 5522 || y > 5526) {
    if (!remote)
      remote = (
        await (
          await fetch("https://tiles.openfreemap.org/planet", { signal })
        ).json()
      ).tiles[0];
    url = remote.replace("{z}", 14).replace("{x}", x).replace("{y}", y);
  }
  const res = await fetch(url, { signal });
  if (!res.ok) throw Error("tile");
  const { poi, building } = tile(await res.arrayBuffer()).layers,
    items = [];
  for (let i = 0; i < (poi?.length || 0); i++) {
    const f = poi.feature(i),
      a = f.properties,
      type = types[a.subclass] || types[a.class],
      name = a["name:ru"] || a.name;
    if (!name || !type || f.type !== 1) continue;
    const xy = f.toGeoJSON(x, y, 14).geometry.coordinates;
    items.push({
      id: "osm" + xy.map((s) => Math.round(s * 1e5)).join("_"),
      xy,
      name,
      category: type[0],
      kind: type[1],
      auto: true,
    });
  }
  const entry = { items, buildings: polygons(building, x, y) };
  cache.set(key, entry);
  if (cache.size > 14) cache.delete(cache.keys().next().value);
  return entry;
}
self.onmessage = async ({ data }) => {
  current?.abort();
  current = new AbortController();
  const { signal } = current,
    {
      center,
      bounds: [w, s, e, n],
      zoom,
      known,
      serial,
      cat,
      likes,
      mobile,
    } = data;
  const X = (v) => Math.floor(((v + 180) / 360) * 16384),
    Y = (v) =>
      Math.floor(
        (1 - Math.asinh(Math.tan((v * Math.PI) / 180)) / Math.PI) * 8192,
      );
  const tiles = [];
  for (let x = X(w); x <= X(e); x++)
    for (let y = Y(n); y <= Y(s); y++) tiles.push([x, y]);
  tiles.sort(
    ([x, y], [a, b]) =>
      Math.hypot(x - X(center[0]), y - Y(center[1])) -
      Math.hypot(a - X(center[0]), b - Y(center[1])),
  );
  const entries = await Promise.allSettled(
    tiles.slice(0, 6).map(([x, y]) => load(x, y, signal)),
  );
  if (signal.aborted) return;
  const candidates = [];
  for (const { value } of entries)
    if (value)
      for (const p of value.items) {
        const [x, y] = p.xy;
        if (
          x < w ||
          x > e ||
          y < s ||
          y > n ||
          (cat && p.category !== cat && !(cat === 1 && p.category === 6))
        )
          continue;
        const priority = likes.includes(p.category) ? 0.4 : 1;
        candidates.push({
          p,
          entry: value,
          score:
            (dist(p.xy, center) + 160) *
            priority *
            ([3, 5, 8].includes(p.category) ? 0.65 : 1),
        });
      }
  const result = [],
    gap = Math.max(20, Math.min(330, 190 * 2 ** (14.5 - zoom)));
  for (const { p, entry } of candidates.sort((a, b) => a.score - b.score)) {
    if (
      !cat &&
      result.filter((v) => v.category === p.category).length >= (mobile ? 2 : 3)
    )
      continue;
    if (
      known.some((a) => dist(a, p.xy) < Math.max(40, gap)) ||
      result.some((a) => dist(a.xy, p.xy) < gap || a.name === p.name)
    )
      continue;
    result.push({ ...p, shape: footprint(entry.buildings, p.xy) });
    if (result.length >= (mobile ? 5 : 9) + (zoom >= 15 ? 5 : 0)) break;
  }
  postMessage({ serial, result });
};
