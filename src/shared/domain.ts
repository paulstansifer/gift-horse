import {
  BUCKET_STATES,
  GIFT_STATES,
  type EventKind,
  type Gift,
  type GiftState,
  type Person,
  type Snapshot,
  type Target,
} from './types';

export class DomainError extends Error {
  constructor(
    public code: 'INVALID' | 'NOT_FOUND' | 'CONFLICT',
    message: string,
  ) {
    super(message);
  }
}

export const STATE_LABEL: Record<GiftState, string> = {
  idea: 'Idea',
  good: 'Good idea',
  approved: 'Approved',
  purchased: 'Purchased',
};

export function isBucket(t: { location: string }): boolean {
  return t.location === 'personBucket' || t.location === 'sharedBucket';
}

export function allowedStates(t: { location: string }): GiftState[] {
  return isBucket(t) ? BUCKET_STATES : GIFT_STATES;
}

/** Clamp a state to what the location allows (approved/purchased -> good in buckets). */
export function clampState(state: GiftState, t: { location: string }): GiftState {
  return allowedStates(t).includes(state) ? state : 'good';
}

export function validateTarget(t: Target, people: Person[]): void {
  if (t.location === 'sharedBucket') return;
  if (!people.some((p) => p.id === t.personId)) {
    throw new DomainError('NOT_FOUND', 'Person not found');
  }
  if (t.location === 'event') {
    if (t.event !== 'christmas' && t.event !== 'birthday') throw new DomainError('INVALID', 'Bad event');
    if (!Number.isInteger(t.year) || t.year < 1900 || t.year > 3000) throw new DomainError('INVALID', 'Bad year');
  } else if (t.location !== 'personBucket') {
    throw new DomainError('INVALID', 'Bad location');
  }
}

export function validateGiftFields(f: { name?: string; notes?: string; state?: GiftState }): void {
  if (f.name !== undefined && (typeof f.name !== 'string' || f.name.trim() === '')) {
    throw new DomainError('INVALID', 'Gift name is required');
  }
  if (f.notes !== undefined && typeof f.notes !== 'string') throw new DomainError('INVALID', 'Bad notes');
  if (f.state !== undefined && !GIFT_STATES.includes(f.state)) throw new DomainError('INVALID', 'Bad state');
}

export function validatePersonFields(f: {
  name?: string;
  birthMonth?: number;
  birthDay?: number;
}): void {
  if (f.name !== undefined && (typeof f.name !== 'string' || f.name.trim() === '')) {
    throw new DomainError('INVALID', 'Name is required');
  }
  if (f.birthMonth !== undefined && (!Number.isInteger(f.birthMonth) || f.birthMonth < 1 || f.birthMonth > 12)) {
    throw new DomainError('INVALID', 'Bad birth month');
  }
  if (f.birthDay !== undefined) {
    const m = f.birthMonth ?? 1;
    if (!Number.isInteger(f.birthDay) || f.birthDay < 1 || f.birthDay > daysInMonth(m, 2024)) {
      throw new DomainError('INVALID', 'Bad birth day');
    }
  }
}

/** Return location fields for a gift placed at target. */
export function targetFields(t: Target): Pick<Gift, 'location' | 'personId' | 'event' | 'year'> {
  switch (t.location) {
    case 'event':
      return { location: 'event', personId: t.personId, event: t.event, year: t.year };
    case 'personBucket':
      return { location: 'personBucket', personId: t.personId, event: '', year: null };
    case 'sharedBucket':
      return { location: 'sharedBucket', personId: '', event: '', year: null };
  }
}

/** Gift after being moved to target (state clamped). Does not bump version/updatedAt. */
export function applyMove(g: Gift, t: Target): Gift {
  return { ...g, ...targetFields(t), state: clampState(g.state, t) };
}

