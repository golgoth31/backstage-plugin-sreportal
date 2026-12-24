import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { PageHeader } from './PageHeader';

test('shows the title, refresh, count, and last refresh time', async () => {
  const onRefresh = jest.fn();
  render(
    <PageHeader
      title="DNS Links"
      count="4 FQDNs"
      refreshedAt={new Date('2026-12-24T12:00:00Z')}
      onRefresh={onRefresh}
    />,
  );
  expect(
    screen.getByRole('heading', { level: 2, name: 'DNS Links' }),
  ).toBeInTheDocument();
  expect(screen.getByText('4 FQDNs')).toBeInTheDocument();
  expect(screen.getByText(/Last refreshed/)).toBeInTheDocument();
  await userEvent
    .setup()
    .click(screen.getByRole('button', { name: 'Refresh' }));
  expect(onRefresh).toHaveBeenCalledTimes(1);
});
