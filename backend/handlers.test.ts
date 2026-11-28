import { beforeEach, describe, expect, it } from 'vitest';
import { handle, type Deps } from './handlers';
import { BusyError, MemoryStore } from './store';
import type { Request, Response, Snapshot } from '../src/shared/types';

let n = 0;
const deps: Deps = { newId: () => `id-${String(++n).padStart(6, '0')}`, now: () => '2026-11-27T00:00:00Z' };

function ok(r: Response): Snapshot {
  if (!r.ok) throw new Error(`${r.error}: ${r.message}`);
  return r.snapshot;
}

describe('handlers', () => {
  let store: MemoryStore;
  const call = (req: Request) => handle(req, store, deps);

  beforeEach(() => {
    n = 0;
    store = new MemoryStore();
    ok(call({ op: 'createPerson', id: 'person-mom', fields: { name: 'Mom', birthMonth: 1, birthDay: 8, nearChristmas: true, archived: false } }));
    ok(call({ op: 'createGift', id: 'gift-scarf', fields: { name: 'Scarf', notes: 'https://x', state: 'purchased' }, target: { location: 'event', personId: 'person-mom', event: 'christmas', year: 2026 } }));
  });

  it('creates and returns snapshot', () => {
    const s = ok(call({ op: 'getAll' }));
    expect(s.people).toHaveLength(1);
    expect(s.gifts[0]).toMatchObject({ id: 'gift-scarf', state: 'purchased', version: 1 });
  });

  it('updates with matching version and bumps it', () => {
    const s = ok(call({ op: 'updateGift', id: 'gift-scarf', expectedVersion: 1, fields: { name: 'Wool scarf' } }));
    expect(s.gifts[0]).toMatchObject({ name: 'Wool scarf', version: 2 });
  });

  it('rejects stale version with CONFLICT and fresh snapshot', () => {
    ok(call({ op: 'updateGift', id: 'gift-scarf', expectedVersion: 1, fields: { name: 'A' } }));
    const r = call({ op: 'updateGift', id: 'gift-scarf', expectedVersion: 1, fields: { name: 'B' } });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.error).toBe('CONFLICT');
      expect(r.snapshot?.gifts[0].name).toBe('A');
    }
  });

  it('moves purchased gift to bucket and drops to good', () => {
    const s = ok(call({ op: 'moveGift', id: 'gift-scarf', expectedVersion: 1, target: { location: 'personBucket', personId: 'person-mom' } }));
    expect(s.gifts).toHaveLength(1);
    expect(s.gifts[0]).toMatchObject({ location: 'personBucket', state: 'good', year: null, version: 2 });
  });

  it('copies independently', () => {
    const s = ok(call({ op: 'copyGift', id: 'gift-scarf', newId: 'gift-copy1', target: { location: 'sharedBucket' } }));
    expect(s.gifts).toHaveLength(2);
    expect(s.gifts.find((g) => g.id === 'gift-copy1')).toMatchObject({ location: 'sharedBucket', state: 'good', version: 1 });
    expect(s.gifts.find((g) => g.id === 'gift-scarf')).toMatchObject({ location: 'event', state: 'purchased' });
  });

  it('rejects bucket gift states beyond good', () => {
    ok(call({ op: 'moveGift', id: 'gift-scarf', expectedVersion: 1, target: { location: 'sharedBucket' } }));
    const s = ok(call({ op: 'updateGift', id: 'gift-scarf', expectedVersion: 2, fields: { state: 'approved' } }));
    expect(s.gifts[0].state).toBe('good');
  });

  it('deleting a person cascades to their gifts but not shared ones', () => {
    ok(call({ op: 'createGift', fields: { name: 'Candle', notes: '', state: 'idea' }, target: { location: 'sharedBucket' } }));
    const s = ok(call({ op: 'deletePerson', id: 'person-mom', expectedVersion: 1 }));
    expect(s.people).toHaveLength(0);
    expect(s.gifts.map((g) => g.name)).toEqual(['Candle']);
  });

  it('rejects duplicate client ids and unknown people', () => {
    const r1 = call({ op: 'createGift', id: 'gift-scarf', fields: { name: 'X', notes: '', state: 'idea' }, target: { location: 'sharedBucket' } });
    expect(!r1.ok && r1.error).toBe('CONFLICT');
    const r2 = call({ op: 'createGift', fields: { name: 'X', notes: '', state: 'idea' }, target: { location: 'personBucket', personId: 'nobody' } });
    expect(!r2.ok && r2.error).toBe('NOT_FOUND');
  });

  it('reports NOT_FOUND for deleted gift', () => {
    ok(call({ op: 'deleteGift', id: 'gift-scarf', expectedVersion: 1 }));
    const r = call({ op: 'updateGift', id: 'gift-scarf', expectedVersion: 1, fields: { name: 'Y' } });
    expect(!r.ok && r.error).toBe('NOT_FOUND');
  });

  it('restores a deleted gift with the same id/createdAt and a bumped version', () => {
    const before = ok(call({ op: 'getAll' })).gifts[0];
    ok(call({ op: 'deleteGift', id: 'gift-scarf', expectedVersion: 1 }));
    const s = ok(call({ op: 'restoreGift', gift: before }));
    expect(s.gifts).toHaveLength(1);
    expect(s.gifts[0]).toMatchObject({ id: 'gift-scarf', name: 'Scarf', notes: 'https://x', state: 'purchased', createdAt: before.createdAt, version: 2 });
  });

  it('refuses to restore a gift that exists, or whose person is gone', () => {
    const before = ok(call({ op: 'getAll' })).gifts[0];
    const r1 = call({ op: 'restoreGift', gift: before });
    expect(!r1.ok && r1.error).toBe('CONFLICT');
    ok(call({ op: 'deletePerson', id: 'person-mom', expectedVersion: 1 }));
    const r2 = call({ op: 'restoreGift', gift: before });
    expect(!r2.ok && r2.error).toBe('NOT_FOUND');
  });

  it('validates input', () => {
    const r = call({ op: 'createGift', fields: { name: '  ', notes: '', state: 'idea' }, target: { location: 'sharedBucket' } });
    expect(!r.ok && r.error).toBe('INVALID');
    const r2 = call({ op: 'createPerson', fields: { name: 'X', birthMonth: 2, birthDay: 30, nearChristmas: false, archived: false } });
    expect(!r2.ok && r2.error).toBe('INVALID');
  });

  it('maps lock timeouts to BUSY', () => {
    store.withLock = () => {
      throw new BusyError('x');
    };
    const r = call({ op: 'deleteGift', id: 'gift-scarf', expectedVersion: 1 });
    expect(!r.ok && r.error).toBe('BUSY');
  });

  describe('ordering', () => {
    const xmas = { location: 'event', personId: 'person-mom', event: 'christmas', year: 2026 } as const;
    const order = (s: Snapshot) =>
      s.gifts
        .filter((g) => g.location === 'event')
        .sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
        .map((g) => g.id);

    beforeEach(() => {
      ok(call({ op: 'createGift', id: 'gift-socks', fields: { name: 'Socks', notes: '', state: 'idea' }, target: xmas }));
      ok(call({ op: 'createGift', id: 'gift-books', fields: { name: 'Books', notes: '', state: 'idea' }, target: xmas }));
    });

    it('appends new gifts in creation order', () => {
      expect(order(ok(call({ op: 'getAll' })))).toEqual(['gift-scarf', 'gift-socks', 'gift-books']);
    });

    it('reorders within a list without bumping neighbours', () => {
      const s = ok(call({ op: 'moveGift', id: 'gift-books', expectedVersion: 1, target: xmas, before: 'gift-socks' }));
      expect(order(s)).toEqual(['gift-scarf', 'gift-books', 'gift-socks']);
      expect(s.gifts.find((g) => g.id === 'gift-socks')?.version).toBe(1);
      const s2 = ok(call({ op: 'moveGift', id: 'gift-scarf', expectedVersion: 1, target: xmas, before: null }));
      expect(order(s2)).toEqual(['gift-books', 'gift-socks', 'gift-scarf']);
    });

    it('moves into another list at a given spot and creates at an explicit position', () => {
      ok(call({ op: 'createGift', id: 'gift-mug01', fields: { name: 'Mug', notes: '', state: 'idea' }, target: { location: 'sharedBucket' } }));
      const s = ok(call({ op: 'moveGift', id: 'gift-socks', expectedVersion: 1, target: { location: 'sharedBucket' }, before: 'gift-mug01' }));
      const shared = s.gifts.filter((g) => g.location === 'sharedBucket').sort((a, b) => a.position! - b.position!);
      expect(shared.map((g) => g.id)).toEqual(['gift-socks', 'gift-mug01']);
      const socks = s.gifts.find((g) => g.id === 'gift-socks')!;
      const scarf = s.gifts.find((g) => g.id === 'gift-scarf')!;
      const books = s.gifts.find((g) => g.id === 'gift-books')!;
      const mid = (scarf.position! + books.position!) / 2;
      const s2 = ok(call({ op: 'createGift', id: 'gift-socks2', fields: { name: socks.name, notes: '', state: 'idea' }, target: xmas, position: mid }));
      expect(order(s2)).toEqual(['gift-scarf', 'gift-socks2', 'gift-books']);
    });

    it('rejects a non-finite position', () => {
      const r = call({ op: 'createGift', fields: { name: 'X', notes: '', state: 'idea' }, target: xmas, position: NaN });
      expect(r.ok).toBe(false);
    });
  });
});
