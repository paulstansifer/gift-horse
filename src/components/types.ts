import type { Gift } from '../shared/types';

export interface GiftAction {
  label: string;
  title?: string;
  primary?: boolean;
  /** Show as a small hover-only button on the title line instead of in the action row. */
  hover?: boolean;
  run: (g: Gift) => void;
}
