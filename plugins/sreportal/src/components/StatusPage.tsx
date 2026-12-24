import { useCallback, useEffect, useRef, useState } from 'react';
import { Progress, useApi } from '@backstage/frontend-plugin-api';
import { Badge, Button, Card, CardBody, Flex, Text } from '@backstage/ui';
import type {
  Component,
  Incident,
  Maintenance,
} from '@sreportal/plugin-sreportal-common';
import { sreportalApiRef } from '../api';
import { usePoll } from '../hooks/usePoll';
import { usePortalContext } from '../hooks/usePortalContext';
import { ErrorNotice } from './ErrorNotice';

const UNGROUPED = 'Ungrouped';

type StatusData = {
  components: Component[];
  incidents: Incident[];
  maintenances: Maintenance[];
};

/** `partial_outage` to `partial outage`. */
function statusLabel(status: string): string {
  return status.replace(/_/g, ' ');
}

function formatTime(timestamp: string | undefined): string | undefined {
  if (!timestamp) {
    return undefined;
  }
  const date = new Date(timestamp);
  return Number.isNaN(date.getTime()) ? timestamp : date.toLocaleString();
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
  const [data, setData] = useState<StatusData | undefined>();
  const [error, setError] = useState<Error | undefined>();
  const [refreshedAt, setRefreshedAt] = useState<Date | undefined>();
  const mounted = useRef(true);
  const latestRequest = useRef(0);

  const load = useCallback(async () => {
    const request = ++latestRequest.current;
    try {
      const [components, incidents, maintenances] = await Promise.all([
        api.listComponents(portal),
        api.listIncidents(portal),
        api.listMaintenances(portal),
      ]);
      if (mounted.current && request === latestRequest.current) {
        setData({ components, incidents, maintenances });
        setError(undefined);
        setRefreshedAt(new Date());
      }
    } catch (e) {
      if (mounted.current && request === latestRequest.current) {
        setError(e instanceof Error ? e : new Error(String(e)));
      }
    }
  }, [api, portal]);

  useEffect(() => {
    mounted.current = true;
    load();
    return () => {
      mounted.current = false;
    };
  }, [load]);

  usePoll(load);

  return (
    <Flex direction="column" gap="4">
      <Flex align="center" gap="3">
        <Button variant="secondary" onPress={() => load()}>
          Refresh
        </Button>
        {refreshedAt && (
          <Text color="secondary">
            Last refreshed {refreshedAt.toLocaleTimeString()}
          </Text>
        )}
      </Flex>
      {error && <ErrorNotice error={error} />}
      {data === undefined && !error && <Progress />}
      {data && (
        <>
          <Section
            title="Components"
            empty="No components"
            isEmpty={data.components.length === 0}
          >
            {groupComponents(data.components).map(([group, items]) => (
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
          <Section
            title="Incidents"
            empty="No incidents"
            isEmpty={data.incidents.length === 0}
          >
            {data.incidents.map(incident => (
              <IncidentCard key={incident.name} incident={incident} />
            ))}
          </Section>
          <Section
            title="Maintenances"
            empty="No maintenances"
            isEmpty={data.maintenances.length === 0}
          >
            {data.maintenances.map(maintenance => (
              <MaintenanceCard
                key={maintenance.name}
                maintenance={maintenance}
              />
            ))}
          </Section>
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
