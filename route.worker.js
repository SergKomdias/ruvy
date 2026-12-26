import { verify } from "./check-route";
self.onmessage = async ({ data }) => {
  try {
    self.postMessage(
      await verify(data, async (key) =>
        (await fetch("/tiles/" + key + ".pbf")).arrayBuffer(),
      ),
    );
  } catch {
    self.postMessage({ conflict: "data" });
  }
};
