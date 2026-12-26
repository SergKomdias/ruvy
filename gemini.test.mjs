import test from "node:test";
import assert from "node:assert/strict";
import { Readable } from "node:stream";
import { chatHandler } from "./gemini.js";
async function run(settings, request) {
  const req = Readable.from([
    JSON.stringify({
      places: [{ id: 0 }],
      dialogue: [{ role: "user", text: "Что посмотреть?" }],
    }),
  ]);
  Object.assign(req, {
    method: "POST",
    headers: { "content-type": "application/json" },
  });
  let status, body;
  await chatHandler(
    "test",
    request,
    () => settings,
  )(req, {
    writeHead(code) {
      status = code;
    },
    end(data) {
      body = JSON.parse(data);
    },
  });
  return { status, body };
}
test("Без ключа не отправляет сообщения", async () => {
  const result = await run({}, () => {
    throw Error();
  });
  assert.equal(result.status, 503);
});
test("Чат отдаёт только известные карточки и не раскрывает ключ", async () => {
  const result = await run(
    { GEMINI_API_KEY: "test_secret" },
    async (url, options) => {
      assert.equal(options.headers["x-goog-api-key"], "test_secret");
      assert.equal(url.includes("test_secret"), false);
      assert.equal(JSON.parse(options.body).contents.at(-1).role, "user");
      return Response.json({
        candidates: [
          {
            content: {
              parts: [
                {
                  text: JSON.stringify({
                    reply: "Прогулка",
                    ids: ["0", 0, "x"],
                  }),
                },
              ],
            },
          },
        ],
      });
    },
  );
  assert.deepEqual(result, {
    status: 200,
    body: { reply: "Прогулка", ids: ["0"] },
  });
});
test("Обрабатывает лимит запросов", async () => {
  const result = await run(
    { GEMINI_API_KEY: "test_secret" },
    async () => new Response("", { status: 429 }),
  );
  assert.equal(result.status, 502);
  assert.match(result.body.error, /Лимит/);
});