/** Independent copy of g placed at target. */
export function makeCopy(g: Gift, t: Target, id: string, now: string): Gift {
  return {
    ...g,
    ...targetFields(t),
    id,
    state: clampState(g.state, t),
    createdAt: now,
    updatedAt: now,
    version: 1,
  };
}

// ---------- dates ----------

function isLeap(y: number): boolean {
  return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
}

export function daysInMonth(month: number, year: number): number {
  return [31, isLeap(year) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];
}

/** Birthday in the given year; Feb 29 becomes Feb 28 in non-leap years. Returns {month, day}. */
export function birthdayIn(p: Pick<Person, 'birthMonth' | 'birthDay'>, year: number): { month: number; day: number } {
  const day = Math.min(p.birthDay, daysInMonth(p.birthMonth, year));
  return { month: p.birthMonth, day };
}

function birthdayUtc(p: Pick<Person, 'birthMonth' | 'birthDay'>, year: number): number {
  const { month, day } = birthdayIn(p, year);
  return Date.UTC(year, month - 1, day);
}

/** For Christmas of year y, which year's birthday is closest to Dec 25 (y or y+1). */
export function christmasBirthdayYear(p: Pick<Person, 'birthMonth' | 'birthDay'>, y: number): number {
  const xmas = Date.UTC(y, 11, 25);
  const dist = (yr: number) => Math.abs(birthdayUtc(p, yr) - xmas);
  return dist(y + 1) < dist(y) ? y + 1 : y;
}

/** Birthday year shown on the Birthdays page for `year` (near-Christmas birthdays use that Christmas's birthday year). */
export function birthdayPageYear(p: Pick<Person, 'birthMonth' | 'birthDay' | 'nearChristmas'>, year: number): number {
  return p.nearChristmas ? christmasBirthdayYear(p, year) : year;
}

export interface BirthdayRow {
  person: Person;
  year: number;
  /** YYYYMMDD sort/comparison key for this birthday occurrence. */
  key: number;
  /** Formatted birthday; includes the year when it differs from the page year. */
  dateLabel: string;
}

/**
 * Active (non-archived) people for the Birthdays page of `year`:
 * regular birthdays first, near-Christmas birthdays grouped at the end,
 * each group sorted chronologically (then by name).
 */
export function birthdayRows(people: Person[], year: number): BirthdayRow[] {
  return people
    .filter((p) => !p.archived)
    .map((person) => {
      const bdayYear = birthdayPageYear(person, year);
      const { month, day } = birthdayIn(person, bdayYear);
      return {
        person,
        year: bdayYear,
        key: bdayYear * 10000 + month * 100 + day,
        dateLabel: formatBirthday(person, bdayYear !== year ? bdayYear : undefined),
      };
    })
    .sort(
      (a, b) =>
        Number(a.person.nearChristmas) - Number(b.person.nearChristmas) ||
        a.key - b.key ||
        a.person.name.localeCompare(b.person.name),
    );
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export function formatBirthday(p: Pick<Person, 'birthMonth' | 'birthDay'>, year?: number): string {
  if (year === undefined) return `${MONTHS[p.birthMonth - 1]} ${p.birthDay}`;
  const { month, day } = birthdayIn(p, year);
  return `${MONTHS[month - 1]} ${day}, ${year}`;
}

/** Default Christmas year: the current calendar year (switches on Jan 1). */
export function defaultChristmasYear(now: Date = new Date()): number {
  return now.getFullYear();
}

// ---------- queries ----------

export function eventGifts(s: Snapshot, personId: string, event: EventKind, year: number): Gift[] {
  return sortGifts(
    s.gifts.filter((g) => g.location === 'event' && g.personId === personId && g.event === event && g.year === year),
  );
}

export function personBucket(s: Snapshot, personId: string): Gift[] {
  return sortGifts(s.gifts.filter((g) => g.location === 'personBucket' && g.personId === personId));
}

export function sharedBucket(s: Snapshot): Gift[] {
  return sortGifts(s.gifts.filter((g) => g.location === 'sharedBucket'));
}

/** A gift's sort key within its list (see Gift.position). */
export function giftPosition(g: Pick<Gift, 'position' | 'createdAt'>): number {
  if (typeof g.position === 'number' && Number.isFinite(g.position)) return g.position;
  const t = Date.parse(g.createdAt);
  return Number.isFinite(t) ? t : 0;
}

export function compareGifts(a: Gift, b: Gift): number {
  return giftPosition(a) - giftPosition(b) || a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id);
}

