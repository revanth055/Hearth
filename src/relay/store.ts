import { existsSync, readFileSync, writeFileSync } from "node:fs";
import type { EncryptedSnapshot, EncryptedUpdateEnvelope, MemberRole, WorkspaceMember } from "../types.js";

export interface RelayPersistedState {
  members: WorkspaceMember[];
  updates: Record<string, EncryptedUpdateEnvelope[]>;
  snapshots: Record<string, EncryptedSnapshot>;
}

export class RelayStore {
  private members: WorkspaceMember[] = [];
  private updates = new Map<string, EncryptedUpdateEnvelope[]>();
  private snapshots = new Map<string, EncryptedSnapshot>();

  constructor(private readonly filePath?: string) {
    if (filePath && existsSync(filePath)) {
      try {
        const parsed = JSON.parse(readFileSync(filePath, "utf8")) as RelayPersistedState;
        this.members = parsed.members ?? [];
        for (const [k, v] of Object.entries(parsed.updates ?? {})) {
          this.updates.set(k, v);
        }
        for (const [k, v] of Object.entries(parsed.snapshots ?? {})) {
          this.snapshots.set(k, v);
        }
      } catch {
        // Start clean if file is empty or unreadable
      }
    }
  }

  private persist(): void {
    if (!this.filePath) return;
    const payload: RelayPersistedState = {
      members: this.members,
      updates: Object.fromEntries(this.updates.entries()),
      snapshots: Object.fromEntries(this.snapshots.entries())
    };
    writeFileSync(this.filePath, JSON.stringify(payload, null, 2), "utf8");
  }

  upsertMember(member: WorkspaceMember): void {
    const idx = this.members.findIndex(
      (m) => m.workspaceId === member.workspaceId && m.userId === member.userId
    );
    if (idx >= 0) this.members[idx] = member;
    else this.members.push(member);
    this.persist();
  }

  authenticate(workspaceId: string, token: string): WorkspaceMember | undefined {
    return this.members.find((m) => m.workspaceId === workspaceId && m.token === token);
  }

  canWrite(role: MemberRole): boolean {
    return role === "owner" || role === "editor";
  }

  appendEncryptedUpdate(
    noteId: string,
    payload: { ivBase64: string; tagBase64: string; ciphertextBase64: string }
  ): EncryptedUpdateEnvelope {
    const list = this.updates.get(noteId) ?? [];
    const seq = (list[list.length - 1]?.seq ?? 0) + 1;
    const envelope: EncryptedUpdateEnvelope = {
      noteId,
      seq,
      ivBase64: payload.ivBase64,
      tagBase64: payload.tagBase64,
      ciphertextBase64: payload.ciphertextBase64,
      updatedAt: new Date().toISOString()
    };
    list.push(envelope);
    this.updates.set(noteId, list);
    this.persist();
    return envelope;
  }

  getUpdates(noteId: string, afterSeq = 0): EncryptedUpdateEnvelope[] {
    const list = this.updates.get(noteId) ?? [];
    return list.filter((u) => u.seq > afterSeq);
  }

  /**
   * Storage compaction: replaces accumulated update envelopes with a single encrypted snapshot
   * so relay storage grows with note size rather than edit count.
   */
  compactNote(
    noteId: string,
    snapshotPayload: { ivBase64: string; tagBase64: string; stateCiphertextBase64: string }
  ): EncryptedSnapshot {
    const prev = this.snapshots.get(noteId);
    const snapshot: EncryptedSnapshot = {
      noteId,
      version: (prev?.version ?? 0) + 1,
      ivBase64: snapshotPayload.ivBase64,
      tagBase64: snapshotPayload.tagBase64,
      stateCiphertextBase64: snapshotPayload.stateCiphertextBase64,
      compactedAt: new Date().toISOString()
    };
    this.snapshots.set(noteId, snapshot);
    this.updates.set(noteId, []);
    this.persist();
    return snapshot;
  }

  getSnapshot(noteId: string): EncryptedSnapshot | undefined {
    return this.snapshots.get(noteId);
  }

  dumpRawSerializedState(): string {
    return JSON.stringify({
      updates: Object.fromEntries(this.updates.entries()),
      snapshots: Object.fromEntries(this.snapshots.entries())
    });
  }
}
