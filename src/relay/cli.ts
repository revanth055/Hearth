import { RelayStore } from "./store.js";
import { createHearthRelayServer } from "./server.js";

const port = Number(process.env.HEARTH_PORT ?? 8788);
const dataFile = process.env.HEARTH_DATA_FILE;
const sharedToken = process.env.HEARTH_SHARED_TOKEN ?? "dev-shared-token";

const store = new RelayStore(dataFile);
store.upsertMember({
  workspaceId: "ws_ops",
  userId: "usr_owner",
  role: "owner",
  token: sharedToken
});
store.upsertMember({
  workspaceId: "ws_ops",
  userId: "usr_reader",
  role: "reader",
  token: `${sharedToken}-readonly`
});

const { httpServer } = createHearthRelayServer({ store });
httpServer.listen(port, () => {
  console.log(`[hearth-relay] listening on ws://127.0.0.1:${port}`);
  console.log(`[hearth-relay] health check at http://127.0.0.1:${port}/health`);
});
