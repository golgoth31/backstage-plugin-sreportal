// Test-only helpers: they import dev dependencies and are never exported from
// the package entry point.
/* eslint-disable @backstage/no-undeclared-imports */
import type { ReactElement } from 'react';
import { render, within } from '@testing-library/react';
import { TestApiProvider } from '@backstage/frontend-test-utils';
import { MemoryRouter } from 'react-router-dom';
import type {
  Portal,
  PortalFeatures,
} from '@sreportal/plugin-sreportal-common';
import { sreportalApiRef, type SreportalApi } from './api';

export const allOn: PortalFeatures = {
  dns: true,
  releases: true,
  networkPolicy: true,
  alerts: true,
  statusPage: true,
  imageInventory: true,
  cloudScaler: true,
};

export function makePortal(overrides: Partial<Portal> = {}): Portal {
  return {
    name: 'main',
    title: 'Main',
    namespace: 'sreportal',
    main: true,
    ready: true,
    subPath: '',
    url: '',
    remote: false,
    features: allOn,
    ...overrides,
  };
}

export type SreportalApiMock = { [K in keyof SreportalApi]: jest.Mock };

export function createApiMock(): SreportalApiMock {
  return {
    listPortals: jest.fn(),
    listFqdns: jest.fn(),
    listAlerts: jest.fn(),
    listComponents: jest.fn(),
    listMaintenances: jest.fn(),
    listIncidents: jest.fn(),
    listReleaseDays: jest.fn(),
    listReleases: jest.fn(),
    listImages: jest.fn(),
    getNetworkFlows: jest.fn(),
    listScalers: jest.fn(),
  };
}

/** Renders `ui` in a memory router with the SRE Portal API mocked. */
export function renderWithApi(
  ui: ReactElement,
  api: SreportalApiMock,
  initialEntry: string = '/',
) {
  return render(
    <TestApiProvider apis={[[sreportalApiRef, api as unknown as SreportalApi]]}>
      <MemoryRouter initialEntries={[initialEntry]}>{ui}</MemoryRouter>
    </TestApiProvider>,
  );
}

/** The cell texts of each data row of `table`, without header and group rows. */
export function rowTexts(table: HTMLElement): (string | null)[][] {
  return within(table)
    .getAllByRole('row')
    .map(row =>
      within(row)
        .queryAllByRole('cell')
        .map(cell => cell.textContent),
    )
    .filter(cells => cells.length > 0);
}
