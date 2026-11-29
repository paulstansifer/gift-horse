import { describe, expect, it } from 'vitest';
import {
  applyMove,
  birthdayPageYear,
  birthdayRows,
  christmasBirthdayYear,
  clampState,
  DomainError,
  formatBirthday,
  makeCopy,
  activeYear,
  duplicatesOf,
  giftTarget,
  targetKey,
  normalizeTitle,
  nextBirthdayYear,
  personPlan,
  validateTarget,
  endPosition,
  giftPosition,
  insertPosition,
  sortGifts,
} from './domain';
import type { Gift, Person } from './types';

const person = (m: number, d: number, extra: Partial<Person> = {}): Person => ({
  id: 'p1',
  name: 'Pat',
  birthMonth: m,
  birthDay: d,
  nearChristmas: true,
  archived: false,
  version: 1,
  ...extra,
});

const gift = (extra: Partial<Gift> = {}): Gift => ({
  id: 'g1',
  name: 'Book',
  notes: '',
  state: 'purchased',
  location: 'event',
  personId: 'p1',
  event: 'christmas',
  year: 2026,
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
  version: 3,
  ...extra,
});

describe('christmasBirthdayYear', () => {
  it('December birthday is the same year', () => {
    expect(christmasBirthdayYear(person(12, 20), 2026)).toBe(2026);
    expect(christmasBirthdayYear(person(12, 31), 2026)).toBe(2026);
  });
  it('January/February birthdays are next year', () => {
    expect(christmasBirthdayYear(person(1, 8), 2026)).toBe(2027);
    expect(christmasBirthdayYear(person(2, 15), 2026)).toBe(2027);
  });
  it('November/July birthdays are the same year', () => {
    expect(christmasBirthdayYear(person(11, 30), 2026)).toBe(2026);
    expect(christmasBirthdayYear(person(7, 1), 2026)).toBe(2026);
  });
  it('handles Feb 29', () => {
    expect(christmasBirthdayYear(person(2, 29), 2026)).toBe(2027);
    expect(formatBirthday(person(2, 29), 2027)).toBe('Feb 28, 2027');
    expect(formatBirthday(person(2, 29), 2028)).toBe('Feb 29, 2028');
  });
});

describe('birthdayPageYear / birthdayRows', () => {
  it('uses page year for regular people and christmasBirthdayYear for near-Christmas people', () => {
    expect(birthdayPageYear(person(1, 8, { nearChristmas: false }), 2026)).toBe(2026);
    expect(birthdayPageYear(person(1, 8, { nearChristmas: true }), 2026)).toBe(2027);
    expect(birthdayPageYear(person(12, 19, { nearChristmas: true }), 2026)).toBe(2026);
  });

  it('groups near-Christmas birthdays at the end, sorted chronologically, with year shown when different', () => {
    const alice = person(1, 8, { id: 'a', name: 'Alice', nearChristmas: true });
    const bobby = person(6, 14, { id: 'b', name: 'Bobby', nearChristmas: false });
    const clara = person(12, 28, { id: 'c', name: 'Clara', nearChristmas: false });
    const grandma = person(12, 19, { id: 'g', name: 'Grandma', nearChristmas: true });
    const archived = person(3, 1, { id: 'x', name: 'Old', nearChristmas: false, archived: true });

    const rows = birthdayRows([alice, clara, archived, grandma, bobby], 2026);
    expect(rows.map((r) => ({ name: r.person.name, year: r.year, key: r.key, dateLabel: r.dateLabel }))).toEqual([
      { name: 'Bobby', year: 2026, key: 20260614, dateLabel: 'Jun 14' },
      { name: 'Clara', year: 2026, key: 20261228, dateLabel: 'Dec 28' },
      { name: 'Grandma', year: 2026, key: 20261219, dateLabel: 'Dec 19' },
      { name: 'Alice', year: 2027, key: 20270108, dateLabel: 'Jan 8, 2027' },
    ]);
  });

  it('formats Feb 29 near-Christmas birthday with adjusted day when shown in next year', () => {
    const leaper = person(2, 29, { id: 'l', name: 'Leaper', nearChristmas: true });
    expect(birthdayRows([leaper], 2026)[0]).toMatchObject({ year: 2027, key: 20270228, dateLabel: 'Feb 28, 2027' });
    expect(birthdayRows([leaper], 2027)[0]).toMatchObject({ year: 2028, key: 20280229, dateLabel: 'Feb 29, 2028' });
  });
});

