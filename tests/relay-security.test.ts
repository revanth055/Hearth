import { describe, it, expect, beforeAll, afterAll } from "vitest";
import WebSocket from "ws";
import { RelayStore } from "../src/relay/store.js";
import { createHearthRelayServer } from "../src/relay/server.js";
import { deriveWorkspaceKey, encryptBytes } from "../src/crypto/envelope.js";
import { NoteCrdtDoc } from "../src/crdt/noteDoc.js";

function sendAndWait(ws: WebSocket, msg: object): Promise<Record<string, unknown>> {
  return new Promise((resolve) => {
    ws.once("message", (data) => {
      resolve(JSON.parse(data.toString("utf8")) as Record<string, unknown>);
    });
    ws.send(JSON.stringify(msg));
  });
}

describe("FR3 & FR6: Relay role enforcement and ciphertext-only storage", () => {
  const store = new RelayStore();
  let port = 0;
  let closeAll: () => Promise<void>;

  beforeAll(async () => {
    store.upsertMember({ workspaceId: "ws_1", userId: "u_editor", role: "editor", token: "tok_editor" });
    store.upsertMember({ workspaceId: "ws_1", userId: "u_reader", role: "reader", token: "tok_reader" });

    const { httpServer, wss } = createHearthRelayServer({ store });
    await new Promise<void>((resolve) => {
      httpServer.listen(0, "127.0.0.1", () => {
        port = (httpServer.address() as { port: number }).port;
        resolve();
      });
    });

    closeAll = async () => {
      wss.close();
      await new Promise<void>((r) => httpServer.close(() => r()));
    };
  });

  afterAll(async () => {
    await closeAll();
  });

  it("rejects write attempts from a reader role at the relay (FR3)", async () => {
    const ws = new WebSocket(`ws://127.0.0.1:${port}`);
    await new Promise<void>((r) => ws.once("open", () => r()));

    const authRes = await sendAndWait(ws, { type: "auth", workspaceId: "ws_1", token: "tok_reader" });
    expect(authRes.type).toBe("auth_ok");
    expect(authRes.role).toBe("reader");

    const writeRes = await sendAndWait(ws, {
      type: "push_update",
      noteId: "note_secret",
      ivBase64: "AAAA",
      tagBase64: "BBBB",
      ciphertextBase64: "CCCC"
    });
    expect(writeRes.type).toBe("error");
    expect(writeRes.code).toBe("FORBIDDEN_READER_WRITE");
    ws.close();
  });

  it("stores only ciphertext at rest with zero plaintext note content in relay storage (FR6)", async () => {
    const ws = new WebSocket(`ws://127.0.0.1:${port}`);
    await new Promise<void>((r) => ws.once("open", () => r()));

    await sendAndWait(ws, { type: "auth", workspaceId: "ws_1", token: "tok_editor" });

    const secretPhrase = "TOP_SECRET_SUBSTATION_CODE_9941";
    const doc = new NoteCrdtDoc(secretPhrase);
    const key = deriveWorkspaceKey("workspace-passphrase", "ws_1");
    const encrypted = encryptBytes(doc.encodeState(), key);

    const ack = await sendAndWait(ws, {
      type: "push_update",
      noteId: "note_secret",
      ...encrypted
    });
    expect(ack.type).toBe("ack");

    const rawDbDump = store.dumpRawSerializedState();
    expect(rawDbDump).not.toContain(secretPhrase);
    expect(rawDbDump).toContain(encrypted.ciphertextBase64);
    ws.close();
  });
});
