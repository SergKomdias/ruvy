import { AuthorTrust } from "./Trust";
import { AvatarPicker } from "./AvatarPicker";
import { Identity } from "./Rewards";
import { UsersThree, Trophy, Palette } from "@phosphor-icons/react";
import { tr } from "./locale";
import React, { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  ArrowLeft,
  Heart,
  User,
  CaretRight,
  Compass,
} from "@phosphor-icons/react";
import { cats } from "./places";
import { interests } from "./catalogue";
const ages = [
  "До 13",
  "13",
  "14",
  "15",
  "16",
  "17",
  "18–24",
  "25–34",
  "35–49",
  "50+",
];
function Preferences({ profile, update, step }) {
  return (
    <>
      {(!step || step === 1) && (
        <>
          <label className="field">
            {tr("Имя или ник")}
            <input
              autoComplete="nickname"
              maxLength={35}
              value={profile.name}
              placeholder={tr("Как к вам обращаться?")}
              onChange={(e) => update({ ...profile, name: e.target.value })}
            />
          </label>
          <h3>{tr("Возраст")}</h3>
          <div className="wrap ageRow">
            {ages.map((age) => (
              <button
                key={age}
                aria-pressed={age === profile.age}
                className={"pill " + (age === profile.age ? "yellow" : "")}
                onClick={() => update({ ...profile, age })}
              >
                {tr(age)}
              </button>
            ))}
          </div>
        </>
      )}
      {(!step || step === 2) && (
        <>
          {!step && <h3>{tr("Ваши интересы")}</h3>}
          <div className="wrap">
            {interests.slice(1).map((item, i) => {
              if (!item) return null;
              const [label, I, c] = item;
              const n = i + 1,
                chosen = profile.likes.includes(n);
              return (
                <button
                  key={label}
                  className={"pill " + (chosen ? "yellow" : "")}
                  aria-pressed={chosen}
                  onClick={() =>
                    update({
                      ...profile,
                      likes: chosen
                        ? profile.likes.filter((v) => v !== n)
                        : [...profile.likes, n],
                    })
                  }
                >
                  <I weight="fill" color={chosen ? "currentColor" : c} />
                  {tr(label)}
                </button>
              );
            })}
          </div>
        </>
      )}
    </>
  );
}
export function Welcome({ profile, done }) {
  const [draft, set] = useState(profile),
    [step, next] = useState(1);
  return (
    <section className="welcome">
      <div className="setup">
        <div className="steps">
          {step === 2 && (
            <button onClick={() => next(1)} aria-label={tr("Назад")}>
              <ArrowLeft />
            </button>
          )}
          <span>
            {tr("Шаг ")}
            {step}
            {tr(" из 2")}
          </span>
          <button onClick={() => done(profile)}>{tr("Пропустить")}</button>
        </div>
        <div className="progress">
          <i style={{ width: step * 50 + "%" }} />
        </div>
        <div key={step} className="fade">
          <div className="badge">
            {step === 1 ? <User weight="fill" /> : <Compass weight="fill" />}
          </div>
          <h1>
            {tr(step === 1 ? "Давайте знакомиться" : "Что вам интересно?")}
          </h1>
          <p>
            {tr(
              step === 1
                ? "Укажите имя и возрастную группу, чтобы настроить профиль. Данные останутся на этом устройстве."
                : "Выберите несколько вариантов. С них начнётся ваша подборка мест в Киеве.",
            )}
          </p>
          <Preferences profile={draft} update={set} step={step} />
          <button
            disabled={step === 1 && (!draft.age || !draft.name.trim())}
            className="primary yellow"
            onClick={() =>
              step === 1 ? next(2) : done({ ...draft, name: draft.name.trim() })
            }
          >
            {tr(step === 1 ? "Дальше" : "Открыть карту")}
            <ArrowRight />
          </button>
        </div>
      </div>
    </section>
  );
}
export function Profile({ x, profile, update, saved, open, go }) {
  return (
    <div className="profileBody">
      <Identity
        name={profile.name}
        look={x.rewards.look}
        subtitle={
          x.social.data.username && (
            <span className="userTag">@{x.social.data.username}</span>
          )
        }
      />
      <AvatarPicker
        avatar={x.rewards.look.avatar}
        save={(avatar) => x.rewards.wear({ ...x.rewards.look, avatar })}
      />
      {x.feed.trust && <AuthorTrust rep={x.feed.trust} />}
      <div className="settings">
        <button className="row" onClick={() => open("Оформление")}>
          <Palette />
          {tr("Оформление")}
          <CaretRight />
        </button>
        <button className="row" onClick={() => open("Друзья")}>
          <UsersThree />
          {tr("Друзья")}
          {x.social.data.friends.some((f) => f.status === "received") && (
            <span className="requestDot" />
          )}
          <CaretRight />
        </button>
        <button className="row" onClick={() => go("Достижения")}>
          <Trophy />
          {tr("Достижения")}
          <CaretRight />
        </button>
        <button className="row" onClick={() => go("Сообщество")}>
          <User />
          {tr("Сообщество")}
          <CaretRight />
        </button>
        <Preferences profile={profile} update={update} />
        <p>{tr("Изменения сохраняются на этом устройстве.")}</p>
        <button className="row" onClick={() => open("Избранное")}>
          <Heart />
          {tr("Избранное · ")}
          {saved.length}
          <CaretRight />
        </button>
        <button className="primary yellow" onClick={() => open("Подборка")}>
          {tr("Моя подборка")}
          <ArrowRight />
        </button>
      </div>
    </div>
  );
}
export function Popular({ card, items, go }) {
  const sorted = [7, 0, 4, 6, 1, 10, 2, 8, 3, 11]
    .map((i) => items.find((p) => p.id === i))
    .filter(Boolean);
  if (!sorted.length)
    return (
      <div className="popularBody">
        <h1>{tr("Популярное")}</h1>
        <p>{tr("Нет подходящих мест")}</p>
      </div>
    );
  return (
    <div className="popularBody">
      <h1>{tr("Популярное")}</h1>
      <div className="wrap popularLinks">
        {["Сегодня", "Вместе", "План на день", "Свайпы"].map((t) => (
          <button key={t} className="pill" onClick={() => go(t)}>
            {tr(t)}
          </button>
        ))}
      </div>
      <button className="feature" onClick={() => card(sorted[0])}>
        <img src={sorted[0].photo} alt={tr("")} />
        <span>
          <small>{tr("Выбор недели")}</small>
          {sorted[0].name}
        </span>
        <b>
          <ArrowRight />
        </b>
      </button>
      <h2>{tr("Идеи для прогулки")}</h2>
      <div className="gallery">
        {sorted.slice(1).map((p) => (
          <button key={p.id} onClick={() => card(p)}>
            <img loading="lazy" src={"/photos/" + p.id + ".jpg"} alt={tr("")} />
            <span>
              {p.name}
              <small>
                {p.time}
                {tr(" мин ·")}{" "}
                {tr(p.cost ? "около " + p.cost + " грн" : "Бесплатно")}
              </small>
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
export function Sheet({ children, close, title }) {
  const dialog = useRef(),
    start = useRef(),
    lock = useRef(false),
    timer = useRef();
  useEffect(() => {
    let el = dialog.current;
    el.showModal();
    return () => {
      clearTimeout(timer.current);
      el.close();
    };
  }, []);
  function dismiss() {
    if (lock.current) return;
    lock.current = true;
    const el = dialog.current;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return close();
    el.classList.add("leaving");
    timer.current = setTimeout(close, 210);
  }
  return (
    <dialog
      ref={dialog}
      className="sheet"
      aria-label={tr(title)}
      onCancel={(e) => {
        e.preventDefault();
        dismiss();
      }}
      onClick={(e) => {
        if (e.target === dialog.current) dismiss();
      }}
    >
      <div className="sheetBody">
        <button
          className="handle"
          aria-label={tr("Закрыть")}
          onClick={dismiss}
          onPointerDown={(e) => {
            start.current = e.clientY;
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            if (start.current !== undefined)
              dialog.current.style.setProperty(
                "--pull",
                Math.max(0, e.clientY - start.current) + "px",
              );
          }}
          onPointerUp={(e) => {
            if (e.clientY - start.current > 45) dismiss();
            else dialog.current.style.removeProperty("--pull");
            start.current = undefined;
          }}
          onPointerCancel={() => {
            start.current = undefined;
            dialog.current.style.removeProperty("--pull");
          }}
        >
          <i />
        </button>
        <aside>{children}</aside>
      </div>
    </dialog>
  );
}
