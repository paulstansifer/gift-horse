import { describe, expect, it } from 'vitest';
import {
  applyMove,
  christmasBirthdayYear,
  clampState,
  DomainError,
  formatBirthday,
  makeCopy,
  personTimeline,
  validateTarget,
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

describe('personTimeline', () => {
  it('groups newest first', () => {
    const s = {
      people: [person(1, 8)],
      gifts: [
        gift({ id: 'a', year: 2025 }),
        gift({ id: 'b', year: 2026, event: 'birthday' }),
        gift({ id: 'c', year: 2026 }),
        gift({ id: 'd', location: 'personBucket', event: '', year: null }),
      ],
    };
    const t = personTimeline(s, 'p1');
    expect(t.map((x) => `${x.year}${x.event}`)).toEqual(['2026christmas', '2026birthday', '2025christmas']);
  });
});
