import type { NoteRecord } from "../types.js";

const WIKI_LINK_REGEX = /\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g;

export interface ParsedWikiLink {
  targetTitle: string;
  displayLabel: string;
  exists: boolean;
  targetNoteId: string | null;
}

export function extractWikiLinks(body: string, existingNotes: NoteRecord[]): ParsedWikiLink[] {
  const byLowerTitle = new Map<string, NoteRecord>();
  for (const note of existingNotes) {
    if (!note.deletedAt) {
      byLowerTitle.set(note.title.trim().toLowerCase(), note);
    }
  }

  const results: ParsedWikiLink[] = [];
  WIKI_LINK_REGEX.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = WIKI_LINK_REGEX.exec(body)) !== null) {
    const targetTitle = (match[1] ?? "").trim();
    const displayLabel = (match[2] ?? targetTitle).trim();
    const found = byLowerTitle.get(targetTitle.toLowerCase());
    results.push({
      targetTitle,
      displayLabel,
      exists: Boolean(found),
      targetNoteId: found?.id ?? null
    });
  }
  return results;
}

/**
 * FR7: A wiki link to a missing note creates a placeholder note rather than throwing an error.
 */
export function resolveOrCreatePlaceholder(
  targetTitle: string,
  workspaceId: string,
  folder: string,
  existingNotes: NoteRecord[]
): { note: NoteRecord; createdPlaceholder: boolean } {
  const found = existingNotes.find(
    (n) => !n.deletedAt && n.title.trim().toLowerCase() === targetTitle.trim().toLowerCase()
  );
  if (found) {
    return { note: found, createdPlaceholder: false };
  }

  const slug = targetTitle
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

  const placeholder: NoteRecord = {
    id: `note_${slug || "untitled"}_${Date.now().toString(36)}`,
    workspaceId,
    title: targetTitle.trim(),
    folder,
    tags: ["draft"],
    body: `# ${targetTitle.trim()}

`,
    updatedAt: new Date().toISOString(),
    deletedAt: null
  };
  return { note: placeholder, createdPlaceholder: true };
}