describe('state clamping', () => {
  it('keeps states in events', () => {
    expect(clampState('purchased', { location: 'event' })).toBe('purchased');
  });
  it('drops approved/purchased to good in buckets', () => {
    expect(clampState('approved', { location: 'personBucket' })).toBe('good');
    expect(clampState('purchased', { location: 'sharedBucket' })).toBe('good');
    expect(clampState('idea', { location: 'sharedBucket' })).toBe('idea');
  });
});

describe('applyMove / makeCopy', () => {
  it('moving purchased gift to person bucket clears event and drops state', () => {
    const m = applyMove(gift(), { location: 'personBucket', personId: 'p1' });
    expect(m).toMatchObject({ location: 'personBucket', personId: 'p1', event: '', year: null, state: 'good' });
    expect(m.version).toBe(3);
  });
  it('moving to shared bucket clears person', () => {
    const m = applyMove(gift({ state: 'idea' }), { location: 'sharedBucket' });
    expect(m).toMatchObject({ location: 'sharedBucket', personId: '', state: 'idea' });
  });
  it('copy is independent', () => {
    const src = gift({ location: 'sharedBucket', personId: '', event: '', year: null, state: 'good' });
    const c = makeCopy(src, { location: 'event', personId: 'p1', event: 'birthday', year: 2027 }, 'g2', 'now');
    expect(c).toMatchObject({ id: 'g2', version: 1, location: 'event', event: 'birthday', year: 2027, state: 'good' });
    expect(src.location).toBe('sharedBucket');
  });
});

describe('validateTarget', () => {
  it('rejects unknown person', () => {
    expect(() => validateTarget({ location: 'personBucket', personId: 'nope' }, [person(1, 1)])).toThrow(DomainError);
  });
  it('accepts shared bucket without people', () => {
    expect(() => validateTarget({ location: 'sharedBucket' }, [])).not.toThrow();
  });
});

describe('activeYear / nextBirthdayYear', () => {
  it('switches the active year on Dec 25', () => {
    expect(activeYear(new Date(2026, 11, 24))).toBe(2026);
    expect(activeYear(new Date(2026, 11, 25))).toBe(2027);
    expect(activeYear(new Date(2026, 0, 1))).toBe(2026);
  });
  it('finds the next birthday year (today counts)', () => {
    const now = new Date(2026, 10, 28);
    expect(nextBirthdayYear(person(1, 8), now)).toBe(2027);
    expect(nextBirthdayYear(person(12, 19), now)).toBe(2026);
    expect(nextBirthdayYear(person(11, 28), now)).toBe(2026);
    expect(nextBirthdayYear(person(11, 27), now)).toBe(2027);
  });
});

describe('personPlan', () => {
  const bobby = person(6, 14, { nearChristmas: false });
  const s = { people: [bobby], gifts: [gift({ id: 'a', year: 2026 }), gift({ id: 'b', year: 2025 })] };
  const shape = (y: { year: number; events: { event: string }[] }[]) => y.map((x) => `${x.year}:${x.events.map((e) => e.event).join('+')}`);

  it('before Dec 25 shows only the current and past years', () => {
    const r = personPlan(s, bobby, new Date(2026, 10, 28));
    expect(shape(r.years)).toEqual(['2026:christmas', '2025:christmas']);
    expect(r.targets).toEqual([{ event: 'christmas', year: 2026 }]);
  });
  it('from Dec 25 adds the next year with Christmas and Birthday', () => {
    const r = personPlan(s, bobby, new Date(2026, 11, 26));
    expect(shape(r.years)).toEqual(['2027:christmas+birthday', '2026:christmas', '2025:christmas']);
    expect(r.targets).toEqual([
      { event: 'birthday', year: 2027 },
      { event: 'christmas', year: 2027 },
    ]);
  });
  it('near-Christmas January birthday shows its year early', () => {
    const alice = person(1, 8);
    const r = personPlan({ people: [alice], gifts: [] }, alice, new Date(2026, 10, 28));
    expect(shape(r.years)).toEqual(['2027:birthday', '2026:christmas']);
    expect(r.targets).toEqual([
      { event: 'christmas', year: 2026 },
      { event: 'birthday', year: 2027 },
    ]);
  });
});

describe('normalizeTitle', () => {
  it('ignores case and punctuation', () => {
    expect(normalizeTitle('Lego Castle!')).toBe(normalizeTitle('  lego   castle '));
    expect(normalizeTitle("Mom's gift")).toBe(normalizeTitle('Moms Gift'));
    expect(normalizeTitle('Board-game: Wingspan')).toBe(normalizeTitle('board game wingspan'));
    expect(normalizeTitle('Socks')).not.toBe(normalizeTitle('Sock'));
  });
  it('keeps all-punctuation titles distinct from empty', () => {
    expect(normalizeTitle('???')).toBe('???');
  });
});

