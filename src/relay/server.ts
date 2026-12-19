import http from "node:http";
import { WebSocketServer, type WebSocket } from "ws";
import { RelayStore } from "./store.js";
import type { WorkspaceMember } from "../types.js";

export interface RelayServerOptions {
  store: RelayStore;
}

interface RelayMessage {
  type: "auth" | "push_update" | "pull_updates" | "compact_snapshot";
  workspaceId?: string;
  token?: string;
  noteId?: string;
  afterSeq?: number;
  ivBase64?: string;
  tagBase64?: string;
  ciphertextBase64?: string;
}

export function createHearthRelayServer(options: RelayServerOptions): {
  httpServer: http.Server;
  wss: WebSocketServer;
} {
  const { store } = options;

  const httpServer = http.createServer((req, res) => {
    if (req.method === "GET" && req.url === "/health") {
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ status: "ok", encryptedAtRest: true }));
      return;
    }
    res.writeHead(404, { "content-type": "application/json" });
    res.end(JSON.stringify({ error: "Not found" }));
  });

  const wss = new WebSocketServer({ server: httpServer });
  const clientSessions = new Map<WebSocket, WorkspaceMember>();

  wss.on("connection", (ws) => {
    ws.on("message", (raw) => {
      let msg: RelayMessage;
      try {
        msg = JSON.parse(raw.toString("utf8")) as RelayMessage;
      } catch {
        ws.send(JSON.stringify({ type: "error", code: "INVALID_JSON" }));
        return;
      }

      if (msg.type === "auth") {
        if (!msg.workspaceId || !msg.token) {
          ws.send(JSON.stringify({ type: "error", code: "AUTH_REQUIRED" }));
          return;
        }
        const member = store.authenticate(msg.workspaceId, msg.token);
        if (!member) {
          ws.send(JSON.stringify({ type: "error", code: "INVALID_TOKEN" }));
          return;
        }
        clientSessions.set(ws, member);
        ws.send(JSON.stringify({ type: "auth_ok", role: member.role, userId: member.userId }));
        return;
      }

      const member = clientSessions.get(ws);
      if (!member) {
        ws.send(JSON.stringify({ type: "error", code: "UNAUTHENTICATED" }));
        return;
      }

      if (msg.type === "push_update") {
        // FR3: Enforce reader read-only restriction at the relay
        if (!store.canWrite(member.role)) {
          ws.send(
            JSON.stringify({
              type: "error",
              code: "FORBIDDEN_READER_WRITE",
              message: "Reader role cannot write updates to this workspace."
            })
          );
          return;
        }

        if (!msg.noteId || !msg.ivBase64 || !msg.tagBase64 || !msg.ciphertextBase64) {
          ws.send(JSON.stringify({ type: "error", code: "INVALID_ENVELOPE" }));
          return;
        }

        const envelope = store.appendEncryptedUpdate(msg.noteId, {
          ivBase64: msg.ivBase64,
          tagBase64: msg.tagBase64,
          ciphertextBase64: msg.ciphertextBase64
        });

        ws.send(JSON.stringify({ type: "ack", noteId: msg.noteId, seq: envelope.seq }));

        // Broadcast encrypted envelope to other authenticated peers in the same workspace
        for (const [peer, peerSession] of clientSessions.entries()) {
          if (peer !== ws && peer.readyState === peer.OPEN && peerSession.workspaceId === member.workspaceId) {
            peer.send(JSON.stringify({ type: "update", envelope }));
          }
        }
        return;
      }

      if (msg.type === "pull_updates") {
        if (!msg.noteId) {
          ws.send(JSON.stringify({ type: "error", code: "MISSING_NOTE_ID" }));
          return;
        }
        const snapshot = store.getSnapshot(msg.noteId) ?? null;
        const updates = store.getUpdates(msg.noteId, msg.afterSeq ?? 0);
        ws.send(JSON.stringify({ type: "sync_state", noteId: msg.noteId, snapshot, updates }));
        return;
      }

      if (msg.type === "compact_snapshot") {
        if (!store.canWrite(member.role)) {
          ws.send(JSON.stringify({ type: "error", code: "FORBIDDEN_READER_WRITE" }));
          return;
        }
        if (!msg.noteId || !msg.ivBase64 || !msg.tagBase64 || !msg.ciphertextBase64) {
          ws.send(JSON.stringify({ type: "error", code: "INVALID_SNAPSHOT" }));
          return;
        }
        const snapshot = store.compactNote(msg.noteId, {
          ivBase64: msg.ivBase64,
          tagBase64: msg.tagBase64,
          stateCiphertextBase64: msg.ciphertextBase64
        });
        ws.send(JSON.stringify({ type: "compacted", snapshot }));
      }
    });

    ws.on("close", () => {
      clientSessions.delete(ws);
    });
  });

  return { httpServer, wss };
}
