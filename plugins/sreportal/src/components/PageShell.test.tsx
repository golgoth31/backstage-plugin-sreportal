import { render, screen } from '@testing-library/react';
import { PageShell } from './PageShell';

test('renders children inside the centered column', () => {
  render(
    <PageShell>
      <p>section body</p>
    </PageShell>,
  );
  const shell = screen.getByTestId('sreportal-page');
  expect(shell).toHaveClass('sreportal-page');
  expect(shell).toHaveTextContent('section body');
});
