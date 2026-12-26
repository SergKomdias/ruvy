import express from "express";
import { networkInterfaces } from "node:os";
import { communityHandler } from "./community.js";
import { chatHandler } from "./gemini.js";
const app = express(),
  lan = process.argv.includes("--lan"),
  port = Number(process.env.PORT || 4175);
app.disable("x-powered-by");
app.use(
  "/api/chat",
  (req, res, next) => {
    if (lan && process.env.ALLOW_LAN_AI !== "1")
      return res
        .status(403)
        .json({ error: "Gemini доступен только на локальном сервере." });
    next();
  },
  chatHandler("production"),
);
app.use("/api/ruvi", communityHandler(process.env.RUVI_DB));
app.use(
  express.static("dist", {
    dotfiles: "deny",
    setHeaders(res, file) {
      if (file.endsWith("sw.js") || file.endsWith(".html"))
        res.setHeader("Cache-Control", "no-cache");
    },
  }),
);
app.listen(port, lan ? "0.0.0.0" : "127.0.0.1", () => {
  console.log("ruvi. http://127.0.0.1:" + port);
  if (lan)
    for (const net of Object.values(networkInterfaces()).flat())
      if (net.family === "IPv4" && !net.internal)
        console.log("http://" + net.address + ":" + port);
});
