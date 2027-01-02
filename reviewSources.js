const places = [
  { id: 0, name: "Пейзажная аллея", xy: [30.5121, 50.4568] },
  { id: 1, name: "Киевский фуникулёр", xy: [30.5234, 50.4575] },
  { id: 2, name: "Театр кукол", xy: [30.53056, 50.45194] },
  { id: 3, name: "Киевский велотрек", xy: [30.50568, 50.44867] },
  { id: 4, name: "София Киевская", xy: [30.51444, 50.45278] },
  { id: 6, name: "Мариинский парк", xy: [30.53972, 50.44694] },
  { id: 7, name: "Национальная опера", xy: [30.5125, 50.44667] },
  { id: 8, name: "Кофе на Майдане", xy: [30.5237, 50.4503] },
  { id: 10, name: "Бессарабский рынок", xy: [30.52163, 50.44236] },
  { id: 11, name: "Дом с химерами", xy: [30.52861, 50.445] },
];
import { parseHTML } from "linkedom";
import { loadEnv } from "vite";
import guides from "./guides.json" with { type: "json" };
import osm from "./osm.json" with { type: "json" };
import hidden from "./hidden.json" with { type: "json" };
const records = new Map(
  [...places, ...guides, ...osm, ...hidden].map((p) => [String(p.id), p]),
);
// Reviewed cross-site identities, never resolve by a generic name alone.
const matches = {
  0: ["peyzazhnaya-aleya", "Pejzazhnaja_alleja-s3797"],
  1: ["kiev-funicular", "Kievskij_funikuler-s2961"],
  3: ["kiivskij-velotrek"],
  4: ["nacionalniy-zapovidnik-sofiya-kiyivska", "Sofijskij_sobor-s2960"],
  6: ["mariyinskiy-park"],
  7: [
    "nacionalnaa-opera-ukrainy-im-t-g-sevcenko",
    "Nacionalnyj_akademicheskij_teatr_opery_i_baleta_Ukrainy_imeni_Tarasa_SHevchenko-s3524",
  ],
  10: ["bessarabian-market"],
  11: ["dom-s-himerami", "Dom_s_himerami-s2944"],
  v222: ["zolotye-vorota", "Zolotye_vorota-s2949"],
  pw27830130: ["zolotye-vorota", "Zolotye_vorota-s2949"],
  v296: ["andreevskaa-cerkov"],
  v331: ["andreevskij-spusk", "Andreevskij_spusk-s2945"],
  v8: [null, "SHokoladnyj_domik-s9107"],
  v36: [
    "nacionalnyy-botanicheskiy-sad-im-grishko",
    "Nacionalnyj_botanicheskij_sad_im_N_N_Grishko_NAN_Ukrainy-s2213",
  ],
};
const wander = {
  0: "peizazhna-aleia",
  1: "kyivskyi-funikuler",
  2: "kyivskyi-akademichnyi-teatr-lialok",
  4: "sofiiskyi-sobor",
  6: "mariinskyi-park",
  7: "natsionalnyi-akademichnyi-teatr-opery-ta-baletu-ukrainy-im-t-h-shevchenka",
  10: "bessarabskyi-rynok",
  k5: "zelenyi-teatr-kiev",
  v36: "natsionalnyi-botanichnyi-sad-imeni-m-m-hryshka-nan-ukrainy",
  v54: "park-imeni-tarasa-shevchenka-kiev",
  v9: "sofiiska-ploshcha",
  v141: "kyivskyi-zoopark",
  v219: "mykhailivskyi-zolotoverkhyi-monastyr",
  v222: "zoloti-vorota",
  pw27830130: "zoloti-vorota",
  v231: "park-feofaniia",
  v260: "kyivskyi-planetarii",
  v296: "andriivska-tserkva",
  v299: "mariinskyi-palats",
  v304: "trukhaniv-ostriv",
  v314: "park-natalka",
  v319: "park-vichnoi-slavy",
  v331: "andriivskyi-uzviz",
  v357: "mykhailivska-ploshcha",
};
const root = "https://kyivmaps.com/ua/places/";
const cache = new Map();
const clean = (s) =>
  String(s || "")
    .trim()
    .replace(/\s+/g, " ");
