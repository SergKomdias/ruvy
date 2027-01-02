import React, { useEffect } from "react";
import { tr } from "./locale";
import { picture, formatPrice } from "./catalogue";
import { Star, X } from "@phosphor-icons/react";
const feature = (xy, weight = 1) => ({
  type: "Feature",
  geometry: { type: "Point", coordinates: xy },
  properties: { weight },
});
export function Layers({ map, x, route, dark }) {
  const { fog, heat, flat } = x.layers;
  useEffect(() => {
    if (!map || route) return;
    map.easeTo({ pitch: flat ? 0 : innerWidth < 650 ? 20 : 36, duration: 400 });
  }, [flat, map, !!route]);
  useEffect(() => {
    if (!map) return;
    function paint() {
      if (!map.getLayer("buildings")) return;
      for (const layer of map.getStyle().layers)
        if (layer.type === "fill-extrusion")
          map.setPaintProperty(
            layer.id,
            "fill-extrusion-height",
            flat
              ? 0.01
              : (original.get(layer.id) ??
                  layer.paint["fill-extrusion-height"]),
          );
      const points = x.available
        .filter((p) => x.feed.stats[p.id] || x.swipes[p.id])
        .map((p) =>
          feature(p.xy, Math.min(1, 0.35 * (x.feed.stats[p.id]?.count || 1))),
        );
      for (const d of x.diary) points.push(feature(d.xy));
      const holes = [];
      for (const d of x.diary) {
        const ring = [];
        for (let i = 0; i < 40; i++) {
          const angle = (-i * Math.PI) / 20;
          ring.push([
            d.xy[0] + 0.004 * Math.cos(angle),
            d.xy[1] + 0.00255 * Math.sin(angle),
          ]);
        }
        ring.push(ring[0]);
        holes.push(ring);
      }
      const data = {
        visits: { type: "FeatureCollection", features: points },
        mist: {
          type: "Feature",
          geometry: {
            type: "Polygon",
            coordinates: [
              [
                [29.7, 49.9],
                [31.3, 49.9],
                [31.3, 51],
                [29.7, 51],
                [29.7, 49.9],
              ],
              ...holes,
            ],
          },
          properties: {},
        },
      };
      for (const [id, geojson] of Object.entries(data)) {
        if (map.getSource(id)) map.getSource(id).setData(geojson);
        else map.addSource(id, { type: "geojson", data: geojson });
      }
      if (!map.getLayer("ruvi-heat"))
        map.addLayer({
          id: "ruvi-heat",
          type: "heatmap",
          source: "visits",
          paint: {
            "heatmap-radius": 45,
            "heatmap-opacity": 0.72,
            "heatmap-weight": ["get", "weight"],
            "heatmap-color": [
              "interpolate",
              ["linear"],
              ["heatmap-density"],
              0,
              "rgba(255,218,0,0)",
              0.15,
              "#ffda00",
              0.55,
              "#ff8526",
              1,
              "#ed3846",
            ],
          },
        });
      if (!map.getLayer("ruvi-mist"))
        map.addLayer({
          id: "ruvi-mist",
          type: "fill",
          source: "mist",
          paint: { "fill-color": "#192030", "fill-opacity": 0.52 },
        });
      map.setLayoutProperty(
        "ruvi-mist",
        "visibility",
        fog && !route ? "visible" : "none",
      );
      map.setLayoutProperty(
        "ruvi-heat",
        "visibility",
        heat && !route ? "visible" : "none",
      );
    }
    const original = heights.current;
    function render() {
      if (!map.getLayer("buildings")) return;
      for (const layer of map.getStyle().layers)
        if (layer.type === "fill-extrusion" && !original.has(layer.id))
          original.set(layer.id, layer.paint["fill-extrusion-height"]);
      paint();
    }
    render();
    map.on("style.load", render);
    return () => {
      map.off("style.load", render);
    };
  }, [
    map,
    fog,
    heat,
    flat,
    x.diary,
    x.feed,
    x.swipes,
    !!route,
    dark,
    x.available,
  ]);
  const heights = React.useRef(new Map());
  return null;
}
export function Preview({ x }) {
  const [last, keep] = React.useState(null);
  const p = x.preview || last;
  useEffect(() => {
    if (x.preview) {
      keep(x.preview);
      return;
    }
    const timer = setTimeout(() => keep(null), 240);
    return () => clearTimeout(timer);
  }, [x.preview]);
  if (!p) return null;
  return (
    <div
      key={p.id}
      className={"venuePeek" + (x.preview ? "" : " peekLeaving")}
      inert={!x.preview}
    >
      <button
        onClick={() => {
          x.peek(null);
          x.card(p);
        }}
      >
        <img src={picture(p)} alt="" />
        <span>
          <b>{p.name}</b>
          <small>
            {tr(formatPrice(p))} · {p.time} {tr("мин")}
            {!p.photo ? " · " + tr("иллюстрация") : ""}
          </small>
        </span>
      </button>
      <button aria-label={tr("Закрыть")} onClick={() => x.peek(null)}>
        <X />
      </button>
    </div>
  );
}
