import { handle } from './shared/handlers';
import { MemoryStore } from './shared/store';
import { clearMockDb, FirebaseApi, IS_MOCK, MockApi, type Api } from './api';
import { giftPosition, giftTarget, targetKey } from './shared/domain';
import type { Gift, GiftFields, PersonFields, Request, Snapshot, Target } from './shared/types';
import { formatSyncCode, generateSyncCode, isValidSyncCode, normalizeSyncCode } from './syncCode';

const SETTINGS_KEY = 'gift-horse-settings';

/**
 * A panel left in a list after a gift leaves it: `deleted` (offers undo) or `moved` by dragging (offers
 * to leave a copy behind). `gift` is the gift as it was; `key` is the list it was in.
 */
export interface Tombstone {
  kind: 'deleted' | 'moved';
  gift: Gift;
  key: string;
}

export interface Settings {
  syncCode: string;
  mock: boolean;
}

function loadSettings(): Settings {
  try {
    const s = JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? '{}');
    return { syncCode: typeof s.syncCode === 'string' ? s.syncCode : '', mock: Boolean(s.mock) };
  } catch {
    return { syncCode: '', mock: false };
  }
}

export function makeApi(s: Settings): Api | null {
  if (IS_MOCK || s.mock) return new MockApi();
  const normalized = normalizeSyncCode(s.syncCode);
  if (!isValidSyncCode(normalized)) return null;
  return new FirebaseApi(normalized);
}

const newId = () => crypto.randomUUID();
const now = () => new Date().toISOString();

class AppState {
  snapshot = $state<Snapshot>({ people: [], gifts: [] });
  tombstones = $state<Tombstone[]>([]);
  loaded = $state(false);
  loading = $state(false);
  pending = $state(0);
  toast = $state<{ message: string; kind: 'error' | 'info' } | null>(null);
  settings = $state<Settings>(loadSettings());

  private api: Api | null = makeApi(this.settings);
  private unsubscribe: (() => void) | null = null;
  private queue: Promise<void> = Promise.resolve();
  /** Bumped whenever a write fails or settings change; queued writes from an older generation are dropped. */
  private generation = 0;
  private toastTimer: ReturnType<typeof setTimeout> | undefined;

  get isMock(): boolean {
    return IS_MOCK || this.settings.mock;
  }

  get configured(): boolean {
    return this.isMock || isValidSyncCode(normalizeSyncCode(this.settings.syncCode));
  }

  get hasLiveSync(): boolean {
    return Boolean(this.api?.subscribe);
  }

  /** Start listening to real-time updates (or perform initial refresh in mock mode). */
  connect() {
    this.stopListening();
    if (!this.configured || !this.api) return;
    if (this.api.subscribe) {
      const gen = this.generation;
      this.loading = !this.loaded;
      try {
        this.unsubscribe = this.api.subscribe(
          (snap) => {
            if (gen !== this.generation) return;
            this.loading = false;
            if (this.pending === 0) {
              this.setSnapshot(snap);
              this.loaded = true;
            }
          },
          (err) => {
            if (gen !== this.generation) return;
            this.loading = false;
            this.showToast(`Sync error: ${err.message}`);
          },
        );
      } catch (e) {
        this.loading = false;
        this.showToast(`Couldn't connect: ${e instanceof Error ? e.message : e}`);
      }
    } else {
      void this.refresh();
    }
  }

  stopListening() {
    this.unsubscribe?.();
    this.unsubscribe = null;
  }

  saveSettings(s: Settings, initialSnapshot?: Snapshot) {
    this.stopListening();
    this.settings = s;
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
    this.generation++;
    this.api = makeApi(s);
    this.snapshot = initialSnapshot ?? { people: [], gifts: [] };
    this.tombstones = [];
    this.pending = 0;
    this.loading = false;
    this.loaded = Boolean(initialSnapshot);
    this.connect();
  }

