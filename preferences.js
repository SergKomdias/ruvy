const branches = {
  1: [
    ["Пицца и паста", /pizza|italian|піц|пиц|паст[аы]|італі/],
    ["Азиатская кухня", /sushi|asian|japan|chinese|thai|суш|азі|азиат|рамен/],
    [
      "Выпечка и десерты",
      /bakery|confectionery|ice_cream|пекар|кондитер|десерт|морозив/,
    ],
    ["Быстрый перекус", /fast_food|burger|food_court|бургер|шаурм/],
    ["Кофейни", /cafe|кофейн|кав’яр/],
    ["Рестораны", /restaurant|ресторан/],
  ],
  2: [
    ["Сады", /garden|ботан|сад/],
    ["Скверы", /сквер/],
    ["Парки", /park|парк/],
    ["У воды", /озер|дніпр|набереж|остр/],
  ],
  3: [
    ["Уличное искусство", /artwork|мурал|скульп|моза/],
    ["Театры", /театр|theatre|опер[ауи]|опера/],
    ["Галереи", /gallery|галер|arts_centre|арт-центр/],
    ["Книги", /books|library|книж|бібліот|библиот/],
    ["Музеи", /museum|музе/],
    ["Музыка", /музик|концерт|філармон|филармон/],
  ],
  4: [
    ["Плавание", /swimming|басейн|бассейн|плаван/],
    ["Фитнес", /fitness|фітнес|фитнес|gym|спортзал/],
    ["Велоспорт", /вело|bicycle/],
    ["Спортивные центры", /sports_centre|спорткомплекс/],
  ],
  5: [
    ["Кино", /cinema|кино|кіно|multiplex/],
    ["Квесты и игры", /escape_game|bowling|квест|боулинг|ігор|игр/],
    ["Детские площадки", /playground|майданчик|детская площадка/],
    ["Зоопарки и океанариумы", /zoo|aquarium|зоопарк|океанар/],
    ["Аттракционы", /парк|атракціон|аттракцион/],
  ],
  6: [
    [
      "Десерты и выпечка",
      /honey|кондитер|dessert|пекар|круасан|десерт|bakery|croissant/,
    ],
    ["С террасой", /terrace/],
    ["Кофе с собой", /kiosk|takeaway|to go|с собой|з собою/],
    ["Кофе и завтраки", /снідан|завтрак|breakfast|brunch/],
  ],
  7: [
    ["Панорамы", /viewpoint|смотров|оглядов|панорам/],
    ["Уличное искусство", /artwork|мурал|скульп|моза/],
    ["Дворики", /двор|дворик|подвір/],
    ["Архитектура", /дом|будин|архитект|замок|собор/],
  ],
  8: [
    ["Фасады", /facade|фасад/],
    ["Храмы", /церк|собор|монаст|кірх|храм/],
    ["Замки и усадьбы", /castle|manor|палац|замок|садиб|усадьб/],
    ["Руины", /ruins|руїн|руин/],
    ["Памятники", /monument|пам.ят|памятник/],
  ],
  9: [
    ["Дворики", /дворик|подвір/],
    ["Парки и сады", /park|garden|парк|сад|сквер/],
    ["Панорамы", /viewpoint|смотров|оглядов|панорам/],
    ["Искусство на улице", /artwork|мурал|скульп|моза/],
    [
      "Исторические места",
      /monument|castle|manor|памят|пам.ят|собор|церк|замок/,
    ],
    ["Достопримечательности", /attraction|достоприм/],
  ],
};
// Keep id 24 for games in existing profiles. Retire the old discovery filter.
export function migratePreferences(key, value) {
  if (key === "profile" && value.likes?.includes(23))
    return { ...value, likes: value.likes.filter((id) => id !== 23) };
  if (key === "tree-choices" && Object.hasOwn(value, "9/Скрытые места")) {
    const copy = { ...value };
    delete copy["9/Скрытые места"];
    return copy;
  }
  if (key === "location-history")
    return value.map((item) =>
      item.key === "9/Скрытые места" ? { ...item, key: "9/Дворики" } : item,
    );
  return value;
}
export function discoveryTopics(v) {
  if (!v.hiddenGroup) return null;
  if (v.hiddenGroup === "yard")
    return {
      category: 9,
      categories: [9, 7, 8],
      type: "courtyard",
      interests: [17],
    };
  if (v.hiddenGroup === "detail" && v.id.startsWith("detail-budinok-"))
    return {
      category: 8,
      categories: [8, 7, 9],
      type: "facade",
      interests: [17],
    };
  const mosaic = v.hiddenGroup === "mosaic";
  return {
    category: 7,
    categories: mosaic ? [7, 3, 9, 8] : [7, 3, 9],
    type: "artwork",
    interests: mosaic || v.hiddenGroup === "mini" ? [17] : [],
  };
}
export function classify(p) {
  const label = [
    p.type,
    p.name,
    p.uk,
    p.kind,
    p.cuisine,
    p.terrace ? "terrace" : "",
    String(p.id).startsWith("k") ? "дворик" : "",
  ]
    .join(" ")
    .toLowerCase();
  return Object.fromEntries(
    p.categories.map((c) => [
      c,
      c === 8 &&
      (p.type === "facade" ||
        p.hiddenGroup === "mosaic" ||
        p.hiddenGroup === "yard")
        ? "Фасады"
        : c === 9 && p.type === "facade"
          ? "Исторические места"
          : c === 7 && p.type === "facade"
            ? "Архитектура"
            : branches[c]?.find(([, r]) => r.test(label))?.[0] ||
              "Другие места",
    ]),
  );
}
export const topic = (p) => p.category + "/" + p.branches[p.category];
export function record(history, p, seconds, action) {
  if (!action && seconds < 0.35) return history;
  const positive = action || seconds >= 9;
  if (!positive && seconds > 3) return history;
  const old = history.find((x) => x.id === p.id);
  if (old?.positive && !positive) return history;
  return [
    ...history.filter((x) => x.id !== p.id),
    { id: p.id, cat: p.category, key: topic(p), positive: Boolean(positive) },
  ].slice(-80);
}
export function learn(history, likes, saved, items) {
  const preferred = new Set(),
    counts = new Map(),
    boost = new Map(),
    hidden = new Set();
  for (const x of history) {
    if (x.positive) {
      preferred.add(x.key);
      boost.set(x.key, Math.min(6, (boost.get(x.key) || 0) + 1.5));
    } else counts.set(x.key, (counts.get(x.key) || 0) + 1);
  }
  if (history.filter((x) => x.positive).length >= 5) {
    for (const p of items)
      if (saved.includes(p.id) || p.interests.some((i) => likes.includes(i)))
        preferred.add(topic(p));
    for (const [key, n] of counts)
      if (
        n >= 3 &&
        !preferred.has(key) &&
        !key.endsWith("/Другие места") &&
        !likes.includes(Number(key.split("/")[0]))
      )
        hidden.add(key);
  }
  return { hidden, boost };
}
export const treeLabels = Object.fromEntries(
  Object.entries(branches).map(([id, rows]) => [
    id,
    [...rows.map(([label]) => label), "Другие места"],
  ]),
);
export function selectionFor(place, choices) {
  let interest = false;
  for (const i of place.categories) {
    const vote = choices[i + "/" + place.branches[i]];
    if (vote === -1) return -1;
    if (vote === 1) interest = true;
  }
  return interest ? 1 : 0;
}
