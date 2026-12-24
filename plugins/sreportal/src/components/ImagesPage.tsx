import { useCallback, useState } from 'react';
import { Progress, useApi } from '@backstage/frontend-plugin-api';
import { Flex, SearchField, Select, Text } from '@backstage/ui';
import type { Image, WorkloadRef } from '@sreportal/plugin-sreportal-common';
import { sreportalApiRef } from '../api';
import { useDebounced } from '../hooks/useDebounced';
import { useLoad } from '../hooks/useLoad';
import { usePortalContext } from '../hooks/usePortalContext';
import { NO_VALUE, orDash, plural } from '../utils/format';
import { DataTable } from './DataTable';
import { ErrorNotice } from './ErrorNotice';
import { PageHeader } from './PageHeader';
import { RefreshBar } from './RefreshBar';

/** Delay between the last keystroke in the search and the request. */
const FILTER_DEBOUNCE_MS = 300;

const ALL_TAG_TYPES = 'all';

const UNKNOWN_REGISTRY = 'Unknown registry';

/** Tag types SRE Portal classifies image tags into. */
const TAG_TYPE_OPTIONS = [
  { id: ALL_TAG_TYPES, label: 'All tag types' },
  { id: 'semver', label: 'semver' },
  { id: 'commit', label: 'commit' },
  { id: 'digest', label: 'digest' },
  { id: 'latest', label: 'latest' },
  { id: 'other', label: 'other' },
];

type Filters = { search: string; tagType: string };

const NO_FILTERS: Filters = { search: '', tagType: ALL_TAG_TYPES };

/** Registry name to its images, registries sorted by name. */
function groupByRegistry(images: Image[]): [string, Image[]][] {
  const groups = new Map<string, Image[]>();
  for (const image of images) {
    const name = image.registry || UNKNOWN_REGISTRY;
    groups.set(name, [...(groups.get(name) ?? []), image]);
  }
  return [...groups.entries()].sort(([a], [b]) => a.localeCompare(b));
}

function imageKey(image: Image): string {
  return `${image.registry}/${image.repository}:${image.tag}`;
}

function describeWorkload(workload: WorkloadRef): string {
  const container = workload.container ? ` (${workload.container})` : '';
  const observed = workload.source === 'pod' ? ' · observed in pod' : '';
  return `${workload.kind} ${workload.namespace}/${workload.name}${container}${observed}`;
}

function workloadKey(workload: WorkloadRef): string {
  return [
    workload.kind,
    workload.namespace,
    workload.name,
    workload.container,
    workload.source,
  ].join('/');
}

function ImageRow(props: { image: Image }) {
  const { image } = props;
  const mutated = image.originalImage && image.mutatedImage;
  const hasDetails =
    image.upgradeAvailable ||
    mutated ||
    image.latestError ||
    image.workloads.length > 0;
  return (
    <tr>
      <td className="sreportal-mono sreportal-wrap">
        {`${image.repository}:${image.tag}`}
      </td>
      <td>{orDash(image.tagType)}</td>
      <td>{orDash(image.changeType === 'none' ? '' : image.changeType)}</td>
      <td className="sreportal-wrap">
        {image.upgradeAvailable && (
          <Text as="div">{`Upgrade available: ${image.latestVersion}`}</Text>
        )}
        {mutated && (
          <Text as="div" color="secondary">
            {`${image.originalImage} → ${image.mutatedImage}`}
          </Text>
        )}
        {image.latestError && (
          <Text as="div" color="secondary">
            {`Version lookup failed: ${image.latestError}`}
          </Text>
        )}
        {image.workloads.map(workload => (
          <Text key={workloadKey(workload)} as="div" color="secondary">
            {describeWorkload(workload)}
          </Text>
        ))}
        {!hasDetails && NO_VALUE}
      </td>
    </tr>
  );
}

function ImagesContent(props: { portal: string }) {
  const { portal } = props;
  const api = useApi(sreportalApiRef);
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const applied = useDebounced(filters, FILTER_DEBOUNCE_MS);

  const fetchImages = useCallback(
    async () =>
      (
        await api.listImages(portal, {
          search: applied.search || undefined,
          tagTypeFilter:
            applied.tagType === ALL_TAG_TYPES ? undefined : applied.tagType,
        })
      ).images,
    [api, portal, applied],
  );
  const { data: images, error, refreshedAt, refresh } = useLoad(fetchImages);
  const count = images && plural(images.length, 'image');

  return (
    <Flex direction="column" gap="4">
      <PageHeader
        title="Image inventory"
        count={count}
        refreshedAt={refreshedAt}
        onRefresh={refresh}
      />
      <RefreshBar>
        <SearchField
          label="Search"
          value={filters.search}
          onChange={search => setFilters(f => ({ ...f, search }))}
        />
        <Select
          label="Tag type"
          options={TAG_TYPE_OPTIONS}
          value={filters.tagType}
          onChange={key => setFilters(f => ({ ...f, tagType: String(key) }))}
        />
      </RefreshBar>
      {error && <ErrorNotice error={error} />}
      {images === undefined && !error && <Progress />}
      {images?.length === 0 && <Text>No images</Text>}
      {groupByRegistry(images ?? []).map(([registry, items]) => (
        <section key={registry} aria-label={`Registry ${registry}`}>
          <Flex direction="column" gap="2">
            <Text as="h3" variant="title-small">
              {registry}
            </Text>
            <DataTable
              label={`Images for ${registry}`}
              columns={['Image', 'Tag type', 'Change', 'Details']}
            >
              <tbody>
                {items.map(image => (
                  <ImageRow key={imageKey(image)} image={image} />
                ))}
              </tbody>
            </DataTable>
          </Flex>
        </section>
      ))}
    </Flex>
  );
}

/**
 * Images section of a portal: the image inventory grouped by registry, with
 * search and tag type filters. Refreshed every 30 seconds.
 */
export function ImagesPage() {
  const { portal } = usePortalContext();
  // Remount on a portal switch so the previous portal's images never show.
  return <ImagesContent key={portal.name} portal={portal.name} />;
}
