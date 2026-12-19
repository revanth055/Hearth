# Self-Hosting the Hearth Sync Relay

## Start with one command (Docker)

```bash
HEARTH_SHARED_TOKEN="replace-with-your-team-token" docker compose up -d
```

The relay listens on `ws://127.0.0.1:8788` and exposes a health check at `http://127.0.0.1:8788/health`.

## Start without Docker (Node 22+)

```bash
npm install
HEARTH_SHARED_TOKEN="replace-with-your-team-token" npm run relay
```

## What the relay can and cannot read

Be clear about the trust boundary of the MVP encryption design:

- **What the relay cannot read:** Note titles, bodies, and CRDT edit payloads. Clients encrypt every Yjs update with AES-256-GCM using a workspace key derived locally on the device. The relay stores only ciphertext, IVs, and authentication tags.
- **What the relay can see:** Metadata required to route and store updates, including `workspaceId`, `noteId`, `userId`, member role (`owner`, `editor`, `reader`), sequence numbers, payload sizes, and timestamps.
- **Key sharing note:** Members must share the workspace passphrase out of band (for example, via a password manager or in-person QR code). Automated key rotation is out of scope for the MVP.

## Mobile browser background sync note

iOS Safari and some mobile browsers suspend WebSockets and restrict background sync when a tab is closed. Edits made offline are always saved to IndexedDB on the device and sync automatically the next time the app is opened with a connection.
