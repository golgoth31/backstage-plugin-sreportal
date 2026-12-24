import { groupByName } from './groupByName';

const names = (item: { groups: string[] }) => item.groups;

test('lists an item in each of its groups, in item order', () => {
  const a = { groups: ['x', 'y'] };
  const b = { groups: ['x'] };
  expect(groupByName([a, b], names)).toEqual([
    ['x', [a, b]],
    ['y', [a]],
  ]);
});

test('sorts groups by name with the last group at the end', () => {
  const items = [{ groups: ['Last', 'zeta', 'alpha'] }];
  const order = (last?: string) =>
    groupByName(items, names, last).map(([name]) => name);
  expect(order('Last')).toEqual(['alpha', 'zeta', 'Last']);
  expect(order()).toEqual(['alpha', 'Last', 'zeta']);
});
