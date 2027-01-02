import { ArtName, Jewel, ScrollingTitle } from "./ArtName";
import React, { useState, useEffect } from "react";
import {
  Leaf,
  Snowflake,
  Drop,
  Sun,
  User,
  Trophy,
  LockSimple,
  Check,
} from "@phosphor-icons/react";
import { tr } from "./locale";
const symbols = [null, Leaf, Snowflake, Drop, Sun];
const fields = {
  nick: "Ник",
  badge: "Бейдж",
  wall: "Фон профиля",
  ring: "Рамка аватара",
};
const options = {
  nick: ["Без эффекта", "Лианы", "Гирлянда", "Вода", "Песок"],
  badge: ["Без бейджа", "Лист", "Снежинка", "Капля", "Солнце"],
  wall: ["Классика", "Лес", "Полярная ночь", "Лагуна", "Дюны"],
  ring: ["Без рамки", "Изумруд", "Огоньки", "Перламутр", "Янтарь"],
};
export function goals(x) {
  return [
    ["Первые шаги", "Отметьте первое посещение", 1, x.diary.length],
    ["Коллекционер", "Сохраните 5 мест в избранное", 5, x.saved.length],
    ["Исследователь Киева", "Посетите 5 разных мест", 5, x.diary.length],
    [
      "Фотограф",
      "Добавьте фото к 3 посещениям",
      3,
      x.diary.filter((d) => d.photo).length,
    ],
    [
      "Кофеман",
      "Отметьте 3 кофейни",
      3,
      x.diary.filter((d) => d.category === 6).length,
    ],
    [
      "Ценитель искусства",
      "Отметьте 3 культурных места",
      3,
      x.diary.filter(
        (d) =>
          d.category === 3 || x.byId.get(String(d.id))?.categories.includes(3),
      ).length,
    ],
    [
      "Свой вкус",
      "Оцените 10 мест в свайпах",
      10,
      Object.keys(x.swipes).length,
    ],
    [
      "Прогулка",
      "Отметьте 2 места для прогулок",
      2,
      x.diary.filter(
        (d) =>
          d.category === 9 || x.byId.get(String(d.id))?.categories.includes(9),
      ).length,
    ],
  ];
}
const unlock = {
  nick: [0, 1, 2, 3],
  badge: [7, 4, 6, 0],
  wall: [7, 1, 2, 3],
  ring: [0, 4, 5, 6],
};
export function useRewards(x) {
  const [look, setLook] = useState(() =>
    JSON.parse(localStorage.getItem("ruvi-look") || "{}"),
  );
  const [won, setWon] = useState(() =>
    JSON.parse(localStorage.getItem("ruvi-won") || "[]"),
  );
  const tasks = goals(x);
  const earned = tasks.map(
    ([, , n, count], i) => won.includes(i) || count >= n,
  );
  const ids = earned.flatMap((yes, i) => (yes ? [i] : []));
  useEffect(() => {
    if (ids.length > won.length) {
      setWon(ids);
      localStorage.setItem("ruvi-won", JSON.stringify(ids));
    }
  }, [ids.join(",")]);
  function wear(value) {
    localStorage.setItem("ruvi-look", JSON.stringify(value));
    setLook(value);
  }
  return { look, wear, tasks, earned };
}
export function Identity({
  name,
  look = {},
  compact = false,
  subtitle,
  marquee = false,
}) {
  const Badge = symbols[look.badge];
  return (
    <div
      className={`profileHero skin${look.wall || 0} ${compact ? "miniHero" : ""}`}
    >
      <div className={"avatar rim" + (look.ring || 0)}>
        {look.avatar ? (
          <img className="avatarPhoto" src={look.avatar} alt="" />
        ) : name?.trim() ? (
          <span className="initial">
            {Array.from(name.trim())[0].toUpperCase()}
          </span>
        ) : (
          <User />
        )}
      </div>
      <div className={marquee ? "nameBox groupNameBox" : "nameBox"}>
        {!compact && <span>{tr("Профиль")}</span>}
        <div className="nameLine">
          <h1 className={"decor nick" + (look.nick || 0)}>
            {marquee ? (
              <ScrollingTitle type={look.nick} name={name} />
            ) : (
              <ArtName type={look.nick} name={name || tr("Гость")} />
            )}
          </h1>
          {Badge && (
            <Jewel type={look.badge} title={tr(options.badge[look.badge])} />
          )}
        </div>
        {subtitle}
      </div>
    </div>
  );
}
export function Rewards({ x }) {
  const [slot, S] = useState("nick"),
    [test, T] = useState(null);
  const { look, earned, tasks } = x.rewards;
  const pick = test ?? (look[slot] || 0),
    index = unlock[slot][pick - 1],
    locked = pick > 0 && !earned[index];
  const draft = { ...look, [slot]: pick };
  return (
    <div className="wardrobe">
      <Identity name={x.profile.name} look={draft} />
      <div className="wrap">
        {Object.entries(fields).map(([key, label]) => (
          <button
            key={key}
            className={"pill " + (slot === key ? "yellow" : "")}
            onClick={() => {
              S(key);
              T(null);
            }}
          >
            {tr(label)}
          </button>
        ))}
      </div>
      <div className="stylesGrid">
        {options[slot].map((name, i) => {
          const Icon = symbols[i] || User;
          return (
            <button
              key={name}
              aria-pressed={i === pick}
              className={i === pick ? "yellow" : ""}
              onClick={() => T(i)}
            >
              {!i ? (
                <Icon weight="fill" />
              ) : slot === "ring" ? (
                <i className={"ringSample gem gem" + i} />
              ) : slot === "wall" ? (
                <i className={"wallSample skin" + i} />
              ) : (
                <Jewel type={i} />
              )}
              {tr(name)}
              {i > 0 && !earned[unlock[slot][i - 1]] ? (
                <LockSimple />
              ) : i === (look[slot] || 0) ? (
                <Check />
              ) : null}
            </button>
          );
        })}
      </div>
      {locked ? (
        <p className="unlockHint" aria-live="polite">
          {tr("Чтобы открыть")} · {tr(tasks[index][1])} ({tasks[index][3]} /{" "}
          {tasks[index][2]})
        </p>
      ) : (
        <button
          className="primary yellow"
          disabled={pick === (look[slot] || 0)}
          onClick={() => {
            x.rewards.wear(draft);
            T(null);
          }}
        >
          {tr(pick === (look[slot] || 0) ? "Выбрано" : "Применить")}
        </button>
      )}
    </div>
  );
}
export function Achievements({ x }) {
  const { earned, tasks } = x.rewards;
  return (
    <div className="wardrobe">
      <h3>
        {tr("Достижения")} · {earned.filter(Boolean).length} / {tasks.length}
      </h3>
      <button className="pill yellow" onClick={() => x.open("Оформление")}>
        {tr("Оформление")}
      </button>
      {tasks.map(([title, goal, n, count], i) => (
        <div className="awardLine" key={title}>
          <div className="awardArt">
            <Jewel
              type={
                Object.values(unlock)
                  .find((indices) => indices.includes(i))
                  .indexOf(i) + 1
              }
            />
            {earned[i] && <Trophy weight="fill" />}
          </div>
          <div>
            <b>{tr(title)}</b>
            <small>{tr(goal)}</small>
            <small>
              {Object.keys(unlock)
                .flatMap((k) =>
                  unlock[k].includes(i)
                    ? [
                        tr(fields[k]) +
                          " · " +
                          tr(options[k][unlock[k].indexOf(i) + 1]),
                      ]
                    : [],
                )
                .join(" / ")}
            </small>
            <progress value={earned[i] ? n : count} max={n} />
          </div>
          {earned[i] ? (
            <Check />
          ) : (
            <small>
              {count}/{n}
            </small>
          )}
        </div>
      ))}
    </div>
  );
}
