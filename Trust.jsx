import React, { useState } from "react";
import { tr } from "./locale";
import { call } from "./explore";
import { Star, SealCheck } from "@phosphor-icons/react";

export function AuthorTrust({ rep = {} }) {
  return (
    <span className="authorTrust">
      {rep.trusted && <SealCheck weight="fill" />}
      {tr(rep.trusted ? "Доверенный автор" : "Нет подтверждения")} ·{" "}
      {rep.count
        ? rep.score.toFixed(1) + "/5 (" + rep.count + ")"
        : tr("Нет оценок")}
    </span>
  );
}
export function Trust({ x, post, place = false, brief = false }) {
  const [values, V] = useState(post.answers || [0, 0, 0]),
    [saved, S] = useState(!!post.answers),
    [error, E] = useState(false),
    [busy, B] = useState(false);
  const rep = post.trust || {};
  return (
    <section className="trustBlock">
      <strong>
        {tr(place ? "Место не проверено" : "Маршрут не проверен")}
      </strong>
      <div>
        {post.name} · <AuthorTrust rep={rep} />
      </div>
      {!brief && post.id && post.owner !== x.feed.me && (
        <details>
          <summary>
            {tr(
              saved
                ? "Оценка сохранена"
                : place
                  ? "Оценить место"
                  : "Оценить маршрут",
            )}
          </summary>
          {(place
            ? ["Место существует?", "Описание точное?", "Было интересно?"]
            : [
                "Все остановки существуют?",
                "Маршрут удобно пройти?",
                "Было интересно?",
              ]
          ).map((q, i) => (
            <div key={q}>
              {tr(q)}
              <div className="trustStars">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    aria-label={String(n)}
                    onClick={() => {
                      V(values.map((v, k) => (k === i ? n : v)));
                      S(false);
                    }}
                  >
                    <Star weight={values[i] >= n ? "fill" : "regular"} />
                  </button>
                ))}
              </div>
            </div>
          ))}
          {error && <p>{tr("Не удалось сохранить")}</p>}
          <button
            className="pill yellow"
            disabled={saved || busy || values.includes(0)}
            onClick={async () => {
              B(true);
              E(false);
              try {
                x.update(
                  await call("assess", { id: post.id, answers: values }),
                );
                S(true);
              } catch {
                E(true);
              } finally {
                B(false);
              }
            }}
          >
            {tr("Сохранить")}
          </button>
        </details>
      )}
    </section>
  );
}
