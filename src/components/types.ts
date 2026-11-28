import type { Gift } from '../shared/types';

export interface GiftAction {
  label: string;
  title?: string;
  primary?: boolean;
  run: (g: Gift) => void;
}
