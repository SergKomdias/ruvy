import React, { useRef, useState } from "react";
import { Camera, Trash } from "@phosphor-icons/react";
import { tr } from "./locale";
export function AvatarPicker({ avatar, save }) {
  const input = useRef(),
    [error, E] = useState(false);
  async function change(e) {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    E(false);
    try {
      const image = await createImageBitmap(file);
      const side = Math.min(image.width, image.height);
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 256;
      canvas
        .getContext("2d")
        .drawImage(
          image,
          (image.width - side) / 2,
          (image.height - side) / 2,
          side,
          side,
          0,
          0,
          256,
          256,
        );
      image.close();
      await save(canvas.toDataURL("image/jpeg", 0.8));
    } catch {
      E(true);
    }
  }
  return (
    <div className="avatarPicker">
      <input
        hidden
        type="file"
        accept="image/*"
        ref={input}
        onChange={change}
      />
      <button className="pill" onClick={() => input.current.click()}>
        <Camera />
        {tr(avatar ? "Изменить фото" : "Выбрать фото")}
      </button>
      {avatar && (
        <button
          className="round"
          aria-label={tr("Удалить фото")}
          onClick={() => save(null)}
        >
          <Trash />
        </button>
      )}
      {error && <small role="alert">{tr("Не удалось сохранить")}</small>}
    </div>
  );
}
