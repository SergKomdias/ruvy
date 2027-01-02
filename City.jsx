import { FriendPins } from "./Friends";
import { Layers } from "./MapExtras";
import { Star, Info } from "@phosphor-icons/react";
import { tr } from "./locale";
import { places } from "./places";
import footprints from "./footprints.json";
import React, { useEffect, useRef, useState } from "react";
import { Map as GLMap, Marker, setWorkerUrl } from "maplibre-gl";
import { createPortal } from "react-dom";
import "maplibre-gl/dist/maplibre-gl.css";
import worker from "maplibre-gl/dist/maplibre-gl-worker.mjs?url";
setWorkerUrl(worker);
const base = location.origin;
const empty = { type: "FeatureCollection", features: [] };
function style(dark, active) {
  const ink = dark ? "#adb3bf" : "#626776",
    paper = dark ? "#282a30" : "#e9eaed";
  const layers = [
    { id: "bg", type: "background", paint: { "background-color": paper } },
  ];
  function add(source, type, paint, filter, layout = {}) {
    layers.push({
      id: source + layers.length,
      source: "city",
      "source-layer": source,
      type,
      paint,
      layout,
      ...(filter ? { filter } : {}),
    });
  }
  const cls = (...names) => ["in", ["get", "class"], ["literal", names]];
  add(
    "landcover",
    "fill",
    { "fill-color": dark ? "#303934" : "#d5dfd4" },
    cls("grass", "wood", "scrub"),
  );
  add(
    "landuse",
    "fill",
    { "fill-color": dark ? "#333d38" : "#d4dfd1" },
    cls("park", "grass", "cemetery", "recreation_ground", "forest", "garden"),
  );
  add("water", "fill", { "fill-color": dark ? "#224977" : "#78b9ed" });
  const width = [
    "match",
    ["get", "class"],
    "motorway",
    13,
    "trunk",
    12,
    "primary",
    11,
    "secondary",
    9,
    "tertiary",
    8,
    "minor",
    6,
    "service",
    3,
    "path",
    1.7,
    3,
  ];
  for (const edge of [true, false])
    add(
      "transportation",
      "line",
      {
        "line-color": edge
          ? dark
            ? "#252629"
            : "#dddde0"
          : dark
            ? "#494c53"
            : "#fff",
        "line-width": [
          "interpolate",
          ["exponential", 2],
          ["zoom"],
          12,
          ["*", 0.22, width],
          15,
          ["+", edge ? 1.8 : 0, width],
          18,
          ["*", 7, width],
        ],
      },
      [
        "all",
        ["==", ["geometry-type"], "LineString"],
        ["!", cls("rail", "transit", "ferry", "aerialway")],
        ["!=", ["get", "brunnel"], "tunnel"],
      ],
      { "line-cap": "round", "line-join": "round" },
    );
  const highlight = highlights(active);
  add("building", "fill-extrusion", {
    "fill-extrusion-color-transition": { duration: 350, delay: 0 },
    "fill-extrusion-color": buildingColor(highlight, dark),
    "fill-extrusion-height": [
      "max",
      7,
      ["min", 65, ["coalesce", ["get", "render_height"], 12]],
    ],
    "fill-extrusion-base": 0,
    "fill-extrusion-vertical-gradient": true,
  });
  layers.at(-1).id = "buildings";
  layers.push({
    id: "venues",
    type: "fill-extrusion",
    source: "venues",
    paint: {
      "fill-extrusion-color": "#ffca22",
      "fill-extrusion-height": [
        "+",
        1,
        ["max", 7, ["min", 65, ["coalesce", ["get", "render_height"], 12]]],
      ],
    },
  });
  for (const [id, color, width] of [
    ["route-edge", "#765100", 8],
    ["route-line", "#ffda00", 6],
  ])
    layers.push({
      id,
      source: "route",
      type: "line",
      layout: { "line-cap": "round", "line-join": "round" },
      paint: { "line-color": color, "line-width": width },
    });
  const names = [
    ["Київ", 30.519, 50.4496, 25],
    ["Дніпро", 30.539, 50.4549, 19],
    ["Володимирська гірка", 30.527, 50.4555, 13],
    ["Шевченківський район", 30.5025, 50.4545, 16],
    ["Маріїнський парк", 30.541, 50.4458, 13],
    ["Печерський район", 30.5327, 50.4425, 16],
    ["Софійська площа", 30.5166, 50.4524, 13],
    ["Ботанічний сад", 30.505, 50.4419, 13],
    ["Хрещатик", 30.525, 50.447, 14],
  ];
  const labels = {
    type: "FeatureCollection",
    features: names.map(([name, x, y, size]) => ({
      type: "Feature",
      geometry: { type: "Point", coordinates: [x, y] },
      properties: { name, size },
    })),
  };
  layers.push({
    id: "labels",
    type: "symbol",
    source: "labels",
    minzoom: 13.45,
    maxzoom: 16.5,
    layout: {
      "text-field": ["get", "name"],
      "text-font": ["Noto Sans Regular"],
      "text-max-width": 9,
      "text-size": ["get", "size"],
      "text-padding": 9,
      "text-rotate": ["case", ["==", ["get", "name"], "Дніпро"], 26, 0],
    },
    paint: {
      "text-color": [
        "case",
        ["==", ["get", "name"], "Дніпро"],
        "#135f9c",
        dark ? "#f3f3f3" : "#434955",
      ],
      "text-halo-color": [
        "case",
        ["==", ["get", "name"], "Дніпро"],
        "#78b9ed",
        paper,
      ],
      "text-halo-width": 2,
    },
  });
  const font = ["Noto Sans Regular"];
  add(
    "transportation_name",
    "symbol",
    { "text-color": ink, "text-halo-color": paper, "text-halo-width": 1.6 },
    cls("primary", "secondary", "tertiary", "minor", "trunk"),
    {
      "symbol-placement": "line",
      "text-field": ["coalesce", ["get", "name:uk"], ["get", "name"]],
      "text-font": font,
      "text-size": ["interpolate", ["linear"], ["zoom"], 12, 10, 15, 14],
      "text-max-angle": 26,
      "symbol-spacing": 320,
      "text-padding": 7,
    },
  );
  add(
    "water_name",
    "symbol",
    { "text-color": dark ? "#accfec" : "#20619b" },
    null,
    {
      "symbol-placement": "line",
      "text-field": ["get", "name"],
      "text-font": font,
      "text-size": 17,
      "text-letter-spacing": 0.12,
    },
  );
  return {
    version: 8,
    glyphs: base + "/fonts/{range}.pbf?font={fontstack}",
    light: { anchor: "viewport", position: [1.5, 210, 39], intensity: 0.25 },
    sources: {
      route: { type: "geojson", data: empty },
      venues: { type: "geojson", data: overlay(highlight) },
      labels: { type: "geojson", data: labels },
      city: {
        type: "vector",
        tiles: [
          "https://tiles.openfreemap.org/planet/20261220_080001_pt/{z}/{x}/{y}.pbf",
        ],
        maxzoom: 14,
        minzoom: 0,
      },
    },
    layers,
  };
}
function Pin({ map, p, select, number, x }) {
  const timer = useRef(),
    long = useRef(false),
    stat = x.feed.stats[p.id],
    rating = stat
      ? (stat.total / stat.count).toFixed(1)
      : x.diary.find((d) => d.id === p.id)?.rating;
  function cancel() {
    clearTimeout(timer.current);
  }
  useEffect(() => cancel, []);
  function preview(e) {
    if (p.members || number) return;
    cancel();
    long.current = false;
    const touch = e.pointerType === "touch";
    timer.current = setTimeout(
      () => {
        long.current = touch;
        x.peek(p);
      },
      touch ? 490 : 320,
    );
  }

  const [el] = useState(() => document.createElement("div"));
  useEffect(() => {
    let m = new Marker({ element: el, anchor: "bottom" })
      .setLngLat(p.xy)
      .addTo(map);
    return () => m.remove();
  }, [map, p.xy[0], p.xy[1]]);
  return createPortal(
    <button
      className={"pin" + (p.members ? " cluster" : "")}
      title={p.name}
      aria-label={p.name}
      onPointerEnter={(e) => {
        if (e.pointerType === "mouse") preview(e);
      }}
      onPointerDown={(e) => {
        long.current = false;
        if (e.pointerType === "touch") preview(e);
      }}
      onPointerUp={cancel}
      onPointerLeave={cancel}
      onPointerCancel={cancel}
      onContextMenu={(e) => e.preventDefault()}
      onClick={() => {
        if (!long.current) select(p);
        long.current = false;
      }}
    >
      {!number &&
        !p.members &&
        x.layers.labels &&
        (map.getZoom() >= 15 || rating > 0) && (
          <span className="pinCost">
            {rating > 0 && (
              <>
                <Star weight="fill" />
                {rating} ·{" "}
              </>
            )}
            {p.cost ? "≈ " + p.cost + " " + tr("грн") : tr("Бесплатно")}
          </span>
        )}
      {number && <span className="sequence">{number}</span>}
      <svg viewBox="0 0 60 82">
        <defs>
          <linearGradient id={"g" + p.id} x2="0.25" y2="1">
            <stop stopColor="#ffe431" />
            <stop offset=".61" stopColor="#ffd200" />
            <stop offset=".615" stopColor="#eab000" />
            <stop offset=".70" stopColor="#f1b400" />
            <stop offset=".705" stopColor="#242016" />
            <stop offset="1" stopColor="#050505" />
          </linearGradient>
        </defs>
        <path
          fill={"url(#g" + p.id + ")"}
          d="M30 81C25 70 1 46 1 30a29 29 0 1 1 58 0C59 46 35 70 30 81Z"
        />
      </svg>
      {p.members ? (
        <strong>{p.members.length}</strong>
      ) : (
        <p.icon weight="fill" className="symbol" />
      )}
    </button>,
    el,
  );
}
export function home() {
  const w = innerWidth,
    h = innerHeight - (w < 650 ? 66 : 82);
  return {
    center: [30.5223, 50.4489],
    zoom: Math.log2(
      (Math.min(w / 0.041, Math.max(135, h - (w < 650 ? 220 : 245)) / 0.026) *
        360) /
        512,
    ),
    pitch: w < 650 ? 15 : 32,
    bearing: 0,
  };
}