/** Gifts in the list identified by target, sorted. */
export function listGifts(s: Snapshot, t: Target): Gift[] {
  const key = targetKey(t);
  return sortGifts(s.gifts.filter((g) => targetKey(giftTarget(g)) === key));
}

/** Position after everything in `list` (and no earlier than `now`, so new gifts sort like before). */
export function endPosition(list: Gift[], now: string): number {
  const t = Date.parse(now);
  const max = list.reduce((m, g) => Math.max(m, giftPosition(g)), -Infinity);
  return Math.max(Number.isFinite(t) ? t : 0, max + 1);
}

const RENUMBER_STEP = 1000;

/**
 * Position for inserting into `list` (sorted, not containing the moving gift) just before gift `before`
 * (or at the end when null / not found). If there's no room between the neighbors (equal or adjacent
 * floats), the list is renumbered: `renumbered` holds the gifts whose positions changed.
 */
export function insertPosition(
  list: Gift[],
  before: string | null | undefined,
  now: string,
): { position: number; renumbered: Gift[] } {
  const idx = before ? list.findIndex((g) => g.id === before) : -1;
  if (idx < 0) return { position: endPosition(list, now), renumbered: [] };
  const next = giftPosition(list[idx]);
  const prev = idx > 0 ? giftPosition(list[idx - 1]) : next - 2 * RENUMBER_STEP;
  const mid = prev + (next - prev) / 2;
  if (prev < mid && mid < next) return { position: mid, renumbered: [] };

  // No room: respace the whole list, leaving a gap at idx.
  const base = giftPosition(list[0]);
  const renumbered: Gift[] = [];
  list.forEach((g, i) => {
    const p = base + (i < idx ? i : i + 1) * RENUMBER_STEP;
    if (p !== giftPosition(g) || g.position === undefined) renumbered.push({ ...g, position: p });
  });
  return { position: base + idx * RENUMBER_STEP, renumbered };
}

export function sortGifts(gs: Gift[]): Gift[] {
  return [...gs].sort(compareGifts);
}

export function sortPeople(ps: Person[]): Person[] {
  return [...ps].sort((a, b) => a.name.localeCompare(b.name));
}

export function stateCounts(gs: Gift[]): Record<GiftState, number> {
  const c: Record<GiftState, number> = { idea: 0, good: 0, approved: 0, purchased: 0 };
  for (const g of gs) c[g.state]++;
  return c;
}

/** Year whose section is current: a year's section starts on Dec 25 of the previous year. */
export function activeYear(now: Date = new Date()): number {
  const y = now.getFullYear();
  return now.getMonth() === 11 && now.getDate() >= 25 ? y + 1 : y;
}

/** Year of the person's next birthday (today counts). */
export function nextBirthdayYear(p: Pick<Person, 'birthMonth' | 'birthDay'>, now: Date = new Date()): number {
  const y = now.getFullYear();
  const { month, day } = birthdayIn(p, y);
  const m = now.getMonth() + 1;
  const passed = month < m || (month === m && day < now.getDate());
  return passed ? y + 1 : y;
}

export interface EventSection {
  event: EventKind;
  gifts: Gift[];
}
export interface YearSection {
  year: number;
  events: EventSection[];
}
export interface PlanTarget {
  event: EventKind;
  year: number;
}

/**
 * Layout of a person's page: year sections (newest first) and the "active" events that bucket ideas
 * can be moved/copied into (soonest first).
 *
 * A year is shown if it has gifts, is the active year, or (for near-Christmas people) holds their next
 * birthday. Within a year, an event is shown if it has gifts or is an active target.
 */
