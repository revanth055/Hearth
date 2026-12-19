import type { NoteRecord } from "../types.js";

export const TRASH_RETENTION_DAYS = 30;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * FR4: Deleting a note moves it to trash for 30 days before permanent removal.
 */
export function moveNoteToTrash(note: NoteRecord, now = new Date()): NoteRecord {
  return {
    ...note,
    deletedAt: now.toISOString(),
    updatedAt: now.toISOString()
  };
}

export function restoreNoteFromTrash(note: NoteRecord, now = new Date()): NoteRecord {
  return {
    ...note,
    deletedAt: null,
    updatedAt: now.toISOString()
  };
}

export function isExpiredInTrash(note: NoteRecord, now = new Date()): boolean {
  if (!note.deletedAt) return false;
  const deletedMs = Date.parse(note.deletedAt);
  if (Number.isNaN(deletedMs)) return false;
  return now.getTime() - deletedMs >= TRASH_RETENTION_DAYS * MS_PER_DAY;
}

export function purgeExpiredTrash(notes: NoteRecord[], now = new Date()): {
  kept: NoteRecord[];
  purgedIds: string[];
} {
  const kept: NoteRecord[] = [];
  const purgedIds: string[] = [];
  for (const n of notes) {
    if (isExpiredInTrash(n, now)) {
      purgedIds.push(n.id);
    } else {
      kept.push(n);
    }
  }
  return { kept, purgedIds };
}
