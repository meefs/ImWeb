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
3. State one way this fix could still fail — if you can't, stop and rethink
4. Make the minimal str_replace edit
5. Run: node --check <filename>
6. verdict console / verdict js to verify DOM/logic
7. git commit -m "type(scope): description"
Never rewrite entire files. One task per prompt.
