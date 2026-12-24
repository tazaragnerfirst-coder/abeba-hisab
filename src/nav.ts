import { Bills } from './bills';
import { Kind, Line } from './logic';
export type Route =
  | { name: 'sale'; shower?: number } | { name: 'ownerHome' } | { name: 'branches' } | { name: 'branch'; id: string } | { name: 'ownerReports' } | { name: 'today' } | { name: 'manage' } | { name: 'charge'; id: string } | { name: 'history' } | { name: 'report' } | { name: 'saleView'; id: string } | { name: 'settings' }
  | { name: 'editAll' } | { name: 'stockIn' } | { name: 'notes' } | { name: 'note'; id?: string } | { name: 'damaged' } | { name: 'stock' }
  | { name: 'list'; kind: Kind } | { name: 'item'; kind: Kind; id?: string } | { name: 'count'; tab: 'flower' | 'pot' | 'supply' | 'extra' | 'asset' };
export type Nav = { go: (r: Route) => void; back: () => void; home: () => void };
export type Cart = Bills & {
  add: (lines: Line[], own?: boolean) => void; removeOne: (billId: string, itemId: string) => void; addTo: (billId: string, lines: Line[]) => void; setTag: (billId: string, tag: string) => void;
  drop: (billId: string) => void; discard: (billId: string) => void; select: (billId: string | null) => void;
};
