import React, { useEffect, useState, useRef } from "react";
import { get, set } from "idb-keyval";
import {
  Compass,
  CalendarDots,
  UsersThree,
  MapTrifold,
  Heart,
  Lightning,
  Train,
  ShieldCheck,
  Notebook,
  Star,
  Plus,
  Check,
  X,
  NavigationArrow,
  Camera,
  ShareNetwork,
  CloudSun,
  Fire,
  Trophy,
  Shuffle,
  Clock,
  MapPin,
  DownloadSimple,
  Smiley,
} from "@phosphor-icons/react";
import { picture, formatPrice, hydrate } from "./catalogue";
import { start, cats, distance, directions } from "./places";
import { tr, language } from "./locale";
import {
  call,
  walk,
  kyiv,
  isOpen,
  dayPlan,
  secret,
  suits,
  moods,
  compress,
  transit,
  featureLink,
} from "./explore";
import { People, ShareRoute, Room, Swipe, Publish, Discussion } from "./People";
import "./journey.css";
const emptyFeed = {
  posts: [],
  comments: [],
  following: [],
  places: [],
  stats: {},
};
const query = new URLSearchParams(location.search);
let install;
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  install = e;
});
export const links = [
  ["Подобрать отдых", Smiley],
  ["Афиша", CalendarDots],
  ["План на день", Clock],
  ["Вместе", UsersThree],
  ["Свайпы", Heart],
  ["Антискука", Lightning],
  ["Секретные места", Compass],
  ["Сообщество", Fire],
  ["Мой дневник", Notebook],
  ["Слои карты", MapTrifold],
  ["Транспорт", Train],
  ["Укрытия", ShieldCheck],
  ["Добавить место", Plus],
  ["Установить ruvi", DownloadSimple],
];
const panels = [
  "Открытия",
  "Общий маршрут",
  "Поделиться маршрутом",
  "Отзывы",
  "Новая подборка",
  ...links.map((a) => a[0]),
];
export function useJourney(ready, open) {
  const [feed, update] = useState(emptyFeed),
    [offline, failed] = useState(false),
    [diary, entries] = useState([]),
    [weather, forecast] = useState(),
    [layers, options] = useState({
      labels: true,
      heat: false,
      fog: false,
      flat: false,
    }),
    [preview, peek] = useState(null),
    [room, join] = useState(query.get("room")),
    [share, send] = useState(null),
    [target, aim] = useState(null),
    [swipes, rate] = useState(() =>
      JSON.parse(localStorage.getItem("ruvi-swipes") || "{}"),
    ),
    [parent, returnTo] = useState(""),
    [nickname, alias] = useState(
      () => localStorage.getItem("ruvi-alias") || "",
    );
  const initial = useRef(false);
  async function refresh() {
    try {
      update(await call("feed", {}));
      failed(false);
    } catch {
      failed(true);
    }
  }
  useEffect(() => {
    if (!ready) return;
    refresh();
    get("diary")
      .then((v) => entries(v || []))
      .catch(() => {});
    const weatherNow = () =>
      call("weather")
        .then((v) => forecast(v.data))
        .catch(() => forecast(null));
    weatherNow();
    const timer = setInterval(weatherNow, 900000);
    if (!initial.current) {
      initial.current = true;
      if (room) open("Вместе");
      else if (query.get("trip")) open("Общий маршрут");
    }
    return () => clearInterval(timer);
  }, [ready]);
  function go(name) {
    returnTo(name === "Открытия" ? "" : "Открытия");
    open(name);
  }
  function shareTrip(data) {
    send(data);
    open("Поделиться маршрутом");
  }
  async function saveDiary(next) {
    await set("diary", next);
    entries(next);
  }
  function vote(p, yes) {
    const next = { ...swipes, [p.id]: yes };
    localStorage.setItem("ruvi-swipes", JSON.stringify(next));
    rate(next);
  }
  return {
    feed,
    update,
    offline,
    refresh,
    diary,
    saveDiary,
    weather,
    layers,
    options,
    preview,
    peek,
    room,
    join,
    share,
    shareTrip,
    target,
    aim,
    swipes,
    vote,
    resetVotes: () => {
      localStorage.removeItem("ruvi-swipes");
      rate({});
    },
    parent,
    returnTo,
    go,
    nickname,
    alias,
  };
}
export function Hub({ x }) {
  const w = x.weather;
  return (
    <div className="journey">
      <button className="weatherBand" onClick={() => x.go("Подобрать отдых")}>
        <CloudSun weight="fill" />
        <span>
          <b>
            {tr("Киев")}
            {w ? " · " + Math.round(w.temperature_2m) + "°C" : ""}
          </b>
          <small>
            {tr(
              w === null
                ? "Погода недоступна"
                : w?.precipitation > 0
                  ? "Осадки. Сначала места в помещении"
                  : "Подобрать по настроению",
            )}
          </small>
        </span>
      </button>
      <div className="hubGrid">
        {links.map(([name, Icon]) => (
          <button key={name} onClick={() => x.go(name)}>
            <Icon weight="duotone" />
            {tr(name)}
          </button>
        ))}
      </div>
    </div>
  );
}
export function Chips({ values, value, onChange }) {
  return (
    <div className="wrap">
      {values.map((v, i) => (
        <button
          key={v}
          className={"pill " + (i === value ? "yellow" : "")}
          aria-pressed={i === value}
          onClick={() => onChange(i)}
        >
          {tr(v)}
        </button>
      ))}
    </div>
  );
}
export function PlaceRow({ p, x, extra }) {
  return (
    <button className="result" onClick={() => x.card(p)}>
      <img alt="" loading="lazy" src={picture(p)} />
      <span>
        {p.name}
        <small>{extra || tr(formatPrice(p))}</small>
      </span>
    </button>
  );
}
function Ideas({ x, mode }) {
  const [mood, m] = useState(0),
    [near, n] = useState(0),
    [now, o] = useState(false),
    [money, b] = useState(x.budget || ""),
    [rain, r] = useState(true),
    [roll, reroll] = useState(() => Math.floor(Math.random() * 100000)),
    [size, more] = useState(14);
  const wet = x.weather?.precipitation > 0,
    at = x.geo || x.from;
  const list = x.eligible.filter(
    (p) =>
      !p.restricted &&
      suits(p, mood) &&
      (!money || p.cost * x.people <= +money) &&
      (mode !== "Секретные места" || secret(p)) &&
      (!near || walk(at, p.xy) <= near * 5) &&
      (!now || isOpen(p.hours, walk(at, p.xy), p.time) === true),
  );
  if (mode === "Секретные места")
    list.sort(
      (a, b) =>
        Number(String(b.id).startsWith("k")) -
        Number(String(a.id).startsWith("k")),
    );
  if ((wet && rain) || near)
    list.sort(
      (a, b) =>
        (wet && rain ? Number(a.outdoor) - Number(b.outdoor) : 0) ||
        (near ? distance(at, a.xy) - distance(at, b.xy) : 0),
    );
  const lucky = mode === "Антискука",
    short = list.filter((p) => walk(at, p.xy) + p.time <= 120),
    pick = short[roll % short.length];
  if (lucky)
    return (
      <>
        {pick ? (
          <>
            <img className="hero" src={picture(pick)} />
            <h3>{pick.name}</h3>
            <p>
              {tr(
                [
                  "Найдите три детали, которые обычно не замечаете.",
                  "Сделайте серию из трёх фотографий одного цвета.",
                  "Найдите новый ракурс и запишите впечатление в дневник.",
                ][roll % 3],
              )}
            </p>
            <PlaceRow
              p={pick}
              x={x}
              extra={
                tr("До двух часов") + " · " + tr(formatPrice(pick, x.people))
              }
            />
            <button
              className="primary yellow"
              onClick={() => x.openRoute([pick])}
            >
              {tr("Маршрут")}
            </button>
            <button className="row" onClick={() => reroll(roll + 1)}>
              <Shuffle />
              {tr("Другое задание")}
            </button>
          </>
        ) : (
          <p>{tr("Нет подходящих мест")}</p>
        )}
      </>
    );
  return (
    <>
      {mode !== "Секретные места" && (
        <>
          <Chips values={moods} value={mood} onChange={m} />
          <h3>
            {tr("Пешком")} · {tr(x.geo ? "Моя позиция" : "Старт")}
          </h3>
          <Chips
            values={["Без лимита", "5 мин", "10 мин", "15 мин"]}
            value={near}
            onChange={n}
          />
          <button className="row" onClick={() => x.locate()}>
            <NavigationArrow />
            {tr("Моё местоположение")}
          </button>
          <div className="wrap">
            <button
              className={"pill " + (now ? "yellow" : "")}
              onClick={() => o(!now)}
            >
              {tr("Открыто к приходу")}
            </button>
            <button
              className={"pill " + (money === "500" ? "yellow" : "")}
              onClick={() => b(money === "500" ? "" : "500")}
            >
              {tr("До 500 грн")}
            </button>
            {wet && (
              <button
                className={"pill " + (rain ? "yellow" : "")}
                onClick={() => r(!rain)}
              >
                {tr("Сначала в помещении")}
              </button>
            )}
          </div>
          <p>
            {tr(
              "Время пешком приблизительное. Фильтр учитывает дорогу и весь визит по известному графику.",
            )}
          </p>
        </>
      )}
      <h3>
        {tr("Для вас")} · {list.length}
      </h3>
      {list.slice(0, size).map((p) => (
        <PlaceRow
          key={p.id}
          p={p}
          x={x}
          extra={
            walk(at, p.xy) +
            " " +
            tr("мин") +
            " · " +
            tr(formatPrice(p, x.people))
          }
        />
      ))}
      {list.length > size && (
        <button className="row" onClick={() => more(size + 20)}>
          {tr("Показать ещё")}
        </button>
      )}
      {!list.length && (
        <button className="row" onClick={() => x.open("Фильтры")}>
          {tr("Изменить фильтры")}
        </button>
      )}
      <a
        className="source"
        href="https://open-meteo.com/"
        target="_blank"
        rel="noreferrer"
      >
        Open-Meteo
      </a>
    </>
  );
}
function Day({ x }) {
  const [budget, B] = useState(x.budget || "500"),
    [people, H] = useState(x.people),
    [hours, U] = useState(x.hours || 8),
    [ai, A] = useState(null),
    [busy, b] = useState(false);
  const [time, T] = useState(kyiv().slice(11));
  const origin = new Date(
    Date.now() +
      ((+time.slice(0, 2) - +kyiv().slice(11, 13)) * 60 +
        (+time.slice(3) - +kyiv().slice(14))) *
        60000,
  );
  const opts = x.eligible.filter(
    (p) => !p.restricted && p.cost * people <= +budget,
  );
  const result = dayPlan(
    ai?.ids ? ai.ids.map((id) => x.byId.get(id)).filter(Boolean) : opts,
    x.from,
    +budget,
    +people,
    +hours * 60,
    origin,
  );
  const { cost, elapsed, stops } = result;
  async function planAI() {
    b(true);
    try {
      const places = cats
        .slice(1)
        .flatMap((_, i) => opts.filter((p) => p.category === i + 1).slice(0, 5))
        .map((p) => ({
          id: String(p.id),
          name: p.name,
          kind: p.kind,
          minutes: p.time,
          price: p.cost * people,
          hours: p.hours,
        }));
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          places,
          preferences: { day: true, people, hours, budget, time },
          dialogue: [
            {
              role: "user",
              text: tr(
                "Составь план на день с прогулкой и обедом. Учитывай бюджет всей группы.",
              ),
            },
          ],
        }),
      });
      const data = await res.json();
      A(
        data.ids?.length
          ? data
          : { error: data.error || "Нет подходящих мест" },
      );
    } catch {
      A({ error: "Нет связи с помощником. Попробуйте ещё раз." });
    } finally {
      b(false);
    }
  }
  return (
    <>
      <div className="journeyFields">
        {[
          ["Бюджет, грн", budget, B, 0],
          ["Человек", people, H, 1],
          ["Время, ч", hours, U, 1],
          ["Старт", time, T, null],
        ].map(([label, v, set, min]) => (
          <label key={label}>
            {tr(label)}
            <input
              type={min === null ? "time" : "number"}
              min={min ?? undefined}
              value={v}
              onChange={(e) => {
                A(null);
                set(
                  min === null
                    ? e.target.value || kyiv().slice(11)
                    : e.target.value === ""
                      ? ""
                      : Math.max(min, Math.floor(+e.target.value)),
                );
              }}
            />
          </label>
        ))}
      </div>
      <button
        className="row"
        disabled={busy || !people || !hours}
        onClick={planAI}
      >
        <Compass />
        {busy ? tr("Подбираю места…") : tr("План с Gemini")}
      </button>
      {ai && <p>{ai.reply || tr(ai.error)}</p>}
      {ai?.ids && (
        <button className="pill" onClick={() => A(null)}>
          {tr("Сбросить")}
        </button>
      )}
      {people && hours && stops.length ? (
        <>
          <h3>
            {elapsed} {tr("мин")} · {cost} {tr("грн")}
          </h3>
          {stops.map(({ p, arrival, travel, open }) => (
            <PlaceRow
              key={p.id}
              p={p}
              x={x}
              extra={
                kyiv(new Date(+origin + arrival * 60000)).slice(11) +
                " · " +
                travel +
                " " +
                tr("мин в пути") +
                " · " +
                tr(formatPrice(p, people)) +
                (open === null ? " · " + tr("Уточните график") : "")
              }
            />
          ))}
          <p>
            {tr(
              "Стоимость на группу ориентировочная. Пешком, без платного транспорта. Время уточняется при построении маршрута.",
            )}
          </p>
          <button
            className="primary yellow"
            onClick={() =>
              x.openRoute(
                stops.map((s) => s.p),
                false,
                false,
              )
            }
          >
            {tr("Маршрут")}
          </button>
          <button
            className="row"
            onClick={() => x.shareTrip({ items: stops.map((s) => s.p) })}
          >
            <ShareNetwork />
            {tr("Поделиться маршрутом")}
          </button>
        </>
      ) : (
        <p>{tr("Нет подходящих мест")}</p>
      )}
    </>
  );
}
function Live({ x, mode }) {
  const events = mode === "Афиша",
    safety = mode === "Укрытия";
  const [result, R] = useState(),
    [filter, F] = useState(0),
    [retry, reload] = useState(0);
  useEffect(() => {
    const c = new AbortController();
    R(null);
    call(events ? "events" : "safety", null, c.signal)
      .then(R)
      .catch(() => {
        if (!c.signal.aborted) R(false);
      });
    return () => c.abort();
  }, [retry, events]);
  const at = x.geo || x.from;
  const source = events
    ? "https://concert.ua/uk/catalog/kyiv"
    : "https://kyivcity.gov.ua/bezpeka_ta_pravoporiadok/vazhlyve_pid_chas_voiennoho_stanu/mapa_ukrittiv_dlya_naselennya_mista_kiyeva/";
  const items = result?.data
    ? events
      ? result.data.filter(
          (e) =>
            e.date >= kyiv() &&
            (filter || e.date.slice(0, 10) === kyiv().slice(0, 10)),
        )
      : result.data[safety ? "shelters" : "metro"]
          .filter((p) => distance(at, p.xy) < 30)
          .sort((a, b) => distance(at, a.xy) - distance(at, b.xy))
          .filter(
            (p, i, all) =>
              safety || all.findIndex((s) => s.name === p.name) === i,
          )
          .slice(0, 6)
    : [];
  return (
    <>
      {events ? (
        <Chips
          values={["Сегодня", "Ближайшие события"]}
          value={filter}
          onChange={F}
        />
      ) : (
        <>
          <button className="row" onClick={() => x.locate()}>
            <NavigationArrow />
            {tr("Моё местоположение")}
          </button>
          <p>
            {tr("По прямой")} · {tr(x.geo ? "Моя позиция" : x.fromLabel)}
          </p>
          <p>
            {tr(
              safety
                ? "Только круглосуточные записи городской карты. Доступ не подтверждён в реальном времени. Сверяйтесь с указателями на месте."
                : "Ближайшее метро по данным города. Расписание и пересадки смотрите в Google Maps.",
            )}
          </p>
        </>
      )}
      {mode !== "Транспорт" && (
        <a className="row" href={source} target="_blank" rel="noreferrer">
          {events ? "Concert.ua" : tr("Официальная карта укрытий")}
        </a>
      )}
      {result === false ? (
        <button className="row" onClick={() => reload(retry + 1)}>
          {tr("Данные недоступны")} · {tr("Повторить")}
        </button>
      ) : !result ? (
        <p>{tr("Загрузка…")}</p>
      ) : (
        <>
          <small>
            {tr("Обновлено")} · {kyiv(new Date(result.at))}
          </small>
          {!items.length && (
            <p>{tr("Нет результатов в загруженной выборке")}</p>
          )}
          {items.map((v, i) =>
            events ? (
              <a
                className="journeyItem"
                target="_blank"
                rel="noreferrer"
                key={v.url + v.date}
                href={v.url}
              >
                <small>
                  {v.date} · {v.kind}
                </small>
                <b>{v.name}</b>
                <small>
                  {v.place} · {v.price}
                </small>
              </a>
            ) : (
              <a
                key={i}
                className="journeyItem"
                href={directions([v], at, false, false)}
                target="_blank"
                rel="noreferrer"
              >
                <b>{v.name}</b>
                <small>
                  {Math.round(distance(at, v.xy) * 1000)} {tr("м")} ·{" "}
                  {v.kind || tr("Пешком")} · Google Maps
                </small>
              </a>
            ),
          )}
        </>
      )}
      {mode === "Транспорт" && (
        <a
          className="row"
          href="https://www.google.com/maps/dir/?api=1&destination=50.45004,30.52415&travelmode=transit"
          target="_blank"
          rel="noreferrer"
        >
          {tr("На Майдан транспортом")}
        </a>
      )}
    </>
  );
}
export function Photo({ onPhoto }) {
  const [err, E] = useState(false);
  return (
    <label className="photoPick">
      <Camera />
      {tr(err ? "Выберите другое фото" : "Добавить фото")}
      <input
        type="file"
        accept="image/*"
        onChange={async (e) => {
          try {
            const file = e.target.files[0];
            if (file) onPhoto(await compress(file));
            E(false);
          } catch {
            E(true);
          }
        }}
      />
    </label>
  );
}
export function Stars({ rating, change }) {
  return (
    <div className="stars">
      {[1, 2, 3, 4, 5].map((i) => (
        <button
          aria-label={String(i)}
          key={i}
          onClick={() => change(i)}
          type="button"
        >
          <Star
            color={i <= rating ? "#eab400" : "currentColor"}
            weight={i <= rating ? "fill" : "regular"}
          />
        </button>
      ))}
    </div>
  );
}
export function VenueTools({ x, p }) {
  const entry = x.diary.find((d) => d.id === p.id);
  const [edit, E] = useState(false),
    [text, T] = useState(entry?.text || ""),
    [rating, R] = useState(entry?.rating || 0),
    [photo, P] = useState(entry?.photo || ""),
    [err, error] = useState(false);
  const stat = x.feed.stats[p.id];
  async function save(remove) {
    try {
      const rows = x.diary.filter((d) => d.id !== p.id);
      if (!remove)
        rows.unshift({
          id: p.id,
          name: p.name,
          xy: p.xy,
          category: p.category,
          at: entry?.at || Date.now(),
          text,
          rating,
          photo,
        });
      await x.saveDiary(rows);
      E(false);
      error(false);
      if (remove) {
        T("");
        R(0);
        P("");
      }
    } catch {
      error(true);
    }
  }
  return (
    <div className="venueTools">
      <div className="wrap">
        <button className="pill" onClick={() => E(!edit)}>
          <Notebook />
          {tr(entry ? "В дневнике" : "Я здесь был")}
        </button>
        <button
          className="pill"
          onClick={() => {
            x.aim(p);
            x.go("Отзывы");
          }}
        >
          <Star />
          {tr("Отзывы")}
          {stat ? " · " + (stat.total / stat.count).toFixed(1) : ""}
        </button>
        <a className="pill" target="_blank" rel="noreferrer" href={transit(p)}>
          <Train />
          {tr("Транспорт")}
        </a>
      </div>
      {edit && (
        <div className="journeyItem">
          <small>{tr("Личная запись на этом устройстве")}</small>
          <Stars rating={rating} change={R} />
          <textarea
            maxLength={800}
            placeholder={tr("Впечатления")}
            value={text}
            onChange={(e) => T(e.target.value)}
          />
          <Photo onPhoto={P} />
          {photo && <img src={photo} alt="" />}
          {err && <p>{tr("Не удалось сохранить")}</p>}
          <button className="primary yellow" onClick={() => save(false)}>
            {tr("Сохранить")}
          </button>
          {entry && (
            <button className="row" onClick={() => save(true)}>
              {tr("Удалить запись")}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
function Journal({ x }) {
  const goals = [
    ["Исследователь Киева", 5, x.diary.length],
    ["Кофеман", 3, x.diary.filter((d) => d.category === 6).length],
    ["Ценитель искусства", 3, x.diary.filter((d) => d.category === 3).length],
    ["Фотограф", 3, x.diary.filter((d) => d.photo).length],
  ];
  return (
    <>
      <div className="badges">
        {goals.map(([name, n, count]) => (
          <div key={name} className={count >= n ? "yellow" : ""}>
            <Trophy weight={count >= n ? "fill" : "regular"} />
            {tr(name)}
            <small>
              {Math.min(count, n)} / {n}
            </small>
          </div>
        ))}
      </div>
      <p>
        {tr(
          "Отмечайте посещения в карточках мест. Записи хранятся только на этом устройстве.",
        )}
      </p>
      <button className="row" onClick={() => x.go("Слои карты")}>
        <MapTrifold />
        {tr("Туман войны")}
      </button>
      {x.diary.map((d) => (
        <button
          key={d.id}
          className="journeyItem"
          onClick={() => x.card(x.byId.get(String(d.id)) || hydrate(d))}
        >
          <small>
            {kyiv(new Date(d.at))} · {d.rating}/5
          </small>
          <b>{d.name}</b>
          {d.text}
          {d.photo && <img src={d.photo} alt="" />}
        </button>
      ))}
    </>
  );
}
export function Journey({ x, mode }) {
  if (!panels.includes(mode)) return null;
  if (mode === "Открытия") return <Hub x={x} />;
  if (mode === "Мой дневник") return <Journal x={x} />;
  if (mode === "Слои карты")
    return (
      <>
        {[
          ["flat", "Карта 2D"],
          ["labels", "Цены и оценки"],
          ["heat", "Тепловая карта"],
          ["fog", "Туман войны"],
        ].map(([key, name]) => (
          <button
            key={key}
            className="row"
            aria-pressed={x.layers[key]}
            onClick={() => x.options({ ...x.layers, [key]: !x.layers[key] })}
          >
            {tr(name)}
            <span className={"switch " + (x.layers[key] ? "yellow" : "")}>
              {x.layers[key] && <Check />}
            </span>
          </button>
        ))}
        <p>
          {tr(
            "Тепло показывает активность по отзывам и вашим отметкам. Туман открывается вокруг посещённых мест из дневника.",
          )}
        </p>
        <button className="primary yellow" onClick={() => x.open("Мир")}>
          {tr("Открыть карту")}
        </button>
      </>
    );
  if (["Афиша", "Укрытия", "Транспорт"].includes(mode))
    return <Live x={x} mode={mode} />;
  if (mode === "План на день") return <Day x={x} />;
  if (mode === "Свайпы") return <Swipe x={x} />;
  if (mode === "Вместе") return <Room x={x} />;
  if (mode === "Отзывы") return <Discussion x={x} />;
  if (mode === "Сообщество") return <People x={x} />;
  if (["Добавить место", "Новая подборка"].includes(mode))
    return <Publish x={x} place={mode === "Добавить место"} />;
  if (["Общий маршрут", "Поделиться маршрутом"].includes(mode))
    return (
      <ShareRoute
        x={x}
        receive={mode === "Общий маршрут"}
        code={query.get("trip")}
      />
    );
  if (mode === "Установить ruvi")
    return (
      <>
        <p>
          {tr(
            "Откройте сайт по HTTPS или на localhost. В Safari выберите «Поделиться» и «На экран Домой». В Chrome откройте меню и выберите установку приложения.",
          )}
        </p>
        {install && (
          <button className="primary yellow" onClick={() => install.prompt()}>
            {tr("Установить ruvi")}
          </button>
        )}
      </>
    );
  return <Ideas x={x} mode={mode} />;
}
