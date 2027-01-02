import React, { useState, useEffect } from "react";
import { Images, X, CaretLeft, CaretRight } from "@phosphor-icons/react";
import { tr } from "./locale";
export function SharedPhotos({ room, execute }) {
  const [photos, P] = useState(),
    [index, I] = useState(null),
    [error, E] = useState(false);
  useEffect(() => {
    let live = true;
    execute("photos", { id: room.id })
      .then((rows) => {
        if (live)
          P(
            rows.map((r) =>
              room.demo ? r.file : "/api/ruvi/attachment/" + r.file,
            ),
          );
      })
      .catch(() => {
        if (live) E(true);
      });
    return () => {
      live = false;
    };
  }, [room.id, room.messages.at(-1)?.id]);
  if (!photos?.length)
    return (
      <div className="noPictures">
        <Images size={38} />
        {tr(
          error
            ? "Данные недоступны"
            : photos
              ? "Здесь появятся фотографии из чата"
              : "Загрузка",
        )}
      </div>
    );
  return (
    <>
      <div className="sharedGrid">
        {photos.map((url, i) => (
          <button key={i} onClick={() => I(i)}>
            <img loading="lazy" src={url} alt={tr("Фото") + " " + (i + 1)} />
          </button>
        ))}
      </div>
      {index !== null && photos[index] && (
        <dialog
          className="photoScreen"
          ref={(el) => {
            if (el && !el.open) el.showModal();
          }}
          onCancel={(e) => {
            e.stopPropagation();
            I(null);
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowRight" && index < photos.length - 1)
              I(index + 1);
            if (e.key === "ArrowLeft" && index) I(index - 1);
          }}
        >
          <img src={photos[index]} alt={tr("Фото")} key={index} />
          <button
            className="round"
            aria-label={tr("Закрыть")}
            onClick={() => I(null)}
          >
            <X />
          </button>
          <footer>
            <button
              className="round"
              aria-label={tr("Назад")}
              disabled={!index}
              onClick={() => I(index - 1)}
            >
              <CaretLeft />
            </button>
            <span>
              {index + 1} / {photos.length}
            </span>
            <button
              className="round"
              aria-label={tr("Далее")}
              disabled={index === photos.length - 1}
              onClick={() => I(index + 1)}
            >
              <CaretRight />
            </button>
          </footer>
        </dialog>
      )}
    </>
  );
}
