import { communityHandler } from "./community.js";
import { chatHandler } from "./gemini.js";
import express from "express";
import { resolve } from "node:path";
export default ({ mode }) => {
  function connect(server) {
    server.middlewares.use("/api/chat", chatHandler(mode));
    server.middlewares.use("/api/ruvi", communityHandler());
    // Public tunnels get the built app only. Keep Vite's source and HMR
    // endpoints restricted to local development hosts.
    const files = express.static(
      resolve(server.config.root, server.config.build.outDir),
      {
        dotfiles: "deny",
        setHeaders(res, file) {
          if (file.endsWith(".html") || file.endsWith("sw.js"))
            res.setHeader("Cache-Control", "no-cache");
        },
      },
    );
    server.middlewares.use((req, res, next) => {
      if (
        /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(
          req.headers.host || "",
        ) &&
        !req.headers["x-forwarded-host"] &&
        !req.headers.forwarded &&
        !req.headers["x-forwarded-for"]
      )
        return next();
      files(req, res, () => {
        res.statusCode = 404;
        res.end("Not found");
      });
    });
  }
  return {
    server: { allowedHosts: true },
    preview: { allowedHosts: true },
    optimizeDeps: { exclude: ["maplibre-gl"] },
    plugins: [
      {
        name: "ruvi-chat",
        configureServer: connect,
        configurePreviewServer: connect,
      },
    ],
  };
};
