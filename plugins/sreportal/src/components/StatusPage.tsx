import { useCallback } from 'react';
import { Progress, useApi } from '@backstage/frontend-plugin-api';
import { Badge, Card, CardBody, Flex, Text } from '@backstage/ui';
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

function ComponentCard(props: { component: Component }) {
  const { component } = props;
  return (
    <Card>
      <CardBody>
        <Flex direction="column" gap="1">
          <Flex align="center" gap="2">
            <Text weight="bold">{component.displayName || component.name}</Text>
            <Badge>{statusLabel(component.computedStatus)}</Badge>
          </Flex>
          {component.description && (
            <Text color="secondary">{component.description}</Text>
          )}
        </Flex>
      </CardBody>
    </Card>
  );
}

function IncidentCard(props: { incident: Incident }) {
  const { incident } = props;
  const latest = incident.updates[incident.updates.length - 1];
  const started = formatTime(incident.startedAt);
  const resolved = formatTime(incident.resolvedAt);
  const details = [
    incident.components.length > 0
      ? `Components: ${incident.components.join(', ')}`
      : undefined,
    started ? `Started ${started}` : undefined,
    resolved ? `Resolved ${resolved}` : undefined,
  ]
    .filter(Boolean)
    .join(' · ');
  return (
    <Card>
      <CardBody>
        <Flex direction="column" gap="1">
          <Flex align="center" gap="2">
            <Text weight="bold">{incident.title}</Text>
            <Badge>{incident.severity}</Badge>
            <Badge>{incident.currentPhase}</Badge>
          </Flex>
          {details && <Text color="secondary">{details}</Text>}
          {latest?.message && <Text>{latest.message}</Text>}
        </Flex>
      </CardBody>
    </Card>
  );
}

function MaintenanceCard(props: { maintenance: Maintenance }) {
  const { maintenance } = props;
  const start = formatTime(maintenance.scheduledStart);
  const end = formatTime(maintenance.scheduledEnd);
  const details = [
    maintenance.components.length > 0
      ? `Components: ${maintenance.components.join(', ')}`
      : undefined,
    start ? `From ${start}` : undefined,
    end ? `Until ${end}` : undefined,
  ]
    .filter(Boolean)
    .join(' · ');
  return (
    <Card>
      <CardBody>
        <Flex direction="column" gap="1">
          <Flex align="center" gap="2">
            <Text weight="bold">{maintenance.title}</Text>
            <Badge>{statusLabel(maintenance.phase)}</Badge>
          </Flex>
          {details && <Text color="secondary">{details}</Text>}
          {maintenance.description && <Text>{maintenance.description}</Text>}
        </Flex>
      </CardBody>
    </Card>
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
              {groupComponents(components.data).map(([group, items]) => (
                <Flex key={group} direction="column" gap="2">
                  <Text as="h3" variant="body-large" weight="bold">
                    {group}
                  </Text>
                  {items.map(component => (
                    <ComponentCard key={component.name} component={component} />
                  ))}
                </Flex>
              ))}
            </Section>
          )}
          {incidents.error && <ErrorNotice error={incidents.error} />}
          {incidents.data && (
            <Section
              title="Incidents"
              empty="No incidents"
              isEmpty={incidents.data.length === 0}
            >
              {incidents.data.map(incident => (
                <IncidentCard key={incident.name} incident={incident} />
              ))}
            </Section>
          )}
          {maintenances.error && <ErrorNotice error={maintenances.error} />}
          {maintenances.data && (
            <Section
              title="Maintenances"
              empty="No maintenances"
              isEmpty={maintenances.data.length === 0}
            >
              {maintenances.data.map(maintenance => (
                <MaintenanceCard
                  key={maintenance.name}
                  maintenance={maintenance}
                />
              ))}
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
