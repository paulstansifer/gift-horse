import { handle } from '../backend/handlers';
import { MemoryStore } from '../backend/store';
import type { Request, Response, Snapshot } from './shared/types';

export interface Api {
  call(req: Request): Promise<Response>;
}

export const IS_MOCK = import.meta.env.MODE === 'mock';

/** Talks to the Apps Script web app. text/plain avoids a CORS preflight, which Apps Script can't answer. */
export class HttpApi implements Api {
  constructor(
    private url: string,
    private passphrase: string,
  ) { }
  async call(req: Request): Promise<Response> {
    const res = await fetch(this.url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ ...req, passphrase: this.passphrase }),
      redirect: 'follow',
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const text = await res.text();
    try {
      return JSON.parse(text) as Response;
    } catch {
      throw new Error('Unexpected response from server (is the URL a deployed web app /exec URL?)');
    }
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
