import { chatHandler } from "./gemini.js";
export default ({ mode }) => {
  function connect(server) {
    server.middlewares.use("/api/chat", chatHandler(mode));
  }
  return {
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
