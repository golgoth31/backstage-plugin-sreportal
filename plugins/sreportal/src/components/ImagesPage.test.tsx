import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Outlet, Route, Routes } from 'react-router-dom';
import type { Image } from '@sreportal/plugin-sreportal-common';
import {
  createApiMock,
  makePortal,
  renderWithApi,
  rowTexts,
  type SreportalApiMock,
} from '../testUtils';
import { ImagesPage } from './ImagesPage';

function makeImage(overrides: Partial<Image> = {}): Image {
  return {
    registry: 'ghcr.io',
    repository: 'golgoth31/sreportal',
    tag: '1.43.0',
    tagType: 'semver',
    workloads: [
      {
        kind: 'Deployment',
        namespace: 'sreportal',
        name: 'sreportal',
        container: 'manager',
        source: 'spec',
      },
    ],
    latestVersion: '',
    latestError: '',
    upgradeAvailable: false,
    changeType: 'none',
    originalImage: '',
    mutatedImage: '',
    ...overrides,
  };
}

function list(images: Image[]) {
  return { images, totalCount: images.length };
}

/** Stands in for `PortalLayout`, which shares the portal with the page. */
function LayoutStub() {
  return <Outlet context={{ portal: makePortal() }} />;
}

describe('ImagesPage', () => {
  let api: SreportalApiMock;

  beforeEach(() => {
    api = createApiMock();
  });

  function render() {
    return renderWithApi(
      <Routes>
        <Route path="/sreportal/:portalName" element={<LayoutStub />}>
          <Route index element={<ImagesPage />} />
        </Route>
      </Routes>,
      api,
      '/sreportal/main',
    );
  }

  test('groups the images by registry', async () => {
    api.listImages.mockResolvedValue(
      list([
        makeImage(),
        makeImage({ registry: 'docker.io', repository: 'library/redis' }),
        makeImage({ repository: 'golgoth31/other', tag: '2.0.0' }),
      ]),
    );
    render();
    expect(await screen.findByText('ghcr.io')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Image inventory' }),
    ).toBeInTheDocument();
    expect(screen.getByText('3 images')).toBeInTheDocument();
    expect(screen.getByText('docker.io')).toBeInTheDocument();
    const docker = screen.getByRole('region', { name: 'Registry docker.io' });
    const ghcr = screen.getByRole('region', { name: 'Registry ghcr.io' });
    expect(
      within(ghcr).getByRole('table', { name: 'Images for ghcr.io' }),
    ).toBeInTheDocument();
    expect(
      within(docker).getByText('library/redis:1.43.0'),
    ).toBeInTheDocument();
    expect(
      within(ghcr).getByText('golgoth31/sreportal:1.43.0'),
    ).toBeInTheDocument();
    expect(within(ghcr).getByText('golgoth31/other:2.0.0')).toBeInTheDocument();
    expect(api.listImages).toHaveBeenCalledWith('main', {
      search: undefined,
      tagTypeFilter: undefined,
    });
  });

  test('shows a dash for missing values', async () => {
    api.listImages.mockResolvedValue(
      list([makeImage({ tagType: '', workloads: [] })]),
    );
    render();
    expect(rowTexts(await screen.findByRole('table'))).toEqual([
      ['golgoth31/sreportal:1.43.0', '—', '—', '—'],
    ]);
  });

  test('shows the tag type, the workloads and an available upgrade', async () => {
    api.listImages.mockResolvedValue(
      list([makeImage({ upgradeAvailable: true, latestVersion: '1.44.0' })]),
    );
    render();
    const table = await screen.findByRole('table', {
      name: 'Images for ghcr.io',
    });
    expect(rowTexts(table)).toEqual([
      [
        'golgoth31/sreportal:1.43.0',
        'semver',
        '—',
        expect.stringContaining('Deployment sreportal/sreportal'),
      ],
    ]);
    expect(
      within(table).getByText('Upgrade available: 1.44.0'),
    ).toBeInTheDocument();
    expect(
      within(table).getByText('Deployment sreportal/sreportal (manager)'),
    ).toBeInTheDocument();
  });

  test('shows a mutated image and a failed version lookup', async () => {
    api.listImages.mockResolvedValue(
      list([
        makeImage({
          changeType: 'mutated',
          originalImage: 'ghcr.io/a:1',
          mutatedImage: 'mirror.local/a:1',
          latestError: 'registry timeout',
        }),
      ]),
    );
    render();
    expect(await screen.findByText('mutated')).toBeInTheDocument();
    expect(
      screen.getByText('ghcr.io/a:1 → mirror.local/a:1'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Version lookup failed: registry timeout'),
    ).toBeInTheDocument();
  });

  test('renders one entry per registry, repository and tag', async () => {
    const errors = jest.spyOn(console, 'error').mockImplementation(() => {});
    api.listImages.mockResolvedValue(
      list([makeImage({ tag: '1.0.0' }), makeImage({ tag: '1.1.0' })]),
    );
    render();
    await screen.findByText('golgoth31/sreportal:1.0.0');
    expect(screen.getByText('golgoth31/sreportal:1.1.0')).toBeInTheDocument();
    expect(
      errors.mock.calls.filter(call => String(call[0]).includes('same key')),
    ).toEqual([]);
    errors.mockRestore();
  });

  test('shows No images for an empty inventory', async () => {
    api.listImages.mockResolvedValue(list([]));
    render();
    expect(await screen.findByText('No images')).toBeInTheDocument();
  });

  test('shows no empty state until the first load ends', async () => {
    api.listImages.mockReturnValue(new Promise(() => {}));
    render();
    expect(screen.getByTestId('core-progress')).toBeInTheDocument();
    expect(screen.queryByText('No images')).not.toBeInTheDocument();
  });

  test('passes the search and tag type filters to listImages', async () => {
    api.listImages.mockResolvedValue(list([]));
    render();
    await screen.findByText('No images');

    const user = userEvent.setup();
    await user.type(screen.getByRole('searchbox', { name: 'Search' }), 'redis');
    await user.click(screen.getByRole('button', { name: /Tag type/ }));
    await user.click(await screen.findByRole('option', { name: 'semver' }));

    await waitFor(() =>
      expect(api.listImages).toHaveBeenLastCalledWith('main', {
        search: 'redis',
        tagTypeFilter: 'semver',
      }),
    );
  });

  test('ignores a slow response that a newer request has replaced', async () => {
    let resolveSlow: (value: ReturnType<typeof list>) => void = () => {};
    api.listImages.mockReturnValueOnce(
      new Promise(resolve => {
        resolveSlow = resolve;
      }),
    );
    render();

    api.listImages.mockResolvedValue(
      list([makeImage({ repository: 'golgoth31/fresh' })]),
    );
    await userEvent
      .setup()
      .click(screen.getByRole('button', { name: 'Refresh' }));
    expect(
      await screen.findByText('golgoth31/fresh:1.43.0'),
    ).toBeInTheDocument();

    resolveSlow(list([makeImage({ repository: 'golgoth31/stale' })]));
    await waitFor(() =>
      expect(
        screen.queryByText('golgoth31/stale:1.43.0'),
      ).not.toBeInTheDocument(),
    );
    expect(screen.getByText('golgoth31/fresh:1.43.0')).toBeInTheDocument();
  });

  test('Refresh reloads the images and shows the refresh time', async () => {
    api.listImages.mockResolvedValue(list([]));
    render();
    expect(await screen.findByText(/Last refreshed/)).toBeInTheDocument();
    expect(api.listImages).toHaveBeenCalledTimes(1);

    api.listImages.mockResolvedValue(
      list([makeImage({ repository: 'golgoth31/new' })]),
    );
    await userEvent
      .setup()
      .click(screen.getByRole('button', { name: 'Refresh' }));

    expect(await screen.findByText('golgoth31/new:1.43.0')).toBeInTheDocument();
    expect(api.listImages).toHaveBeenCalledTimes(2);
  });

  test('shows the API error message', async () => {
    api.listImages.mockRejectedValue(new Error('portal "main" not found'));
    render();
    expect(
      await screen.findByText('portal "main" not found'),
    ).toBeInTheDocument();
  });

  test('backend 502 shows SRE Portal is unavailable', async () => {
    api.listImages.mockRejectedValue(new Error('SRE Portal is unavailable'));
    render();
    expect(
      await screen.findByText('SRE Portal is unavailable'),
    ).toBeInTheDocument();
  });

  test('a failed refresh keeps the last images and reports the error', async () => {
    api.listImages.mockResolvedValueOnce(list([makeImage()]));
    render();
    expect(
      await screen.findByText('golgoth31/sreportal:1.43.0'),
    ).toBeInTheDocument();

    api.listImages.mockRejectedValue(new Error('SRE Portal is unavailable'));
    await userEvent
      .setup()
      .click(screen.getByRole('button', { name: 'Refresh' }));

    expect(
      await screen.findByText('SRE Portal is unavailable'),
    ).toBeInTheDocument();
    expect(screen.getByText('golgoth31/sreportal:1.43.0')).toBeInTheDocument();
  });
});
