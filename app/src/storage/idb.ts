import type { NoteRecord } from "../types";

const DB_NAME = "hearth_local_db";
const STORE_NAME = "notes";
const DB_VERSION = 1;

export const SEED_NOTES: NoteRecord[] = [
  {
    id: "note_gen_check",
    workspaceId: "ws_ops",
    title: "Generator Maintenance Checklist",
    folder: "field-ops",
    tags: ["power", "offline", "winter"],
    body: `# Generator Maintenance Checklist

Run this procedure before winter weather or extended site work.

1. Check engine oil level and coolant reservoir.
2. Inspect [[Battery Bank]] terminals for corrosion.
3. Verify transfer switch indicator lights.
4. Log runtime hours in [[Site Maintenance Log]].
`,
    updatedAt: "2026-12-18T00:15:00.000Z",
    deletedAt: null
  },
  {
    id: "note_sqlite_backup",
    workspaceId: "ws_ops",
    title: "SQLite Backup Procedure",
    folder: "engineering",
    tags: ["database", "backup"],
    body: `# SQLite Backup Procedure

All local CLI backups run against the on-device database without stopping reads.

\`\`\`bash
sqlite3 hearth.db ".backup 'hearth-backup.db'"
sha256sum hearth-backup.db
\`\`\`

Store encrypted archives on the secondary NAS documented in [[Relay Self-Hosting]].
`,
    updatedAt: "2026-12-18T00:30:00.000Z",
    deletedAt: null
  },
  {
    id: "note_relay_host",
    workspaceId: "ws_ops",
    title: "Relay Self-Hosting",
    folder: "engineering",
    tags: ["sync", "security"],
    body: `# Relay Self-Hosting

The sync relay stores only AES-256-GCM ciphertext envelopes. It cannot read note titles or bodies.

Start the relay with one command:

\`\`\`bash
HEARTH_SHARED_TOKEN="team-secret" docker compose up -d
\`\`\`

Metadata visible to the relay: workspace ID, note ID, user role, sequence numbers, and timestamps.
`,
    updatedAt: "2026-12-18T00:45:00.000Z",
    deletedAt: null
  }
];

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "id" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function loadAllLocalNotes(): Promise<NoteRecord[]> {
  try {
    const db = await openDb();
    const notes = await new Promise<NoteRecord[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => resolve(req.result as NoteRecord[]);
      req.onerror = () => reject(req.error);
    });
    if (notes.length > 0) return notes;
    for (const seed of SEED_NOTES) {
      await saveLocalNote(seed);
    }
    return SEED_NOTES;
  } catch {
    return SEED_NOTES;
  }
}

export async function saveLocalNote(note: NoteRecord): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).put(note);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Fallback gracefully in restricted environments
  }
}
