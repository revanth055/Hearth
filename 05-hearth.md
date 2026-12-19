# PRD: Hearth

**Repo:** `Hearth`
**One line:** A local-first team knowledge base with offline search, on-device storage, and sync between devices.
**Status:** Draft v1.0, 2026-12-18
**Target:** MVP in about 5 weeks, two people.

## 1. Problem

Team notes live in cloud tools that are slow on poor connections, unavailable offline, and hard to keep private. Teams that work in the field, or that care where their data is stored, want notes that open instantly, search locally, and sync when a connection returns.

## 2. Users

- **Small engineering or ops team** (3 to 30 people) who want a private wiki that works offline.
- **Self-hosting admin** who wants to run the sync server on their own machine or small VM.

## 3. Goals and non-goals

**Goals**
- Every read and write works offline.
- Edits from several devices converge to the same result with no manual merge.
- Search is local and fast.
- The sync server can be self-hosted with one command.

**Non-goals**
- Real-time cursors and presence in the MVP.
- A rich WYSIWYG editor. Markdown only.
- AI features of any kind.
- Public sharing or a public website.

## 4. MVP scope

1. **Notes:** markdown documents with folders, tags, and `[[wiki links]]`.
2. **Local store:** notes live on the device (IndexedDB in the browser; SQLite in the desktop or CLI build).
3. **Sync:** each note is a CRDT document (Yjs). Changes sync through a WebSocket relay you can self-host.
4. **Offline edits:** a change made offline is stored locally and sent when the connection returns.
5. **Local full-text search** over titles, tags, and bodies.
6. **Workspaces and roles:** owner, editor, reader.
7. **Export:** a zip of markdown files with front matter for tags.
8. **Sign-in:** magic link for the hosted relay. Self-hosted relays can use a shared token.

## 5. Functional requirements

- FR1: Two clients edit the same note offline, reconnect, and end with identical content.
- FR2: Search returns results with the device offline.
- FR3: A reader role cannot write to a note, enforced at the relay as well as in the UI.
- FR4: Deleting a note moves it to trash for 30 days before permanent removal on every device.
- FR5: Export produces the same markdown that the note contains, byte for byte, when re-imported.
- FR6: The relay stores only encrypted note updates at rest.
- FR7: A wiki link to a missing note creates a placeholder, not an error.

## 6. Non-functional requirements

- **Performance:** opening a note with 500 KB of text takes under 200 ms from local storage.
- **Storage:** the relay compacts update logs so storage grows with note size, not with edit count.
- **Privacy:** no analytics or third-party scripts in the app.
- **Install:** the relay starts with one command and a Docker image or single binary.

## 7. Data model (sketch)

- Local: `notes(id, workspace_id, title, folder, tags, updated_at, yjs_state)`, plus an FTS5 index.
- Relay: `workspaces(id, name)`, `members(workspace_id, user_id, role)`, `updates(note_id, seq, payload_ciphertext)`, `snapshots(note_id, version, state_ciphertext)`.

## 8. Stack

TypeScript, Yjs, a Node WebSocket relay, React with Vite as a PWA, SQLite with FTS5 (via `node:sqlite` for the CLI, or a WASM build in the browser). Vitest for unit tests and Playwright for end-to-end tests.

## 9. Acceptance criteria

- Property-based test: random interleavings of edits from three simulated clients converge to the same document.
- Offline test: search and reads work with the network disabled.
- Role test: a reader's write is rejected by the relay.
- Export round-trip test on a fixture workspace.
- Relay test: stored payloads are ciphertext (no plaintext note text in the database).
- Week 1 spike writes a one-page decision on Yjs versus Automerge with measured sync size for a 500 KB note.

## 10. Milestones

- **Week 1:** CRDT spike, local store, note model.
- **Week 2:** editor, folders, tags, wiki links, local search.
- **Week 3:** relay, sync, offline queue, convergence tests.
- **Week 4:** roles, trash, export, self-host packaging.
- **Week 5:** PWA install flow, end-to-end tests, docs, demo workspace.

## 11. Risks and open questions

- CRDT complexity and storage growth. The week 1 spike decides whether to keep the approach.
- Encryption design: MVP encrypts payloads with a workspace key that the relay never sees. Key sharing between members needs its own design. If it's too large, ship with relay-visible content and say so clearly.
- Mobile browsers limit background sync. Document the behavior.

## 12. Success signals

A working two-device sync demo, a convergence test suite, a self-host guide, and an honest note on what the relay can and cannot read.
