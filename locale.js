import labels from "./translations.json" with { type: "json" };
export function resolveLanguage(languages) {
  return (
    languages
      .map((tag) => tag.toLowerCase().split(/[-_]/)[0])
      .find((l) => ["ru", "uk", "en"].includes(l)) || "en"
  );
}
export const languages = {
  auto: "Авто",
  ru: "Русский",
  uk: "Українська",
  en: "English",
};
export function systemLanguage() {
  const browser = globalThis.navigator;
  return resolveLanguage(
    [
      ...(browser?.languages || []),
      browser?.language,
      Intl.DateTimeFormat().resolvedOptions().locale,
    ].filter(Boolean),
  );
}
const valid = (key) => (Object.hasOwn(languages, key) ? key : "auto");
export let preference = valid(
  globalThis.localStorage?.getItem("ruvi-language"),
);
export let language = preference === "auto" ? systemLanguage() : preference;
const listeners = new Set();
export function subscribeLanguage(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
export function localeSnapshot() {
  return preference + "-" + language;
}
export function selectLanguage(key) {
  preference = valid(key);
  localStorage.setItem("ruvi-language", preference);
  applyLanguage();
}
function applyLanguage() {
  language = preference === "auto" ? systemLanguage() : preference;
  document.documentElement.lang = language;
  document.title = "ruvy. " + tr("Куда пойти в Киеве?");
  for (const listener of listeners) listener();
}
export function tr(value) {
  if (language === "ru" || typeof value !== "string") return value;
  const column = language === "uk" ? 0 : 1;
  const clean = value.trim();
  if (Object.hasOwn(labels, clean))
    return value.replace(clean, labels[clean][column]);
  return value.replace(
    /[А-Яа-яЁё]+(?: [А-Яа-яЁё]+)*/g,
    (word) => labels[word]?.[column] ?? word,
  );
}
if (typeof window !== "undefined") {
  applyLanguage();
  window.addEventListener("languagechange", () => {
    if (preference === "auto") applyLanguage();
  });
  window.addEventListener("storage", (e) => {
    if (e.key === "ruvi-language" || e.key === null) {
      preference = valid(e.newValue);
      applyLanguage();
    }
  });
}
