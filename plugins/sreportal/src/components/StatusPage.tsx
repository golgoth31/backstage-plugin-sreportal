import { useCallback } from 'react';
import { Progress, useApi } from '@backstage/frontend-plugin-api';
import { Flex, Text } from '@backstage/ui';
import type {
  Component,
  Incident,
  Maintenance,
} from '@sreportal/plugin-sreportal-common';
import { sreportalApiRef } from '../api';
import { useLoad, type LoadState } from '../hooks/useLoad';
import { usePortalContext } from '../hooks/usePortalContext';
import { formatTime } from '../utils/format';
import { ErrorNotice } from './ErrorNotice';
import { PageHeader } from './PageHeader';

const UNGROUPED = 'Ungrouped';

function isSettled<T>(load: LoadState<T>): boolean {
  return load.data !== undefined || load.error !== undefined;
}

function latestRefresh(...dates: Array<Date | undefined>): Date | undefined {
  const present = dates.filter((date): date is Date => date !== undefined);
  if (present.length === 0) {
    return undefined;
  }
  return present.reduce((latest, date) => (date > latest ? date : latest));
}

/** `partial_outage` to `partial outage`. */
function statusLabel(status: string): string {
  return status.replace(/_/g, ' ');
}

/** Group name to its components, groups sorted by name with `Ungrouped` last. */
function groupComponents(components: Component[]): [string, Component[]][] {
  const groups = new Map<string, Component[]>();
  for (const component of components) {
    const name = component.group || UNGROUPED;
    groups.set(name, [...(groups.get(name) ?? []), component]);
  }
  return [...groups.entries()].sort(([a], [b]) => {
    if (a === b) {
      return 0;
    }
    if (a === UNGROUPED) {
      return 1;
    }
    if (b === UNGROUPED) {
      return -1;
    }
    return a.localeCompare(b);
  });
}

function Section(props: {
  title: string;
  empty: string;
  isEmpty: boolean;
  children: React.ReactNode;
}) {
  return (
    <Flex direction="column" gap="2">
      <Text as="h2" variant="title-small">
        {props.title}
      </Text>
      {props.isEmpty ? <Text>{props.empty}</Text> : props.children}
    </Flex>
  );
}

function ComponentRow(props: { component: Component }) {
  const { component } = props;
  return (
    <tr>
      <td className="sreportal-wrap">
        {component.displayName || component.name}
      </td>
      <td>{statusLabel(component.computedStatus)}</td>
      <td className="sreportal-wrap">{component.description}</td>
    </tr>
  );
}

function incidentDetails(incident: Incident): string {
  const started = formatTime(incident.startedAt);
  const resolved = formatTime(incident.resolvedAt);
  return [
    incident.components.length > 0
      ? `Components: ${incident.components.join(', ')}`
      : undefined,
    started ? `Started ${started}` : undefined,
    resolved ? `Resolved ${resolved}` : undefined,
  ]
    .filter(Boolean)
    .join(' · ');
}

function IncidentRow(props: { incident: Incident }) {
  const { incident } = props;
  const latest = incident.updates[incident.updates.length - 1];
  const details = incidentDetails(incident);
  return (
    <tr>
      <td className="sreportal-wrap">{incident.title}</td>
      <td>{incident.severity}</td>
      <td>{incident.currentPhase}</td>
      <td className="sreportal-wrap">
        {details && (
          <Text as="div" color="secondary">
            {details}
          </Text>
        )}
        {latest?.message && <Text as="div">{latest.message}</Text>}
      </td>
    </tr>
  );
}

function maintenanceDetails(maintenance: Maintenance): string {
  const start = formatTime(maintenance.scheduledStart);
  const end = formatTime(maintenance.scheduledEnd);
  return [
    maintenance.components.length > 0
      ? `Components: ${maintenance.components.join(', ')}`
      : undefined,
    start ? `From ${start}` : undefined,
    end ? `Until ${end}` : undefined,
  ]
    .filter(Boolean)
    .join(' · ');
}

function MaintenanceRow(props: { maintenance: Maintenance }) {
  const { maintenance } = props;
  const details = maintenanceDetails(maintenance);
  return (
    <tr>
      <td className="sreportal-wrap">{maintenance.title}</td>
      <td>{statusLabel(maintenance.phase)}</td>
      <td className="sreportal-wrap">
        {details && (
          <Text as="div" color="secondary">
            {details}
          </Text>
        )}
        {maintenance.description && (
          <Text as="div">{maintenance.description}</Text>
        )}
      </td>
    </tr>
  );
}