const text = (el, s) => clean(el.querySelector(s)?.textContent);
const key = (s) =>
  clean(s)
    .toLowerCase()
    .replace(/[^a-zа-яіїєґё0-9]/g, "");
const distance = (a, b) =>
  Math.hypot((a[0] - b[0]) * 70900, (a[1] - b[1]) * 111000);
function cached(url, parse, ttl = 6 * 3600000) {
  const old = cache.get(url);
  if (old?.until > Date.now()) return old.value;
  const entry = { until: Date.now() + ttl };
  entry.value = (async () => {
    const r = await fetch(url, {
      redirect: "error",
      signal: AbortSignal.timeout(5500),
      headers: { "User-Agent": "ruvy/1.0 (Kyiv venue reviews)" },
    });
    if (!r.ok) throw Error();
    const html = await r.text();
    if (html.length > 3000000) throw Error();
    return parse(html);
  })().catch(() => {
    entry.until = Date.now() + 120000;
    return null;
  });
  if (cache.size > 450) cache.delete(cache.keys().next().value);
  cache.set(url, entry);
  return entry.value;
}
export function parseReviews(html, url) {
  const d = parseHTML(html).document;
  if (url.startsWith("https://wanderpoi.com.ua/")) {
    const reviews = [];
    for (const el of d.querySelectorAll("article.js-review-item")) {
      const header = el.querySelector(".comment-header");
      if (!header) continue;
      const id = el
        .querySelector("[data-review-id]")
        ?.getAttribute("data-review-id");
      const body = text(el, ".js-review-body");
      const snippet = body.split(/\s+/).slice(0, 22).join(" ");
      const rating = Number(text(header, ".rating-points").split("/")[0]);
      if (!id || !(rating > 0 && rating <= 5)) continue;
      reviews.push({
        id: "wander-" + id,
        name: text(header, "h3"),
        source: "WanderPoi",
        rating,
        at:
          Date.parse(header.querySelector("time")?.getAttribute("datetime")) ||
          0,
        text: snippet + (snippet.length < body.length ? "…" : ""),
        url: url + "#review_body_review_" + id,
        helpful: Number(text(el, ".js-helpful-btn span:last-child")) || 0,
      });
    }
    return reviews.length
      ? {
          source: "WanderPoi",
          url,
          count: reviews.length,
          rating:
            reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length,
          reviews,
        }
      : null;
  }
  if (url.startsWith(root)) {
    const point = d.querySelector("[data-lat][data-lng]");
    const count = Number(text(d, ".stat-review")),
      rating = Number(text(d, ".stat-rating"));
    if (!(count > 0 && rating > 0 && rating <= 5)) return null;
    return {
      source: "Kyivmaps",
      url: url + "#reviews",
      count,
      rating,
      xy: point && [
        +point.getAttribute("data-lng"),
        +point.getAttribute("data-lat"),
      ],
      title: text(d, "h1"),
      reviews: [],
    };
  }
  const reviews = [];
  for (const el of d.querySelectorAll("article.review")) {
    const path = el.querySelector(".review_title a")?.getAttribute("href");
    if (!path?.startsWith(new URL(url).pathname)) continue;
    const at = el
      .querySelector(".review-time [title]")
      ?.title?.match(/(\d\d)\.(\d\d)\.(\d{4})/);
    const value = Number(text(el, ".rating").match(/[\d.]+/)?.[0]);
    const title = text(el, ".review_title");
    const passage = text(el, ".review-body").replace(/→$/, "").trim();
    const snippet = passage.split(/\s+/).slice(0, 18).join(" ");
    if (!title) continue;
    reviews.push({
      id: path,
      source: "TurPravda",
      name: text(el, '[itemprop="author"] [itemprop="name"]') || "TurPravda",
      at: at ? Date.UTC(+at[3], +at[2] - 1, +at[1]) : 0,
      rating: value > 0 && value <= 10 ? value / 2 : null,
      text: title,
      excerpt:
        snippet && snippet !== title
          ? snippet + (snippet.length < passage.length ? "…" : "")
          : "",
      url: new URL(path, url).href,
    });
  }
  const rating =
    Number(
      text(d, '[itemprop="ratingValue"]')
        .replace(",", ".")
        .match(/[\d.]+/)?.[0],
    ) / 2;
  return reviews.length
    ? {
        source: "TurPravda",
        url,
        reviews,
        rating: rating || null,
        count: Number(text(d, '[itemprop="reviewCount"]')) || reviews.length,
      }
    : null;
}
async function findKyiv(p, slug) {
  if (!slug && p?.source?.startsWith(root)) slug = p.source.slice(root.length);
  if (slug) return cached(root + slug, (s) => parseReviews(s, root + slug));
  if (!p?.xy) return null;
  const index = await cached(
    "https://kyivmaps.com/sitemap.xml",
    (s) =>
      new Set(
        [
          ...s.matchAll(
            /<loc>https:\/\/kyivmaps\.com\/places\/([\w-]+)<\/loc>/g,
          ),
        ].map((m) => m[1]),
      ),
    86400000,
  );
  if (!index) return null;
  const letters = Object.fromEntries(
    [..."абвгґдеєжзиіїйклмнопрстуфхцчшщъыьэюяё"].map((c, i) => [
      c,
      "a b v g g d e e z z i i i j k l m n o p r s t u f h c c s s - y - e u a e".split(
        " ",
      )[i],
    ]),
  );
  for (const title of new Set([p.uk, p.name].filter(Boolean))) {
    const candidate = [...title.toLowerCase()]
      .map((c) => letters[c] ?? c)
      .join("")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    if (!index.has(candidate)) continue;
    const url = root + candidate;
    const result = await cached(url, (s) => parseReviews(s, url));
    if (
      result?.xy &&
      distance(result.xy, p.xy) < 110 &&
      key(result.title) === key(title)
    )
      return result;
  }
  return null;
}
const apiKey = loadEnv(
  "production",
  process.cwd(),
  "GOOGLE_PLACES_",
).GOOGLE_PLACES_API_KEY;
async function google(p, lang) {
  if (!apiKey || !p?.xy) return null;
  const [longitude, latitude] = p.xy;
  const r = await fetch("https://places.googleapis.com/v1/places:searchText", {
    method: "POST",
    signal: AbortSignal.timeout(7000),
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": apiKey,
      "X-Goog-FieldMask":
        "places.displayName,places.location,places.reviews,places.rating,places.userRatingCount,places.googleMapsUri",
    },
    body: JSON.stringify({
      textQuery: (p.uk || p.name) + ", Київ",
      languageCode: lang,
      maxResultCount: 3,
      locationBias: {
        circle: { center: { latitude, longitude }, radius: 150 },
      },
    }),
  });
  if (!r.ok) throw Error();
  const list = (await r.json()).places || [];
  const place = list.find(
    (v) =>
      v.location &&
      distance(p.xy, [v.location.longitude, v.location.latitude]) < 130 &&
      [p.uk, p.name].some((n) => n && key(n) === key(v.displayName?.text)),
  );
  if (!place?.reviews?.length) return null;
  return {
    source: "Google Maps",
    url: place.googleMapsUri,
    count: place.userRatingCount,
    rating: place.rating,
    reviews: place.reviews.map((v) => ({
      source: "Google Maps",
      id: v.name,
      at: Date.parse(v.publishTime),
      name: v.authorAttribution.displayName,
      authorUrl: v.authorAttribution.uri,
      avatar: v.authorAttribution.photoUri,
      text: v.text?.text || v.originalText?.text || "",
      rating: v.rating,
      url: v.googleMapsUri || place.googleMapsUri,
    })),
  };
}
export async function externalReviews(id, lang) {
  const p = records.get(id);
  const [km, tour] = Object.hasOwn(matches, id) ? matches[id] : [];
  const url = tour && "https://www.turpravda.ua/places/ua/kiev/" + tour + "/";
  const page = Object.hasOwn(wander, id)
    ? "https://wanderpoi.com.ua/uk/pois/" + wander[id] + "/reviews"
    : null;
  const data = await Promise.allSettled([
    page && cached(page, (s) => parseReviews(s, page)),
    findKyiv(p, km),
    url && cached(url, (s) => parseReviews(s, url)),
    google(p, lang),
  ]);
  return data.flatMap((r) => (r.value ? [r.value] : []));
}
