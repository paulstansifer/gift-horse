#!/usr/bin/env node
// One-off importer for the legacy gift spreadsheet.
//
//   node scripts/import-gifts.mjs /tmp/gift-data.csv [outDir=import-out]
//   node scripts/import-gifts.mjs /tmp/gift-data.csv import-out --post   (needs GIFT_HORSE_SYNC_CODE)
//
// Writes outDir/requests.json (createPerson/createGift requests for the existing API) and outDir/review.md
// (every source cell next to the items it was split into, for spot-checking).
// Exits non-zero if any characters were lost or invented while splitting.
import fs from 'node:fs';
import path from 'node:path';

const [, , inFile, outDir = 'import-out', ...flags] = process.argv;
if (!inFile) {
  console.error('usage: import-gifts.mjs <csv> [outDir] [--post]');
  process.exit(2);
}

// ---------- CSV ----------
function parseCsv(text) {
  const rows = [];
  let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"') {
        if (text[i + 1] === '"') { cell += '"'; i++; } else q = false;
      } else cell += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else cell += c;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

// ---------- splitting ----------
// Returns [{raw, bracket, question, attach}] where raw is the verbatim chunk text.
function split(cell) {
  const s = cell.replace(/\s+/g, ' ').trim();
  const chunks = [];
  let cur = '', paren = 0, i = 0;
  let curAttach = false; // chunk started with no explicit separator after a bracket group
  let afterBracket = false;
  const push = (q = false, bracket = false) => {
    const raw = cur.trim();
    if (raw) chunks.push({ raw, bracket, question: q, attach: curAttach });
    cur = ''; curAttach = false;
  };
  while (i < s.length) {
    const c = s[i];
    if (paren === 0 && c === '[') {
      push(); // text directly before a bracket becomes its own item
      let depth = 0, j = i;
      for (; j < s.length; j++) {
        if (s[j] === '[') depth++;
        else if (s[j] === ']' && --depth === 0) break;
      }
      cur = s.slice(i, j + 1);
      i = j + 1;
      push(false, true);
      afterBracket = true;
      continue;
    }
    if (c === '(') paren++;
    else if (c === ')') paren = Math.max(0, paren - 1);
    if (paren === 0) {
      if (c === ',' || c === ';') { cur += ''; push(); i++; afterBracket = false; continue; }
      if (c === '?') {
        let j = i; while (s[j] === '?') j++;
        if (j >= s.length || /[\s,;)\]]/.test(s[j])) { cur += s.slice(i, j); push(true); i = j; afterBracket = false; continue; }
      }
      if (c === '.' && (i === s.length - 1 || (s[i + 1] === ' ' && /\S/.test(s[i + 2] ?? '')))) {
        push(); i++; afterBracket = false; continue;
      }
      if (c === '!' && s[i + 1] === ' ') { cur += c; push(); i++; afterBracket = false; continue; }
      if (c === '/' && s[i - 1] === ' ' && s[i + 1] === ' ') { push(); i++; afterBracket = false; continue; }
    }
    if (cur === '' && /\s/.test(c)) { i++; continue; }
    if (cur === '' && afterBracket) curAttach = true;
    cur += c; i++;
  }
  push();
  return chunks;
}

// ---------- item construction ----------
function build(chunks) {
  const items = [];
  for (const ch of chunks) {
    let name = ch.raw, state = 'good', notes = '';
    if (ch.bracket) {
      state = 'purchased';
      name = name.slice(1, -1);
    } else if (ch.question) state = 'idea';
    name = name.replace(/\?+$/, '').trim();
    // "[Thing] (aside)" -> the parenthetical is a note on the previous item
    if (ch.attach && !ch.bracket && /^\(.*\)\??$/.test(ch.raw) && items.length) {
      const prev = items[items.length - 1];
      prev.notes = prev.notes ? prev.notes + ' ' + ch.raw : ch.raw;
      continue;
    }
    items.push({ name, state, notes });
  }
  return items;
}

// Hand-checked fixes where the generic rules guess wrong. Key: "<row label>|<column index>".
// Values are full item lists (the loss check still applies to them).
const OVERRIDES = {
  'Paul / Elaina|2': [
    { name: 'pocket screwdriver', state: 'purchased' },
    { name: 'solar lights', state: 'purchased' },
    { name: 'Morels fancy ingredients gift certificate', state: 'purchased' },
  ],
  'Paul|1': [
    { name: 'Vivobook S14 (good iGPU, 32GB RAM, light)', state: 'good' },
    { name: 'Colab Pro', state: 'good' },
    { name: 'Greenwash (DLC for Teardown)', state: 'good' },
    { name: 'WP stickers (the nice shirt is out of stock)', state: 'good' },
    { name: 'Homeworlds (the Icehouse pieces game)', state: 'good' },
  ],
  'Matt / Leigh Anne|14': [
    { name: 'Sushi Go', state: 'good' },
    { name: 'cool beans! beeswax food wrap', state: 'good' },
  ],
  'Lydia|1': [
    { name: '(holds up stuffed mushroom) "This is what I want for Christmas")', state: 'good' },
    { name: 'Rocket ship sheets', state: 'good' },
    { name: '(lunchbox with flowers or another iridescent one)', state: 'idea' },
    { name: '"toy rocketship"', state: 'good' },
    { name: '"ball"', state: 'good' },
  ],
};

