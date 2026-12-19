import type { NoteRecord } from "../types.js";

/**
 * FR5: Deterministic Markdown + YAML front matter serialization.
 * Round-tripping export -> import preserves the note body byte for byte.
 */
export function serializeNoteToMarkdown(note: NoteRecord): string {
  const escapedTitle = note.title.replace(/"/g, '\"');
  const escapedFolder = note.folder.replace(/"/g, '\"');
  const tagsYaml = note.tags.map((t) => `"${t.replace(/"/g, '\"')}"`).join(", ");

  const frontMatter = [
    "---",
    `id: "${note.id}"`,
    `title: "${escapedTitle}"`,
    `folder: "${escapedFolder}"`,
    `tags: [${tagsYaml}]`,
    `updatedAt: "${note.updatedAt}"`,
    "---",
    ""
  ].join("
");

  return `${frontMatter}${note.body}`;
}

export function parseMarkdownToNote(raw: string, workspaceId: string): NoteRecord {
  if (!raw.startsWith("---
")) {
    throw new Error("Missing YAML front matter header.");
  }
  const endIdx = raw.indexOf("
---
", 4);
  if (endIdx === -1) {
    throw new Error("Unterminated YAML front matter block.");
  }

  const headerText = raw.slice(4, endIdx);
  const body = raw.slice(endIdx + 5);

  const meta: Record<string, string> = {};
  for (const line of headerText.split("
")) {
    const colon = line.indexOf(":");
    if (colon === -1) continue;
    const key = line.slice(0, colon).trim();
    const value = line.slice(colon + 1).trim();
    meta[key] = value;
  }

  const unquote = (s = ""): string =>
    s.startsWith('"') && s.endsWith('"') ? s.slice(1, -1).replace(/\"/g, '"') : s;

  const rawTags = meta.tags ?? "[]";
  const tagsInner = rawTags.startsWith("[") && rawTags.endsWith("]") ? rawTags.slice(1, -1).trim() : "";
  const tags = tagsInner
    ? tagsInner.split(",").map((t) => unquote(t.trim())).filter(Boolean)
    : [];

  return {
    id: unquote(meta.id) || `note_${Date.now().toString(36)}`,
    workspaceId,
    title: unquote(meta.title) || "Untitled",
    folder: unquote(meta.folder) || "general",
    tags,
    body,
    updatedAt: unquote(meta.updatedAt) || new Date().toISOString(),
    deletedAt: null
  };
}

export function exportWorkspaceBundle(notes: NoteRecord[]): Record<string, string> {
  const files: Record<string, string> = {};
  for (const note of notes) {
    if (note.deletedAt) continue;
    const safeFolder = note.folder.replace(/[^a-zA-Z0-9/_-]/g, "").replace(/^\/|\/$/g, "") || "general";
    const safeSlug = note.id.replace(/[^a-zA-Z0-9_-]/g, "");
    files[`${safeFolder}/${safeSlug}.md`] = serializeNoteToMarkdown(note);
  }
  return files;
}
