import type { Gift, Person, Snapshot } from '../src/shared/types';
import { BusyError, type Store } from './store';

const PEOPLE_COLS = ['id', 'name', 'birthMonth', 'birthDay', 'nearChristmas', 'archived', 'version'] as const;
const GIFT_COLS = [
  'id', 'name', 'notes', 'state', 'location', 'personId', 'event', 'year', 'createdAt', 'updatedAt', 'version',
  'position',
] as const;

type Cell = string | number | boolean | Date;

/** Leading apostrophe forces Sheets to store strings verbatim (no formulas/number parsing); it's stripped on read. */
function textCell(s: string): string {
  return s === '' ? '' : "'" + s;
}

function str(v: unknown): string {
  if (v instanceof Date) return v.toISOString();
  return v === null || v === undefined ? '' : String(v);
}
function num(v: unknown): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}
function bool(v: unknown): boolean {
  return v === true || String(v).toUpperCase() === 'TRUE';
}

function personToRow(p: Person): Cell[] {
  return [textCell(p.id), textCell(p.name), p.birthMonth, p.birthDay, p.nearChristmas, p.archived, p.version];
}
function rowToPerson(r: unknown[]): Person {
  return {
    id: str(r[0]),
    name: str(r[1]),
    birthMonth: num(r[2]),
    birthDay: num(r[3]),
    nearChristmas: bool(r[4]),
    archived: bool(r[5]),
    version: num(r[6]),
  };
}
function giftToRow(g: Gift): Cell[] {
  return [
    textCell(g.id),
    textCell(g.name),
    textCell(g.notes),
    g.state,
    g.location,
    textCell(g.personId),
    g.event,
    g.year ?? '',
    textCell(g.createdAt),
    textCell(g.updatedAt),
    g.version,
    g.position ?? '',
  ];
}
function rowToGift(r: unknown[]): Gift {
  const position = r[11] === '' || r[11] === null || r[11] === undefined ? undefined : Number(r[11]);
  return {
    id: str(r[0]),
    name: str(r[1]),
    notes: str(r[2]),
    state: str(r[3]) as Gift['state'],
    location: str(r[4]) as Gift['location'],
    personId: str(r[5]),
    event: str(r[6]) as Gift['event'],
    year: r[7] === '' || r[7] === null ? null : num(r[7]),
    createdAt: str(r[8]),
    updatedAt: str(r[9]),
    version: num(r[10]),
    // Rows from before the position column existed have none; giftPosition() falls back to createdAt.
    ...(position !== undefined && Number.isFinite(position) ? { position } : {}),
  };
}

export class SheetStore implements Store {
  private cache = new Map<string, GoogleAppsScript.Spreadsheet.Sheet>();

  constructor(private ss: GoogleAppsScript.Spreadsheet.Spreadsheet) {}

  private sheet(name: string, cols: readonly string[]): GoogleAppsScript.Spreadsheet.Sheet {
    const cached = this.cache.get(name);
    if (cached) return cached;
    let sh = this.ss.getSheetByName(name);
    if (!sh) {
      sh = this.ss.insertSheet(name);
      sh.setFrozenRows(1);
    }
    // New sheet, or columns added since it was created: (re)write the header row.
    if (sh.getLastColumn() < cols.length) {
      sh.getRange(1, 1, 1, cols.length).setValues([[...cols]]).setFontWeight('bold');
    }
    this.cache.set(name, sh);
    return sh;
  }
  private people() {
    return this.sheet('People', PEOPLE_COLS);
  }
  private gifts() {
    return this.sheet('Gifts', GIFT_COLS);
  }

  private rows(sh: GoogleAppsScript.Spreadsheet.Sheet, ncols: number): unknown[][] {
    const n = sh.getLastRow() - 1;
    if (n <= 0) return [];
    return sh.getRange(2, 1, n, ncols).getValues().filter((r) => str(r[0]) !== '');
  }

  /** 1-based sheet row index for id, or -1. */
  private rowIndex(sh: GoogleAppsScript.Spreadsheet.Sheet, id: string): number {
    const n = sh.getLastRow() - 1;
    if (n <= 0) return -1;
    const ids = sh.getRange(2, 1, n, 1).getValues();
    for (let i = 0; i < ids.length; i++) if (str(ids[i][0]) === id) return i + 2;
    return -1;
  }

  private write(sh: GoogleAppsScript.Spreadsheet.Sheet, id: string, row: Cell[], insert: boolean) {
    const idx = insert ? sh.getLastRow() + 1 : this.rowIndex(sh, id);
    if (idx < 0) throw new Error(`Row ${id} not found`);
    sh.getRange(idx, 1, 1, row.length).setValues([row]);
  }

  private deleteIds(sh: GoogleAppsScript.Spreadsheet.Sheet, ids: string[]) {
    if (ids.length === 0) return;
    const set = new Set(ids);
    const n = sh.getLastRow() - 1;
    if (n <= 0) return;
    const col = sh.getRange(2, 1, n, 1).getValues();
    for (let i = col.length - 1; i >= 0; i--) {
      if (set.has(str(col[i][0]))) sh.deleteRow(i + 2);
    }
  }

  withLock<T>(fn: () => T): T {
    const lock = LockService.getScriptLock();
    if (!lock.tryLock(15000)) throw new BusyError('lock timeout');
    try {
      const out = fn();
      SpreadsheetApp.flush();
      return out;
    } finally {
      lock.releaseLock();
    }
  }

  load(): Snapshot {
    return {
      people: this.rows(this.people(), PEOPLE_COLS.length).map(rowToPerson),
      gifts: this.rows(this.gifts(), GIFT_COLS.length).map(rowToGift),
    };
  }
  insertPerson(p: Person) {
    this.write(this.people(), p.id, personToRow(p), true);
  }
  updatePerson(p: Person) {
    this.write(this.people(), p.id, personToRow(p), false);
  }
  deletePerson(id: string) {
    this.deleteIds(this.people(), [id]);
  }
  insertGift(g: Gift) {
    this.write(this.gifts(), g.id, giftToRow(g), true);
  }
  updateGift(g: Gift) {
    this.write(this.gifts(), g.id, giftToRow(g), false);
  }
  deleteGifts(ids: string[]) {
    this.deleteIds(this.gifts(), ids);
  }
}
