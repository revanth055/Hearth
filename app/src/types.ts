export type MemberRole = "owner" | "editor" | "reader";

export interface NoteRecord {
  id: string;
  workspaceId: string;
  title: string;
  folder: string;
  tags: string[];
  body: string;
  updatedAt: string;
  deletedAt: string | null;
}