  /** Create a brand-new family gift list in Firestore and switch to it. */
  async createNewList(): Promise<{ ok: true; syncCode: string } | { ok: false; message: string }> {
    const syncCode = generateSyncCode();
    try {
      const api = new FirebaseApi(syncCode);
      const res = await api.createFamily();
      if (!res.ok) return { ok: false, message: res.message };
      this.saveSettings({ syncCode, mock: false }, res.snapshot);
      return { ok: true, syncCode };
    } catch (e) {
      return { ok: false, message: e instanceof Error ? e.message : String(e) };
    }
  }

  /** Verify an existing sync code exists in Firestore, then connect to it. */
  async joinList(rawCode: string): Promise<{ ok: true; syncCode: string; snapshot: Snapshot } | { ok: false; message: string }> {
    const normalized = normalizeSyncCode(rawCode);
    if (!isValidSyncCode(normalized)) {
      return { ok: false, message: 'Sync code must be 16–64 letters, numbers, hyphens, or underscores.' };
    }
    try {
      const api = new FirebaseApi(normalized);
      const res = await api.call({ op: 'getAll' });
      if (!res.ok) return { ok: false, message: res.message };
      const formatted = formatSyncCode(normalized);
      this.saveSettings({ syncCode: formatted, mock: false }, res.snapshot);
      return { ok: true, syncCode: formatted, snapshot: res.snapshot };
    } catch (e) {
      return { ok: false, message: e instanceof Error ? e.message : String(e) };
    }
  }

  disconnect() {
    this.saveSettings({ syncCode: '', mock: false });
  }

  setMock(mock: boolean) {
    this.saveSettings({ ...this.settings, mock });
    if (mock) this.showToast('Mock mode on — using local sample data.', 'info');
  }

  resetMock() {
    if (!this.isMock) return;
    clearMockDb();
    this.generation++;
    this.snapshot = { people: [], gifts: [] };
    this.tombstones = [];
    this.pending = 0;
    this.loading = false;
    this.loaded = false;
    void this.refresh();
    this.showToast('Mock data reset.', 'info');
  }

  /** Replace the snapshot; forget deleted-tombstones for gifts that exist again (failed delete, or restored). */
  private setSnapshot(s: Snapshot) {
    this.snapshot = s;
    if (this.tombstones.some((t) => t.kind === 'deleted')) {
      const ids = new Set(s.gifts.map((g) => g.id));
      const kept = this.tombstones.filter((t) => t.kind !== 'deleted' || !ids.has(t.gift.id));
      if (kept.length !== this.tombstones.length) this.tombstones = kept;
    }
  }

