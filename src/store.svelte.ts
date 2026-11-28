import { handle } from '../backend/handlers';
import { MemoryStore } from '../backend/store';
import { HttpApi, IS_MOCK, MockApi, type Api } from './api';
import type { GiftFields, PersonFields, Request, Snapshot, Target } from './shared/types';

const SETTINGS_KEY = 'gift-horse-settings';

export interface Settings {
  url: string;
  passphrase: string;
}

function loadSettings(): Settings {
  try {
    const s = JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? '{}');
    return { url: s.url ?? '', passphrase: s.passphrase ?? '' };
  } catch {
    return { url: '', passphrase: '' };
  }
}

export function makeApi(s: Settings): Api {
  return IS_MOCK ? new MockApi() : new HttpApi(s.url.trim(), s.passphrase);
}

const newId = () => crypto.randomUUID();
const now = () => new Date().toISOString();

class AppState {
  snapshot = $state<Snapshot>({ people: [], gifts: [] });
  loaded = $state(false);
  loading = $state(false);
  pending = $state(0);
  toast = $state<{ message: string; kind: 'error' | 'info' } | null>(null);
  settings = $state<Settings>(loadSettings());

  private api: Api = makeApi(this.settings);
  private queue: Promise<void> = Promise.resolve();
  /** Bumped whenever a write fails; queued writes from an older generation are dropped. */
  private generation = 0;
  private toastTimer: ReturnType<typeof setTimeout> | undefined;

  get configured(): boolean {
    return IS_MOCK || (this.settings.url.trim() !== '' && this.settings.passphrase !== '');
  }

  saveSettings(s: Settings) {
    this.settings = s;
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
    this.api = makeApi(s);
    this.loaded = false;
    void this.refresh();
  }

  showToast(message: string, kind: 'error' | 'info' = 'error') {
    this.toast = { message, kind };
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => (this.toast = null), kind === 'error' ? 6000 : 3000);
  }

  async refresh() {
    if (!this.configured || this.pending > 0 || this.loading) return;
    this.loading = true;
    try {
      const r = await this.api.call({ op: 'getAll' });
      if (this.pending > 0) return; // a write started meanwhile; its response will be fresher
      if (r.ok) {
        this.snapshot = r.snapshot;
        this.loaded = true;
      } else {
        this.showToast(r.message);
      }
    } catch (e) {
      this.showToast(`Couldn't load data: ${e instanceof Error ? e.message : e}`);
    } finally {
      this.loading = false;
    }
  }

  /** Apply a write optimistically, then send it. Writes are sent one at a time, in order. */
  send(req: Request) {
    const local = handle(req, new MemoryStore($state.snapshot(this.snapshot)), { newId, now });
    if (!local.ok) {
      this.showToast(local.message);
      return;
    }
    this.snapshot = local.snapshot;
    this.pending++;
    const gen = this.generation;
    this.queue = this.queue.then(async () => {
      let failed = false;
      try {
        if (gen !== this.generation) return; // an earlier write failed; drop this one
        const r = await this.api.call(req);
        if (r.ok) {
          if (this.pending === 1) this.snapshot = r.snapshot;
        } else {
          failed = true;
          this.generation++;
          if (r.snapshot) this.snapshot = r.snapshot;
          this.showToast(r.message, r.error === 'CONFLICT' ? 'info' : 'error');
        }
      } catch (e) {
        failed = true;
        this.generation++;
        this.showToast(`Save failed: ${e instanceof Error ? e.message : e}. Reloading.`);
      } finally {
        this.pending--;
        if (failed && this.pending === 0) void this.refresh();
      }
    });
  }

  // ---- convenience wrappers ----
  createGift(fields: GiftFields, target: Target) {
    this.send({ op: 'createGift', id: newId(), fields, target });
  }
  updateGift(id: string, expectedVersion: number, fields: Partial<GiftFields>) {
    this.send({ op: 'updateGift', id, expectedVersion, fields });
  }
  moveGift(id: string, expectedVersion: number, target: Target) {
    this.send({ op: 'moveGift', id, expectedVersion, target });
  }
  copyGift(id: string, target: Target) {
    this.send({ op: 'copyGift', id, newId: newId(), target });
  }
  deleteGift(id: string, expectedVersion: number) {
    this.send({ op: 'deleteGift', id, expectedVersion });
  }
  createPerson(fields: PersonFields) {
    this.send({ op: 'createPerson', id: newId(), fields });
  }
  updatePerson(id: string, expectedVersion: number, fields: Partial<PersonFields>) {
    this.send({ op: 'updatePerson', id, expectedVersion, fields });
  }
  deletePerson(id: string, expectedVersion: number) {
    this.send({ op: 'deletePerson', id, expectedVersion });
  }
}

export const app = new AppState();
