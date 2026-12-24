import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Outlet, Route, Routes } from 'react-router-dom';
import type {
  ReleaseDayList,
  ReleaseEntry,
  ReleaseList,
} from '@sreportal/plugin-sreportal-common';
import {
  createApiMock,
  makePortal,
  renderWithApi,
  rowTexts,
  type SreportalApiMock,
} from '../testUtils';
import { ReleasesPage } from './ReleasesPage';

function makeEntry(overrides: Partial<ReleaseEntry> = {}): ReleaseEntry {
  return {
    type: 'deployment',
    version: '1.43.0',
    origin: 'github-actions',
    date: '2026-12-24T09:30:00Z',
    author: 'alice',
    message: 'Ship the new dashboard',
    link: '',
    portal: 'main',
    ...overrides,
  };
}

function makeDays(overrides: Partial<ReleaseDayList> = {}): ReleaseDayList {
  return { days: ['2026-12-24'], ttlDays: 30, types: [], ...overrides };
}

function makeList(overrides: Partial<ReleaseList> = {}): ReleaseList {
  return {
    day: '2026-12-24',
    entries: [makeEntry()],
    previousDay: '',
    nextDay: '',
    ...overrides,
  };
}

/** Stands in for `PortalLayout`, which shares the portal with the page. */
function LayoutStub() {
  return <Outlet context={{ portal: makePortal() }} />;
}

