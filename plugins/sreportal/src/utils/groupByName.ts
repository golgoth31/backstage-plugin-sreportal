/** Group of the items that have none, passed as `last` to `groupByName`. */
export const UNGROUPED = 'Ungrouped';

/**
 * Group name to its items. An item is listed in each of its groups. Groups are
 * sorted by name, with the `last` group at the end.
 */
export function groupByName<T>(
  items: T[],
  namesOf: (item: T) => string[],
  last?: string,
): [string, T[]][] {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    for (const name of namesOf(item)) {
      const group = groups.get(name);
      if (group) {
        group.push(item);
      } else {
        groups.set(name, [item]);
      }
    }
  }
  return [...groups.entries()].sort(
    ([a], [b]) => Number(a === last) - Number(b === last) || a.localeCompare(b),
  );
}
