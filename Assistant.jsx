import { tr } from "./locale";
import React, { useState, useEffect, useRef } from "react";
import { ArrowUp, Sparkle, CaretRight } from "@phosphor-icons/react";
import { interests, formatPrice } from "./catalogue";
import { cats } from "./places";

export function recommended(profile, saved, items, history = [], choices = {}) {
  const weights = Array(10).fill(0);
  const extras = [5, 3, 3, 3, 2, 6, 4, 8, 3, 3, 2, 4, 1, null, 5];
  for (const id of profile.likes) {
    const c = id >= 10 ? extras[id - 10] : id;
    if (c) weights[c] += id >= 10 ? 3 : 4;
  }
  for (const item of items)
    if (saved.includes(item.id)) weights[item.category] += 1;
  const viewed = Array(10).fill(0);
  for (const x of history) if (x.positive) viewed[x.cat]++;
  for (let i = 1; i < 10; i++) weights[i] += Math.min(7, viewed[i] * 1.25);
  for (const [key, value] of Object.entries(choices))
    if (value === 1) weights[Number(key.split("/")[0])] += 5;
  const fallback = +profile.age > 0 && +profile.age < 18 ? 5 : 9;
  weights[fallback] += 0.1;
  return weights.indexOf(Math.max(...weights));
}
export function roll(e) {
  const die = e.currentTarget.querySelector("svg");
  if (
    matchMedia("(prefers-reduced-motion: reduce)").matches ||
    die.getAnimations().length
  )
    return;
  die.animate(
    [
      { transform: "rotate(0)" },
      { transform: "translateY(-3px) rotate(190deg)", offset: 0.45 },
      { transform: "rotate(360deg)" },
    ],
    { duration: 720, easing: "cubic-bezier(.24,.7,.3,1)" },
  );
}
export function useAssistant() {
  const [history, set] = useState([]),
    [draft, edit] = useState(""),
    [pending, wait] = useState(false);
  return { history, set, draft, edit, pending, wait };
}
export function Assistant({
  chat,
  items,
  profile,
  cat,
  filters,
  budget,
  people,
  hours,
  card,
}) {
  const { history, set, draft, edit, pending, wait } = chat;
  const log = useRef();
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [history, pending]);
  async function ask(query) {
    const text = query.trim();
    if (!text || pending) return;
    const dialogue = [
      ...history.filter((x) => !x.error),
      { role: "user", text },
    ];
    set(dialogue);
    edit("");
    wait(true);
    try {
      const terms = dialogue
        .filter((x) => x.role === "user")
        .slice(-2)
        .map((x) => x.text)
        .join(" ")
        .toLowerCase()
        .split(/[^а-яёіїєa-z0-9]+/)
        .filter((x) => x.length >= 4)
        .map((x) => x.slice(0, 5));
      const matches = items.filter((p) => !p.restricted);
      const likely = matches
        .map((p) => {
          const label = [p.name, p.kind, p.address, p.description, ...p.tags]
            .join(" ")
            .toLowerCase();
          return [
            p,
            terms.reduce((score, t) => score + Number(label.includes(t)), 0),
          ];
        })
        .filter((x) => x[1])
        .sort((a, b) => b[1] - a[1])
        .slice(0, 15)
        .map((x) => x[0]);
      const candidates = [
        ...new Set([
          ...likely,
          ...matches.filter((x) => x.category === cat).slice(0, 5),
          ...cats
            .slice(1)
            .flatMap((_, i) =>
              matches.filter((x) => x.category === i + 1).slice(0, 4),
            ),
        ]),
      ];
      const places = candidates.map((p) => ({
        id: String(p.id),
        name: p.name,
        kind: p.kind,
        address: p.address?.slice(0, 80),
        price: formatPrice(p),
        hours: p.hours?.slice(0, 70),
        minutes: p.time,
        about: p.description?.slice(0, 110),
      }));
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          places,
          preferences: {
            likes: profile.likes.map((i) => interests[i]?.[0]),
            category: cats[cat][0],
            filters,
            budget,
            people,
            hours,
          },
          dialogue: dialogue
            .map(({ role, text }) => ({ role, text }))
            .slice(-9),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        set([...dialogue, { error: true, text: data.error }]);
        return;
      }
      set([
        ...dialogue,
        {
          role: "model",
          text: data.reply,
          cards: data.ids
            .map((id) => candidates.find((p) => String(p.id) === id))
            .filter(Boolean),
        },
      ]);
    } catch {
      set([
        ...dialogue,
        { error: true, text: "Нет связи с помощником. Попробуйте ещё раз." },
      ]);
    } finally {
      wait(false);
    }
  }
  return (
    <div className="assistant fade">
      <div className="chatLog" ref={log} aria-live="polite">
        {!history.length && (
          <>
            <h3>{tr("Какие планы на сегодня?")}</h3>
            <p>
              {tr(
                "Расскажите, с кем идёте, сколько есть времени и какой бюджет.",
              )}
            </p>
            <div className="prompts">
              {[
                "Где погулять бесплатно?",
                "Свидание на двоих до 1000 грн",
                "Куда пойти с детьми в дождь?",
              ].map((t) => (
                <button className="prompt" key={t} onClick={() => ask(tr(t))}>
                  {tr(t)}
                </button>
              ))}
            </div>
          </>
        )}
        {history.map((x, i) => (
          <div key={i} className={"bubble fade " + (x.role || "")}>
            {x.error ? tr(x.text) : x.text}
            {x.cards?.map((p) => (
              <button key={p.id} className="row" onClick={() => card(p)}>
                {p.name}
                <CaretRight />
              </button>
            ))}
          </div>
        ))}
        {pending && (
          <p className="thinking">
            <Sparkle weight="fill" />
            {tr(" Подбираю места…")}
          </p>
        )}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          ask(draft);
        }}
      >
        <input
          value={draft}
          onChange={(e) => edit(e.target.value)}
          maxLength={700}
          placeholder={tr("Спросить у Gemini")}
          aria-label={tr("Сообщение для ИИ")}
        />
        <button
          className="round yellow"
          aria-label={tr("Отправить")}
          disabled={!draft.trim() || pending}
        >
          <ArrowUp />
        </button>
      </form>
      <small>
        {tr(
          "Gemini получает сообщения, интересы и параметры подбора. Проверяйте цены и часы работы.",
        )}
      </small>
    </div>
  );
}