// ---------- loss / invention check ----------
const IGNORED = /[\s\[\]?,;./!]/g;
const fingerprint = (str) => [...str.replace(IGNORED, '')].sort().join('');
function checkLoss(source, items, dropOr) {
  const out = items.map((it) => it.name + (it.notes ?? '')).join('');
  // " or " joining alternatives is the one word we drop when splitting them
  return fingerprint((dropOr ? source.replace(/ or /g, ' ') : source)) === fingerprint(out);
}

// ---------- main ----------
const rows = parseCsv(fs.readFileSync(inFile, 'utf8'));
const header = rows[0];
const columns = header.map((h, idx) => {
  if (idx === 0) return null;
  if (h === 'future') return { kind: 'bucket' };
  const m = /^Christmas (\d{4})$/.exec(h);
  if (m) return { kind: 'event', event: 'christmas', year: +m[1] };
  return { kind: h === 'Birthday' ? 'birthday' : h ? 'immemorial' : 'blank', label: h };
});
// A 'Birthday' column belongs to the year of the Christmas column on its left.
for (let i = 1; i < columns.length; i++) {
  const c = columns[i];
  if (c?.kind === 'birthday') {
    const left = columns[i - 1];
    if (left?.kind !== 'event') throw new Error('Birthday column without a Christmas column to its left');
    columns[i] = { kind: 'event', event: 'birthday', year: left.year };
  }
}

const people = [];
const gifts = [];
const review = ['# Import review', '', 'Each source cell is shown verbatim, followed by the items it became (`state` | name | notes).', ''];
const problems = [];
const warnings = [];
let personSeq = 0, giftSeq = 0;
const stamp = new Date().toISOString();
const nameIdOK = (n) => String(n).padStart(4, '0');

for (const row of rows.slice(1)) {
  const label = row[0]?.trim();
  if (!label) continue;
  const shared = label === 'gifts looking for recipient';
  let personId = '';
  if (!shared) {
    personId = `import-person-${nameIdOK(++personSeq)}`;
    people.push({ op: 'createPerson', id: personId, fields: { name: label, birthMonth: 1, birthDay: 1, nearChristmas: false, archived: false } });
  }
  review.push(`## ${label}${shared ? ' → shared ideas bucket' : ''}`, '');
  for (let c = 1; c < columns.length; c++) {
    const cell = row[c] ?? '';
    if (!cell.trim()) continue;
    const col = columns[c];
    if (col?.kind === 'blank') warnings.push(`${label}: data in unlabeled column ${c} (put in future bucket): ${cell}`);
    let target;
    let where;
    if (shared) {
      target = { location: 'sharedBucket' };
      where = 'shared bucket' + (col.kind === 'bucket' ? '' : ` (from "${col.label ?? col.event + ' ' + col.year}")`);
    } else if (col.kind === 'bucket') { target = { location: 'personBucket', personId }; where = 'future bucket'; }
    else if (col.kind === 'immemorial' || col.kind === 'blank') { target = { location: 'personBucket', personId }; where = `future bucket (from "${col.label || 'unlabeled column'}")`; }
    else { target = { location: 'event', personId, event: col.event, year: col.year }; where = `${col.event} ${col.year}`; }

    const key = `${label}|${c}`;
    const items = OVERRIDES[key] ?? build(split(cell));
    if (!checkLoss(cell, items, key === 'Paul|1')) problems.push(`LOSS CHECK FAILED: ${key}: ${JSON.stringify(cell)} -> ${JSON.stringify(items)}`);
    review.push(`### ${where}${OVERRIDES[key] ? ' (manual override)' : ''}`, '', '> ' + cell.replace(/\s+/g, ' '), '');
    for (const it of items) {
      // buckets only hold idea/good; the app clamps purchased -> good there, so do it here and say so in the review.
      const bucket = target.location !== 'event';
      const state = bucket && !['idea', 'good'].includes(it.state) ? 'good' : it.state;
      const clamped = state !== it.state;
      const origin = (shared && col.kind !== 'bucket') || col.kind === 'immemorial' || col.kind === 'blank'
        ? `Imported from "${col.label || (col.event ? col.event + ' ' + col.year : 'unlabeled column')}"` : '';
      const notes = [it.notes ?? '', origin].filter(Boolean).join(' ');
      gifts.push({ op: 'createGift', id: `import-gift-${nameIdOK(++giftSeq)}`, fields: { name: it.name, notes, state }, target });
      review.push(`- \`${state}\` | ${it.name}${it.notes ? ' | ' + it.notes : ''}${clamped ? '  ⚠️ was [purchased]; buckets can only hold idea/good' : ''}`);
    }
    review.push('');
  }
}

