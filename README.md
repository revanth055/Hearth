# Hearth

A local-first team knowledge base with offline search, on-device storage, and sync between devices.

## What is included

1. **Markdown notes**: Folders, tags, and `[[wiki links]]`. Clicking a wiki link to a missing note creates a placeholder note instead of an error (FR7).
2. **On-device storage and offline search**: Notes live in IndexedDB in the browser and search runs locally over titles, tags, and bodies with zero network calls (FR2).
3. **CRDT sync with Yjs**: Multiple devices edit the same note offline and converge to identical content when reconnected (FR1).
4. **Encrypted WebSocket relay**: Stores only AES-256-GCM ciphertext envelopes at rest (FR6), enforces `owner`, `editor`, and `reader` roles at the relay (FR3), and supports snapshot compaction.
5. **30-day trash**: Deleted notes move to trash for 30 days before permanent removal (FR4).
6. **Byte-for-byte Markdown export**: Export notes as Markdown files with YAML front matter that round-trip cleanly on re-import (FR5).

## Quick start

```bash
npm install
npm test
```

### Run the local PWA and sync relay

```bash
# Terminal 1: Start the self-hosted WebSocket relay
npm run relay

# Terminal 2: Start the React + Vite PWA
cd app && npm install && npm run dev
```

Open `http://localhost:5173`. Toggle **Work offline** in the top bar to test offline editing, local search, and queued sync reconnection.

## Documentation

- `docs/CRDT_DECISION.md`: Week 1 decision on Yjs vs Automerge.
- `docs/SELF_HOSTING.md`: One-command Docker setup, mobile background sync limits, and what the relay can and cannot read.
