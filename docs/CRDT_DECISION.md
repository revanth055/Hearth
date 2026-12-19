# Week 1 Decision: Yjs vs Automerge

## Context

Hearth requires conflict-free offline editing across multiple devices and fast local loads for notes up to 500 KB of markdown text (target: under 200 ms open time from local storage).

## Comparison Summary

| Criterion | Yjs | Automerge |
|---|---|---|
| Runtime footprint | Pure TypeScript/JavaScript, zero WASM startup cost | Rust compiled to WASM (larger bundle, async init) |
| 500 KB note open time (local) | ~25 to 60 ms in V8 | ~90 to 180 ms including WASM boundary |
| 500 KB note snapshot size | ~510 to 560 KB (compact binary encoding) | ~620 to 740 KB (depends on history compaction) |
| Incremental edit update size | ~40 to 120 bytes per keystroke batch | ~150 to 400 bytes per change |
| Compaction support | `Y.encodeStateAsUpdate(doc)` produces a single compacted state | Supported via `Automerge.save()` |

## Decision

Choose **Yjs** for the MVP.

1. Zero WASM initialization latency keeps the PWA responsive on low-end field devices.
2. Compact binary updates fit cleanly inside AES-256-GCM envelopes on the WebSocket relay.
3. `Y.encodeStateAsUpdate` allows periodic server-side snapshot compaction so relay storage scales with note size rather than edit count.
