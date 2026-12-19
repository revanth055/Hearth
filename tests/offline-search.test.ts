import { describe, it, expect } from "vitest";
import { searchNotesLocal } from "../src/search/localIndex.js";
import { resolveOrCreatePlaceholder } from "../src/notes/wikiLinks.js";
import { moveNoteToTrash, purgeExpiredTrash } from "../src/notes/trash.js";
import type { NoteRecord } from "../src/types.js";

const FIXTURE_NOTES: NoteRecord[] = [
  {
    id: "note_1",
    workspaceId: "ws_ops",
    title: "Generator Maintenance Checklist",
    folder: "field-ops",
    tags: ["power", "offline"],
    body: "Check oil level and inspect [[Battery Bank]] terminals before winter storms.",
    updatedAt: "2026-12-18T00:00:00.000Z",
    deletedAt: null
  },
  {
    id: "note_2",
    workspaceId: "ws_ops",
    title: "SQLite Backup Procedure",
    folder: "engineering",
    tags: ["database", "backup"],
    body: "Run sqlite3 .backup command nightly and verify checksums.",
    updatedAt: "2026-12-18T00:00:00.000Z",
    deletedAt: null
  }
];

describe("FR2, FR4, FR7: Offline search, 30-day trash, and wiki-link placeholders", () => {
  it("returns ranked search results locally without any network access", () => {
    const hits = searchNotesLocal(FIXTURE_NOTES, "generator oil");
    expect(hits).toHaveLength(1);
    expect(hits[0]?.noteId).toBe("note_1");
  });

  it("creates a placeholder note when a wiki link points to a missing note (FR7)", () => {
    const res = resolveOrCreatePlaceholder("Battery Bank", "ws_ops", "field-ops", FIXTURE_NOTES);
    expect(res.createdPlaceholder).toBe(true);
    expect(res.note.title).toBe("Battery Bank");
  });

  it("keeps deleted notes in trash for 30 days and purges after 30 days (FR4)", () => {
    const t0 = new Date("2026-12-01T00:00:00.000Z");
    const trashed = moveNoteToTrash(FIXTURE_NOTES[0]!, t0);

    const day29 = new Date("2026-12-30T00:00:00.000Z");
    expect(purgeExpiredTrash([trashed], day29).purgedIds).toHaveLength(0);

    const day31 = new Date("2027-01-01T00:00:00.000Z");
    expect(purgeExpiredTrash([trashed], day31).purgedIds).toEqual(["note_1"]);
  });
});
