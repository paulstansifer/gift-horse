import {
  applyMove,
  DomainError,
  endPosition,
  giftTarget,
  insertPosition,
  listGifts,
  makeCopy,
  targetFields,
  clampState,
  validateGiftFields,
  validatePersonFields,
  validateTarget,
} from '../src/shared/domain';
import type { Gift, Person, Request, Response, Snapshot } from '../src/shared/types';
import { BusyError, type Store } from './store';

export interface Deps {
  newId(): string;
  now(): string;
}

const ID_RE = /^[A-Za-z0-9_-]{8,64}$/;

/** Client may supply an id (so optimistic updates match); otherwise one is generated. */
function pickId(requested: string | undefined, taken: (id: string) => boolean, deps: Deps): string {
  if (requested !== undefined) {
    if (!ID_RE.test(requested)) throw new DomainError('INVALID', 'Bad id');
    if (taken(requested)) throw new DomainError('CONFLICT', 'Id already exists');
    return requested;
  }
  return deps.newId();
}

function findGift(s: Snapshot, id: string): Gift {
  const g = s.gifts.find((x) => x.id === id);
  if (!g) throw new DomainError('NOT_FOUND', 'This gift no longer exists (it may have been deleted on another device).');
  return g;
}

function findPerson(s: Snapshot, id: string): Person {
  const p = s.people.find((x) => x.id === id);
  if (!p) throw new DomainError('NOT_FOUND', 'This person no longer exists (they may have been deleted on another device).');
  return p;
}

function checkVersion(actual: number, expected: number, what: string) {
  if (actual !== expected) {
    throw new DomainError('CONFLICT', `This ${what} was changed on another device. Showing the latest version.`);
  }
}

function mutate(req: Exclude<Request, { op: 'getAll' }>, store: Store, deps: Deps): void {
  const s = store.load();
  const now = deps.now();
  switch (req.op) {
    case 'createPerson': {
      const f = req.fields;
      validatePersonFields(f);
      const id = pickId(req.id, (i) => s.people.some((p) => p.id === i), deps);
      store.insertPerson({
        id,
        name: f.name.trim(),
        birthMonth: f.birthMonth,
        birthDay: f.birthDay,
        nearChristmas: !!f.nearChristmas,
        archived: !!f.archived,
        version: 1,
      });
      return;
    }
    case 'updatePerson': {
      const p = findPerson(s, req.id);
      checkVersion(p.version, req.expectedVersion, 'person');
      const merged = { ...p, ...req.fields, id: p.id, version: p.version + 1 };
      validatePersonFields(merged);
      merged.name = merged.name.trim();
      store.updatePerson(merged);
      return;
    }
    case 'deletePerson': {
      const p = findPerson(s, req.id);
      checkVersion(p.version, req.expectedVersion, 'person');
      store.deleteGifts(s.gifts.filter((g) => g.personId === p.id).map((g) => g.id));
      store.deletePerson(p.id);
      return;
    }
    case 'createGift': {
      validateGiftFields(req.fields);
      validateTarget(req.target, s.people);
      if (req.position !== undefined && !Number.isFinite(req.position)) throw new DomainError('INVALID', 'Bad position');
      const id = pickId(req.id, (i) => s.gifts.some((g) => g.id === i), deps);
      store.insertGift({
        id,
        name: req.fields.name.trim(),
        notes: req.fields.notes ?? '',
        state: clampState(req.fields.state ?? 'idea', req.target),
        ...targetFields(req.target),
        createdAt: now,
        updatedAt: now,
        version: 1,
        position: req.position ?? endPosition(listGifts(s, req.target), now),
      });
      return;
    }
    case 'updateGift': {
      const g = findGift(s, req.id);
      checkVersion(g.version, req.expectedVersion, 'gift');
      validateGiftFields(req.fields);
      const merged: Gift = { ...g, ...req.fields, id: g.id, version: g.version + 1, updatedAt: now };
      merged.name = merged.name.trim();
      merged.state = clampState(merged.state, merged);
      store.updateGift(merged);
      return;
    }
    case 'moveGift': {
      const g = findGift(s, req.id);
      checkVersion(g.version, req.expectedVersion, 'gift');
      validateTarget(req.target, s.people);
      const list = listGifts(s, req.target).filter((x) => x.id !== g.id);
      const { position, renumbered } = insertPosition(list, req.before, now);
      // Respacing neighbours only changes their sort key, so it doesn't bump their version.
      for (const r of renumbered) store.updateGift(r);
      store.updateGift({ ...applyMove(g, req.target), position, version: g.version + 1, updatedAt: now });
      return;
    }
    case 'copyGift': {
      const g = findGift(s, req.id);
      validateTarget(req.target, s.people);
      const id = pickId(req.newId, (i) => s.gifts.some((x) => x.id === i), deps);
      store.insertGift({ ...makeCopy(g, req.target, id, now), position: endPosition(listGifts(s, req.target), now) });
      return;
    }
    case 'restoreGift': {
      const g = req.gift;
      if (!g || typeof g !== 'object') throw new DomainError('INVALID', 'Nothing to restore');
      if (typeof g.id !== 'string' || !ID_RE.test(g.id)) throw new DomainError('INVALID', 'Bad id');
      if (s.gifts.some((x) => x.id === g.id)) throw new DomainError('CONFLICT', 'This gift was already restored.');
      validateGiftFields({ name: g.name, notes: g.notes ?? '', state: g.state });
      const target = giftTarget(g);
      validateTarget(target, s.people);
      store.insertGift({
        id: g.id,
        name: g.name.trim(),
        notes: g.notes ?? '',
        state: clampState(g.state, target),
        ...targetFields(target),
        createdAt: typeof g.createdAt === 'string' && g.createdAt !== '' ? g.createdAt : now,
        updatedAt: now,
        version: (Number.isInteger(g.version) && g.version > 0 ? g.version : 0) + 1,
        position: typeof g.position === 'number' && Number.isFinite(g.position) ? g.position : endPosition(listGifts(s, target), now),
      });
      return;
    }
    case 'deleteGift': {
      const g = findGift(s, req.id);
      checkVersion(g.version, req.expectedVersion, 'gift');
      store.deleteGifts([g.id]);
      return;
    }
    default: {
      const never: never = req;
      throw new DomainError('INVALID', `Unknown op ${(never as { op: string }).op}`);
    }
  }
}

/** Handle one API request. Never throws; errors become {ok:false}. */
export function handle(req: Request, store: Store, deps: Deps): Response {
  try {
    if (!req || typeof req !== 'object' || typeof req.op !== 'string') {
      return { ok: false, error: 'INVALID', message: 'Malformed request' };
    }
    if (req.op === 'getAll') return { ok: true, snapshot: store.load() };
    return store.withLock(() => {
      try {
        mutate(req, store, deps);
        return { ok: true as const, snapshot: store.load() };
      } catch (e) {
        if (e instanceof DomainError) {
          return { ok: false as const, error: e.code, message: e.message, snapshot: store.load() };
        }
        throw e;
      }
    });
  } catch (e) {
    if (e instanceof BusyError) {
      return { ok: false, error: 'BUSY', message: 'The server is busy; please try again.' };
    }
    return { ok: false, error: 'INTERNAL', message: e instanceof Error ? e.message : String(e) };
  }
}
