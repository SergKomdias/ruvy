import { treeLabels } from "./preferences.js";
import { writeFileSync } from "node:fs";
const names = [
  "Еда",
  "Природа",
  "Культура",
  "Спорт",
  "Развлечения",
  "Кофейни",
  "Фото",
  "Архитектура",
  "Прогулки",
];
const body = names
  .map((name, i) =>
    [
      String(i + 1) + ". " + name,
      ...treeLabels[i + 1].map((x) => "   - " + x),
    ].join("\r\n"),
  )
  .join("\r\n\r\n");
writeFileSync(
  "public/ruvi-activities.txt",
  "\uFEFFruvi. Дерево развлечений\r\n\r\n" + body + "\r\n",
);
