import { describe, it, expect } from "vitest";
import { exportWorkspaceBundle, parseMarkdownToNote, serializeNoteToMarkdown } from "../src/export/markdown.js";
import type { NoteRecord } from "../src/types.js";

describe("FR5: Byte-for-byte Markdown export and re-import round-trip", () => {
  it("produces identical markdown and body bytes after export and re-import", () => {
    const original: NoteRecord = {
      id: "note_runbook",
      workspaceId: "ws_ops",
      title: "Cold Weather Radio Check",
      folder: "field-ops",
      tags: ["radio", "winter"],
      body: "# Cold Weather Radio Check

1. Test VHF channel 16.
2. Confirm [[Spare Batteries]] charge.

```bash
echo "ok"
```
",
      updatedAt: "2026-12-18T01:00:00.000Z",
      deletedAt: null
    };

    const bundle = exportWorkspaceBundle([original]);
    const exportedMd = bundle["field-ops/note_runbook.md"]!;
    const reimported = parseMarkdownToNote(exportedMd, "ws_ops");
    const reexportedMd = serializeNoteToMarkdown(reimported);

    expect(reimported.body).toBe(original.body);
    expect(reimported.tags).toEqual(original.tags);
    expect(reexportedMd).toBe(exportedMd);
  });
});
