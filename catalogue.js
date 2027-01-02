import { tr, language } from "./locale";
import descriptions from "./descriptions.json";
import { classify, discoveryTopics } from "./preferences";
import { cats, places, distance } from "./places";
import hidden from "./hidden.json";
import guides from "./guides.json";
import osm from "./osm.json";
import shapes from "./buildings.json";
import previews from "./previews.json";
import {
  FilmSlate,
  MaskHappy,
  Books,
  MusicNotes,
  FlowerTulip,
  IceCream,
  Bicycle,
  CastleTurret,
  PaintBrush,
  Student,
  Tree,
  PersonSimpleSwim,
  BowlFood,
  GameController,
} from "@phosphor-icons/react";
export const interests = [
  ...cats,
  ["Кино", FilmSlate, "#ed5b34"],
  ["Театры", MaskHappy, "#8042eb"],
  ["Книги", Books, "#079175"],
  ["Музыка", MusicNotes, "#dd3980"],
  ["Сады", FlowerTulip, "#269c4d"],
  ["Десерты", IceCream, "#e45e8d"],
  ["Велопрогулки", Bicycle, "#1087bf"],
  ["История", CastleTurret, "#af7332"],
  ["Галереи", PaintBrush, "#9646dd"],
  ["Наука", Student, "#0083c8"],
  ["Парки", Tree, "#22944b"],
  ["Плавание", PersonSimpleSwim, "#1b8ed1"],
  ["Кухни мира", BowlFood, "#f07920"],
  null, // Retired id 23. Games keep id 24.
  ["Игры", GameController, "#4861df"],
];
const types = {
  museum: [3, "Музей"],
  theatre: [3, "Театр"],
  cinema: [5, "Кинотеатр"],
  gallery: [3, "Галерея"],
  arts_centre: [3, "Центр искусств"],
  cafe: [6, "Кофейня"],
  restaurant: [1, "Ресторан"],
  food_court: [1, "Фуд-корт"],
  ice_cream: [1, "Мороженое"],
  fast_food: [1, "Быстрый перекус"],
  bakery: [1, "Пекарня"],
  confectionery: [1, "Кондитерская"],
  zoo: [5, "Зоопарк"],
  library: [3, "Библиотека"],
  books: [3, "Книжный магазин"],
  garden: [2, "Сад"],
  park: [2, "Парк"],
  sports_centre: [4, "Спортивный центр"],
  fitness_centre: [4, "Фитнес"],
  viewpoint: [7, "Смотровая площадка"],
  artwork: [7, "Арт-объект"],
  monument: [8, "Памятник"],
  castle: [8, "Замок"],
  manor: [8, "Усадьба"],
  ruins: [8, "Исторические руины"],
  playground: [5, "Детская площадка"],
  aquarium: [5, "Аквариум"],
  attraction: [9, "Достопримечательность"],
  escape_game: [5, "Квест"],
  bowling_alley: [5, "Боулинг"],
  ice_rink: [4, "Каток"],
  water_park: [5, "Аквапарк"],
  theme_park: [5, "Парк развлечений"],
  amusement_arcade: [5, "Игровой зал"],
  trampoline_park: [5, "Батутный центр"],
};
const hints = [
  "",
  "Загляните на обед или ужин. Если идёте компанией, заранее узнайте, есть ли свободный стол.",
  "Пройдитесь по аллеям в светлое время дня. Здесь можно сделать паузу между прогулками по городу.",
  "Выберите одну выставку или событие и уточните время последнего входа.",
  "Выделите время на тренировку и переодевание. Перед визитом проверьте условия разового посещения.",
  "Для посещения компанией полезно заранее узнать время ближайшего сеанса и возрастные ограничения.",
  "Подойдёт для короткой остановки за кофе. Спросите о сезонных напитках и вариантах заваривания.",
  "Остановитесь для фотографий и поищите необычные ракурсы со стороны улицы.",
  "Рассмотрите детали фасада и окрестности с общедоступной части улицы.",
  "Устройте короткую прогулку по окрестностям этой точки. Не заходите на частную территорию без разрешения.",
];
const patterns = [
  /кино|кіно|cinema|multiplex/,
  /театр|опера|вистав/,
  /книж|бібліот|библиот|книг/,
  /музик|музык|концерт|опера|джаз/,
  /сад|ботан/,
  /шоколад|десерт|морожен|кондитер|milk bar|honey|namelaka|пекар/,
  /вело/,
  /істор|истор|замок|памятник|собор|церк|форт|манор|палац|усадьб/,
  /галер|мистецт|искусств|art centre|m17|арт-/,
  /наук|математ|планетар|експеримент/,
  /парк|сквер/,
  /бассейн|басейн|плаван|аквапарк/,
  /кухн|ресторан|пицц|піца|кафе|суши/,
  null, // Retired id 23.
  /игров|игр|квест|боулинг|ігор/,
];
const dishes = {
  italian: "итальянская",
  pizza: "пицца",
  sushi: "суши",
  japanese: "японская",
  ukrainian: "украинская",
  chinese: "китайская",
  georgian: "грузинская",
  coffee_shop: "кофе",
  burger: "бургеры",
  asian: "азиатская",
  regional: "местная",
  indian: "индийская",
  kebab: "кебаб",
  vietnamese: "вьетнамская",
  american: "американская",
  french: "французская",
  mexican: "мексиканская",
  vegan: "веганская",
  vegetarian: "вегетарианская",
  thai: "тайская",
};
const guideIds = new Set(guides.map((p) => p.id));
export function hydrate(v) {
  if (["k0", "k1", "k2", "k3"].includes(v.id))
    v = { ...v, hiddenGroup: "yard" };
  const topics = discoveryTopics(v);
  if (topics) v = { ...v, ...topics };
  const c = v.category || types[v.type]?.[0] || v.categories?.[0] || 9;
  const guide = !!v.hiddenGroup || guideIds.has(v.id),
    own = typeof v.id === "number";
  const kind =
    {
      mini: "Миниатюры",
      mosaic: "Мозаики",
      detail: "Детали города",
      yard: "Дворики",
    }[v.hiddenGroup] ||
    v.kind ||
    types[v.type]?.[1] ||
    cats[c][0];
  const outdoor = [2, 7, 8, 9].includes(c) || v.type === "playground";
  const free =
    outdoor && !["v105", "v222", "v296", "v36", "v231", "v251"].includes(v.id);
  const cost =
    v.cost ??
    v.published ??
    (free ? 0 : [0, 380, 100, 200, 300, 300, 130, 0, 150, 0][c]);
  const time =
    v.time ||
    (v.id === "k5" ? 15 : 0) ||
    (/театр|кіно|кино/i.test(v.name + kind)
      ? 110
      : [0, 50, 55, 60, 70, 60, 25, 15, 20, 30][c]);
  const tags = v.tags
    ? [...v.tags]
    : [
        outdoor ? "улица" : "внутри",
        "друзья",
        ...([1, 6].includes(c) ? ["еда", "пара"] : []),
        ...([2, 7, 9].includes(c) ? ["виды", "пара"] : []),
        ...(c === 4 ? ["активно"] : []),
        ...(c === 3 ? ["искусство"] : []),
        ...(c === 8 ? ["история"] : []),
        ...(c === 2 ? ["тихо", "питомцы"] : []),
        ...([2].includes(c) ||
        /детск|дитяч|зоопарк|аквариум|квест|наук|планетар|динопарк/i.test(
          kind + v.name,
        )
          ? ["дети"]
          : []),
      ];
  const categories = (
    v.categories || [
      c,
      ...(c === 6 ? [1] : []),
      ...(outdoor ? [9] : []),
      ...(v.id.startsWith("k") ? [7, 8] : []),
    ]
  ).filter(
    (i) =>
      i !== 9 ||
      !(
        c === 6 ||
        v.type === "cafe" ||
        v.type === "coffee_shop" ||
        v.categories?.includes(6)
      ),
  );
  const text = [
    v.name,
    kind,
    v.info,
    v.description,
    v.type,
    v.cuisine,
    v.uk,
    v.id === "k5" ? "заброшенный" : v.id.startsWith?.("k") ? "дворик" : "",
  ]
    .join(" ")
    .toLowerCase();
  const interests =
    topics?.interests ??
    patterns.flatMap((r, i) => (r?.test(text) ? [i + 10] : []));
  if (topics?.categories.includes(3)) tags.push("искусство");
  if (topics?.interests.includes(17) && !tags.includes("история"))
    tags.push("история");
  if (interests.includes(11)) tags.push("шоу");
  const address =
    v.address ||
    v.xy
      .slice()
      .reverse()
      .map((a) => a.toFixed(5))
      .join(", ");
  const cuisine = (v.cuisine || "")
    .split(";")
    .map((k) => dishes[k])
    .filter(Boolean);
  let lastLanguage, localized;
  function describe() {
    if (lastLanguage === language) return localized;
    lastLanguage = language;
    localized =
      v.notes?.[language] ||
      descriptions[v.id]?.[language] ||
      v.description ||
      [
        tr(kind) +
          (v.address ? tr(" по адресу ") + address : tr(" в Киеве")) +
          ".",
        cuisine.length
          ? tr("В меню — ") + cuisine.map(tr).join(", ") + "."
          : "",
        v.terrace ? tr("Есть места на открытом воздухе.") : "",
        tr(hints[c]),
      ]
        .filter(Boolean)
        .join(" ");
    return localized;
  }
  const hours =
    v.hours?.replace(
      /Mo|Tu|We|Th|Fr|Sa|Su/g,
      (a) =>
        ({
          Mo: "Пн",
          Tu: "Вт",
          We: "Ср",
          Th: "Чт",
          Fr: "Пт",
          Sa: "Сб",
          Su: "Вс",
        })[a],
    ) ||
    (free
      ? "Осмотр с улицы в светлое время суток. Доступ может быть ограничен."
      : "График не опубликован. Проверьте расписание перед выходом.");
  const photo =
    v.photo ||
    (own
      ? "/photos/" + v.id + ".jpg"
      : previews[v.id]
        ? "/guide/" + v.id + ".webp"
        : null);
  const shape =
    v.shape || shapes[v.id]?.map((bid) => ({ properties: { bid } }));
  return {
    ...v,
    branches: classify({ ...v, kind, categories }),
    category: c,
    auto: !own,
    guide,
    shape,
    photo,
    kind,
    cost,
    time,
    address,
    get description() {
      return describe();
    },
    hours,
    icon: v.icon || cats[c][1],
    categories: [...new Set(categories)],
    tags,
    interests,
    outdoor,
    restricted:
      v.id === "v362" ||
      v.id === 11 ||
      v.id === "k5" ||
      v.id === "v6" ||
      v.type === "ruins",
    quality:
      (photo ? 4 : 0) +
      (v.hours ? 1 : 0) +
      (v.site || v.phone ? 1 : 0) +
      (guide || own ? 2 : 0),
  };
}
const curated = [...places, ...guides, ...hidden].map(hydrate);
const clean = (s) => s.toLowerCase().replace(/[^а-яёіїєa-z0-9]/g, "");
const raw = osm
  .filter(
    (p) =>
      types[p.type] &&
      !curated.some(
        (v) =>
          v.id === p.id ||
          ((!v.hiddenGroup || v.hiddenGroup === "yard") &&
            distance(p.xy, v.xy) < 0.065 &&
            (clean(p.name) === clean(v.name) ||
              clean(p.uk || "") === clean(v.name) ||
              (distance(p.xy, v.xy) < 0.022 &&
                v.category === types[p.type][0]))),
      ),
  )
  .map(hydrate);
