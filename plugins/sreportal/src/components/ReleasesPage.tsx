import { useCallback, useEffect, useRef, useState } from 'react';
import { Progress, useApi } from '@backstage/frontend-plugin-api';
import {
  Badge,
  Button,
  Card,
  CardBody,
  Flex,
  Link,
  Select,
  Text,
} from '@backstage/ui';
import type {
  ReleaseEntry,
  ReleaseList,
} from '@sreportal/plugin-sreportal-common';
import { sreportalApiRef } from '../api';
import { usePoll } from '../hooks/usePoll';
import { usePortalContext } from '../hooks/usePortalContext';
import { ErrorNotice } from './ErrorNotice';

type ReleasesData = {
  /** Days that have releases, latest first. */
  days: string[];
  ttlDays: number;
  /** The day shown, empty when no day has releases. */
  day: string;
  entries: ReleaseEntry[];
};

/** The selected day when it still has releases, the latest day otherwise. */
function pickDay(days: string[], selected: string | undefined): string {
  if (selected && days.includes(selected)) {
    return selected;
  }
  return days[0] ?? '';
}

function formatTime(timestamp: string | undefined): string | undefined {
  if (!timestamp) {
    return undefined;
  }
  const date = new Date(timestamp);
  return Number.isNaN(date.getTime()) ? timestamp : date.toLocaleString();
}

/** Release links come from release records: only link http(s) ones. */
function safeLink(link: string): string | undefined {
  if (!link) {
    return undefined;
  }
  try {
    const { protocol } = new URL(link);
    return protocol === 'http:' || protocol === 'https:' ? link : undefined;
  } catch {
    return undefined;
  }
}

function ReleaseItem(props: { entry: ReleaseEntry }) {
  const { entry } = props;
  const href = safeLink(entry.link);
  const details = [entry.origin, entry.author, formatTime(entry.date)]
    .filter(Boolean)
    .join(' · ');
  return (
    <Card>
      <CardBody>
        <Flex direction="column" gap="1">
          <Flex align="center" gap="2">
            <Text weight="bold">{entry.version}</Text>
            {entry.type && <Badge>{entry.type}</Badge>}
          </Flex>
          {details && <Text color="secondary">{details}</Text>}
          {entry.message && <Text>{entry.message}</Text>}
          {href && (
            <Link href={href} target="_blank" rel="noopener noreferrer">
              Release link
            </Link>
          )}
        </Flex>
      </CardBody>
    </Card>
  );
}

/** A version alone does not identify an entry: the same one can ship twice. */
function entryKey(entry: ReleaseEntry, index: number): string {
  return [
    entry.type,
    entry.version,
    entry.origin,
    entry.date,
    entry.author,
    entry.message,
    index,
  ].join('|');
}

function ReleasesContent(props: { portal: string }) {
  const { portal } = props;
  const api = useApi(sreportalApiRef);
  const [selectedDay, setSelectedDay] = useState<string | undefined>();
  const [data, setData] = useState<ReleasesData | undefined>();
  const [error, setError] = useState<Error | undefined>();
  const [refreshedAt, setRefreshedAt] = useState<Date | undefined>();
  const mounted = useRef(true);
  const latestRequest = useRef(0);

  const load = useCallback(async () => {
    const request = ++latestRequest.current;
    try {
      const dayList = await api.listReleaseDays(portal);
      const days = [...dayList.days].sort().reverse();
      const day = pickDay(days, selectedDay);
      let list: ReleaseList | undefined;
      if (day) {
        list = await api.listReleases(portal, { day });
      }
      if (mounted.current && request === latestRequest.current) {
        setData({
          days,
          ttlDays: dayList.ttlDays,
          day,
          entries: list?.entries ?? [],
        });
        setError(undefined);
        setRefreshedAt(new Date());
      }
    } catch (e) {
      if (mounted.current && request === latestRequest.current) {
        setError(e instanceof Error ? e : new Error(String(e)));
      }
    }
  }, [api, portal, selectedDay]);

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
      <Flex align="end" gap="3">
        {data && data.days.length > 0 && (
          <Select
            label="Day"
            options={data.days.map(day => ({ id: day, label: day }))}
            value={pickDay(data.days, selectedDay)}
            onChange={key => setSelectedDay(String(key))}
          />
        )}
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
      {data && data.days.length === 0 && <Text>No releases</Text>}
      {data && data.days.length > 0 && (
        <>
          <Text color="secondary">
            Releases are kept for {data.ttlDays} days
          </Text>
          {data.entries.length === 0 && <Text>No releases on {data.day}</Text>}
          {data.entries.map((entry, index) => (
            <ReleaseItem key={entryKey(entry, index)} entry={entry} />
          ))}
        </>
      )}
    </Flex>
  );
}

/**
 * Releases section of a portal: a day picker over the days that have
 * releases, and the releases of the selected day. Refreshed every 30 seconds.
 */
export function ReleasesPage() {
  const { portal } = usePortalContext();
  // Remount on a portal switch so the previous portal's releases never show.
  return <ReleasesContent key={portal.name} portal={portal.name} />;
}