function highlights(active) {
  return {
    type: "FeatureCollection",
    features: active.flatMap((p) => p.shape || footprints[p.id] || []),
  };
}
function buildingColor(data, dark) {
  const ids = data.features.map((f) => f.properties.bid).filter(Boolean);
  return [
    "case",
    ["in", ["get", "bid"], ["literal", ids]],
    "#ffca22",
    dark ? "#555962" : "#d2d3d8",
  ];
}
function overlay(data) {
  return { ...data, features: data.features.filter((f) => !f.properties.bid) };
}
function group(map, items) {
  const groups = [];
  const gap =
    innerWidth < 650
      ? 40
      : innerWidth < 960
        ? 49
        : Math.min(77, innerWidth * 0.05);
  for (const p of items) {
    const pt = map.project(p.xy);
    const g = groups.find((g) => g.pt.dist(pt) < gap);
    if (g) g.list.push(p);
    else groups.push({ list: [p], pt });
  }
  return groups.map(({ list }) => {
    if (list.length === 1) return list[0];
    return {
      id: "group" + list.map((v) => v.id).join("-"),
      members: list,
      name: "Мест в группе: " + list.length,
      xy: [0, 1].map(
        (i) => list.reduce((n, p) => n + p.xy[i], 0) / list.length,
      ),
    };
  });
}
export default function City({
  x,
  active,
  dark,
  select,
  geo,
  api,
  onFind,
  cat,
  likes,
  discover,
  route,
  focus,
  onGroup,
}) {
  const [frame, redraw] = useState(0);
  const finder = useRef(),
    serial = useRef(0);

  const box = useRef(null),
    [map, set] = useState();
  useEffect(() => {
    let m = new GLMap({
      container: box.current,
      pixelRatio: Math.min(2, devicePixelRatio),
      canvasContextAttributes: { antialias: true },
      style: style(dark, []),
      ...home(),
      attributionControl: false,
      maxZoom: 19,
      minZoom: 9,
      dragRotate: false,
      transformRequest(url) {
        const small = url.match(/\/(12|13)\/(\d+)\/(\d+)\.pbf/);
        if (small) {
          let m = 2 ** (14 - small[1]);
          if (
            small[2] >= Math.floor(9580 / m) &&
            small[2] <= Math.floor(9582 / m) &&
            small[3] >= Math.floor(5522 / m) &&
            small[3] <= Math.floor(5526 / m)
          )
            return {
              url: base + "/tiles/" + small[2] + "-" + small[3] + ".pbf",
            };
        }
        const a = url.match(/\/14\/(\d+)\/(\d+)\.pbf/);
        if (a && a[1] >= 9579 && a[1] <= 9583 && a[2] >= 5522 && a[2] <= 5526)
          return { url: base + "/tiles/" + a[1] + "-" + a[2] + ".pbf" };
        return { url };
      },
    });
    api.current = m;
    set(m);
    const fit = () => {
      if (box.current?.clientWidth) m.resize();
    };
    const update = () => redraw((n) => n + 1);
    m.on("moveend", update);
    m.on("resize", update);
    finder.current = new Worker(
      new URL("./discover.worker.js", import.meta.url),
      { type: "module" },
    );
    finder.current.onmessage = ({ data }) => {
      if (data.serial === serial.current) onFind(data.result);
    };
    window.addEventListener("resize", fit);
    return () => {
      window.removeEventListener("resize", fit);
      finder.current.terminate();
      m.remove();
    };
  }, []);
  const shown = React.useMemo(() => {
    if (!map) return [];
    if (route) return active;
    const b = map.getBounds(),
      z = map.getZoom(),
      center = map.getCenter().toArray();
    const items = active.filter((p) => b.contains(p.xy));
    const gap = Math.max(11, Math.min(295, 182 * 2 ** (14.6 - z)));
    const selected = [];
    if (focus && items.some((p) => p.id === focus.id)) selected.push(focus);
    const weight = (p) =>
      (p.auto ? 0 : 15) +
      p.quality -
      Math.hypot((center[0] - p.xy[0]) * 71, (center[1] - p.xy[1]) * 111) *
        0.34;
    const ranked = items
      .map((p, index) => [p, weight(p) + (index < 20 ? 3 : 0)])
      .sort((a, b) => b[1] - a[1]);
    for (const [p] of ranked) {
      if (
        selected.some(
          (v) =>
            v.id === p.id ||
            (z < 17 &&
              Math.hypot(
                (p.xy[0] - v.xy[0]) * 71000,
                (p.xy[1] - v.xy[1]) * 111000,
              ) < gap),
        )
      )
        continue;
      selected.push(p);
      if (selected.length >= (innerWidth < 650 ? 22 : 56)) break;
    }
    return selected;
  }, [map, active, frame, route, focus]);
  const drawKey = shown.map((p) => p.id + ":" + (p.shape?.length || 0)).join();
  useEffect(() => {
    if (map) map.setStyle(style(dark, shown));
  }, [dark]);
  useEffect(() => {
    if (!map) return;
    const paint = () => {
      const data = highlights(shown);
      map.getSource("route")?.setData(
        route?.data
          ? {
              type: "FeatureCollection",
              features: route.data.lines.map((coordinates) => ({
                type: "Feature",
                properties: {},
                geometry: { type: "LineString", coordinates },
              })),
            }
          : empty,
      );
      map.getSource("venues")?.setData(overlay(data));
      if (map.getLayer("buildings"))
        map.setPaintProperty(
          "buildings",
          "fill-extrusion-color",
          buildingColor(data, dark),
        );
    };
    if (map.getLayer("buildings") && map.getSource("venues")) paint();
    map.on("style.load", paint);
    return () => {
      map.off("style.load", paint);
    };
  }, [map, dark, drawKey, route?.data]);
  useEffect(() => {
    if (!map) return;
    const id = ++serial.current;
    if (route) return;
    const pos = map.getCenter();
    if (
      !discover ||
      map.getZoom() < 12.35 ||
      (pos.lng > 30.46 &&
        pos.lng < 30.586 &&
        pos.lat > 50.42 &&
        pos.lat < 50.49)
    ) {
      onFind([]);
      return;
    }
    const timer = setTimeout(() => {
      const b = map.getBounds();
      finder.current.postMessage({
        serial: id,
        center: map.getCenter().toArray(),
        zoom: map.getZoom(),
        bounds: [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()],
        known: [
          ...places,
          ...active.filter(
            (p) =>
              p.auto && b.contains(p.xy) && !String(p.id).startsWith("osm"),
          ),
        ].map((p) => p.xy),
        cat,
        likes,
        mobile: innerWidth < 650,
      });
    }, 320);
    return () => clearTimeout(timer);
  }, [map, frame, cat, likes, discover, !!route]);
  const pins = React.useMemo(
    () => (map ? (route ? shown : group(map, shown)) : []),
    [map, frame, drawKey, route],
  );
  function choose(p) {
    if (!p.members) return select(p);
    if (map.getZoom() > 17.3) return onGroup(p.members);
    map.easeTo({
      center: p.xy,
      zoom: Math.min(19, map.getZoom() + 1.6),
      duration: 480,
    });
  }
  useEffect(() => {
    if (!map || !route?.data) return;
    const start = document.createElement("div");
    start.className = "routeOrigin";
    start.title = tr("Старт");
    const marker = new Marker({ element: start })
      .setLngLat(route.data.lines[0][0])
      .addTo(map);
    return () => marker.remove();
  }, [map, route?.data]);
  useEffect(() => {
    if (!map || !geo) return;
    const el = document.createElement("div");
    el.className = "dot";
    let m = new Marker({ element: el }).setLngLat(geo).addTo(map);
    return () => m.remove();
  }, [geo, map]);
  return (
    <>
      <div className="city" ref={box} />
      {!route && <FriendPins map={map} social={x.social} />}
      <Layers map={map} x={x} route={route} dark={dark} />
      {map &&
        pins.map((p, i) => (
          <Pin
            x={x}
            key={p.id}
            map={map}
            p={p}
            select={choose}
            number={route && pins.length > 1 ? i + 1 : null}
          />
        ))}
      <details className="credit">
        <summary aria-label={tr("Источники карты")}>
          <Info size={17} />
        </summary>
        <a
          href="https://www.openstreetmap.org/copyright"
          target="_blank"
          rel="noreferrer"
        >
          © OpenStreetMap
        </a>
        <a href="https://openfreemap.org/" target="_blank" rel="noreferrer">
          OpenFreeMap
        </a>
      </details>
    </>
  );
}