  showToast(message: string, kind: 'error' | 'info' = 'error') {
    this.toast = { message, kind };
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => (this.toast = null), kind === 'error' ? 6000 : 3000);
  }

  async refresh() {
    if (!this.configured || !this.api || this.pending > 0 || this.loading) return;
    this.loading = true;
    const gen = this.generation;
    try {
      const r = await this.api.call({ op: 'getAll' });
      if (gen !== this.generation || this.pending > 0) return; // settings changed or a write started meanwhile
      if (r.ok) {
        this.setSnapshot(r.snapshot);
        this.loaded = true;
      } else {
        this.showToast(r.message);
      }
    } catch (e) {
      if (gen === this.generation) {
        this.showToast(`Couldn't load data: ${e instanceof Error ? e.message : e}`);
      }
    } finally {
      if (gen === this.generation) this.loading = false;
    }
  }

  /** Apply a write optimistically, then send it. Writes are sent one at a time, in order. */
  send(req: Request): boolean {
    if (!this.api) {
      this.showToast('Not connected to a gift list.');
      return false;
    }
    const local = handle(req, new MemoryStore($state.snapshot(this.snapshot)), { newId, now });
    if (!local.ok) {
      this.showToast(local.message);
      return false;
    }
    this.setSnapshot(local.snapshot);
    this.pending++;
    const gen = this.generation;
    const api = this.api;
    this.queue = this.queue.then(async () => {
      let failed = false;
      try {
        if (gen !== this.generation) return; // an earlier write failed or settings changed; drop this one
        const r = await api.call(req);
        if (gen !== this.generation) return;
        if (r.ok) {
          if (this.pending === 1) this.setSnapshot(r.snapshot);
        } else {
          failed = true;
          this.generation++;
          this.pending = 0;
          if (r.snapshot) this.setSnapshot(r.snapshot);
          this.showToast(r.message, r.error === 'CONFLICT' ? 'info' : 'error');
        }
      } catch (e) {
        if (gen !== this.generation) return;
        failed = true;
        this.generation++;
        this.pending = 0;
        this.showToast(`Save failed: ${e instanceof Error ? e.message : e}. Reloading.`);
      } finally {
        if (!failed && gen === this.generation) {
          this.pending--;
        } else if (failed && this.generation === gen + 1) {
          void this.refresh();
        }
      }
    });
    return true;
  }

  // ---- convenience wrappers ----
  createGift(fields: GiftFields, target: Target, position?: number) {
    this.send({ op: 'createGift', id: newId(), fields, target, ...(position !== undefined ? { position } : {}) });
  }
  updateGift(id: string, expectedVersion: number, fields: Partial<GiftFields>) {
    this.send({ op: 'updateGift', id, expectedVersion, fields });
  }
  moveGift(id: string, expectedVersion: number, target: Target, before: string | null = null) {
    return this.send({ op: 'moveGift', id, expectedVersion, target, before });
  }
  /** Move by drag and drop; leaves a "moved" panel in the old list when the gift changes lists. */
  dragGift(gift: Gift, target: Target, before: string | null) {
    const from = targetKey(giftTarget(gift));
    const to = targetKey(target);
    if (!this.moveGift(gift.id, gift.version, target, before)) return;
    // Any earlier "moved" panel for this gift in either list is stale now (e.g. it was dragged back).
    this.tombstones = this.tombstones.filter((t) => !(t.kind === 'moved' && t.gift.id === gift.id && (t.key === to || t.key === from)));
    if (from !== to) this.tombstones.push({ kind: 'moved', gift: { ...gift }, key: from });
  }
  /** Recreate a dragged-away gift where it used to be, with its current name/notes and original state. */
  leaveCopy(id: string) {
    const t = this.tombstones.find((x) => x.kind === 'moved' && x.gift.id === id);
    if (!t) return;
    const cur = this.snapshot.gifts.find((g) => g.id === id) ?? t.gift;
    this.createGift({ name: cur.name, notes: cur.notes, state: t.gift.state }, giftTarget(t.gift), giftPosition(t.gift));
    this.dismissMoved(id);
  }
  dismissMoved(id: string) {
    this.tombstones = this.tombstones.filter((x) => !(x.kind === 'moved' && x.gift.id === id));
  }
  deleteGift(id: string, expectedVersion: number) {
    const gift = this.snapshot.gifts.find((g) => g.id === id);
    if (this.send({ op: 'deleteGift', id, expectedVersion }) && gift) {
      this.tombstones.push({ kind: 'deleted', gift: { ...gift }, key: targetKey(giftTarget(gift)) });
    }
  }
  /** Deleted/moved-away gifts that were in the given list, to render as panels. */
  tombstonesFor(target: Target): Tombstone[] {
    const key = targetKey(target);
    return this.tombstones.filter((t) => t.key === key);
  }
  undoDelete(id: string) {
    const t = this.tombstones.find((x) => x.kind === 'deleted' && x.gift.id === id);
    if (!t) return;
    if (this.send({ op: 'restoreGift', gift: t.gift })) this.dismissDeleted(id);
  }
  dismissDeleted(id: string) {
    this.tombstones = this.tombstones.filter((x) => !(x.kind === 'deleted' && x.gift.id === id));
  }
  createPerson(fields: PersonFields) {
    this.send({ op: 'createPerson', id: newId(), fields });
  }
  updatePerson(id: string, expectedVersion: number, fields: Partial<PersonFields>) {
    this.send({ op: 'updatePerson', id, expectedVersion, fields });
  }
  deletePerson(id: string, expectedVersion: number) {
    if (this.send({ op: 'deletePerson', id, expectedVersion })) {
      this.tombstones = this.tombstones.filter((t) => t.gift.personId !== id); // can't be restored without the person
    }
  }
}

export const app = new AppState();
