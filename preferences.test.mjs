import { test } from "node:test";
import assert from "node:assert/strict";
import { classify, learn, record } from "./preferences.js";
const venue = (id, type = "theatre") => ({
  id,
  category: 3,
  categories: [3],
  interests: [11],
  branches: classify({ id, type, categories: [3] }),
});
const views = Array.from({ length: 5 }, (_, i) => venue(i, "museum")).reduce(
  (list, p) => record(list, p, 10, false),
  [],
);
const history = [5, 6, 7].reduce(
  (list, id) => record(list, venue(id), 2, false),
  views,
);
test("Повторное закрытие той же карточки не скрывает подтип", () => {
  const one = [5, 5, 5].reduce(
    (list, id) => record(list, venue(id), 1, false),
    views,
  );
  assert.equal(learn(one, [], [], []).hidden.size, 0);
  assert.equal(learn(history.slice(1), [], [], []).hidden.size, 0);
});
test("Скрытие учитывает разные места и сохраняет интересы и избранное", () => {
  assert.deepEqual([...learn(history, [], [], []).hidden], ["3/Театры"]);
  assert.equal(learn(history, [3], [], []).hidden.size, 0);
  assert.equal(learn(history, [11], [], [venue(5)]).hidden.size, 0);
  assert.equal(learn(history, [], [6], [venue(6)]).hidden.size, 0);
});
test("Действие в карточке возвращает подтип в рекомендации", () => {
  const list = record(history, venue(5), 1, true);
  assert.equal(learn(list, [], [], []).hidden.size, 0);
  assert.ok(learn(list, [], [], []).boost.get("3/Театры") > 0);
});
import { selectionFor, treeLabels } from "./preferences.js";
import { resolveLanguage } from "./locale.js";
import { readFileSync } from "node:fs";
test("В дереве можно выбрать несколько разделов и скрыть пересечения", () => {
  const choices = { "3/Музеи": 1, "9/Парки и сады": 1, "2/Сады": -1 };
  assert.equal(selectionFor(venue(5, "museum"), choices), 1);
  assert.equal(
    selectionFor({ categories: [9], branches: { 9: "Парки и сады" } }, choices),
    1,
  );
  assert.equal(
    selectionFor(
      { categories: [2, 9], branches: { 2: "Сады", 9: "Парки и сады" } },
      choices,
    ),
    -1,
  );
  assert.equal(selectionFor(venue(7), choices), 0);
});
test("Язык учитывает регион, приоритет списка и запасной вариант", () => {
  assert.equal(resolveLanguage(["uk-UA", "ru"]), "uk");
  assert.equal(resolveLanguage(["de-DE", "ru-KZ"]), "ru");
  assert.equal(resolveLanguage(["es"]), "en");
});
test("В текстовом файле есть все ветви и подпункты", () => {
  const text = readFileSync("public/ruvi-activities.txt", "utf8");
  assert.deepEqual(
    text
      .split(/\r?\n/)
      .filter((s) => s.startsWith("   - "))
      .map((s) => s.slice(5)),
    Object.values(treeLabels).flat(),
  );
});
import descriptions from "./descriptions.json" with { type: "json" };
import guides from "./guides.json" with { type: "json" };
import { places } from "./places.js";
test("У всех авторских карточек есть украинское и английское описания", () => {
  const all = [...places, ...guides];
  assert.equal(Object.keys(descriptions).length, all.length);
  for (const p of all) {
    const pair = descriptions[p.id];
    assert.ok(pair?.uk?.length > 30 && pair?.en?.length > 30, p.name);
    assert.notEqual(pair.uk, p.description);
    assert.doesNotMatch(pair.en, /[А-Яа-яіїє]/u);
  }
});
import labels from "./translations.json" with { type: "json" };
test("Описания найденных мест переведены для всех девяти категорий", () => {
  const source = readFileSync("catalogue.js", "utf8");
  const hints = JSON.parse(
    source
      .split("const hints = ")[1]
      .split(";")[0]
      .replace(/,\s*\]/, "]"),
  ).slice(1);
  assert.equal(hints.length, 9);
  for (const hint of hints) {
    assert.ok(labels[hint]?.[0]?.length > 20);
    assert.ok(labels[hint]?.[1]?.length > 20);
  }
});