describe('duplicatesOf', () => {
  const pat = person(1, 8, { id: 'p1', name: 'Pat' });
  const sam = person(6, 1, { id: 'p2', name: 'Sam' });
  const shared = gift({ id: 's', name: 'lego castle', location: 'sharedBucket', personId: '', event: '', year: null, state: 'good' });
  const patXmas = gift({ id: 'x', name: 'Lego Castle!', personId: 'p1' });
  const patFuture = gift({ id: 'f', name: 'LEGO castle', location: 'personBucket', event: '', year: null, personId: 'p1', state: 'idea' });
  const samXmas = gift({ id: 'y', name: 'Lego castle', personId: 'p2', year: 2025 });
  const other = gift({ id: 'z', name: 'Socks', personId: 'p1' });
  const snap = { people: [pat, sam], gifts: [shared, patXmas, patFuture, samXmas, other] };

  it('excludes itself and unrelated gifts', () => {
    expect(duplicatesOf(snap, other)).toEqual([]);
    expect(duplicatesOf(snap, patXmas).map((d) => d.gift.id).sort()).toEqual(['f', 's', 'y']);
  });
  it('flags same recipient and sorts those first', () => {
    const d = duplicatesOf(snap, patXmas);
    expect(d[0]).toMatchObject({ sameRecipient: true, label: 'Pat · Future ideas' });
    expect(d.slice(1).every((x) => !x.sameRecipient)).toBe(true);
    expect(d.map((x) => x.label)).toEqual(['Pat · Future ideas', 'Sam · Christmas 2025', 'Shared ideas']);
  });
  it('shared-bucket gifts never count as same recipient', () => {
    expect(duplicatesOf(snap, shared).every((d) => !d.sameRecipient)).toBe(true);
  });
});

describe('giftTarget / targetKey', () => {
  it('round-trips a gift to its list key', () => {
    expect(targetKey(giftTarget(gift()))).toBe('event|p1|christmas|2026');
    expect(targetKey(giftTarget(gift({ location: 'personBucket', event: '', year: null })))).toBe('personBucket|p1');
    expect(targetKey(giftTarget(gift({ location: 'sharedBucket', personId: '', event: '', year: null })))).toBe('sharedBucket');
    expect(targetKey({ location: 'event', personId: 'p1', event: 'christmas', year: 2026 })).toBe(targetKey(giftTarget(gift())));
  });
});

describe('gift order', () => {
  const at = (id: string, position?: number, createdAt = '2026-01-01T00:00:00Z') => gift({ id, position, createdAt });

  it('falls back to createdAt for gifts without a position', () => {
    expect(giftPosition(at('a', undefined, '2026-01-01T00:00:01Z'))).toBe(Date.parse('2026-01-01T00:00:01Z'));
    expect(sortGifts([at('b', 5), at('a', 9), at('c', 1)]).map((g) => g.id)).toEqual(['c', 'b', 'a']);
  });

  it('places at the end, never before now', () => {
    expect(endPosition([at('a', 10), at('b', 20)], '1970-01-01T00:00:00Z')).toBe(21);
    expect(endPosition([at('a', 10)], '1970-01-01T00:00:01Z')).toBe(1000);
  });

  it('inserts between neighbors or before the first', () => {
    const list = [at('a', 10), at('b', 20)];
    expect(insertPosition(list, 'b', '1970-01-01T00:00:00Z')).toEqual({ position: 15, renumbered: [] });
    expect(insertPosition(list, 'a', '1970-01-01T00:00:00Z').position).toBeLessThan(10);
    expect(insertPosition(list, null, '1970-01-01T00:00:00Z').position).toBe(21);
    expect(insertPosition(list, 'missing', '1970-01-01T00:00:00Z').position).toBe(21);
  });

  it('renumbers when neighbors tie', () => {
    const list = [at('a'), at('b'), at('c')]; // same createdAt, no positions
    const { position, renumbered } = insertPosition(list, 'b', '2026-02-01T00:00:00Z');
    const merged = sortGifts([...list.map((g) => renumbered.find((r) => r.id === g.id) ?? g), at('new', position)]);
    expect(merged.map((g) => g.id)).toEqual(['a', 'new', 'b', 'c']);
    expect(new Set(merged.map(giftPosition)).size).toBe(4);
  });
});
