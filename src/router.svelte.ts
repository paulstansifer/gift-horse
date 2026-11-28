import { defaultChristmasYear } from './shared/domain';
import type { EventKind } from './shared/types';

export type Route =
  | { name: 'christmas'; year: number }
  | { name: 'birthdays'; year: number }
  | { name: 'person'; id: string }
  | { name: 'plan'; personId: string; event: EventKind; year: number }
  | { name: 'ideas' }
  | { name: 'people' }
  | { name: 'settings' };

function int(s: string | undefined, fallback: number): number {
  const n = Number(s);
  return Number.isInteger(n) && n > 1900 && n < 3000 ? n : fallback;
}

export function parse(hash: string): Route {
  const parts = hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent);
  const y = defaultChristmasYear();
  switch (parts[0]) {
    case 'birthdays':
      return { name: 'birthdays', year: int(parts[1], y) };
    case 'person':
      if (parts[1]) return { name: 'person', id: parts[1] };
      break;
    case 'plan':
      if (parts[1] && (parts[2] === 'christmas' || parts[2] === 'birthday')) {
        return { name: 'plan', personId: parts[1], event: parts[2], year: int(parts[3], y) };
      }
      break;
    case 'ideas':
      return { name: 'ideas' };
    case 'people':
      return { name: 'people' };
    case 'settings':
      return { name: 'settings' };
    case 'christmas':
      return { name: 'christmas', year: int(parts[1], y) };
  }
  return { name: 'christmas', year: y };
}

export const href = {
  christmas: (year: number) => `#/christmas/${year}`,
  birthdays: (year: number) => `#/birthdays/${year}`,
  person: (id: string) => `#/person/${encodeURIComponent(id)}`,
  plan: (personId: string, event: EventKind, year: number) => `#/plan/${encodeURIComponent(personId)}/${event}/${year}`,
  ideas: () => '#/ideas',
  people: () => '#/people',
  settings: () => '#/settings',
};

class Router {
  route = $state<Route>(parse(location.hash));
  constructor() {
    addEventListener('hashchange', () => {
      this.route = parse(location.hash);
      scrollTo(0, 0);
    });
  }
}

export const router = new Router();