export const catalogue = [...curated, ...raw];
export function rank(p, profile, from, saved) {
  const likes = profile.likes;
  const teen =
    profile.age === "До 13" ||
    profile.age === "До 18" ||
    (Number(profile.age) < 18 && profile.age !== "");
  return (
    p.quality +
    Math.min(
      3,
      [...p.categories, ...p.interests].filter((i) => likes.includes(i)).length,
    ) *
      4 +
    (saved.includes(p.id) ? 1.5 : 0) +
    (teen &&
    (p.interests.includes(19) ||
      p.interests.includes(24) ||
      p.categories.includes(4))
      ? 2
      : 0) -
    Math.min(16, distance(p.xy, from) * 1.25)
  );
}
export function related(p, items, profile, saved) {
  const weight = (v) =>
    rank(v, profile, p.xy, saved) +
    v.interests.filter((i) => p.interests.includes(i)).length * 4 -
    Math.min(12, distance(v.xy, p.xy) * 2) +
    (p.category === v.category ? 5 : 0) +
    (p.cost === 0 && v.cost === 0 ? 1 : 0);
  return items
    .filter(
      (v) =>
        v.id !== p.id &&
        !v.restricted &&
        distance(p.xy, v.xy) > 0.035 &&
        distance(p.xy, v.xy) < 5,
    )
    .map((v) => [v, weight(v)])
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map((x) => x[0]);
}
export const formatPrice = (v, n = 1) =>
  v.cost
    ? (v.starts ? "от " : v.published != null ? "" : "около ") +
      v.cost * n +
      " грн"
    : v.published === 0 || !v.auto
      ? "Бесплатно"
      : "Осмотр с улицы";
export function picture(p) {
  return p.photo || "/illustrations/" + (Number(p.category) || 9) + ".svg";
}
