import { Kind, Line } from './logic';
export type Route =
  | { name: 'sale' } | { name: 'today' } | { name: 'manage' } | { name: 'charge' } | { name: 'history' } | { name: 'settings' }
  | { name: 'notes' } | { name: 'note'; id?: string } | { name: 'damaged' }
  | { name: 'list'; kind: Kind } | { name: 'item'; kind: Kind; id?: string } | { name: 'count'; tab: 'sale' | 'asset' };
export type Nav = { go: (r: Route) => void; back: () => void; home: () => void };
export type Cart = { lines: Line[]; add: (l: Line[]) => void; remove: (itemId: string) => void; clear: () => void };
