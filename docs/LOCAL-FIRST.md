# Local-first review

How Khrion stores data today, measured against local-first software (lofi.so, and the seven ideals
of Ink & Switch's essay "Local-first software: You own your data, in spite of the cloud", 2019), and
what to change, in order.

PRODUCT.md already commits to this: *"Private and local. Data lives on the device. An account is
optional and only for syncing between devices"* and *"Your data stays yours. Local first; sync is opt-in."*

## How it works today

- 13 zustand stores, each persisted by `zustand/middleware` `persist` to one `localStorage` key
  (`khrion:tasks`, `khrion:calendar.v2`, `khrion:habits.v2`, …) as `{ state, version }`.
- Every `set()` re-serializes that store's whole state and writes it synchronously
  (`JSON.stringify` + `localStorage.setItem` on the main thread). Notes and the journal save on
  every keystroke.
- `navigator.storage.persist()` is requested once onboarding is done (`core/storage.ts`), and Ajustes
  shows whether storage is installed / persistent / at risk, and how much of localStorage's ~5 MB
  is in use (with a warning past 70 %).
- Every store goes through `core/persist.ts`, a wrapper over zustand's `persist` that keeps open tabs
  in step, reports failed writes, and makes schema versions safe (see Phase 1 below).
- Backup is manual: Ajustes exports one JSON file of every `khrion:*` key, and restores it by
  replacing all keys (with a one-shot undo kept in `khrion-before-restore`).
- No server, no account, no sync. The service worker only caches the app shell.

## Against the seven ideals

| Ideal (essay's names) | Today | Notes |
|---|---|---|
| 1. No spinners: your work at your fingertips | ✅ | All reads and writes are local and synchronous. |
| 2. Your work is not trapped on one device | ❌ | Only by exporting a file and importing it on the other device, which replaces everything there. |
| 3. The network is optional | ✅ | Service worker + local data; nothing needs the network. |
| 4. Seamless collaboration with your colleagues | n/a | A single-person planner; not a goal. |
| 5. The Long Now | ⚠️ | The export is plain JSON, which the essay lists among archival formats (with XML and SQLite). But the only live copy is one browser profile. |
| 6. Security and privacy by default | ⚠️ | Never leaves the device (good). Stored in plain text, so medication and journal entries are readable by any script on the origin or anyone with the unlocked device. |
| 7. You retain ultimate ownership and control | ✅ | Export, import and delete are all in Ajustes, with no lock-in. |

On the storage itself the essay is blunt: in many browsers clearing cookies also deletes localStorage,
which makes it "unsuitable for storing data of any long-term importance." Safari adds a 7-day cap on
script storage for sites that aren't installed. Khrion asks for persistent storage and nudges
installing, which helps, but localStorage stays the weakest link.

The essay's model for servers fits Khrion's "sync is opt-in": servers are not the source of truth but
"cloud peers" that keep a copy, forward changes to devices that come online later and act as backups,
ideally holding only end-to-end encrypted data. In exchange for ownership the person takes on
backups, so the app should make them easy.

## Risks found in the code

1. **Two tabs overwrite each other (data loss).** Each tab keeps its own in-memory copy and writes the
   whole store. Nothing listens to the `storage` event, so a task added in tab A disappears when tab B
   (or the installed app on desktop, which shares the origin) saves anything in the same store.
2. **A full quota fails silently.** `localStorage.setItem` throws `QuotaExceededError`; zustand's
   persist doesn't catch it, so the UI shows the change but it is never saved and nothing tells the
   person. localStorage is capped at about 5 MB per origin.
3. **Schema changes are ad hoc.** Only Metas uses `version` + `migrate`. Other breaking changes were
   handled by renaming the key (`.v2`), which leaves the old key behind and can't migrate data.
   Backups carry each store's `version`, and restoring reloads the app, so older versions do go
   through `migrate`. The danger was elsewhere: zustand, on a stored version with no `migrate` (or
   one newer than the build, e.g. a backup from a later Khrion), starts empty and the next save
   overwrites what was on disk.
4. **Whole-store rewrites on the main thread.** Fine at today's size; grows linearly with history
   (habit logs, journal, workouts) and runs on every keystroke in notes.
5. **The backup is the only copy.** Nothing nudges an export after big changes, and restore can only
   replace, not merge two devices' data.

## Plan

### Phase 1: make the local store robust (no new dependencies) — done

All in `core/persist.ts`, so it covers every store, plus Ajustes:

- ✅ Sync tabs (risk 1): on a `storage` event for a `khrion:*` key, `rehydrate()` that store; a removed
  key or a cleared storage (Borrar todo, a restore in another tab) reloads the app.
- ✅ Catch failed writes (risk 2): a failed `setItem` raises one sticky toast, which closes itself once
  a later save of that store gets through (each save carries the whole store).
- ✅ Safe versions (risk 3): older data with no `migrate` loads as it is; newer data, or a `migrate`
  that throws, leaves that store untouched on disk for the session, with a sticky toast. A backup
  from a newer version is refused before anything is replaced. A future breaking change bumps
  `version` and adds `migrate` instead of renaming the key.
- ✅ Usage in Ajustes: counts localStorage itself, since that is where the data lives and its cap is
  ~5 MB. `navigator.storage.estimate()` counts the whole origin (caches, IndexedDB) against a quota
  in gigabytes, so it only becomes the right number after Phase 2.

### Phase 2: move to IndexedDB

- Replace localStorage with IndexedDB behind the same zustand `persist` API (a small async
  `StateStorage` over `idb-keyval`, or Dexie.js if queries are needed later). It is asynchronous,
  holds far more data and survives better under storage pressure.
- One-time migration: copy each `khrion:*` key into IndexedDB on first boot, then remove it.
- Debounce writes for notes and journal.

### Phase 3: opt-in sync between devices (product decision first)

This is where PRODUCT.md's "an account is optional and only for syncing" comes in. Every option needs
some server or relay, so it changes the "Nada sale de tu dispositivo" copy in Ajustes.

- **File-based, no server:** a merge-aware import (by item id and update time) instead of
  replace-only. The smallest step, and it fixes multi-device by hand.
- **CRDT + relay:** keep data in Automerge, Yjs or Loro documents and sync through a relay (e.g.
  Y-Sweet, or Automerge's sync server). Concurrent edits to different items merge cleanly; only two
  devices changing the same field of the same item need a rule (last writer wins is fine for a
  planner). The essay's caveats: history grows, and CRDT libraries are younger than classic stacks.
- **End-to-end encrypted sync:** Evolu, or a CRDT relay with client-side encryption, so the server
  only ever sees ciphertext. Fits "private and local" best, and is the most work.

Recommendation: Phase 1 now (it fixes real data-loss paths), Phase 2 next, and choose Phase 3 only
once accounts and sync are decided.

## Sources

- lofi.so, its learn page and directory: https://lofi.so/, https://lofi.so/learn, https://lofi.so/directory
- Ink & Switch, "Local-first software: You own your data, in spite of the cloud" (Kleppmann, Wiggins,
  van Hardenberg, McGranaghan, 2019): https://www.inkandswitch.com/essay/local-first/
- Dexie.js https://dexie.org/ · Automerge https://automerge.org/ · Yjs https://yjs.dev/ · Loro
  https://loro.dev/ · Y-Sweet https://lofi.so/directory/projects/y-sweet · Evolu
  https://lofi.so/directory/projects/evolu
