import React, { useState } from "react";
import { CaretDown, Check, Minus } from "@phosphor-icons/react";
import { cats } from "./places";
import { treeLabels, selectionFor } from "./preferences";
import { tr } from "./locale";
export function ActivityTree({ order, items, cat, choose }) {
  const [expanded, setExpanded] = useState(() => new Set()),
    [draft, set] = useState({});
  function toggleSection(id) {
    setExpanded((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }
  const selected = Object.keys(draft);
  const matching = items.filter((p) => selectionFor(p, draft) === 1).length;
  function mark(keys) {
    set((current) => {
      const clear = keys.every((key) => current[key] === 1);
      const next = { ...current };
      for (const key of keys) {
        if (clear) delete next[key];
        else next[key] = 1;
      }
      return next;
    });
  }
  return (
    <div className="activityTree">
      <p>{tr("Можно выбрать несколько занятий.")}</p>
      {order.map((i) => {
        const [name, Icon, color] = cats[i],
          open = expanded.has(i);
        const groups = new Map();
        let total = 0;
        for (const p of items) {
          const label = p.branches[i];
          if (!label) continue;
          total++;
          groups.set(label, (groups.get(label) || 0) + 1);
        }
        const options = treeLabels[i]
          .filter((label) => groups.has(label) || draft[i + "/" + label])
          .sort((a, b) =>
            a === "Другие места"
              ? 1
              : b === "Другие места"
                ? -1
                : (groups.get(b) || 0) - (groups.get(a) || 0),
          );
        const keys = options.map((label) => i + "/" + label);
        const checked = keys.filter((key) => draft[key] === 1).length;
        const all = checked > 0 && checked === keys.length;
        const partial = checked > 0 && !all;
        return (
          <section key={i}>
            <div className={"treeHeading " + (all ? "yellow" : "")}>
              <button
                type="button"
                role="checkbox"
                className="treeSelectAll"
                aria-checked={partial ? "mixed" : all}
                aria-label={tr("Выбрать все") + " · " + tr(name)}
                disabled={!keys.length}
                onClick={() => mark(keys)}
              >
                <span className="treeCheck" aria-hidden="true">
                  {partial ? <Minus weight="bold" /> : <Check weight="bold" />}
                </span>
              </button>
              <button
                type="button"
                className="treeExpand"
                aria-expanded={open}
                aria-controls={"tree-group-" + i}
                onClick={() => toggleSection(i)}
              >
                <Icon weight="fill" style={{ color: all ? "" : color }} />
                <span>{tr(name)}</span>
                <small>{total}</small>
                <CaretDown />
              </button>
            </div>
            <div
              className="branches"
              id={"tree-group-" + i}
              aria-hidden={!open}
              inert={!open}
            >
              <div>
                {options.map((label) => {
                  const key = i + "/" + label,
                    value = draft[key] ?? 0;
                  return (
                    <button
                      type="button"
                      role="checkbox"
                      className="treeOption"
                      key={key}
                      aria-checked={value === 1}
                      aria-label={tr(label)}
                      onClick={() => mark([key])}
                    >
                      <span className="treeCheck" aria-hidden="true">
                        <Check weight="bold" />
                      </span>
                      <span>{tr(label)}</span>
                      <small>{groups.get(label) || 0}</small>
                    </button>
                  );
                })}
                {!options.length && <p>{tr("По этим фильтрам мест нет")}</p>}
              </div>
            </div>
          </section>
        );
      })}
      <div className="actions">
        <button className="pill" onClick={() => set({})}>
          {tr("Сбросить")}
        </button>
        <button
          className="pill yellow"
          onClick={(e) =>
            choose(
              selected.length ? Number(selected[0].split("/")[0]) : cat,
              draft,
              !!selected.length,
              e,
            )
          }
        >
          {selected.length
            ? tr("Показать") + " · " + matching
            : tr("Применить")}
        </button>
      </div>
    </div>
  );
}
