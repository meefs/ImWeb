/**
 * Static audit: a seamless (triplanar) material projects EVERY map slot it
 * wires, not only the colour map.
 *
 * Why this exists (LEARNED 2026-09-01). Making Emissive follow the texture
 * meant `emissiveMap = map`, which is correct, and which silently undid the
 * Seamless fix from an hour earlier. The triplanar override replaced
 * `<map_fragment>`, but three's own `<emissivemap_fragment>` samples
 * `vEmissiveMapUv` — plain UV. So a UV-mapped copy of the texture, sphere seam
 * and pole pinch included, glowed over the seamless diffuse at the emissive
 * floor. Nothing errored; the diffuse path was still right. The bug lived in
 * the slot nobody had overridden, and the owner's report was "the seamlessness
 * of the texture is gone".
 *
 * The general form: a material is not one texture pipeline, it is several, and
 * each named slot resolves its OWN uv. So the rule is per slot:
 *
 *   In a file that installs the triplanar colour chunk (TRI_MAP_FRAGMENT), every
 *   map slot it assigns (`x.roughnessMap = …`, `{ normalMap: … }`) must also
 *   have three's chunk for THAT slot replaced in the same file.
 *
 * Which chunk samples which slot is read from three itself, not copied here:
 * every `texture2D( <slot>, v<Slot>Uv )` in ShaderChunk names its sampling site.
 * A hand-kept table would be the second source of truth this lesson warns
 * about, and it would go stale on the next three upgrade.
 *
 * Known limit: the scan is per FILE, not per material. A plain-UV material in
 * the same file that assigns a slot is flagged too — which is a question worth
 * answering anyway (is it meant to be seamless?), and the message says so.
 *
 * Run:  node tests/audit-triplanar-slots.mjs
 */

import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve, relative } from 'node:path';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(resolve(root, p), 'utf8');

let failed = false;
const ok = (m) => console.log(`  ok   ${m}`);
const fail = (m) => { console.error(`  FAIL ${m}`); failed = true; };
const check = (m, cond, why) => (cond ? ok(m) : fail(why ? `${m}\n       ${why}` : m));

// ── 1. slot → chunk, from three's own chunks ──────────────────────────────
const chunkDir = 'node_modules/three/src/renderers/shaders/ShaderChunk';
const slotChunks = new Map();          // 'emissiveMap' → Set(['emissivemap_fragment'])
for (const f of readdirSync(resolve(root, chunkDir))) {
  if (!f.endsWith('.glsl.js')) continue;
  const chunk = f.replace(/\.glsl\.js$/, '');
  const src = read(`${chunkDir}/${f}`);
  for (const m of src.matchAll(/texture2D\(\s*([a-zA-Z]*[mM]ap)\s*,\s*v([A-Za-z]+)Uv\b/g)) {
    // Only a sampler read through its OWN varying counts as that slot's site.
    if (m[2].toLowerCase() !== m[1].toLowerCase()) continue;
    if (!slotChunks.has(m[1])) slotChunks.set(m[1], new Set());
    slotChunks.get(m[1]).add(chunk);
  }
}
const colour = slotChunks.get('map');
slotChunks.delete('map');              // the colour slot is what TRI_MAP_FRAGMENT already replaces

check(`three's chunks name a sampling site for every common map slot (${slotChunks.size} slots)`,
  slotChunks.size >= 10 && colour?.has('map_fragment') &&
  ['emissiveMap', 'normalMap', 'roughnessMap', 'aoMap'].every((s) => slotChunks.has(s)),
  'the chunk parse found too little — three moved its chunks, and every check below would be vacuous');
check('the emissive slot is sampled by <emissivemap_fragment>, the one that bit',
  slotChunks.get('emissiveMap')?.has('emissivemap_fragment'));

// ── 2. the files that install the triplanar colour chunk ──────────────────
function walk(dir, out = []) {
  for (const e of readdirSync(resolve(root, dir), { withFileTypes: true })) {
    const p = `${dir}/${e.name}`;
    if (e.isDirectory()) walk(p, out);
    else if (e.name.endsWith('.js')) out.push(p);
  }
  return out;
}
const triFiles = walk('src').filter((p) => {
  const s = read(p);
  return /'#include <map_fragment>'\s*,\s*TRI_MAP_FRAGMENT\b/.test(s);
});

check(`found the materials that install the seamless colour chunk (${triFiles.length})`,
  triFiles.length >= 2,
  'expected at least the 3D scene material and the Hypercube instancer — the subject search is broken');

// ── 3. every slot such a file wires has its own chunk replaced ─────────────
let wired = 0;
for (const file of triFiles) {
  const src = read(file);
  const assigned = new Set();
  for (const m of src.matchAll(/\.([a-zA-Z]+Map)\s*=(?!=)/g)) assigned.add(m[1]);
  for (const m of src.matchAll(/[{,]\s*([a-zA-Z]+Map)\s*:/g)) assigned.add(m[1]);
  const slots = [...assigned].filter((s) => slotChunks.has(s)).sort();
  wired += slots.length;
  for (const slot of slots) {
    const chunks = [...slotChunks.get(slot)];
    const replaced = chunks.filter((c) => src.includes(`'#include <${c}>'`));
    check(`${relative(root, resolve(root, file))}: ${slot} is projected, not left on plain UV`,
      replaced.length === chunks.length,
      `three samples ${slot} in <${chunks.join('>, <')}> through v${slot[0].toUpperCase()}${slot.slice(1)}Uv. ` +
      'Replace that chunk with a _triSample() version from Triplanar.js, as TRI_EMISSIVEMAP_FRAGMENT does — ' +
      'or, if this material is not meant to be seamless, move it out of this file. (LEARNED 2026-09-01)');
  }
}
check(`the seamless materials wire at least one slot besides colour (${wired})`, wired >= 1,
  'no slot assignment was found, so nothing above was tested — the emissive wiring moved or the pattern broke');

if (failed) {
  console.error('\nFAIL — a seamless material leaves a map slot on plain UV.\n');
  process.exit(1);
}
console.log('\nAll seamless map-slot checks passed.');
