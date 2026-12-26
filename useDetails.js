import { language } from "./locale";
import { useEffect, useState } from "react";
import { hydrate } from "./catalogue";
const cache = new Map();
const web = (s) =>
  typeof s === "string" && /^https?:\/\//i.test(s) ? s : undefined;
function instagram(v) {
  if (!v) return;
  return (
    web(v) ||
    (/^[\w.]{1,35}$/.test(v.replace(/^@/, ""))
      ? "https://www.instagram.com/" + v.replace(/^@/, "") + "/"
      : undefined)
  );
}
async function load(place, signal) {
  const match = String(place.id).match(/^p([nwr])(\d+)$/);
  const url = match
    ? "https://api.openstreetmap.org/api/0.6/" +
      { n: "node", w: "way", r: "relation" }[match[1]] +
      "/" +
      match[2] +
      ".json"
    : "https://overpass-api.de/api/interpreter?data=" +
      encodeURIComponent(
        "[out:json][timeout:6];nwr(around:35," +
          place.xy[1] +
          "," +
          place.xy[0] +
          ")[name];out tags center;",
      );
  const response = await fetch(url, { signal });
  if (!response.ok) return {};
  const elements = (await response.json()).elements;
  const feature = match
    ? elements[0]
    : elements.find((v) =>
        [v.tags?.name, v.tags?.["name:ru"], v.tags?.["name:uk"]].includes(
          place.name,
        ),
      );
  if (!feature?.tags) return {};
  const t = feature.tags;
  const address = [t["addr:street"], t["addr:housenumber"]]
    .filter(Boolean)
    .join(", ");
  const site =
    web(t.website) ||
    web(t["contact:website"]) ||
    instagram(t["contact:instagram"]) ||
    web(t["contact:facebook"]);
  const source =
    "https://www.openstreetmap.org/" + feature.type + "/" + feature.id;
  const mail = t.email || t["contact:email"];
  const commons = t.wikimedia_commons || t.image;
  const photo = commons?.startsWith("File:")
    ? "https://commons.wikimedia.org/wiki/Special:FilePath/" +
      encodeURIComponent(commons.slice(5)) +
      "?width=800"
    : commons?.startsWith("https://upload.wikimedia.org/")
      ? commons
      : undefined;
  return {
    source,
    address: address || place.address,
    site: site || place.site,
    phone: t.phone || t["contact:phone"] || place.phone,
    mail: /^[^\s@]+@[^\s@]+$/.test(mail) ? mail : null,
    menu: web(t["contact:menu"]) || web(t.menu) || web(t["website:menu"]),
    photo: place.photo || photo,
    hours: t.opening_hours
      ? hydrate({
          id: place.id,
          name: place.name,
          xy: place.xy,
          category: place.category,
          hours: t.opening_hours,
        }).hours
      : place.hours,
    description: t["description:" + language] || place.description,
  };
}
export function useDetails(place) {
  const [detail, update] = useState();
  const key = place ? language + ":" + place.id : null;
  useEffect(() => {
    if (!place?.auto || place.community || place.guide || cache.has(key)) return;
    const c = new AbortController();
    const timer = setTimeout(() => c.abort(), 8500);
    const start = setTimeout(
      () =>
        load(place, c.signal)
          .then((data) => {
            if (!c.signal.aborted) {
              cache.set(key, data);
              update({ key, data });
            }
          })
          .catch(() => {}),
      360,
    );
    return () => {
      c.abort();
      clearTimeout(start);
      clearTimeout(timer);
    };
  }, [place, key]);
  return place
    ? {
        ...place,
        ...(cache.get(key) || (detail?.key === key ? detail.data : {})),
      }
    : null;
}
