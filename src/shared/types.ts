export type GiftState = 'idea' | 'good' | 'approved' | 'purchased';
export type GiftLocation = 'event' | 'personBucket' | 'sharedBucket';
export type EventKind = 'christmas' | 'birthday';

export const GIFT_STATES: GiftState[] = ['idea', 'good', 'approved', 'purchased'];
export const BUCKET_STATES: GiftState[] = ['idea', 'good'];

export interface Person {
  id: string;
  name: string;
  birthMonth: number; // 1-12
  birthDay: number; // 1-31
  nearChristmas: boolean;
  archived: boolean;
  version: number;
}

export interface Gift {
  id: string;
  name: string;
  notes: string;
  state: GiftState;
  location: GiftLocation;
  personId: string; // '' for sharedBucket
  event: EventKind | ''; // '' unless location === 'event'
  year: number | null; // null unless location === 'event'
  createdAt: string;
  updatedAt: string;
  version: number;
}

/** Where a gift lives. */
export type Target =
  | { location: 'event'; personId: string; event: EventKind; year: number }
  | { location: 'personBucket'; personId: string }
  | { location: 'sharedBucket' };

export interface Snapshot {
  people: Person[];
  gifts: Gift[];
}

export type PersonFields = Pick<Person, 'name' | 'birthMonth' | 'birthDay' | 'nearChristmas' | 'archived'>;
export type GiftFields = Pick<Gift, 'name' | 'notes' | 'state'>;

export type Request =
  | { op: 'getAll' }
  | { op: 'createPerson'; id?: string; fields: PersonFields }
  | { op: 'updatePerson'; id: string; expectedVersion: number; fields: Partial<PersonFields> }
  | { op: 'deletePerson'; id: string; expectedVersion: number }
  | { op: 'createGift'; id?: string; fields: GiftFields; target: Target }
  | { op: 'updateGift'; id: string; expectedVersion: number; fields: Partial<GiftFields> }
  | { op: 'moveGift'; id: string; expectedVersion: number; target: Target }
  | { op: 'copyGift'; id: string; newId?: string; target: Target }
  | { op: 'deleteGift'; id: string; expectedVersion: number }
  /** Re-insert a previously deleted gift (undo). Keeps id and createdAt; version is bumped. */
  | { op: 'restoreGift'; gift: Gift };

export type ErrorCode = 'CONFLICT' | 'NOT_FOUND' | 'INVALID' | 'UNAUTHORIZED' | 'BUSY' | 'INTERNAL';

export type Response =
  | { ok: true; snapshot: Snapshot }
  | { ok: false; error: ErrorCode; message: string; snapshot?: Snapshot };
