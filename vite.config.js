import { communityHandler } from "./community.js";
import { chatHandler } from "./gemini.js";
export default ({ mode }) => {
  function connect(server) {
    server.middlewares.use("/api/chat", chatHandler(mode));
    server.middlewares.use("/api/ruvi", communityHandler());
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
