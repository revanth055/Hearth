export type MemberRole = "owner" | "editor" | "reader";

export interface NoteRecord {
  id: string;
  workspaceId: string;
  title: string;
  folder: string;
  tags: string[];
  body: string;
  updatedAt: string;
  deletedAt: string | null; // FR4: 30-day trash window
  yjsStateBase64?: string;
}

export interface SearchHit {
  noteId: string;
  title: string;
  folder: string;
  tags: string[];
  snippet: string;
  score: number;
}

export interface WorkspaceMember {
  workspaceId: string;
  userId: string;
  role: MemberRole;
  token: string;
}

export interface EncryptedUpdateEnvelope {
  noteId: string;
  seq: number;
  ivBase64: string;
  tagBase64: string;
  ciphertextBase64: string;
  updatedAt: string;
}

export interface EncryptedSnapshot {
  noteId: string;
  version: number;
  ivBase64: string;
  tagBase64: string;
  stateCiphertextBase64: string;
  compactedAt: string;
}
