import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import {
  Search,
  Plus,
  Trash2,
  RotateCcw,
  Download,
  Wifi,
  WifiOff,
  Lock,
  Link2,
  Eye,
  Edit3,
  Terminal,
  Sparkles,
  FileText,
  ChevronDown
} from "lucide-react";
import type { MemberRole, NoteRecord } from "./types";
import { loadAllLocalNotes, saveLocalNote } from "./storage/idb";

const FOLDER_COLORS = ["#2a48e0", "#ef4b32", "#8fe3c0", "#ffd45c", "#a8dcff", "#ffb38a"];
const TAG_CLASSES = ["st8-butter", "st8-sky", "st8-mint", "st8-peach"];

function serializeMarkdown(note: NoteRecord): string {
  const tagsYaml = note.tags.map((t) => `"${t}"`).join(", ");
  return [
    "---",
    `id: "${note.id}"`,
    `title: "${note.title.replace(/"/g, '\\"')}"`,
    `folder: "${note.folder}"`,
    `tags: [${tagsYaml}]`,
    `updatedAt: "${note.updatedAt}"`,
    "---",
    "",
    note.body
  ].join("\n");
}

function extractLinks(body: string): string[] {
  const matches: string[] = [];
  const regex = /\[\[([^\]|]+)(?:\|[^\]]+)?\]\]/g;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(body)) !== null) {
    const target = (m[1] ?? "").trim();
    if (target && !matches.includes(target)) {
      matches.push(target);
    }
  }
  return matches;
}

function getSnippet(body: string, title: string): string {
  const clean = body
    .replace(/```[\s\S]*?```/g, "")
    .replace(/^#+\s*/gm, "")
    .replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, "$2$1")
    .trim();
  const normalizedTitle = title.trim().toLowerCase();
  const firstLine =
    clean
      .split("\n")
      .map((l) => l.trim())
      .find((l) => l.length > 0 && l.toLowerCase() !== normalizedTitle) ?? "";
  return firstLine || "Empty note — start typing...";
}

function formatShortDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric"
    });
  } catch {
    return "today";
  }
}

function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

