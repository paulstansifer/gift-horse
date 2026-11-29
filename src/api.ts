import { getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import { doc, getDoc, getFirestore, onSnapshot, runTransaction, type Firestore } from 'firebase/firestore';
import { firebaseConfig, isFirebaseConfigured } from './firebaseConfig';
import { handle, type Deps } from './shared/handlers';
import { MemoryStore } from './shared/store';
import type { Gift, Person, Request, Response, Snapshot } from './shared/types';
import { isValidSyncCode, normalizeSyncCode } from './syncCode';

export interface Api {
  call(req: Request): Promise<Response>;
  /** Subscribe to real-time snapshot updates (when supported by the backend). */
  subscribe?(onUpdate: (s: Snapshot) => void, onError?: (err: Error) => void): () => void;
  /** Create an empty family document for a newly generated sync code. */
  createFamily?(): Promise<Response>;
}

export const IS_MOCK = import.meta.env.MODE === 'mock';

export interface FamilyDoc {
  people: Person[];
  gifts: Gift[];
  updatedAt?: string;
}

/** Minimal document storage interface (implemented by Firestore; mocked in unit tests). */
export interface DocBackend {
  get(): Promise<FamilyDoc | null>;
  create(data: FamilyDoc): Promise<boolean>; // returns false if doc already exists
  transact<T>(fn: (current: FamilyDoc | null) => { result: T; next?: FamilyDoc }): Promise<T>;
  subscribe(onDoc: (doc: FamilyDoc | null) => void, onError?: (err: Error) => void): () => void;
}

let cachedDb: Firestore | null = null;

function getDb(): Firestore {
  if (cachedDb) return cachedDb;
  if (!isFirebaseConfigured()) {
    throw new Error('Firebase is not configured yet. Fill in src/firebaseConfig.json from your Firebase Console.');
  }
  const app: FirebaseApp = getApps()[0] ?? initializeApp(firebaseConfig);
  cachedDb = getFirestore(app);
  return cachedDb;
}

/** Strip undefined values so Firestore accepts all fields cleanly. */
export function sanitizeDoc(data: FamilyDoc): FamilyDoc {
  return JSON.parse(JSON.stringify(data)) as FamilyDoc;
}

function docToSnapshot(data: FamilyDoc): Snapshot {
  return {
    people: Array.isArray(data.people) ? data.people : [],
    gifts: Array.isArray(data.gifts) ? data.gifts : [],
  };
}

class FirestoreDocBackend implements DocBackend {
  private readonly familyId: string;
  constructor(familyId: string) {
    this.familyId = familyId;
  }
  private ref() {
    return doc(getDb(), 'families', this.familyId);
  }
  async get(): Promise<FamilyDoc | null> {
    const snap = await getDoc(this.ref());
    return snap.exists() ? (snap.data() as FamilyDoc) : null;
  }
  async create(data: FamilyDoc): Promise<boolean> {
    const ref = this.ref();
    return runTransaction(getDb(), async (tx) => {
      const snap = await tx.get(ref);
      if (snap.exists()) return false;
      tx.set(ref, sanitizeDoc(data));
      return true;
    });
  }
  async transact<T>(fn: (current: FamilyDoc | null) => { result: T; next?: FamilyDoc }): Promise<T> {
    const ref = this.ref();
    return runTransaction(getDb(), async (tx) => {
      const snap = await tx.get(ref);
      const current = snap.exists() ? (snap.data() as FamilyDoc) : null;
      const { result, next } = fn(current);
      if (next) tx.set(ref, sanitizeDoc(next));
      return result;
    });
  }
  subscribe(onDoc: (data: FamilyDoc | null) => void, onError?: (err: Error) => void): () => void {
    return onSnapshot(
      this.ref(),
      (snap) => onDoc(snap.exists() ? (snap.data() as FamilyDoc) : null),
      (err) => onError?.(err),
    );
  }
}

const defaultDeps: Deps = {
  newId: () => crypto.randomUUID(),
  now: () => new Date().toISOString(),
};

/** Talks to a single Firestore document (`families/{syncCode}`) using atomic transactions. */
export class FirebaseApi implements Api {
  private readonly backend: DocBackend;
  private readonly deps: Deps;

  constructor(syncCodeOrBackend: string | DocBackend, deps: Deps = defaultDeps) {
    this.deps = deps;
    if (typeof syncCodeOrBackend === 'string') {
      const normalized = normalizeSyncCode(syncCodeOrBackend);
      if (!isValidSyncCode(normalized)) {
        throw new Error('Invalid sync code (must be 16–64 letters, numbers, hyphens, or underscores).');
      }
      this.backend = new FirestoreDocBackend(normalized);
    } else {
      this.backend = syncCodeOrBackend;
    }
  }

  async createFamily(): Promise<Response> {
    const empty: Snapshot = { people: [], gifts: [] };
    const created = await this.backend.create({ ...empty, updatedAt: this.deps.now() });
    if (!created) {
      return { ok: false, error: 'CONFLICT', message: 'A gift list with that sync code already exists.' };
    }
    return { ok: true, snapshot: empty };
  }

  async call(req: Request): Promise<Response> {
    if (req.op === 'getAll') {
      const data = await this.backend.get();
      if (!data) {
        return { ok: false, error: 'NOT_FOUND', message: 'No gift list found for that sync code.' };
      }
      return { ok: true, snapshot: docToSnapshot(data) };
    }
    return this.backend.transact<Response>((current) => {
      if (!current) {
        return {
          result: { ok: false, error: 'NOT_FOUND', message: 'No gift list found for that sync code.' },
        };
      }
      const store = new MemoryStore(docToSnapshot(current));
      const res = handle(req, store, this.deps);
      if (!res.ok) return { result: res };
      return {
        result: res,
        next: {
          people: res.snapshot.people,
          gifts: res.snapshot.gifts,
          updatedAt: this.deps.now(),
        },
      };
    });
  }

  subscribe(onUpdate: (s: Snapshot) => void, onError?: (err: Error) => void): () => void {
    return this.backend.subscribe(
      (data) => {
        if (data) onUpdate(docToSnapshot(data));
      },
      onError,
    );
  }
}

const MOCK_KEY = 'gift-horse-mock-db';

export function clearMockDb() {
  localStorage.removeItem(MOCK_KEY);
}

function seed(): Snapshot {
  const t = '2026-01-01T00:00:00.000Z';
  const g = (id: string, name: string, extra: object) => ({
    id, name, notes: '', state: 'idea', personId: '', event: '', year: null,
    location: 'sharedBucket', createdAt: t, updatedAt: t, version: 1, ...extra,
  });
  return {
    people: [
      { id: 'mock-person-alice', name: 'Alice', birthMonth: 1, birthDay: 8, nearChristmas: true, archived: false, version: 1 },
      { id: 'mock-person-bob', name: 'Bob', birthMonth: 6, birthDay: 14, nearChristmas: false, archived: false, version: 1 },
      { id: 'mock-person-eve', name: 'Eve', birthMonth: 12, birthDay: 19, nearChristmas: true, archived: false, version: 1 },
    ],
    gifts: [
      g('mock-gift-00001', 'Lego castle', { location: 'event', personId: 'mock-person-bob', event: 'christmas', year: 2026, state: 'approved', notes: 'https://www.lego.com/en-us/product/medieval-castle' }),
      g('mock-gift-00002', 'Puzzle', { location: 'event', personId: 'mock-person-alice', event: 'christmas', year: 2026, state: 'purchased' }),
      g('mock-gift-00003', 'Paintbrushes', { location: 'event', personId: 'mock-person-alice', event: 'birthday', year: 2027, state: 'good' }),
      g('mock-gift-00004', 'Wiretap', { location: 'event', personId: 'mock-person-eve', event: 'christmas', year: 2025, state: 'purchased' }),
      g('mock-gift-00005', 'Bike helmet', { location: 'personBucket', personId: 'mock-person-bob', state: 'good' }),
      g('mock-gift-00006', 'Nice candle set', { state: 'idea', notes: 'Something seasonal' }),
      g('mock-gift-00007', 'Twilight Imperium', { state: 'good' }),
      g('mock-gift-00008', 'Lockpicks', { location: 'event', personId: 'mock-person-eve', event: 'christmas', year: 2024, state: 'purchased' }),
      g('mock-gift-00009', 'Trench coat', { location: 'event', personId: 'mock-person-eve', event: 'christmas', year: 2023, state: 'purchased' }),
    ],
  } as Snapshot;
}

/** In-browser fake backend persisted in localStorage, so two tabs behave like two devices. */
export class MockApi implements Api {
  async call(req: Request): Promise<Response> {
    await new Promise((r) => setTimeout(r, 300));
    const raw = localStorage.getItem(MOCK_KEY);
    const store = new MemoryStore(raw ? (JSON.parse(raw) as Snapshot) : seed());
    const res = handle(req, store, { newId: () => crypto.randomUUID(), now: () => new Date().toISOString() });
    localStorage.setItem(MOCK_KEY, JSON.stringify(store.load()));
    return res;
  }
}
