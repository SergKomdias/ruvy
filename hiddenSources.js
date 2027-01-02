import { parseHTML } from "linkedom";
import osm from "./osm.json" with { type: "json" };
import guides from "./guides.json" with { type: "json" };
const archive = "https://sovietmosaicsinukraine.org/ua/";
const project = "https://shukai.com.ua";
const maps = "https://kyivmaps.com/ua/places/";
// Only the street-facing details reviewed in the archive. No interiors or industrial sites.
const works = {
  73: [
    "Рух",
    "бульвар Академіка Вернадського, 32",
    "Рельєф 1969 року на фасаді спорткомплексу «Наука». Порівняйте блиск смальти та матове каміння.",
    "Рельеф 1969 года на фасаде спорткомплекса «Наука». Сравните блеск смальты и матовый камень.",
    "On the Nauka sports centre, compare the glass and stone textures of this 1969 relief.",
  ],
  74: [
    "Панно на бульварі Лесі Українки",
    "бульвар Лесі Українки, 24",
    "На фасаді є ціла серія панно Анатолія Гайдамаки та Лариси Міщенко.",
    "На фасаде целая серия панно Анатолия Гайдамаки и Ларисы Мищенко.",
    "Look for the series of facade panels by Anatolii Haidamaka and Larysa Mishchenko.",
  ],
  76: [
    "Лісоповал",
    "бульвар Лесі Українки, 28",
    "Частину композиції роками приховував дашок. У 2021 році його зняли.",
    "Часть композиции годами скрывал козырёк. В 2021 году его сняли.",
    "A canopy hid part of this logging scene until 2021.",
  ],
  77: [
    "Симфонія праці",
    "Берестейський проспект, 21",
    "Робота Ламаха й Коткова на житловому будинку. На сусідньому будинку №23 шукайте іншу композицію.",
    "Работа Ламаха и Коткова на жилом доме. На соседнем доме №23 ищите другую композицию.",
    "Look for the work by Lamakh and Kotkov and compare it with the panel next door at number 23.",
  ],
  78: [
    "На захист миру",
    "Берестейський проспект, 23",
    "Мозаїка Прядки та Литовченка. Відійдіть від фасаду, щоб побачити композицію цілком.",
    "Мозаика Прядки и Литовченко. Отойдите от фасада, чтобы увидеть композицию целиком.",
    "Step back to see the full composition by Priadka and Lytovchenko.",
  ],
  110: [
    "Україна молода",
    "Дарницький бульвар, 23",
    "На бульварі шукайте ранню роботу Федора Тетянича 1967 року.",
    "На бульваре ищите раннюю работу Фёдора Тетянича 1967 года.",
    "Look for an early work by Fedir Tetianych from 1967 on this boulevard.",
  ],
  111: [
    "Мозаїка кінотеатру «Десна»",
    "вулиця Івана Миколайчука, 3",
    "Панно на фасаді театру «Берегиня» нагадує про колишній кінотеатр.",
    "Панно на фасаде театра «Берегиня» напоминает о бывшем кинотеатре.",
    "Look for a trace of the former Desna cinema on the Berehynia theatre facade.",
  ],
  201: [
    "Рельєф Будинку артистів цирку",
    "вулиця Дмитрівська, 27",
    "Керамічний рельєф Володимира Федька 1970-х. Погляньте збоку, щоб помітити глибину деталей.",
    "Керамический рельеф Владимира Федько 1970-х. Посмотрите сбоку, чтобы заметить глубину деталей.",
    "View this 1970s ceramic work by Volodymyr Fedko from an angle to see its depth.",
  ],
  203: [
    "Охорона природи",
    "вулиця Андрія Малишка, 25/1",
    "Панно біля бібліотеки завширшки 13 метрів. З відстані добре видно його масштаб.",
    "Панно у библиотеки шириной 13 метров. Издалека хорошо виден его масштаб.",
    "Step back to take in the full thirteen-metre panel by the library.",
  ],
  343: [
    "Кий, Щек, Хорив і Либідь",
    "вулиця Миропільська, 1",
    "Знайдіть чотирьох засновників міста на фасаді колишнього кінотеатру «Ровесник».",
    "Найдите четверых основателей города на фасаде бывшего кинотеатра «Ровесник».",
    "Spot the four founders of Kyiv on the facade of the former Rovesnyk cinema.",
  ],
  348: [
    "Парні панно бібліотеки",
    "вулиця Гетьмана Павла Скоропадського, 46",
    "Знайдіть обидва геральдичні панно на фасаді молодіжної бібліотеки.",
    "Найдите оба геральдических панно на фасаде молодёжной библиотеки.",
    "Find both heraldic panels on the youth library facade.",
  ],
  435: [
    "Казка",
    "вулиця Велика Васильківська, 112",
    "Дивіться на нижню частину стіни. У панно 1970-х поєднані скло, кераміка та смальта.",
    "Смотрите на нижнюю часть стены. В панно 1970-х сочетаются стекло, керамика и смальта.",
    "Look low on the wall for a 1970s mix of coloured glass, ceramic tile and smalt.",
  ],
  518: [
    "Народний танок",
    "бульвар Вацлава Гавела, 54/26",
    "Танцівників шукайте на торці будинку. Поруч є ще одне панно на будинку №50.",
    "Танцоров ищите на торце дома. Рядом есть ещё одно панно на доме №50.",
    "Look for dancers on the end wall. Another panel is nearby at number 50.",
  ],
  574: [
    "Кераміка у провулку Шевченка",
    "провулок Тараса Шевченка, 11",
    "У вузькому провулку знайдіть панно з керамічної плитки. Авторство досі не встановлене.",
    "В узком переулке найдите панно из керамической плитки. Авторство до сих пор не установлено.",
    "Find the ceramic tile panel in the narrow lane. Its artist remains unknown.",
  ],
  750: [
    "Гончарство",
    "бульвар Вацлава Гавела, 50",
    "Шукайте гончарів на торці будинку. Частину рельєфу 1967 року закриває декор.",
    "Ищите гончаров на торце дома. Часть рельефа 1967 года закрывает декор.",
    "Find the potters on the end wall. Part of this 1967 relief is obscured by later decoration.",
  ],
  752: [
    "Сталевар",
    "вулиця Івана Миколайчука, 15А",
    "Керамічні рельєфи Ірини Перової кінця 1960-х. Зверніть увагу на об’єм фігур.",
    "Керамические рельефы Ирины Перовой конца 1960-х. Обратите внимание на объём фигур.",
    "Look at the depth of the figures in these late 1960s ceramics by Iryna Perova.",
  ],
};
const details = {
  "budinok-obmanka": [
    "Трьохсвятительська, 11",
    "З вулиці видно три поверхи, а з боку двору їх п’ять. Залишайтеся на тротуарі.",
    "С улицы видно три этажа, а со двора их пять. Оставайтесь на тротуаре.",
    "Three floors face the street, five face the courtyard. View from the pavement.",
  ],
  "budinok-rebizova": [
    "вулиця Олександра Кониського, 17",
    "На фасаді будинку Мартіна Клуга знайдіть місце, де змінюється візерунок цегли.",
    "На фасаде дома Мартина Клуга найдите место, где меняется узор кирпичной кладки.",
    "On Martin Klug’s facade, spot the change in the brickwork pattern.",
  ],
  "pamatnik-ziv-buv-pes": [
    "вулиця Стрітенська, 15/3",
    "Шукайте Пса й Вовка під святковим столом у маленькій скульптурній сцені.",
    "Ищите Пса и Волка под праздничным столом в маленькой скульптурной сцене.",
    "Find the dog and wolf under the banquet table in this small sculpture.",
  ],
};
const valid = ([x, y]) => x > 30.32 && x < 30.69 && y > 50.36 && y < 50.55;
function entry(id, xy, name, group, source, address, [uk, ru, en], photo) {
  return {
    id,
    xy,
    name,
    hiddenGroup: group,
    source,
    address,
    notes: { uk, ru, en },
    photo,
    category: 7,
    type: "artwork",
    time: 10,
  };
}
export function mosaics(data) {
  return data.mosaics.flatMap(({ id, lat, lng }) => {
    if (
      !Number.isInteger(id) ||
      !Object.hasOwn(works, id) ||
      !valid([lng, lat]) ||
      ![lng, lat].every(Number.isFinite)
    )
      return [];
    const [name, address, ...notes] = works[id];
    return [
      entry(
        "mosaic-" + id,
        [lng, lat],
        name,
        "mosaic",
        archive + "mosaic/" + id,
        address,
        notes,
      ),
    ];
  });
}
export function mapEntry(slug, html, record = details[slug]) {
  const doc = parseHTML(html).document,
    pin = doc.querySelector("[data-lat][data-lng]"),
    xy = [+pin?.getAttribute("data-lng"), +pin?.getAttribute("data-lat")],
    name = doc.querySelector("h1")?.textContent.trim();
  if (!valid(xy) || !name || name.length > 90 || !record) return;
  const [address, ...notes] = record,
    img = doc.querySelector('meta[property="og:image"]')?.content;
  return entry(
    "detail-" + slug,
    xy,
    name,
    "detail",
    maps + slug,
    address,
    notes,
    img?.startsWith("https://f.kyivmaps.com/location/") ? img : undefined,
  );
}
const aliases = {
  serge_lifar: "serge-lifars-golden-shoe",
  kyiv_pectoral: "kyiv-scythian-pectoral",
  pn13524085158: "people-of-support",
  pn13891686850: "marshak",
};
export function miniatures(html) {
  const photos = new Map();
  for (const a of parseHTML(html).document.querySelectorAll(
    "a.w-picture-wrapper[href]",
  )) {
    const src = a.querySelector("img")?.getAttribute("data-fallback-url");
    if (
      /^\/[a-z0-9_-]+$/.test(a.href) &&
      src?.startsWith("//res2.weblium.site/res/")
    )
      photos.set(a.href.slice(1), "https:" + src);
  }
  return osm.flatMap((p) => {
    if (
      !p.site?.startsWith(project + "/") ||
      p.type !== "artwork" ||
      !valid(p.xy)
    )
      return [];
    const key = p.site.slice(project.length + 1),
      slug = aliases[p.id] || aliases[key] || key.replaceAll("_", "-");
    if (
      !photos.has(slug) ||
      ["golden-gates", "dancers", "chicken-kyiv"].includes(slug)
    )
      return [];
    return [
      entry(
        p.id,
        p.xy,
        p.name,
        "mini",
        project + "/" + slug,
        p.address,
        [
          "Знайдіть бронзову мініатюру «Шукай!» за фотографією. Подивіться на стіни на рівні очей та нижче.",
          "Найдите бронзовую миниатюру «Шукай!» по фотографии. Осмотрите стены на уровне глаз и ниже.",
          "Use the photo to find this tiny Shukai bronze. Look at eye level and below.",
        ],
        photos.get(slug),
      ),
    ];
  });
}

