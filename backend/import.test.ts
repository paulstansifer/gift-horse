import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { handle } from './handlers';
import { MemoryStore } from './store';
import type { Request } from '../src/shared/types';

// Dry-runs import-out/requests.json (from scripts/import-gifts.mjs) through the real handlers.
describe.skipIf(!existsSync('import-out/requests.json'))('generated import', () => {
  it('applies cleanly', () => {
    const reqs = JSON.parse(readFileSync('import-out/requests.json', 'utf8')) as Request[];
    const store = new MemoryStore();
    let n = 0;
    for (const r of reqs) {
      const res = handle(r, store, { newId: () => 'x' + n++ + '-generated', now: () => '2026-01-01T00:00:00.000Z' });
      expect(res.ok, JSON.stringify(res)).toBe(true);
    }
    const snap = store.load();
    expect(snap.gifts.length).toBe(reqs.filter((r) => r.op === 'createGift').length);
    expect(snap.gifts.every((g) => g.name.trim() !== '' && g.state !== 'approved')).toBe(true);
    console.log(snap.people.length, 'people', snap.gifts.length, 'gifts');
  });
});
