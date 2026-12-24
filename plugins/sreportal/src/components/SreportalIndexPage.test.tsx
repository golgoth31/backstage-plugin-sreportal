import { screen } from '@testing-library/react';
import {
  allOn,
  createApiMock,
  makePortal,
  renderWithApi,
  type SreportalApiMock,
} from '../testUtils';
import { SreportalIndexPage } from './SreportalIndexPage';

jest.mock('react-router-dom', () => {
  const React = require('react');
  return {
    ...jest.requireActual('react-router-dom'),
    Navigate: ({ to }: { to: string }) =>
      React.createElement('div', { 'data-testid': 'navigate', 'data-to': to }),
  };
});

describe('SreportalIndexPage', () => {
  let api: SreportalApiMock;

  beforeEach(() => {
    api = createApiMock();
  });

  const render = () => renderWithApi(<SreportalIndexPage />, api);

  test('empty portal list shows an empty state', async () => {
    api.listPortals.mockResolvedValue([]);
    render();
    expect(await screen.findByText('No portals available')).toBeInTheDocument();
  });

  test('empty portal list stays inside the centered column', async () => {
    api.listPortals.mockResolvedValue([]);
    render();
    expect(await screen.findByText('No portals available')).toBeInTheDocument();
    expect(screen.getByTestId('sreportal-page')).toBeInTheDocument();
  });

  test('index redirects to main links when main exists', async () => {
    api.listPortals.mockResolvedValue([
      { ...makePortal({ name: 'other', main: false }) },
      makePortal({ name: 'main', title: 'Main', features: allOn }),
    ]);
    render();
    expect(await screen.findByTestId('navigate')).toHaveAttribute(
      'data-to',
      '/sreportal/main/links',
    );
  });

  test('index redirects to the first ready portal when none is main', async () => {
    api.listPortals.mockResolvedValue([
      makePortal({ name: 'down', main: false, ready: false }),
      makePortal({ name: 'up', main: false, ready: true }),
    ]);
    render();
    expect(await screen.findByTestId('navigate')).toHaveAttribute(
      'data-to',
      '/sreportal/up/links',
    );
  });

  test('backend 502 shows SRE Portal is unavailable', async () => {
    api.listPortals.mockRejectedValue(new Error('SRE Portal is unavailable'));
    render();
    expect(
      await screen.findByText('SRE Portal is unavailable'),
    ).toBeInTheDocument();
  });

  test('other backend errors show the backend message', async () => {
    api.listPortals.mockRejectedValue(new Error('portal service denied'));
    render();
    expect(
      await screen.findByText('portal service denied'),
    ).toBeInTheDocument();
  });
});
