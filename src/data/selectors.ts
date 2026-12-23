import type { Filter } from '@/compose/composeRules';
import type { Item, Snapshot } from './types';

export type SortOrder = 'dateAsc' | 'dateDesc' | 'nameAsc';

export function selectActive(
  s: Snapshot,
  { view, filter, sort }: { view: string | null; filter: Filter; sort: SortOrder },
): Item[] {
  const items = s.items.filter(
    (i) =>
      !i.is_archived &&
      (view === null || i.category_id === view) &&
      (filter === 'all' || i.kind === filter),
  );
  return sortItems(items, sort, (i) => i.created_at);
}

export function selectArchived(s: Snapshot, sort: SortOrder): Item[] {
  const items = s.items.filter((i) => i.is_archived);
  return sortItems(items, sort, (i) => i.done_at ?? i.created_at);
}

function sortItems(items: Item[], sort: SortOrder, dateOf: (i: Item) => string): Item[] {
  const byDate = (a: Item, b: Item) => Date.parse(dateOf(a)) - Date.parse(dateOf(b));
  const compare = {
    dateAsc: byDate,
    dateDesc: (a: Item, b: Item) => byDate(b, a),
    nameAsc: (a: Item, b: Item) => a.text.localeCompare(b.text, 'ko'),
  }[sort];
  return items.sort((a, b) => compare(a, b) || (a.id < b.id ? -1 : 1));
}
