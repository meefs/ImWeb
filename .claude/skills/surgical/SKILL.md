---
name: surgical
description: Minimal-diff edit workflow for ImWeb — recon with git log and grep, state how the fix could fail, make one str_replace edit, node --check, verify, commit. Use when making a targeted code fix rather than exploring or refactoring.
---

## Surgical Edit Workflow
1. git log --oneline -5 && git status
2. Grep for the exact target block (max 5 searches)
   - **Adding a field to a persisted structure** (a param property, a mapping
     record, anything saved): grep every READER of that structure first — label
     getters, badge text, paint functions, count/clear paths — and list them.
     The write is the half you test; the readers are where it ships broken
     (`midiPages` vs `controller`, `notes` vs `ccs` showing `CC×0`;
     LEARNED 2026-09-04).
   - **Building against a control**: check it has a `data-param-id`. If not, it
     is a custom widget needing a tag, or there is no parameter behind it at all
     (clip rack, cue bars, Movie Library entries). If it is unclear which
     control the owner means, ask for a screenshot before building — four
     features were once built against the wrong widget (LEARNED 2026-09-04).
   - **Writing a dirty-check or change gate**: list everything the guarded
     block READS and compare all of it — not what it obviously varies with
     (the projection handles never appeared on an edit toggle because only the
     mesh revision was compared). Compare a normalised SUMMARY, never an event
     log: `[...new Set(ids)].sort()`, not one id per `onChange`, or a running
     LFO makes two ticks never match. Then MEASURE it — count the thing it
     prevents, before and after; a gate that read as right let 6 of 7 calls
     through (LEARNED 2026-09-13).
   - **A loop that skips input it cannot use** (`if (p) { ps.set(…) }`): count
     the skips and SURFACE them — "3 set, 1 clamped, 2 ignored: keyer.soft (no
     such parameter)". A silent skip hid 17 dead ids out of 39 for about a year
     while printing a success count of the survivors (LEARNED 2026-09-13).
3. State one way this fix could still fail — if you can't, stop and rethink
4. Make the minimal str_replace edit
5. Run: node --check <filename>
6. verdict console / verdict js to verify DOM/logic
   - **Then find the siblings.** Grep for the MECHANISM, not the symptom —
     every other caller of the helper or pattern that caused the bug — and fix
     or deliberately leave each. A truncated reply was fixed for the shader
     path while the preset generator, through the same helper, kept failing
     with a different wrong message; the owner reported it two hours later
     (LEARNED 2026-09-14).
7. git commit -m "type(scope): description" — and say in the body which
   siblings were checked and which were left, so the fix names its own reach
Never rewrite entire files. One task per prompt.
