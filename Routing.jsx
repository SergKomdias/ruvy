import { tr, language } from "./locale";
import React, { useState, useEffect } from "react";
import {
  PersonSimpleWalk,
  Car,
  ArrowUpRight,
  X,
  MapTrifold,
  NavigationArrow,
  CaretDown,
} from "@phosphor-icons/react";
import { directions, distance } from "./places";
const cache = new Map();
function decode(shape) {
  if (shape?.coordinates) return shape.coordinates;
  let i = 0,
    a = 0,
    b = 0,
    points = [];
  function number() {
    let n = 0,
      k = 0,
      c;
    do {
      if (i >= shape.length || k > 30) throw Error("shape");
      c = shape.charCodeAt(i++) - 63;
      n |= (c & 31) << k;
      k += 5;
    } while (c >= 32);
    return n & 1 ? ~(n >> 1) : n >> 1;
  }
  while (i < shape.length) {
    a += number();
    b += number();
    points.push([b / 1e6, a / 1e6]);
  }
  return points;
}
function validate(lines, signal) {
  return new Promise((resolve, reject) => {
    const w = new Worker(new URL("./route.worker.js", import.meta.url), {
      type: "module",
    });
    const stop = () => {
      w.terminate();
      reject(Error("cancelled"));
    };
    w.onmessage = ({ data }) => {
      signal.removeEventListener("abort", stop);
      w.terminate();
      resolve(data);
    };
    w.onerror = stop;
    w.postMessage(lines);
    signal.addEventListener("abort", stop, { once: true });
  });
}
export async function requestRoute(
  { items, origin, car, back },
  signal,
  avoid = [],
) {
  const coords = [origin, ...items.map((p) => p.xy), ...(back ? [origin] : [])];
  const request = {
    locations: coords.map(([lon, lat]) => ({
      lat,
      lon,
      type: "break",
      radius: 12,
      search_filter: car
        ? { exclude_ramp: true }
        : { exclude_ramp: true, max_road_class: "primary" },
    })),
    costing: car ? "auto" : "pedestrian",
    language: { ru: "ru-RU", uk: "uk-UA", en: "en-US" }[language],
    units: "kilometers",
    shape_format: "polyline6",
    costing_options: {
      pedestrian: { use_ferry: 0, use_living_streets: 1, walking_speed: 4.7 },
    },
  };
  if (avoid.length)
    request.exclude_locations = avoid.map(([lon, lat]) => ({ lon, lat }));
  const key = JSON.stringify(request);
  if (cache.has(key)) return cache.get(key);
  const res = await fetch(
    (import.meta.env.VITE_VALHALLA_URL ||
      "https://valhalla1.openstreetmap.de") +
      "/route?json=" +
      encodeURIComponent(key),
    { signal },
  );
  if (!res.ok) throw Error("network");
  const { trip } = await res.json();
  if (!trip || trip.legs.length !== coords.length - 1) throw Error("legs");
  const lines = trip.legs.map((leg, i) => {
    const line = decode(leg.shape);
    if (
      !line.length ||
      line.some((x) => !x.every(Number.isFinite)) ||
      distance(line[0], coords[i]) > 0.45 ||
      distance(line.at(-1), coords[i + 1]) > 0.45
    )
      throw Error("snap");
    if (!car && (leg.summary.has_highway || leg.summary.has_ferry))
      throw Error("highway");
    if (
      !car &&
      leg.maneuvers.some(
        (m) => m.travel_mode !== "pedestrian" || m.highway || m.ramp || m.ferry,
      )
    )
      throw Error("mode");
    return line;
  });
  let passage = false;
  if (!car) {
    const check = await validate(lines, signal);
    passage = check.passage;
    if (check.conflict) {
      if (check.point && !avoid.length) {
        await new Promise((r) => setTimeout(r, 1050));
        return requestRoute({ items, origin, car, back }, signal, [
          check.point,
        ]);
      }
      throw Error(check.conflict);
    }
  }
  const result = {
    passage,
    lines,
    legs: trip.legs,
    minutes: Math.ceil(trip.summary.time / 60),
    km: trip.summary.length,
  };
  if (cache.size > 32) cache.clear();
  cache.set(key, result);
  return result;
}
import { Trust } from "./Trust";
export function Routing({
  x,
  share,
  route,
  setRoute,
  api,
  close,
  locate,
  geo,
  limit,
  hours,
}) {
  const [expanded, expand] = useState(false);
  const { items, origin, car, back, data, error } = route;
  useEffect(() => {
    if (data || error) return;
    const c = new AbortController();
    let live = true;
    const timer = setTimeout(() => c.abort(), 14000);
    requestRoute(route, c.signal)
      .then((data) => {
        if (live) setRoute({ ...route, data });
      })
      .catch(() => {
        if (live) setRoute({ ...route, error: true });
      })
      .finally(() => clearTimeout(timer));
    return () => {
      live = false;
      clearTimeout(timer);
      c.abort();
    };
  }, [route]);
  useEffect(() => {
    if (!data || !api.current) return;
    const all = [...data.lines.flat(), ...items.map((p) => p.xy)],
      x = all.map((a) => a[0]),
      y = all.map((a) => a[1]);
    api.current.resize();
    api.current.fitBounds(
      [
        [Math.min(...x), Math.min(...y)],
        [Math.max(...x), Math.max(...y)],
      ],
      {
        padding: {
          top: Math.min(135, innerHeight * 0.25),
          left: 42,
          right: 42,
          bottom: Math.min(235, innerHeight * 0.36),
        },
        maxZoom: 17,
        pitch: 0,
        bearing: 0,
        duration: 590,
      },
    );
  }, [data]);
  const total = (data?.minutes || 0) + items.reduce((n, p) => n + p.time, 0);
  function change(patch) {
    expand(false);
    setRoute({ ...route, ...patch, data: null, error: false });
  }
  return (
    <div className="routeBox">
      <div className="routeTop">
        <button
          className={"pill " + (!car ? "yellow" : "")}
          onClick={() => !car || change({ car: false })}
        >
          <PersonSimpleWalk />
          {tr("Пешком")}
        </button>
        <button
          className={"pill " + (car ? "yellow" : "")}
          onClick={() => car || change({ car: true })}
        >
          <Car />
          {tr("На машине")}
        </button>
        <button
          className="round"
          aria-label={tr("Закрыть маршрут")}
          onClick={close}
        >
          <X />
        </button>
      </div>
      <div className="routeDetails">
        {route.source && <Trust x={x} post={route.source} />}
        {route.source?.tour && (
          <details className="tourGuide" open={expanded}>
            <summary>{route.source.tour.title}</summary>
            {items.map((p, i) => (
              <div key={p.id}>
                <b>
                  {i + 1}. {p.name}
                </b>
                <p>{route.source.tour.notes[i]}</p>
              </div>
            ))}
          </details>
        )}
        <button className="sendTrip" onClick={share}>
          {tr("Поделиться маршрутом")}
        </button>
        <button className="routeSummary" onClick={() => expand(!expanded)}>
          <span>
            {tr(
              error
                ? "Не удалось проверить путь"
                : data
                  ? data.minutes + " мин в пути · " + data.km.toFixed(2) + " км"
                  : "Строим маршрут…",
            )}
            <small>
              {tr(route.label)} — {items.map((p) => p.name).join(" — ")}
              {tr(back ? " — обратно" : "")}
            </small>
          </span>
          <CaretDown />
        </button>
        {data && items.length > 1 && (
          <small>
            {tr("С остановками около ")}
            {total}
            {tr(" мин")}
          </small>
        )}
        {data &&
        ((!car && limit && data.km > +limit) ||
          (hours && total > hours * 60)) ? (
          <p>
            {tr("Реальный путь превышает выбранный лимит. Измените маршрут.")}
          </p>
        ) : null}
        {error && (
          <p>
            {tr(
              "Не удалось подтвердить безопасный проход или получить данные. Попробуйте другую точку старта или откройте Google Карты.",
            )}
          </p>
        )}
        <div className="wrap">
          <button
            className="pill"
            onClick={() =>
              geo ? change({ origin: geo, label: "Моя позиция" }) : locate(true)
            }
          >
            <NavigationArrow />
            {tr("От меня")}
          </button>
          {error ? (
            <button className="pill" onClick={() => change({})}>
              {tr("Повторить")}
            </button>
          ) : (
            <button className="pill" onClick={() => expand(!expanded)}>
              <MapTrifold />
              {tr("Шаги")}
            </button>
          )}
          <a
            className="pill yellow"
            href={directions(items, origin, car, back)}
            target="_blank"
            rel="noreferrer"
          >
            Google Maps
            <ArrowUpRight />
          </a>
        </div>
        {expanded && data && (
          <div className="stepsList">
            {data.passage && (
              <p>
                {tr(
                  "На пути есть размеченный проход в пределах контура здания. Следуйте указателям перехода на месте.",
                )}
              </p>
            )}
            {data.legs.map((l, i) => (
              <section key={i}>
                <h3>
                  {i + 1}. {tr(items[i]?.name || "Возврат к старту")} ·{" "}
                  {Math.ceil(l.summary.time / 60)}
                  {tr(" мин")}
                </h3>
                {l.maneuvers.map((m, j) => (
                  <button
                    key={j}
                    onClick={() => {
                      api.current.easeTo({
                        center: data.lines[i][m.begin_shape_index],
                        zoom: 17,
                        padding: { bottom: 190 },
                        retainPadding: false,
                      });
                      expand(false);
                    }}
                  >
                    {m.instruction}
                    <small>
                      {Math.round(m.length * 1000)}
                      {tr(" м")}
                    </small>
                  </button>
                ))}
              </section>
            ))}
            <small>
              {tr(
                "Valhalla · OpenStreetMap. Проверяйте временные перекрытия и дорожные знаки.",
              )}
            </small>
          </div>
        )}
      </div>
    </div>
  );
}
