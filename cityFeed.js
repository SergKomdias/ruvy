import { parseHTML } from "linkedom";
const cache = new Map();
export const shelterSource =
  "https://data.gov.ua/api/3/action/package_show?id=16026e7a-65dc-48cb-98ec-51fd702b8ef8";
async function get(url, json = true) {
  const res = await fetch(url, { signal: AbortSignal.timeout(18000) });
  if (!res.ok) throw Error("upstream");
  return json ? res.json() : res.text();
}
export function parseSafety(data) {
  const shelters = [],
    metro = [];
  for (const { geometry, properties: p } of data.features) {
    const xy = geometry?.coordinates?.slice(0, 2).map((x) => +x.toFixed(6));
    if (
      !xy ||
      !p.address ||
      !(xy[0] > 30 && xy[0] < 31 && xy[1] > 50 && xy[1] < 51) ||
      p.actual !== 1
    )
      continue;
    if (p.kind === "Станція метрополітену") metro.push({ name: p.address, xy });
    if (
      p.working_time === "Цілодобово" &&
      p.kind !== "Вхід в станцію метро" &&
      p.type !== "Вхід в станцію метро"
    )
      shelters.push({ name: p.address, xy, kind: p.kind });
  }
  if (shelters.length < 100 || metro.length < 10 || data.exceededTransferLimit)
    throw Error("Incomplete data");
  return { shelters, metro };
}
export function parseEvents(html) {
  const list = new Map();
  const { document } = parseHTML(html);
  for (const el of document.querySelectorAll("a.event-card[data-date-start]")) {
    const path = el.getAttribute("href"),
      date = el.getAttribute("data-date-start").slice(0, 16);
    const getText = (cls) =>
      el
        .querySelector(".event__" + cls)
        ?.textContent.trim()
        .replace(/\s+/g, " ") || "";
    const place = getText("place"),
      name = getText("name");
    if (
      !name ||
      !place.startsWith("Київ,") ||
      !/^\/uk\/event\//.test(path) ||
      !/^\d{4}-\d\d-\d\d /.test(date)
    )
      continue;
    list.set(path + date, {
      name,
      date,
      place: place.slice(5).trim(),
      url: "https://concert.ua" + path,
      price: getText("price"),
      kind: el.getAttribute("data-item-categories") || "",
    });
  }
  if (!list.size) throw Error("events");
  return [...list.values()].sort((a, b) => a.date.localeCompare(b.date));
}
const sources = {
  events: async () =>
    parseEvents(await get("https://concert.ua/uk/catalog/kyiv", false)),
  weather: async () =>
    (
      await get(
        "https://api.open-meteo.com/v1/forecast?latitude=50.45&longitude=30.52&current=temperature_2m,precipitation,weather_code",
      )
    ).current,
  safety: async () => {
    const url = (await get(shelterSource)).result.resources.find(
      (x) => x.name === "shelters",
    )?.url;
    if (!url?.startsWith("https://gis.kyivcity.gov.ua/")) throw Error("source");
    return parseSafety(await get(url));
  },
};
export async function cityFeed(name) {
  if (!Object.hasOwn(sources, name)) throw Error();
  const old = cache.get(name);
  if (old && Date.now() < old.until) return old.task;
  const task = sources[name]()
    .then((data) => ({ data, at: Date.now() }))
    .catch(() => {
      cache.delete(name);
      throw Error("unavailable");
    });
  cache.set(name, {
    task,
    until: Date.now() + (name === "safety" ? 3600000 : 900000),
  });
  return task;
}