export function personPlan(s: Snapshot, p: Person, now: Date = new Date()): { years: YearSection[]; targets: PlanTarget[] } {
  const A = activeYear(now);
  const N = nextBirthdayYear(p, now);
  const mine = s.gifts.filter((g) => g.location === 'event' && g.personId === p.id && g.year !== null && g.event !== '');

  const years = new Set<number>(mine.map((g) => g.year as number));
  years.add(A);
  if (p.nearChristmas) years.add(N);

  const christmasTarget: PlanTarget = { event: 'christmas', year: A };
  const birthdayTarget: PlanTarget | null = years.has(N) ? { event: 'birthday', year: N } : null;

  const sections: YearSection[] = [...years]
    .sort((a, b) => b - a)
    .map((year) => {
      const events: EventSection[] = [];
      for (const event of ['christmas', 'birthday'] as const) {
        const gifts = sortGifts(mine.filter((g) => g.year === year && g.event === event));
        const isTarget = (event === 'christmas' ? christmasTarget : birthdayTarget)?.year === year;
        if (gifts.length > 0 || isTarget) events.push({ event, gifts });
      }
      return { year, events };
    })
    .filter((y) => y.events.length > 0);

  const when = (t: PlanTarget) => (t.event === 'christmas' ? Date.UTC(t.year, 11, 25) : birthdayUtc(p, t.year));
  const targets = [christmasTarget, ...(birthdayTarget ? [birthdayTarget] : [])].sort((a, b) => when(a) - when(b));
  return { years: sections, targets };
}

// ---------- duplicates ----------

/** Title key: case-insensitive; apostrophes dropped, other punctuation treated as a space. */
export function normalizeTitle(name: string): string {
  const key = name
    .toLowerCase()
    .replace(/['’`]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
  return key !== '' ? key : name.trim().toLowerCase(); // all-punctuation titles still compare to themselves
}

export function locationLabel(s: Snapshot, g: Gift): string {
  if (g.location === 'sharedBucket') return 'Shared ideas';
  const who = s.people.find((p) => p.id === g.personId)?.name ?? 'Unknown';
  if (g.location === 'personBucket') return `${who} · Future ideas`;
  return `${who} · ${g.event === 'christmas' ? 'Christmas' : 'Birthday'} ${g.year}`;
}

export interface DuplicateInfo {
  gift: Gift;
  label: string;
  /** The other copy belongs to the same recipient as this gift. */
  sameRecipient: boolean;
}

/** Other gifts with the same (normalized) title, same-recipient ones first. */
export function duplicatesOf(s: Snapshot, g: Gift): DuplicateInfo[] {
  const key = normalizeTitle(g.name);
  return s.gifts
    .filter((o) => o.id !== g.id && normalizeTitle(o.name) === key)
    .map((o) => ({ gift: o, label: locationLabel(s, o), sameRecipient: g.personId !== '' && o.personId === g.personId }))
    .sort((a, b) => Number(b.sameRecipient) - Number(a.sameRecipient) || a.label.localeCompare(b.label));
}

// ---------- locations ----------

/** The Target a gift currently sits at. */
export function giftTarget(g: Pick<Gift, 'location' | 'personId' | 'event' | 'year'>): Target {
  if (g.location === 'sharedBucket') return { location: 'sharedBucket' };
  if (g.location === 'personBucket') return { location: 'personBucket', personId: g.personId };
  return { location: 'event', personId: g.personId, event: g.event as EventKind, year: g.year as number };
}

/** Stable identifier of a list (event section or bucket). */
export function targetKey(t: Target): string {
  switch (t.location) {
    case 'event':
      return `event|${t.personId}|${t.event}|${t.year}`;
    case 'personBucket':
      return `personBucket|${t.personId}`;
    default:
      return 'sharedBucket';
  }
}