const known = new Set(guides.map((p) => p.source));
export function yards(xml) {
  return [
    ...new Set(
      Array.from(
        xml.matchAll(
          /<loc>https:\/\/kyivmaps\.com\/(?:ua\/)?places\/((?:dvorik|dvoryk|podvira)-[a-z0-9-]{3,58})<\/loc>/g,
        ),
        (m) => m[1],
      ),
    ),
  ]
    .filter((slug) => !known.has(maps + slug) && slug !== "dvorik-s-voronami")
    .slice(0, 6);
}
export function yardEntry(slug, html) {
  const doc = parseHTML(html).document;
  const about = doc.querySelector(".short-desc")?.textContent || "";
  const address = doc.querySelector(".addr span")?.textContent.trim();
  if (
    !address ||
    !/(?:арка|арку|ліпнин|мозаї|скульптур|флігел|розпис|мурал|рельєф)/i.test(
      about,
    ) ||
    /ресторан|кафе|готель|бар |зачинен|закрит|приватн|зруйнов|знесен|не зберег|заборонен|популярн|туристичн|перепуст/i.test(
      about,
    )
  )
    return;
  const p = mapEntry(slug, html, [
    address,
    "Погляньте на оздоблення двору з вулиці. Поважайте приватність мешканців.",
    "Рассмотрите отделку двора с улицы. Уважайте частную жизнь жильцов.",
    "Look at the courtyard details from the street. Respect the privacy of residents.",
  ]);
  if (p && /дворик|подвір/i.test(p.name) && p.photo)
    return { ...p, hiddenGroup: "yard" };
}
async function get(url) {
  const response = await fetch(url, {
    signal: AbortSignal.timeout(12000),
    redirect: "error",
  });
  if (!response.ok) throw Error(String(response.status));
  return response.text();
}
export async function discoverHidden(previous, read = get) {
  const next = new Map(previous.map((p) => [p.id, p]));
  const wait = () => new Promise((r) => setTimeout(r, 1000));
  const jobs = [
    async () => {
      const data = mosaics(JSON.parse(await read(archive + "mosaic/map/json")));
      if (!data.length) throw Error("archive");
      for (const p of data) {
        const old = next.get(p.id);
        if (old?.photo) {
          next.set(p.id, { ...p, photo: old.photo, credit: old.credit });
          continue;
        }
        try {
          const doc = parseHTML(await read(p.source)).document;
          const image = doc.querySelector("img.img0")?.getAttribute("src");
          if (
            image?.startsWith(
              "https://sovietmosaicsinukraine.org/media/mosaics/",
            )
          )
            p.photo = image;
          const credit = [...doc.querySelectorAll("p")]
            .find((v) => v.textContent.trim().startsWith("Фото"))
            ?.textContent.trim();
          p.credit =
            credit
              ?.split(/Фото 6|\n/)[0]
              .trim()
              .slice(0, 110) || "IZOLYATSIA";
        } catch {}
        next.set(p.id, p);
        await wait();
      }
    },
    async () => {
      const data = miniatures(await read(project + "/miniskulpturi"));
      if (!data.length) throw Error("shukai");
      for (const p of data) next.set(p.id, p);
    },
    async () => {
      const candidates = yards(await read("https://kyivmaps.com/sitemap.xml"));
      for (const slug of [...Object.keys(details), ...candidates]) {
        await wait();
        try {
          const html = await read(maps + slug);
          const p = Object.hasOwn(details, slug)
            ? mapEntry(slug, html)
            : yardEntry(slug, html);
          if (p) {
            const nearby = [...guides, ...next.values()].some(
              (other) =>
                other.id !== p.id &&
                Math.hypot(
                  (p.xy[0] - other.xy[0]) * 71000,
                  (p.xy[1] - other.xy[1]) * 111000,
                ) < 18 &&
                (other.hiddenGroup === "yard" ||
                  String(other.id).startsWith("k")),
            );
            if (!nearby) next.set(p.id, p);
          } else if (html.includes("data-lat=") && candidates.includes(slug))
            next.delete("detail-" + slug);
        } catch {}
      }
    },
  ];
  const results = await Promise.allSettled(jobs.map((job) => job()));
  if (results.every((r) => r.status === "rejected"))
    throw Error("No sources available");
  return [...next.values()];
}
