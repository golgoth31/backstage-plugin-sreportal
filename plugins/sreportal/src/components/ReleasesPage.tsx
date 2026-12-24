import { useCallback, useState } from 'react';
import { Progress, useApi } from '@backstage/frontend-plugin-api';
import { Flex, Link, Select, Text } from '@backstage/ui';
import type {
  ReleaseEntry,
  ReleaseList,
} from '@sreportal/plugin-sreportal-common';
import { sreportalApiRef } from '../api';
import { useLoad } from '../hooks/useLoad';
import { usePortalContext } from '../hooks/usePortalContext';
import { formatTime, plural, safeLink } from '../utils/format';
import { Cell, DataTable } from './DataTable';
import { ErrorNotice } from './ErrorNotice';
import { PageHeader } from './PageHeader';
import { FilterBar } from './FilterBar';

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

function ReleaseRow(props: { entry: ReleaseEntry }) {
  const { entry } = props;
  const href = safeLink(entry.link);
  return (
    <tr>
      <Cell>{entry.version}</Cell>
      <Cell>{entry.type}</Cell>
      <Cell>{entry.origin}</Cell>
      <Cell>{entry.author}</Cell>
      <Cell>{formatTime(entry.date)}</Cell>
      <Cell>
        {entry.message}
        {href && (
          <Text as="div">
            <Link href={href} target="_blank" rel="noopener noreferrer">
              Release link
            </Link>
          </Text>
        )}
      </Cell>
    </tr>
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

  const fetchReleases = useCallback(async (): Promise<ReleasesData> => {
    const dayList = await api.listReleaseDays(portal);
    const days = [...dayList.days].sort().reverse();
    const day = pickDay(days, selectedDay);
    let list: ReleaseList | undefined;
    if (day) {
      list = await api.listReleases(portal, { day });
    }
    return {
      days,
      ttlDays: dayList.ttlDays,
      day,
      entries: list?.entries ?? [],
    };
  }, [api, portal, selectedDay]);
  const { data, error, refreshedAt, refresh } = useLoad(fetchReleases);
  const shownDay = data ? pickDay(data.days, selectedDay) : '';
  const dayReady = data !== undefined && data.day === shownDay;
  const count = dayReady ? plural(data.entries.length, 'release') : undefined;

  return (
    <Flex direction="column" gap="4">
      <PageHeader
        title="Recent releases"
        count={count}
        refreshedAt={refreshedAt}
        onRefresh={refresh}
      />
      <FilterBar>
        {data && data.days.length > 0 && (
          <Select
            label="Day"
            options={data.days.map(day => ({ id: day, label: day }))}
            value={shownDay}
            onChange={key => setSelectedDay(String(key))}
          />
        )}
      </FilterBar>
      {error && <ErrorNotice error={error} />}
      {(data === undefined || !dayReady) && !error && <Progress />}
      {data && data.days.length === 0 && <Text>No releases</Text>}
      {dayReady && data.days.length > 0 && (
        <>
          <Text color="secondary">
            Releases are kept for {data.ttlDays} days
          </Text>
          {data.entries.length === 0 && <Text>No releases on {data.day}</Text>}
          {data.entries.length > 0 && (
            <DataTable
              label="Releases"
              columns={[
                'Version',
                'Type',
                'Origin',
                'Author',
                'Date',
                'Message',
              ]}
            >
              <tbody>
                {data.entries.map((entry, index) => (
                  <ReleaseRow key={entryKey(entry, index)} entry={entry} />
                ))}
              </tbody>
            </DataTable>
          )}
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
