import type { Gift, Person, Snapshot } from '../src/shared/types';

/** Persistence abstraction so handlers can run against Sheets or memory. All methods are synchronous. */
export interface Store {
  /** Run fn while holding an exclusive lock. Throws BusyError if the lock can't be obtained. */
  withLock<T>(fn: () => T): T;
  load(): Snapshot;
  insertPerson(p: Person): void;
  updatePerson(p: Person): void;
  deletePerson(id: string): void;
  insertGift(g: Gift): void;
  updateGift(g: Gift): void;
  deleteGifts(ids: string[]): void;
}

export class BusyError extends Error {}

/** In-memory store, used by tests and the browser mock backend. */
export class MemoryStore implements Store {
  people: Person[];
  gifts: Gift[];
  constructor(s: Snapshot = { people: [], gifts: [] }) {
    this.people = s.people.map((p) => ({ ...p }));
    this.gifts = s.gifts.map((g) => ({ ...g }));
  }
  withLock<T>(fn: () => T): T {
    return fn();
  }
  load(): Snapshot {
    return { people: this.people.map((p) => ({ ...p })), gifts: this.gifts.map((g) => ({ ...g })) };
  }
  insertPerson(p: Person) {
    this.people.push({ ...p });
  }
  updatePerson(p: Person) {
    this.people = this.people.map((x) => (x.id === p.id ? { ...p } : x));
  }
  deletePerson(id: string) {
    this.people = this.people.filter((x) => x.id !== id);
  }
  insertGift(g: Gift) {
    this.gifts.push({ ...g });
  }
  updateGift(g: Gift) {
    this.gifts = this.gifts.map((x) => (x.id === g.id ? { ...g } : x));
  }
  deleteGifts(ids: string[]) {
    const set = new Set(ids);
    this.gifts = this.gifts.filter((x) => !set.has(x.id));
  }
}
