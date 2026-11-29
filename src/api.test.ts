import { describe, expect, it } from 'vitest';
import { FirebaseApi, sanitizeDoc, type DocBackend, type FamilyDoc } from './api';
import type { Snapshot } from './shared/types';

class FakeDocBackend implements DocBackend {
  doc: FamilyDoc | null = null;
  listeners = new Set<(doc: FamilyDoc | null) => void>();

  async get(): Promise<FamilyDoc | null> {
    return this.doc ? sanitizeDoc(this.doc) : null;
  }

  async create(data: FamilyDoc): Promise<boolean> {
    if (this.doc !== null) return false;
    this.doc = sanitizeDoc(data);
    this.emit();
    return true;
  }

  async transact<T>(fn: (current: FamilyDoc | null) => { result: T; next?: FamilyDoc }): Promise<T> {
    const cur = this.doc ? sanitizeDoc(this.doc) : null;
    const { result, next } = fn(cur);
    if (next) {
      this.doc = sanitizeDoc(next);
      this.emit();
    }
    return result;
  }

  subscribe(onDoc: (doc: FamilyDoc | null) => void): () => void {
    this.listeners.add(onDoc);
    onDoc(this.doc ? sanitizeDoc(this.doc) : null);
    return () => this.listeners.delete(onDoc);
  }

  private emit() {
    for (const fn of this.listeners) fn(this.doc ? sanitizeDoc(this.doc) : null);
  }
}

describe('FirebaseApi', () => {
  it('returns NOT_FOUND when reading or mutating a nonexistent list', async () => {
    const api = new FirebaseApi(new FakeDocBackend());
    const r1 = await api.call({ op: 'getAll' });
    expect(!r1.ok && r1.error).toBe('NOT_FOUND');

    const r2 = await api.call({
      op: 'createGift',
      id: 'gift-0001',
      fields: { name: 'Book', notes: '', state: 'idea' },
      target: { location: 'sharedBucket' },
    });
    expect(!r2.ok && r2.error).toBe('NOT_FOUND');
  });

  it('creates a family once and rejects duplicate create', async () => {
    const backend = new FakeDocBackend();
    const api = new FirebaseApi(backend);
    const r1 = await api.createFamily();
    expect(r1.ok).toBe(true);
    const r2 = await api.createFamily();
    expect(!r2.ok && r2.error).toBe('CONFLICT');
  });

  it('applies mutations atomically, enforces version conflicts, and notifies subscribers', async () => {
    const backend = new FakeDocBackend();
    const api = new FirebaseApi(backend, { newId: () => 'id-000001', now: () => '2026-11-29T00:00:00.000Z' });
    await api.createFamily();

    const seen: Snapshot[] = [];
    const unsub = api.subscribe((s) => seen.push(s));

    const r1 = await api.call({
      op: 'createGift',
      id: 'gift-0001',
      fields: { name: 'Scarf', notes: '', state: 'idea' },
      target: { location: 'sharedBucket' },
    });
    expect(r1.ok).toBe(true);
    expect(seen.at(-1)?.gifts[0]).toMatchObject({ id: 'gift-0001', name: 'Scarf', version: 1 });

    // Stale version fails with CONFLICT and does not overwrite stored doc
    const r2 = await api.call({
      op: 'updateGift',
      id: 'gift-0001',
      expectedVersion: 99,
      fields: { name: 'Overwritten' },
    });
    expect(!r2.ok && r2.error).toBe('CONFLICT');
    expect(backend.doc?.gifts[0].name).toBe('Scarf');

    unsub();
  });

  it('strips undefined values from documents before writing', () => {
    const doc = sanitizeDoc({
      people: [],
      gifts: [
        {
          id: 'gift-0001',
          name: 'Hat',
          notes: '',
          state: 'idea',
          location: 'sharedBucket',
          personId: '',
          event: '',
          year: null,
          createdAt: '2026-01-01T00:00:00.000Z',
          updatedAt: '2026-01-01T00:00:00.000Z',
          version: 1,
          position: undefined,
        },
      ],
    });
    expect('position' in doc.gifts[0]).toBe(false);
  });
});
