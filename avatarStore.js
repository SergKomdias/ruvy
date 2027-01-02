import { randomUUID } from "node:crypto";
export function saveAvatar(db, need, owner, data) {
  if (!data) {
    db.prepare("DELETE FROM avatars WHERE owner=?").run(owner);
    return null;
  }
  need(
    typeof data === "string" &&
      data.length < 90000 &&
      /^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]*={0,2}$/.test(data),
  );
  const bytes = Buffer.from(data.split(",")[1], "base64");
  need(bytes.length > 30);
  const id = randomUUID();
  db.prepare("INSERT OR REPLACE INTO avatars VALUES(?,?,?)").run(
    owner,
    id,
    bytes,
  );
  return "/api/ruvi/avatar/" + id;
}