function StatusContent(props: { portal: string }) {
  const { portal } = props;
  const api = useApi(sreportalApiRef);

  const fetchComponents = useCallback(
    () => api.listComponents(portal),
    [api, portal],
  );
  const fetchIncidents = useCallback(
    () => api.listIncidents(portal),
    [api, portal],
  );
  const fetchMaintenances = useCallback(
    () => api.listMaintenances(portal),
    [api, portal],
  );
  const components = useLoad(fetchComponents);
  const incidents = useLoad(fetchIncidents);
  const maintenances = useLoad(fetchMaintenances);

  const refreshComponents = components.refresh;
  const refreshIncidents = incidents.refresh;
  const refreshMaintenances = maintenances.refresh;
  const refresh = useCallback(() => {
    void Promise.all([
      refreshComponents(),
      refreshIncidents(),
      refreshMaintenances(),
    ]);
  }, [refreshComponents, refreshIncidents, refreshMaintenances]);

  const ready =
    isSettled(components) && isSettled(incidents) && isSettled(maintenances);
  const refreshedAt = latestRefresh(
    components.refreshedAt,
    incidents.refreshedAt,
    maintenances.refreshedAt,
  );
  const count =
    components.data === undefined
      ? undefined
      : `${components.data.length} ${
          components.data.length === 1 ? 'component' : 'components'
        }`;

  return (
    <Flex direction="column" gap="4">
      <PageHeader
        title="System status"
        count={count}
        refreshedAt={refreshedAt}
        onRefresh={refresh}
      />
      {!ready && <Progress />}
      {ready && (
        <>
          {components.error && <ErrorNotice error={components.error} />}
          {components.data && (
            <Section
              title="Components"
              empty="No components"
              isEmpty={components.data.length === 0}
            >
              <table className="sreportal-table" aria-label="Components">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Status</th>
                    <th>Description</th>
                  </tr>
                </thead>
                {groupComponents(components.data).map(([group, items]) => (
                  <tbody key={group}>
                    <tr>
                      <td colSpan={3}>
                        <Text as="h3" variant="title-small">
                          {group}
                        </Text>
                      </td>
                    </tr>
                    {items.map(component => (
                      <ComponentRow
                        key={component.name}
                        component={component}
                      />
                    ))}
                  </tbody>
                ))}
              </table>
            </Section>
          )}
          {incidents.error && <ErrorNotice error={incidents.error} />}
          {incidents.data && (
            <Section
              title="Incidents"
              empty="No incidents"
              isEmpty={incidents.data.length === 0}
            >
              <table className="sreportal-table" aria-label="Incidents">
                <thead>
                  <tr>
                    <th>Title</th>
                    <th>Severity</th>
                    <th>Phase</th>
                    <th>Details</th>
                  </tr>
                </thead>
                <tbody>
                  {incidents.data.map(incident => (
                    <IncidentRow key={incident.name} incident={incident} />
                  ))}
                </tbody>
              </table>
            </Section>
          )}
          {maintenances.error && <ErrorNotice error={maintenances.error} />}
          {maintenances.data && (
            <Section
              title="Maintenances"
              empty="No maintenances"
              isEmpty={maintenances.data.length === 0}
            >
              <table className="sreportal-table" aria-label="Maintenances">
                <thead>
                  <tr>
                    <th>Title</th>
                    <th>Phase</th>
                    <th>Details</th>
                  </tr>
                </thead>
                <tbody>
                  {maintenances.data.map(maintenance => (
                    <MaintenanceRow
                      key={maintenance.name}
                      maintenance={maintenance}
                    />
                  ))}
                </tbody>
              </table>
            </Section>
          )}
        </>
      )}
    </Flex>
  );
}

/**
 * Status section of a portal: components grouped by group, incidents and
 * maintenances. Refreshed every 30 seconds.
 */
export function StatusPage() {
  const { portal } = usePortalContext();
  // Remount on a portal switch so the previous portal's status never shows.
  return <StatusContent key={portal.name} portal={portal.name} />;
}
