import { tr } from "./locale";
import React, { useState } from "react";
import { ArrowUpRight } from "@phosphor-icons/react";
import menus from "./menus.json";
export default function Prices({ p }) {
  const [query, change] = useState("");
  const rows = menus[p.id] || p.prices || [];
  const link =
    p.menu ||
    (/choiceqr\.com|expz\.menu/.test(p.site) || rows.length > 20
      ? p.site
      : rows.length
        ? p.source
        : null);
  if (!rows.length && !link) return null;
  const shown = rows.filter(([name]) =>
    name.toLowerCase().includes(query.trim().toLowerCase()),
  );
  return (
    <section className="prices">
      {rows.length > 0 && (
        <>
          <b>
            {tr(rows.length > 20 ? "Меню" : "Тарифы")} · {rows.length}
          </b>
          {rows.length > 12 && (
            <input
              type="search"
              placeholder={tr("Найти в меню")}
              value={query}
              onChange={(e) => change(e.target.value)}
            />
          )}
          <div className="priceList">
            {shown.map(([name, price], i) => (
              <div className="priceRow" key={i}>
                <span>{tr(name)}</span>
                <strong>
                  {price}
                  {tr(" грн")}
                </strong>
              </div>
            ))}
            {!shown.length && <p>{tr("Совпадений нет")}</p>}
          </div>
          <small>
            {tr(
              "Снимок меню и тарифов от 26.12.2026. Перед визитом уточните цены.",
            )}
          </small>
        </>
      )}
      {link && (
        <a href={link} target="_blank" rel="noreferrer">
          {rows.length && rows.length <= 20
            ? "Источник тарифов"
            : "Открыть меню заведения"}
          <ArrowUpRight />
        </a>
      )}
    </section>
  );
}
