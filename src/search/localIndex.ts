import type { NoteRecord, SearchHit } from "../types.js";

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^a-z0-9_]+/)
    .filter((t) => t.length >= 2);
}

/**
 * FR2: Local full-text search over titles, tags, and bodies with zero network calls.
 * Mirrors SQLite FTS5 ranking weights (title > tags > body).
 */
export function searchNotesLocal(notes: NoteRecord[], query: string, includeTrash = false): SearchHit[] {
  const terms = tokenize(query);
  if (terms.length === 0) return [];

  const hits: SearchHit[] = [];
  for (const note of notes) {
    if (!includeTrash && note.deletedAt) continue;

    const titleLower = note.title.toLowerCase();
    const tagsLower = note.tags.join(" ").toLowerCase();
    const bodyLower = note.body.toLowerCase();

    let score = 0;
    let matchedAll = true;
    for (const term of terms) {
      let termMatched = false;
      if (titleLower.includes(term)) {
        score += 10;
        termMatched = true;
      }
      if (tagsLower.includes(term)) {
        score += 6;
        termMatched = true;
      }
      if (bodyLower.includes(term)) {
        score += 2;
        termMatched = true;
      }
      if (!termMatched) {
        matchedAll = false;
        break;
      }
    }

    if (matchedAll && score > 0) {
      const firstTerm = terms[0]!;
      const idx = bodyLower.indexOf(firstTerm);
      const start = Math.max(0, idx - 36);
      const rawSnippet =
        idx >= 0 ? note.body.slice(start, start + 130).replace(/\s+/g, " ").trim() : note.body.slice(0, 120).replace(/\s+/g, " ").trim();

      hits.push({
        noteId: note.id,
        title: note.title,
        folder: note.folder,
        tags: note.tags,
        snippet: rawSnippet,
        score
      });
    }
  }

  return hits.sort((a, b) => b.score - a.score || a.title.localeCompare(b.title));
}