function renderInline(
  text: string,
  notes: NoteRecord[],
  onWikiLinkClick: (target: string) => void
): ReactNode[] {
  const pattern = /(\[\[[^\]|]+(?:\|[^\]]+)?\]\]|`[^`]+`)/g;
  const parts = text.split(pattern);
  return parts.map((part, i) => {
    const wikiMatch = /^\[\[([^\]|]+)(?:\|([^\]]+))?\]\]$/.exec(part);
    if (wikiMatch) {
      const target = (wikiMatch[1] ?? "").trim();
      const label = (wikiMatch[2] ?? target).trim();
      const exists = notes.some(
        (n) => !n.deletedAt && n.title.trim().toLowerCase() === target.toLowerCase()
      );
      return (
        <button
          key={`w-${i}`}
          type="button"
          className={`inline-wiki-link ${exists ? "" : "missing"}`}
          onClick={() => onWikiLinkClick(target)}
          title={exists ? `Open "${target}"` : `Create placeholder "${target}"`}
        >
          <Link2 size={11} />
          {label}
        </button>
      );
    }
    if (part.startsWith("`") && part.endsWith("`") && part.length >= 2) {
      return (
        <code key={`c-${i}`} className="inline-code">
          {part.slice(1, -1)}
        </code>
      );
    }
    return <span key={`t-${i}`}>{part}</span>;
  });
}

function MarkdownPreview({
  body,
  notes,
  onWikiLinkClick
}: {
  body: string;
  notes: NoteRecord[];
  onWikiLinkClick: (target: string) => void;
}) {
  const blocks = useMemo(() => {
    const lines = body.split("\n");
    const out: Array<
      | { kind: "h1" | "h2" | "p"; text: string }
      | { kind: "ol" | "ul"; items: string[] }
      | { kind: "code"; lang: string; code: string }
    > = [];

    let i = 0;
    while (i < lines.length) {
      const line = lines[i] ?? "";
      if (line.trim().startsWith("```")) {
        const lang = line.trim().slice(3).trim() || "shell";
        const codeLines: string[] = [];
        i++;
        while (i < lines.length && !(lines[i] ?? "").trim().startsWith("```")) {
          codeLines.push(lines[i] ?? "");
          i++;
        }
        out.push({ kind: "code", lang, code: codeLines.join("\n") });
        i++;
        continue;
      }
      if (!line.trim()) {
        i++;
        continue;
      }
      if (line.startsWith("## ")) {
        out.push({ kind: "h2", text: line.slice(3).trim() });
        i++;
        continue;
      }
      if (line.startsWith("# ")) {
        out.push({ kind: "h1", text: line.slice(2).trim() });
        i++;
        continue;
      }
      if (/^\d+\.\s+/.test(line.trim())) {
        const items: string[] = [];
        while (i < lines.length && /^\d+\.\s+/.test((lines[i] ?? "").trim())) {
          items.push((lines[i] ?? "").trim().replace(/^\d+\.\s+/, ""));
          i++;
        }
        out.push({ kind: "ol", items });
        continue;
      }
      if (/^[-*]\s+/.test(line.trim())) {
        const items: string[] = [];
        while (i < lines.length && /^[-*]\s+/.test((lines[i] ?? "").trim())) {
          items.push((lines[i] ?? "").trim().replace(/^[-*]\s+/, ""));
          i++;
        }
        out.push({ kind: "ul", items });
        continue;
      }
      out.push({ kind: "p", text: line.trim() });
      i++;
    }
    return out;
  }, [body]);

  if (blocks.length === 0) {
    return (
      <div className="preview-body">
        <p className="preview-p" style={{ color: "var(--mute)" }}>
          Nothing written yet. Switch back to Edit Markdown to start drafting.
        </p>
      </div>
    );
  }

  return (
    <div className="preview-body">
      {blocks.map((block, idx) => {
        if (block.kind === "h1") {
          return (
            <h2 key={idx} className="preview-h1">
              {block.text}
            </h2>
          );
        }
        if (block.kind === "h2") {
          return (
            <h3 key={idx} className="preview-h2">
              {block.text}
            </h3>
          );
        }
        if (block.kind === "code") {
          return (
            <div key={idx} className="preview-code-card">
              <div className="term-bar">
                <span className="term-dots" aria-hidden="true">
                  <i />
                  <i />
                  <i />
                </span>
                <span className="term-label">{block.lang.toUpperCase()}</span>
              </div>
              <pre>{block.code}</pre>
            </div>
          );
        }
        if (block.kind === "ol") {
          return (
            <ol key={idx} className="preview-list">
              {block.items.map((item, j) => (
                <li key={j}>{renderInline(item, notes, onWikiLinkClick)}</li>
              ))}
            </ol>
          );
        }
        if (block.kind === "ul") {
          return (
            <ul key={idx} className="preview-list">
              {block.items.map((item, j) => (
                <li key={j}>{renderInline(item, notes, onWikiLinkClick)}</li>
              ))}
            </ul>
          );
        }
        if (block.kind === "p") {
          return (
            <p key={idx} className="preview-p">
              {renderInline(block.text, notes, onWikiLinkClick)}
            </p>
          );
        }
        return null;
      })}
    </div>
  );
}

