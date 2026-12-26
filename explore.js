import { distance } from "./places.js";
export function kyiv(now = new Date()) {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Kyiv",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  })
    .format(now)
    .replace(",", "");
}
export function isOpen(hours, arrival, stay = 0, now = new Date()) {
  if (!hours) return null;
  if (/^(24\/7|Цілодобово|Круглосуточно)$/i.test(hours.trim())) return true;
  const stamp = kyiv(new Date(+now + arrival * 60000));
  const day = (new Date(stamp.slice(0, 10) + "T00:00:00Z").getUTCDay() + 6) % 7,
    min = +stamp.slice(11, 13) * 60 + +stamp.slice(14, 16);
  const d = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];
  let found = false;
  for (const part of hours.split(";")) {
    const m = part
      .trim()
      .match(
        /^(?:(Ежедневно|(?:Пн|Вт|Ср|Чт|Пт|Сб|Вс)(?:\s*[,–-]\s*(?:Пн|Вт|Ср|Чт|Пт|Сб|Вс))*)\s+)?(\d{1,2}):(\d\d)\s*[-–]\s*(\d{1,2}):(\d\d)$/,
      );
    if (!m) continue;
    found = true;
    const days =
      m[1] && m[1] !== "Ежедневно"
        ? m[1].replaceAll(" ", "").split(",")
        : ["Пн-Вс"];
    const valid = (n) =>
      days.some((x) => {
        let [a, b = a] = x.split(/[-–]/).map((y) => d.indexOf(y));
        return b >= a ? n >= a && n <= b : n >= a || n <= b;
      });
    const a = +m[2] * 60 + +m[3],
      b = +m[4] * 60 + +m[5];
    if (
      valid(day) &&
      min >= a &&
      min + stay <= (b <= a ? b + 1440 : b) &&
      min < (b <= a ? b + 1440 : b)
    )
      return true;
    if (b <= a && valid((day + 6) % 7) && min < b && min + stay <= b)
      return true;
  }
  return found ? false : null;
}
export const walk = (a, b) => Math.ceil(distance(a, b) * 16);
export const secret = (p) =>
  p.interests.includes(23) || String(p.id).startsWith("k");
export const moods = [
  "Любое настроение",
  "Хочу тишины",
  "Свидание",
  "Приключения",
  "Новые знакомства",
  "Мне скучно",
];
export function suits(p, m) {
  if (!m) return true;
  if (m === 1) return p.tags.includes("тихо") || p.interests.includes(12);
  if (m === 2) return p.tags.includes("пара") || [3, 6, 7].includes(p.category);
  if (m === 3) return secret(p) || [4, 5].includes(p.category);
  if (m === 4)
    return (
      p.interests.some((i) => [13, 24, 16].includes(i)) ||
      p.type === "sports_centre"
    );
  return [4, 5, 7].includes(p.category) || secret(p);
}
export function dayPlan(
  options,
  origin,
  budget,
  people,
  minutes = 480,
  now = new Date(),
) {
  let cost = 0,
    elapsed = 0,
    pos = origin;
  const stops = [];
  for (let i = 0; i < 6; i++) {
    const food = i === 2 || i === 5;
    const choices = options
      .filter(
        (p) =>
          !p.restricted &&
          cost + p.cost * people <= budget &&
          !stops.some((s) => s.p.id === p.id || distance(s.p.xy, p.xy) < 0.06),
      )
      .map((p, index) => {
        const travel = walk(pos, p.xy),
          arrival = elapsed + travel,
          open = isOpen(p.hours, arrival, p.time, now);
        return {
          p,
          travel,
          arrival,
          open,
          rank:
            travel +
            Math.min(index, 100) * 0.12 +
            (open ? 0 : 18) +
            (food !== p.tags.includes("еда") ? 22 : 0) +
            (stops.some((s) => s.p.category === p.category) ? 28 : 0),
        };
      })
      .filter(
        (x) =>
          x.arrival + x.p.time <= minutes && x.open !== false && x.travel <= 40,
      )
      .sort((a, b) => a.rank - b.rank);
    const next = choices[0];
    if (!next) break;
    stops.push(next);
    pos = next.p.xy;
    cost += next.p.cost * people;
    elapsed = next.arrival + next.p.time;
  }
  return { stops, elapsed, cost };
}
export async function call(op, payload, signal) {
  const res = await fetch(
    "/api/ruvi/" + op,
    payload
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
          signal,
        }
      : { signal },
  );
  if (!res.ok) throw Error(String(res.status));
  return res.json();
}
export const featureLink = (key, value) =>
  location.origin +
  location.pathname +
  "?" +
  key +
  "=" +
  encodeURIComponent(value);
export const transit = (p) =>
  "https://www.google.com/maps/dir/?api=1&travelmode=transit&destination=" +
  p.xy.slice().reverse().join(",");
export async function compress(file) {
  if (!file || !file.type.startsWith("image/")) throw Error();
  const img = await createImageBitmap(file);
  const canvas = document.createElement("canvas"),
    scale = Math.min(1, 880 / Math.max(img.width, img.height));
  canvas.width = img.width * scale;
  canvas.height = img.height * scale;
  canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
  img.close();
  for (let q = 0.82; q > 0.28; q -= 0.1) {
    const data = canvas.toDataURL("image/jpeg", q);
    if (data.length < 420000) return data;
  }
  throw Error();
}
