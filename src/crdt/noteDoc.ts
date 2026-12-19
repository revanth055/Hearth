import * as Y from "yjs";

/**
 * Wraps a Yjs Y.Doc for a single Hearth note.
 * Enables conflict-free offline editing and deterministic convergence (FR1).
 */
export class NoteCrdtDoc {
  public readonly doc: Y.Doc;
  private readonly text: Y.Text;

  constructor(initialBody = "") {
    this.doc = new Y.Doc();
    this.text = this.doc.getText("body");
    if (initialBody) {
      this.text.insert(0, initialBody);
    }
  }

  getBody(): string {
    return this.text.toString();
  }

  insertAt(index: number, content: string): Uint8Array {
    let delta: Uint8Array = new Uint8Array();
    const handler = (update: Uint8Array) => {
      delta = update;
    };
    this.doc.on("update", handler);
    const clamped = Math.max(0, Math.min(index, this.text.length));
    this.text.insert(clamped, content);
    this.doc.off("update", handler);
    return delta;
  }

  deleteAt(index: number, length: number): Uint8Array {
    let delta: Uint8Array = new Uint8Array();
    const handler = (update: Uint8Array) => {
      delta = update;
    };
    this.doc.on("update", handler);
    const clampedIndex = Math.max(0, Math.min(index, this.text.length));
    const clampedLen = Math.max(0, Math.min(length, this.text.length - clampedIndex));
    if (clampedLen > 0) {
      this.text.delete(clampedIndex, clampedLen);
    }
    this.doc.off("update", handler);
    return delta;
  }

  replaceBody(nextBody: string): Uint8Array {
    let delta: Uint8Array = new Uint8Array();
    const handler = (update: Uint8Array) => {
      delta = update;
    };
    this.doc.on("update", handler);
    this.doc.transact(() => {
      if (this.text.length > 0) {
        this.text.delete(0, this.text.length);
      }
      if (nextBody.length > 0) {
        this.text.insert(0, nextBody);
      }
    });
    this.doc.off("update", handler);
    return delta;
  }

  applyUpdate(update: Uint8Array): void {
    Y.applyUpdate(this.doc, update);
  }

  encodeState(): Uint8Array {
    return Y.encodeStateAsUpdate(this.doc);
  }

  static fromState(state: Uint8Array): NoteCrdtDoc {
    const instance = new NoteCrdtDoc();
    Y.applyUpdate(instance.doc, state);
    return instance;
  }
}