export function App() {
  const [notes, setNotes] = useState<NoteRecord[]>([]);
  const [selectedId, setSelectedId] = useState<string>("");
  const [activeFolder, setActiveFolder] = useState<string>("all");
  const [showTrash, setShowTrash] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [role, setRole] = useState<MemberRole>("owner");
  const [roleMenuOpen, setRoleMenuOpen] = useState(false);
  const roleMenuRef = useRef<HTMLDivElement>(null);
  const [offlineMode, setOfflineMode] = useState(false);
  const [queuedEdits, setQueuedEdits] = useState(0);
  const [viewMode, setViewMode] = useState<"edit" | "preview">("edit");
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!roleMenuOpen) return;
    function handleOutside(e: MouseEvent) {
      if (roleMenuRef.current && !roleMenuRef.current.contains(e.target as Node)) {
        setRoleMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [roleMenuOpen]);

  useEffect(() => {
    loadAllLocalNotes().then((loaded) => {
      setNotes(loaded);
      const firstActive = loaded.find((n) => !n.deletedAt);
      if (firstActive) setSelectedId(firstActive.id);
    });
  }, []);

  const canEdit = role === "owner" || role === "editor";

  const folders = useMemo(() => {
    const counts = new Map<string, number>();
    for (const n of notes) {
      if (!n.deletedAt) counts.set(n.folder, (counts.get(n.folder) ?? 0) + 1);
    }
    return Array.from(counts.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [notes]);

  const visibleNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return notes
      .filter((n) => (showTrash ? Boolean(n.deletedAt) : !n.deletedAt))
      .filter((n) => (showTrash || activeFolder === "all" ? true : n.folder === activeFolder))
      .filter((n) => {
        if (!q) return true;
        return (
          n.title.toLowerCase().includes(q) ||
          n.tags.join(" ").toLowerCase().includes(q) ||
          n.body.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }, [notes, showTrash, activeFolder, searchQuery]);

  const activeNote = useMemo(
    () => notes.find((n) => n.id === selectedId) ?? visibleNotes[0] ?? null,
    [notes, selectedId, visibleNotes]
  );

  const wikiLinks = useMemo(
    () => (activeNote ? extractLinks(activeNote.body) : []),
    [activeNote]
  );

  const missingLinkCount = useMemo(
    () =>
      wikiLinks.filter(
        (target) =>
          !notes.some((n) => !n.deletedAt && n.title.trim().toLowerCase() === target.toLowerCase())
      ).length,
    [wikiLinks, notes]
  );

  const activeCount = useMemo(() => notes.filter((n) => !n.deletedAt).length, [notes]);
  const trashedCount = useMemo(() => notes.filter((n) => Boolean(n.deletedAt)).length, [notes]);
  const wordCount = useMemo(() => (activeNote ? countWords(activeNote.body) : 0), [activeNote]);

  async function persistUpdate(updated: NoteRecord) {
    setNotes((prev) => {
      const exists = prev.some((n) => n.id === updated.id);
      return exists ? prev.map((n) => (n.id === updated.id ? updated : n)) : [updated, ...prev];
    });
    await saveLocalNote(updated);
    if (offlineMode) {
      setQueuedEdits((c) => c + 1);
    }
  }

  async function handleCreateNote(customTitle?: string, customFolder?: string) {
    if (!canEdit) {
      setNotice("Reader role cannot create or edit notes.");
      return;
    }
    const title = customTitle?.trim() || "Untitled Note";
    const folder = customFolder || (activeFolder === "all" ? "field-ops" : activeFolder);
    const created: NoteRecord = {
      id: `note_${Date.now().toString(36)}`,
      workspaceId: "ws_ops",
      title,
      folder,
      tags: ["draft"],
      body: `# ${title}\n\n`,
      updatedAt: new Date().toISOString(),
      deletedAt: null
    };
    await persistUpdate(created);
    setShowTrash(false);
    setSelectedId(created.id);
    setViewMode("edit");
  }

  async function handleWikiLinkClick(targetTitle: string) {
    const existing = notes.find(
      (n) => !n.deletedAt && n.title.trim().toLowerCase() === targetTitle.toLowerCase()
    );
    if (existing) {
      setShowTrash(false);
      setSelectedId(existing.id);
      return;
    }
    if (!canEdit) {
      setNotice(
        `"${targetTitle}" does not exist yet. Switch to Editor or Owner to create the placeholder note.`
      );
      return;
    }
    await handleCreateNote(targetTitle, activeNote?.folder ?? "field-ops");
    setNotice(`Created placeholder note "${targetTitle}" from wiki link.`);
  }

  async function handleMoveToTrash() {
    if (!activeNote || !canEdit) return;
    const trashed: NoteRecord = {
      ...activeNote,
      deletedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    await persistUpdate(trashed);
    setNotice(
      `Moved "${activeNote.title}" to trash. It will be kept for 30 days before permanent removal.`
    );
  }

  async function handleRestoreNote(note: NoteRecord) {
    if (!canEdit) return;
    const restored: NoteRecord = {
      ...note,
      deletedAt: null,
      updatedAt: new Date().toISOString()
    };
    await persistUpdate(restored);
    setNotice(`Restored "${note.title}" from trash.`);
  }

  function handleExportMarkdown() {
    const activeList = notes.filter((n) => !n.deletedAt);
    const combined = activeList
      .map((n) => `<!-- FILE: ${n.folder}/${n.id}.md -->\n${serializeMarkdown(n)}`)
      .join("\n\n");
    const blob = new Blob([combined], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "hearth-workspace-export.md";
    a.click();
    URL.revokeObjectURL(url);
    setNotice(`Exported ${activeList.length} markdown notes with YAML front matter.`);
  }

  function toggleOffline() {
    if (offlineMode) {
      setOfflineMode(false);
      if (queuedEdits > 0) {
        setNotice(`Reconnected. Flushed ${queuedEdits} queued encrypted CRDT updates to relay.`);
        setQueuedEdits(0);
      } else {
        setNotice(null);
      }
    } else {
      setOfflineMode(true);
      setNotice("Offline mode enabled. Reads, search, and edits continue locally in IndexedDB.");
    }
  }

  return (
    <div className="hearth-shell">
      <header className="status-bar">
        <div className="brand-cell">
          <svg className="brand-mark-svg" viewBox="0 0 64 64" aria-hidden="true">
            <rect width="64" height="64" rx="10" fill="#2a48e0" />
            <g fill="#1e1e24" transform="translate(2.5 2.5)">
              <path d="M16 14h9v14h14V14h9v36h-9V35H25v15h-9z" />
            </g>
            <g fill="#fff">
              <path d="M16 14h9v14h14V14h9v36h-9V35H25v15h-9z" />
            </g>
            <rect x="49" y="52" width="8" height="5" fill="#ef4b32" />
          </svg>
          <span>
            HEARTH<em>.</em>
          </span>
          <i className={`brand-dot ${offlineMode ? "offline" : "online"}`} aria-hidden="true" />
        </div>

        <div className="status-mid">
          <div className="status-mid-text">
            <span className="workspace-k">WS_OPS</span>
            <span>Field Ops Knowledge Base · Local-first Markdown &amp; CRDT sync</span>
          </div>
          <span className={`sync-strip ${offlineMode ? "offline" : ""}`}>
            <i aria-hidden="true" />
            {offlineMode ? `OFFLINE · ${queuedEdits} QUEUED` : "LOCAL-FIRST SYNC"}
          </span>
        </div>

        <div className="status-actions">
          <button
            type="button"
            className={`btn ${offlineMode ? "btn-butter" : ""}`}
            onClick={toggleOffline}
          >
            {offlineMode ? <Wifi size={14} /> : <WifiOff size={14} />}
            {offlineMode ? "Reconnect" : "Work offline"}
          </button>

          <div className="select-wrap" ref={roleMenuRef}>
            <button
              type="button"
              className="btn"
              aria-haspopup="listbox"
              aria-expanded={roleMenuOpen}
              aria-label="Workspace role"
              onClick={() => setRoleMenuOpen((open) => !open)}
            >
              <span>
                Role: {role === "owner" ? "Owner" : role === "editor" ? "Editor" : "Reader"}
              </span>
              <ChevronDown
                size={14}
                style={{
                  transform: roleMenuOpen ? "rotate(180deg)" : "none",
                  transition: "transform 0.16s"
                }}
              />
            </button>
            {roleMenuOpen && (
              <div className="role-menu" role="listbox" aria-label="Select workspace role">
                {(
                  [
                    { value: "owner", label: "Owner", tag: "FULL" },
                    { value: "editor", label: "Editor", tag: "WRITE" },
                    { value: "reader", label: "Reader", tag: "READ" }
                  ] as const
                ).map((item) => (
                  <button
                    key={item.value}
                    type="button"
                    role="option"
                    aria-selected={role === item.value}
                    onClick={() => {
                      setRole(item.value);
                      setRoleMenuOpen(false);
                    }}
                  >
                    <span>{item.label}</span>
                    <small>{item.tag}</small>
                  </button>
                ))}
              </div>
            )}
          </div>

          <button type="button" className="btn btn-ink" onClick={handleExportMarkdown}>
            <Download size={14} /> Export Markdown
          </button>
        </div>
      </header>

      <div className="workspace-body">
        <aside className="sidebar" aria-label="Notes and folders">
          <div className="search-row">
            <div className="search-wrap">
              <Search size={14} className="search-icon" />
              <input
                className="input search-input"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search notes, tags, body..."
                aria-label="Search notes"
              />
            </div>
            <button
              type="button"
              className="btn btn-primary btn-icon"
              disabled={!canEdit}
              onClick={() => handleCreateNote()}
              aria-label="New note"
              title="New note"
            >
              <Plus size={16} />
            </button>
          </div>

          <div>
            <div className="section-label">
              <span>Folders</span>
              <b>{folders.length}</b>
            </div>
            <div className="folder-list">
              <button
                type="button"
                className="filter-btn"
                aria-pressed={!showTrash && activeFolder === "all"}
                style={{ ["--fc" as string]: "#2a48e0" }}
                onClick={() => {
                  setShowTrash(false);
                  setActiveFolder("all");
                }}
              >
                <span className="filter-left">
                  <span className="swatch" aria-hidden="true" />
                  All notes
                </span>
                <small>{activeCount}</small>
              </button>

              {folders.map(([folder, count], idx) => (
                <button
                  key={folder}
                  type="button"
                  className="filter-btn"
                  aria-pressed={!showTrash && activeFolder === folder}
                  style={{ ["--fc" as string]: FOLDER_COLORS[(idx + 1) % FOLDER_COLORS.length] }}
                  onClick={() => {
                    setShowTrash(false);
                    setActiveFolder(folder);
                  }}
                >
                  <span className="filter-left">
                    <span className="swatch" aria-hidden="true" />
                    {folder}
                  </span>
                  <small>{count}</small>
                </button>
              ))}

              <button
                type="button"
                className="filter-btn"
                aria-pressed={showTrash}
                style={{ ["--fc" as string]: "#ef4b32" }}
                onClick={() => setShowTrash(true)}
              >
                <span className="filter-left">
                  <span className="swatch" aria-hidden="true" />
                  Trash (30 days)
                </span>
                <small>{trashedCount}</small>
              </button>
            </div>
          </div>

          <div style={{ flex: 1 }}>
            <div className="section-label">
              <span>
                {showTrash ? "Deleted notes" : searchQuery ? "Local search" : "Documents"}
              </span>
              <b>{visibleNotes.length}</b>
            </div>
            <div className="doc-list">
              {visibleNotes.map((n, i) => {
                const tint = ["#ffffff", "#fdfcf8", "#f4f6ff"][i % 3];
                return (
                  <button
                    key={n.id}
                    type="button"
                    className={`doc-card ${activeNote?.id === n.id ? "active" : ""}`}
                    style={{ ["--card-bg" as string]: tint }}
                    onClick={() => setSelectedId(n.id)}
                  >
                    <div className="doc-card-meta">
                      <span>{n.folder}</span>
                      <span>{formatShortDate(n.updatedAt)}</span>
                    </div>
                    <div className="doc-card-title">{n.title}</div>
                    <div className="doc-card-snippet">{getSnippet(n.body, n.title)}</div>
                  </button>
                );
              })}
              {visibleNotes.length === 0 && (
                <div className="empty-note-hint">
                  No matching notes on this device yet. Hit + to pin a new card.
                </div>
              )}
            </div>
          </div>
        </aside>

        <main className="editor-pane gridbg">
          {notice && (
            <div className="notice-wrap">
              <div className="sticky-banner" role="status">
                <div className="sticky-banner-left">
                  <span className="sticky-badge">NOTE</span>
                  <span>{notice}</span>
                </div>
                <button type="button" className="btn" onClick={() => setNotice(null)}>
                  Dismiss
                </button>
              </div>
            </div>
          )}

          {activeNote ? (
            <>
              <div className="editor-toolbar">
                <div className="chip-row">
                  <span className="st8 st8-ink">
                    <i aria-hidden="true" />
                    {activeNote.folder}
                  </span>
                  {activeNote.tags.map((t, idx) => (
                    <span
                      key={t}
                      className={`st8 ${TAG_CLASSES[idx % TAG_CLASSES.length]}`}
                    >
                      #{t}
                    </span>
                  ))}
                  {!canEdit && (
                    <span className="st8 st8-warn">
                      <Lock size={11} />
                      READ-ONLY
                    </span>
                  )}
                </div>

                <div className="chip-row">
                  <button
                    type="button"
                    className={`btn ${viewMode === "preview" ? "btn-primary" : ""}`}
                    onClick={() => setViewMode((m) => (m === "edit" ? "preview" : "edit"))}
                  >
                    {viewMode === "edit" ? <Eye size={14} /> : <Edit3 size={14} />}
                    {viewMode === "edit" ? "Preview" : "Edit Markdown"}
                  </button>

                  {activeNote.deletedAt ? (
                    <button
                      type="button"
                      className="btn btn-primary"
                      disabled={!canEdit}
                      onClick={() => handleRestoreNote(activeNote)}
                    >
                      <RotateCcw size={14} /> Restore
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-danger"
                      disabled={!canEdit}
                      onClick={handleMoveToTrash}
                    >
                      <Trash2 size={14} /> Move to trash
                    </button>
                  )}
                </div>
              </div>

              <div className="editor-surface">
                <article className="note-sheet">
                  <div className="note-sheet-runner">
                    <span>
                      FIELD NOTE · <b>{activeNote.id.toUpperCase()}</b>
                    </span>
                    <span>
                      UPDATED {formatShortDate(activeNote.updatedAt).toUpperCase()} · INDEXEDDB
                    </span>
                  </div>

                  <div className="note-sheet-inner">
                    <input
                      className="note-title-input"
                      value={activeNote.title}
                      disabled={!canEdit || Boolean(activeNote.deletedAt)}
                      onChange={(e) =>
                        persistUpdate({
                          ...activeNote,
                          title: e.target.value,
                          updatedAt: new Date().toISOString()
                        })
                      }
                      aria-label="Note title"
                    />

                    {viewMode === "edit" ? (
                      <div className="term-card">
                        <div className="term-bar">
                          <span className="term-dots" aria-hidden="true">
                            <i />
                            <i />
                            <i />
                          </span>
                          <span className="term-label">
                            <Terminal
                              size={11}
                              style={{ verticalAlign: "-2px", marginRight: 5 }}
                            />
                            {activeNote.folder}/{activeNote.id}.md
                          </span>
                        </div>
                        <textarea
                          className="markdown-textarea"
                          value={activeNote.body}
                          disabled={!canEdit || Boolean(activeNote.deletedAt)}
                          onChange={(e) =>
                            persistUpdate({
                              ...activeNote,
                              body: e.target.value,
                              updatedAt: new Date().toISOString()
                            })
                          }
                          aria-label="Markdown note body"
                        />
                      </div>
                    ) : (
                      <MarkdownPreview
                        body={activeNote.body}
                        notes={notes}
                        onWikiLinkClick={handleWikiLinkClick}
                      />
                    )}
                  </div>
                </article>

                {wikiLinks.length > 0 && (
                  <section className="links-card" aria-label="Wiki links in this note">
                    <div className="section-label" style={{ marginBottom: 0 }}>
                      <span>Wiki links in this note</span>
                      <b>
                        {wikiLinks.length - missingLinkCount} linked · {missingLinkCount} missing
                      </b>
                    </div>
                    <div className="links-grid">
                      {wikiLinks.map((target) => {
                        const exists = notes.some(
                          (n) =>
                            !n.deletedAt &&
                            n.title.trim().toLowerCase() === target.toLowerCase()
                        );
                        return (
                          <button
                            key={target}
                            type="button"
                            className={`wiki-link-btn ${exists ? "" : "missing"}`}
                            onClick={() => handleWikiLinkClick(target)}
                          >
                            <Link2 size={13} />
                            <span>{target}</span>
                            {!exists && <small>CREATE</small>}
                          </button>
                        );
                      })}
                    </div>
                  </section>
                )}

                <section className="stats-strip" aria-label="Note details">
                  <div className="stat-box accent-cob">
                    <small>Words on page</small>
                    <strong>{wordCount}</strong>
                  </div>
                  <div className="stat-box accent-mint">
                    <small>Wiki links</small>
                    <strong>{wikiLinks.length}</strong>
                  </div>
                  <div className="stat-box accent-but">
                    <small>Access role</small>
                    <strong style={{ textTransform: "uppercase" }}>{role}</strong>
                  </div>
                </section>
              </div>
            </>
          ) : (
            <div className="editor-surface">
              <div className="empty-sheet">
                <Sparkles size={28} color="#2a48e0" />
                <h2>{showTrash ? "Trash is empty." : "Pick a card from the desk."}</h2>
                <p>
                  {showTrash
                    ? "Deleted notes wait here for 30 days before permanent cleanup."
                    : "Select a note on the left rail or start a fresh Markdown sheet."}
                </p>
                {!showTrash && canEdit && (
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => handleCreateNote()}
                  >
                    <Plus size={14} /> Create first note
                  </button>
                )}
              </div>
            </div>
          )}
        </main>
      </div>

      <nav className="dock lg" aria-label="Quick view switcher">
        <button
          type="button"
          aria-current={!showTrash && viewMode === "edit"}
          onClick={() => {
            setShowTrash(false);
            setViewMode("edit");
          }}
        >
          <FileText size={15} />
          Edit
        </button>
        <button
          type="button"
          aria-current={!showTrash && viewMode === "preview"}
          onClick={() => {
            setShowTrash(false);
            setViewMode("preview");
          }}
        >
          <Eye size={15} />
          Preview
        </button>
        <button
          type="button"
          aria-current={showTrash}
          onClick={() => setShowTrash(true)}
        >
          <Trash2 size={15} />
          Trash ({trashedCount})
        </button>
      </nav>
    </div>
  );
}