describe('ReleasesPage', () => {
  let api: SreportalApiMock;

  beforeEach(() => {
    api = createApiMock();
  });

  function render() {
    return renderWithApi(
      <Routes>
        <Route path="/sreportal/:portalName" element={<LayoutStub />}>
          <Route index element={<ReleasesPage />} />
        </Route>
      </Routes>,
      api,
      '/sreportal/main',
    );
  }

  test('shows the entries of the latest day by default', async () => {
    api.listReleaseDays.mockResolvedValue(
      makeDays({ days: ['2026-12-22', '2026-12-24'] }),
    );
    api.listReleases.mockResolvedValue(makeList());
    render();
    const table = await screen.findByRole('table', { name: 'Releases' });
    expect(rowTexts(table)).toEqual([
      [
        '1.43.0',
        'deployment',
        'github-actions',
        'alice',
        new Date('2026-12-24T09:30:00Z').toLocaleString(),
        'Ship the new dashboard',
      ],
    ]);
    expect(
      screen.getByRole('heading', { name: 'Recent releases' }),
    ).toBeInTheDocument();
    expect(screen.getByText('1 release')).toBeInTheDocument();
    expect(
      screen.getByText('Releases are kept for 30 days'),
    ).toBeInTheDocument();
    expect(api.listReleaseDays).toHaveBeenCalledWith('main');
    expect(api.listReleases).toHaveBeenCalledWith('main', {
      day: '2026-12-24',
    });
  });

  test('loads the day picked in the day picker', async () => {
    api.listReleaseDays.mockResolvedValue(
      makeDays({ days: ['2026-12-22', '2026-12-24'] }),
    );
    api.listReleases.mockImplementation(async (_portal, query) =>
      query.day === '2026-12-22'
        ? makeList({
            day: '2026-12-22',
            entries: [makeEntry({ version: '1.42.0' })],
          })
        : makeList(),
    );
    render();
    await screen.findByText('1.43.0');

    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: /Day/ }));
    await user.click(await screen.findByRole('option', { name: '2026-12-22' }));

    expect(await screen.findByText('1.42.0')).toBeInTheDocument();
    expect(screen.queryByText('1.43.0')).not.toBeInTheDocument();
    expect(api.listReleases).toHaveBeenLastCalledWith('main', {
      day: '2026-12-22',
    });
  });

  test('a day change does not keep the previous day version on screen', async () => {
    let resolveNext: (value: ReleaseList) => void = () => {};
    api.listReleaseDays.mockResolvedValue(
      makeDays({ days: ['2026-12-22', '2026-12-24'] }),
    );
    api.listReleases.mockImplementation(async (_portal, query) => {
      if (query.day === '2026-12-22') {
        return new Promise<ReleaseList>(resolve => {
          resolveNext = resolve;
        });
      }
      return makeList();
    });
    render();
    await screen.findByText('1.43.0');

    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: /Day/ }));
    await user.click(await screen.findByRole('option', { name: '2026-12-22' }));

    await waitFor(() =>
      expect(api.listReleases).toHaveBeenLastCalledWith('main', {
        day: '2026-12-22',
      }),
    );
    expect(screen.queryByText('1.43.0')).not.toBeInTheDocument();
    expect(
      screen.queryByText('No releases on 2026-12-24'),
    ).not.toBeInTheDocument();
    expect(screen.queryByText('1 release')).not.toBeInTheDocument();

    resolveNext(
      makeList({
        day: '2026-12-22',
        entries: [makeEntry({ version: '1.42.0' })],
      }),
    );
    expect(await screen.findByText('1.42.0')).toBeInTheDocument();
    expect(screen.queryByText('1.43.0')).not.toBeInTheDocument();
  });

  test('renders one entry per release even with the same version', async () => {
    const errors = jest.spyOn(console, 'error').mockImplementation(() => {});
    api.listReleaseDays.mockResolvedValue(makeDays());
    api.listReleases.mockResolvedValue(
      makeList({
        entries: [
          makeEntry({ origin: 'prod-eu' }),
          makeEntry({ origin: 'prod-us' }),
        ],
      }),
    );
    render();
    const table = await screen.findByRole('table', { name: 'Releases' });
    expect(within(table).getAllByText('1.43.0')).toHaveLength(2);
    expect(
      errors.mock.calls.filter(call => String(call[0]).includes('same key')),
    ).toEqual([]);
    errors.mockRestore();
  });

  test('shows a dash for missing values', async () => {
    api.listReleaseDays.mockResolvedValue(makeDays());
    api.listReleases.mockResolvedValue(
      makeList({
        entries: [makeEntry({ origin: '', author: '', date: '', message: '' })],
      }),
    );
    render();
    const table = await screen.findByRole('table', { name: 'Releases' });
    expect(rowTexts(table)).toEqual([
      ['1.43.0', 'deployment', '—', '—', '—', '—'],
    ]);
  });

  test('links an http(s) release link', async () => {
    api.listReleaseDays.mockResolvedValue(makeDays());
    api.listReleases.mockResolvedValue(
      makeList({
        entries: [
          makeEntry({ link: 'https://github.com/org/repo/releases/1' }),
        ],
      }),
    );
    render();
    const link = await screen.findByRole('link', { name: 'Release link' });
    expect(link).toHaveAttribute(
      'href',
      'https://github.com/org/repo/releases/1',
    );
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  });

  test('does not link a release link that is not http(s)', async () => {
    api.listReleaseDays.mockResolvedValue(makeDays());
    api.listReleases.mockResolvedValue(
      makeList({
        // eslint-disable-next-line no-script-url
        entries: [makeEntry({ link: 'javascript:alert(1)' })],
      }),
    );
    render();
    expect(await screen.findByText('1.43.0')).toBeInTheDocument();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });

  test('shows No releases without any day and does not list a day', async () => {
    api.listReleaseDays.mockResolvedValue(makeDays({ days: [] }));
    render();
    expect(await screen.findByText('No releases')).toBeInTheDocument();
    expect(api.listReleases).not.toHaveBeenCalled();
  });

  test('says when the selected day has no entries', async () => {
    api.listReleaseDays.mockResolvedValue(makeDays());
    api.listReleases.mockResolvedValue(makeList({ entries: [] }));
    render();
    expect(
      await screen.findByText('No releases on 2026-12-24'),
    ).toBeInTheDocument();
  });

  test('shows no empty state until the first load ends', async () => {
    api.listReleaseDays.mockReturnValue(new Promise(() => {}));
    render();
    expect(screen.getByTestId('core-progress')).toBeInTheDocument();
    expect(screen.queryByText('No releases')).not.toBeInTheDocument();
  });

  test('Refresh reloads the releases and shows the refresh time', async () => {
    api.listReleaseDays.mockResolvedValue(makeDays());
    api.listReleases.mockResolvedValue(makeList());
    render();
    expect(await screen.findByText(/Last refreshed/)).toBeInTheDocument();
    expect(api.listReleases).toHaveBeenCalledTimes(1);

    api.listReleases.mockResolvedValue(
      makeList({ entries: [makeEntry({ version: '1.44.0' })] }),
    );
    await userEvent
      .setup()
      .click(screen.getByRole('button', { name: 'Refresh' }));

    expect(await screen.findByText('1.44.0')).toBeInTheDocument();
    expect(api.listReleases).toHaveBeenCalledTimes(2);
  });

  test('shows the API error message', async () => {
    api.listReleaseDays.mockRejectedValue(new Error('portal "main" not found'));
    render();
    expect(
      await screen.findByText('portal "main" not found'),
    ).toBeInTheDocument();
  });

  test('backend 502 shows SRE Portal is unavailable', async () => {
    api.listReleaseDays.mockRejectedValue(
      new Error('SRE Portal is unavailable'),
    );
    render();
    expect(
      await screen.findByText('SRE Portal is unavailable'),
    ).toBeInTheDocument();
  });

  test('a failed refresh keeps the last releases and reports the error', async () => {
    api.listReleaseDays.mockResolvedValueOnce(makeDays());
    api.listReleases.mockResolvedValue(makeList());
    render();
    expect(await screen.findByText('1.43.0')).toBeInTheDocument();

    api.listReleaseDays.mockRejectedValue(
      new Error('SRE Portal is unavailable'),
    );
    await userEvent
      .setup()
      .click(screen.getByRole('button', { name: 'Refresh' }));

    expect(
      await screen.findByText('SRE Portal is unavailable'),
    ).toBeInTheDocument();
    expect(screen.getByText('1.43.0')).toBeInTheDocument();
  });
});
