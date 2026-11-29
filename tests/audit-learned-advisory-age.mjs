/**
 * Advisory-age audit — promotion pressure for LEARNED.md.
 *
 * Why this exists. LEARNED.md's own taxonomy says promoting an entry from
 * prose to mechanism is the point: [audit] runs here, [hook] is a hook,
 * [skill] is a step, [tool] is on-demand but executable. An [advisory] entry
 * has no fence — it works only while someone remembers it. The SessionStart
 * hook (.claude/hooks/session-advisory.sh) surfaces them, but recall is not
 * enforcement, and an entry that sits at [advisory] forever is a lesson the
 * repo has agreed to keep re-learning.
 *
 * So entries age out: an [advisory] lesson that REACHES 90 days fails this
 * audit. Stated that way because the boundary is inclusive — at exactly 90 days
 * the check goes red — and the first wording said "older than 90 days", which
 * describes a different rule and disagrees with the code on the one day a year
 * it matters. One sentence, one boundary, everywhere.
 *
 * The fix is never to delete the lesson — it is to promote it to a mechanism
 * (the new-audit skill exists for that), refine it in place into a sharper one
 * that can be promoted, or fold the reason it resists promotion into the entry
 * and re-date it as a conscious decision, the way the 2026-07-31 blending entry
 * explains why it stays advisory.
 *
 * **An undated entry is not exempt, it is invisible** — the parser matches
 * `- YYYY-MM-DD [advisory]:` and anything else simply is not seen, so the
 * easiest way to silence this audit forever would be to write an entry without
 * a date. That is the one failure a promotion-pressure audit cannot afford, so
 * it counts advisory-shaped lines and asserts every one of them parsed.
 *
 * Run:  node tests/audit-learned-advisory-age.mjs
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

const MAX_AGE_DAYS = 90;
/**
 * A WRITTEN DEFERRAL gets twice as long (added 2026-11-29). An entry that was
 * re-dated with its reason written in — "RE-DATED <its own date> as a
 * conscious deferral — <why>" — has already had its promotion argued and
 * lost. On a 90-day clock it comes back four times a year to have "nothing has
 * changed" written into it again: ritual, not pressure. 180 days makes it a
 * deliberate half-yearly review instead.
 *
 * The marker must name the ENTRY'S OWN DATE. A deferral sentence left behind
 * from an earlier re-dating does not extend a lesson nobody looked at again,
 * and a fresh lesson cannot buy 180 days by saying the phrase without the act.
 */
const DEFERRED_MAX_AGE_DAYS = 180;
/**
 * Warn before failing. Lessons are written in bursts (seven on 2026-09-26), so
 * they also age out in bursts, and the old single "next due" line gave no time
 * to plan one: the first sign was a red suite blocking an unrelated push. Every
 * entry inside this window is now listed with the day it falls due.
 */
const WARN_DAYS = 14;
const DAY_MS = 24 * 60 * 60 * 1000;

let failures = 0;
const check = (label, cond, detail = '') => {
  if (cond) { console.log(`  ok   ${label}`); }
  else { console.error(`  FAIL ${label}${detail ? ` — ${detail}` : ''}`); failures++; }
};

const text = readFileSync(resolve(root, 'docs/LEARNED.md'), 'utf8');
const entries = [...text.matchAll(/^- (\d{4})-(\d{2})-(\d{2}) \[advisory\]: (.*)$/gm)]
  .map((m) => {
    const date = m[0].slice(2, 12);
    const deferred = new RegExp(`RE-DATED(?: AGAIN)? ${date}[^.]{0,80}?conscious deferral`, 'i').test(m[4]);
    const limit = deferred ? DEFERRED_MAX_AGE_DAYS : MAX_AGE_DAYS;
    const ageDays = Math.floor((Date.now() - Date.UTC(+m[1], +m[2] - 1, +m[3])) / DAY_MS);
    const due = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]) + limit * DAY_MS).toISOString().slice(0, 10);
    return { date, ageDays, text: m[4], deferred, limit, left: limit - ageDays, due };
  });

/** Headline for a one-line listing: the leading **bold** claim, else the start. */
const headline = (t) => {
  const b = t.match(/\*\*(.+?)\*\*/);
  return (b && t.indexOf('**') < 120 ? b[1] : t).slice(0, 70).replace(/\s+\S*$/, '') + '…';
};
const dueSoon = entries.filter((e) => e.left > 0 && e.left <= WARN_DAYS).sort((a, b) => a.left - b.left);

// `--due`: only the list, for the SessionStart hook. Never fails — a lesson log
// must not block a session, and the real verdict is the full run below.
if (process.argv.includes('--due')) {
  for (const e of dueSoon) console.log(`- due ${e.due} (${e.left}d)${e.deferred ? ' [deferral]' : ''}: ${headline(e.text)}`);
  process.exit(0);
}

/**
 * The self-guard: every advisory-SHAPED entry line must have parsed.
 *
 * The old check was `entries.length > 0 || !text.includes('[advisory]:')`,
 * which passes as soon as ONE entry is dated — so an undated entry beside
 * fifteen dated ones is invisible, ages forever, and takes the audit's whole
 * purpose with it. It also passed trivially the day the file had no advisories
 * at all. An audit whose parser can be stepped around by writing the entry
 * slightly differently is not promotion pressure; it is a suggestion.
 */