fs.mkdirSync(outDir, { recursive: true });
const requests = [...people, ...gifts];
fs.writeFileSync(path.join(outDir, 'requests.json'), JSON.stringify(requests, null, 1));
fs.writeFileSync(path.join(outDir, 'review.md'), review.join('\n') + '\n');
const counts = {};
for (const g of gifts) counts[g.fields.state] = (counts[g.fields.state] ?? 0) + 1;
console.log(`${people.length} people, ${gifts.length} gifts`, counts);
if (warnings.length) console.error('WARNINGS:\n' + warnings.join('\n'));
if (problems.length) { console.error('PROBLEMS:\n' + problems.join('\n')); process.exitCode = 1; }

if (flags.includes('--post') && !problems.length) {
  const rawCode = process.env.GIFT_HORSE_SYNC_CODE ?? '';
  const cleaned = rawCode.trim().replace(/[\s-]+/g, '');
  const familyId = cleaned.length === 20 && /^[0-9a-zA-Z]+$/.test(cleaned) ? cleaned.toLowerCase() : cleaned;
  if (!/^[A-Za-z0-9_-]{16,64}$/.test(familyId)) {
    console.error('Set GIFT_HORSE_SYNC_CODE to a valid sync code (16–64 letters, numbers, hyphens, or underscores)');
    process.exit(2);
  }
  const defaults = JSON.parse(fs.readFileSync(new URL('../src/firebaseConfig.json', import.meta.url), 'utf8'));
  const firebaseConfig = {
    apiKey: process.env.VITE_FIREBASE_API_KEY || defaults.apiKey,
    authDomain: process.env.VITE_FIREBASE_AUTH_DOMAIN || defaults.authDomain,
    projectId: process.env.VITE_FIREBASE_PROJECT_ID || defaults.projectId,
    storageBucket: process.env.VITE_FIREBASE_STORAGE_BUCKET || defaults.storageBucket,
    messagingSenderId: process.env.VITE_FIREBASE_MESSAGING_SENDER_ID || defaults.messagingSenderId,
    appId: process.env.VITE_FIREBASE_APP_ID || defaults.appId,
  };
  if (!firebaseConfig.apiKey || !firebaseConfig.projectId || !firebaseConfig.appId) {
    console.error('Firebase is not configured. Fill in src/firebaseConfig.json or set VITE_FIREBASE_* env vars.');
    process.exit(2);
  }

  const { initializeApp } = await import('firebase/app');
  const { doc, getFirestore, runTransaction } = await import('firebase/firestore');
  const app = initializeApp(firebaseConfig);
  const db = getFirestore(app);
  const ref = doc(db, 'families', familyId);

  const targetKey = (t) =>
    t.location === 'sharedBucket'
      ? 'shared'
      : t.location === 'personBucket'
        ? `bucket:${t.personId}`
        : `event:${t.personId}:${t.event}:${t.year}`;

  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    const cur = snap.exists() ? snap.data() : { people: [], gifts: [] };
    const nextPeople = Array.isArray(cur.people) ? [...cur.people] : [];
    const nextGifts = Array.isArray(cur.gifts) ? [...cur.gifts] : [];
    const personIds = new Set(nextPeople.map((p) => p.id));
    const giftIds = new Set(nextGifts.map((g) => g.id));
    const maxPos = new Map();
    for (const g of nextGifts) {
      const k = targetKey(g);
      const pos = typeof g.position === 'number' && Number.isFinite(g.position) ? g.position : Date.parse(g.createdAt) || 0;
      maxPos.set(k, Math.max(maxPos.get(k) ?? 0, pos));
    }
    const baseMs = Date.parse(stamp);
    for (const req of people) {
      if (personIds.has(req.id)) throw new Error(`CONFLICT: person id already exists: ${req.id}`);
      personIds.add(req.id);
      nextPeople.push({ id: req.id, ...req.fields, version: 1 });
    }
    for (const req of gifts) {
      if (giftIds.has(req.id)) throw new Error(`CONFLICT: gift id already exists: ${req.id}`);
      giftIds.add(req.id);
      const t = req.target;
      const k = targetKey(t);
      const pos = Math.max(baseMs, (maxPos.get(k) ?? 0) + 1024);
      maxPos.set(k, pos);
      nextGifts.push({
        id: req.id,
        name: req.fields.name.trim(),
        notes: req.fields.notes ?? '',
        state: req.fields.state,
        location: t.location,
        personId: t.location === 'sharedBucket' ? '' : t.personId,
        event: t.location === 'event' ? t.event : '',
        year: t.location === 'event' ? t.year : null,
        createdAt: stamp,
        updatedAt: stamp,
        version: 1,
        position: pos,
      });
    }
    tx.set(ref, { people: nextPeople, gifts: nextGifts, updatedAt: stamp });
  });
  console.log(`imported ${people.length} people and ${gifts.length} gifts to families/${familyId}`);
  process.exit(0);
}
