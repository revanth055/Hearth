import { describe, it, expect } from "vitest";
import { NoteCrdtDoc } from "../src/crdt/noteDoc.js";

function mulberry32(seed: number) {
  return function () {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe("FR1: Property-based CRDT convergence across 3 offline clients", () => {
  it("converges to identical document text under random edit interleavings", () => {
    const rand = mulberry32(20261218);
    const words = ["runbook ", "deploy ", "sqlite ", "offline ", "backup ", "relay ", "check "];

    for (let trial = 0; trial < 15; trial++) {
      const base = new NoteCrdtDoc("# Incident Notes
");
      const baseState = base.encodeState();

      const clientA = NoteCrdtDoc.fromState(baseState);
      const clientB = NoteCrdtDoc.fromState(baseState);
      const clientC = NoteCrdtDoc.fromState(baseState);
      const clients = [clientA, clientB, clientC];

      const updates: Uint8Array[] = [];

      // Each client performs random offline inserts and deletes
      for (let step = 0; step < 30; step++) {
        const c = clients[Math.floor(rand() * clients.length)]!;
        const len = c.getBody().length;
        if (rand() < 0.75 || len < 10) {
          const pos = Math.floor(rand() * (len + 1));
          const token = words[Math.floor(rand() * words.length)]!;
          updates.push(c.insertAt(pos, token));
        } else {
          const pos = Math.floor(rand() * len);
          const delLen = Math.min(4, len - pos);
          updates.push(c.deleteAt(pos, delLen));
        }
      }

      // Deliver updates in three different random orders to each client
      for (const target of clients) {
        const shuffled = [...updates].sort(() => rand() - 0.5);
        for (const u of shuffled) {
          target.applyUpdate(u);
        }
      }

      expect(clientA.getBody()).toBe(clientB.getBody());
      expect(clientB.getBody()).toBe(clientC.getBody());
    }
  });
});