const shaped = [...text.matchAll(/^- .*?\[advisory\]:/gm)].map((m) => m[0]);
const unparsed = shaped.filter((line) => !/^- \d{4}-\d{2}-\d{2} \[advisory\]:/.test(line));
check(
  `every [advisory] entry carries a date (${shaped.length} found)`,
  unparsed.length === 0,
  unparsed.length
    ? `undated, so invisible to the age check: ${unparsed.map((l) => l.slice(0, 60)).join(' | ')}`
    : '',
);
check('and the parser saw all of them', entries.length === shaped.length,
  `${entries.length} parsed of ${shaped.length} — a gap means the regex and the file disagree`);

for (const e of entries) {
  check(
    `${e.date} ${e.deferred ? 'written deferral' : 'advisory entry'} is younger than ${e.limit} days`,
    e.ageDays < e.limit,
    `age ${e.ageDays}d — promote it, refine it, or re-date it as a conscious deferral: ${e.text.slice(0, 80)}…`,
  );
}

// The 180-day clock is only as honest as the marker. Every entry that says
// "conscious deferral" must name its own date, or it is a stale sentence
// claiming a review that did not happen — and it gets 90 days, silently. Say so.
const staleMarker = entries.filter((e) => !e.deferred && /conscious deferral/i.test(e.text));
check(
  `every entry that calls itself a deferral is re-dated to its own date (${entries.filter((e) => e.deferred).length} deferrals)`,
  staleMarker.length === 0,
  `the "RE-DATED <date>" inside does not match the entry's date, so it runs on the 90-day clock: ${staleMarker.map((e) => e.date).join(', ')}`,
);

/**
 * The advisories have to REACH the agent that needs them, not merely exist.
 *
 * Claude Code gets them injected by `.claude/hooks/session-advisory.sh` at
 * session start. Nothing else does — Kimi, Antigravity and anything else driving
 * this repo read their own instruction file and never run that hook, so for them
 * the entire promotion-pressure mechanism is invisible. That is the gap this
 * checks: each non-Claude agent file must tell its reader to pull the advisory
 * entries itself.
 *
 * These files were `.gitignore`d until 2026-08-14, which meant the pointer lived
 * on exactly one machine and reached none of the agents it was written for. That
 * is why the check asserts EXISTENCE as well as content — re-ignoring them turns
 * the suite red instead of silently un-teaching every non-Claude agent.
 *
 * An explicit list rather than a glob over `*.md`, because most root docs are
 * for humans and should not be dragged in. When a third agent file appears, add
 * it here — the audit failing on a file that has not been added yet is the
 * cheapest possible reminder that a new agent is not getting the lessons.
 */
const AGENT_FILES = ['AGENTS.md', 'GEMINI.md'];
for (const f of AGENT_FILES) {
  let doc = '';
  try { doc = readFileSync(resolve(root, f), 'utf8'); } catch { /* reported below */ }
  check(`${f} exists and is tracked`, doc.length > 0);
  check(`${f} points at docs/LEARNED.md`, doc.includes('docs/LEARNED.md'));
  // The distinction is the point: "read LEARNED.md" was ALREADY in AGENTS.md and
  // still left the advisories unread, because nothing said which tag has no
  // mechanism behind it.
  //
  // FENCED BLOCKS STRIPPED FIRST. The tag necessarily appears inside the grep
  // command below, so testing the raw file passes even when every explanatory
  // sentence has been deleted — which a mutation proved, by removing the prose
  // and staying green. The claim is that the file EXPLAINS the tag, and a regex
  // in a code fence is not an explanation.
  const prose = doc.replace(/```[\s\S]*?```/g, '');
  check(`${f} names the [advisory] tag in prose, not just inside a command`,
    /\[advisory\]/.test(prose),
    'pointing at the file is not enough — the other four tags defend themselves');
  check(`${f} gives a way to pull them without Claude's hook`,
    /grep -E '\^- \[0-9\]\{4\}/.test(doc),
    'an agent that cannot run session-advisory.sh needs the command');
}

/**
 * Say when the next one falls due.
 *
 * The review's fourth item was "watch for the first aging-out event" — which is
 * a job for a person to remember, and this file exists because people do not.
 * So it announces it instead: every run names the entry closest to the boundary
 * and how long it has. The first time this audit goes red should be a date
 * somebody already knew, not a surprise on an unrelated PR.
 */
if (entries.length) {
  const next = entries.reduce((a, b) => (a.left <= b.left ? a : b));
  console.log(
    next.left > 0
      ? `\n  next due: ${next.due} (${next.date} entry, ${next.left} day(s) left) — ${next.text.slice(0, 60)}…`
      : `\n  ${next.date} is past due by ${-next.left} day(s)`,
  );
  if (dueSoon.length) {
    console.log(`\n  due within ${WARN_DAYS} days (${dueSoon.length}) — plan these now, they fail on the date shown:`);
    for (const e of dueSoon) console.log(`    ${e.due}  ${e.deferred ? '[deferral] ' : ''}${headline(e.text)}`);
  }
}

if (failures) {
  console.error(
    '\nDo NOT fix this by deleting the lesson. An old [advisory] entry is a risk\n' +
    'the repo carries in prose; the exits are promotion to a mechanism, refinement\n' +
    'into something promotable, or an in-entry explanation of why it must stay\n' +
    'advisory, re-dated as a deliberate decision.',
  );
}

console.log(failures ? `\n${failures} FAILURE(S)\n` : `\nAll advisory entries are fresh (< ${MAX_AGE_DAYS} days, ${DEFERRED_MAX_AGE_DAYS} for a written deferral).\n`);
process.exit(failures ? 1 : 0);
