import { useCallback, useEffect, useRef, useState } from 'react';
import { Progress, useApi } from '@backstage/frontend-plugin-api';
import {
  Badge,
  Button,
  Card,
  CardBody,
  Flex,
  SearchField,
  Select,
  Text,
} from '@backstage/ui';
import type { Image, WorkloadRef } from '@sreportal/plugin-sreportal-common';
import { sreportalApiRef } from '../api';
import { useDebounced } from '../hooks/useDebounced';
import { usePoll } from '../hooks/usePoll';
import { usePortalContext } from '../hooks/usePortalContext';
import { ErrorNotice } from './ErrorNotice';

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

function ImageItem(props: { image: Image }) {
  const { image } = props;
  return (
    <Card>
      <CardBody>
        <Flex direction="column" gap="1">
          <Flex align="center" gap="2">
            <Text weight="bold">{`${image.repository}:${image.tag}`}</Text>
            {image.tagType && <Badge>{image.tagType}</Badge>}
            {image.changeType !== 'none' && <Badge>{image.changeType}</Badge>}
          </Flex>
          {image.upgradeAvailable && (
            <Text>{`Upgrade available: ${image.latestVersion}`}</Text>
          )}
          {image.originalImage && image.mutatedImage && (
            <Text color="secondary">
              {`${image.originalImage} → ${image.mutatedImage}`}
            </Text>
          )}
          {image.latestError && (
            <Text color="secondary">
              {`Version lookup failed: ${image.latestError}`}
            </Text>
          )}
          {image.workloads.map(workload => (
            <Text key={workloadKey(workload)} color="secondary">
              {describeWorkload(workload)}
            </Text>
          ))}
        </Flex>
      </CardBody>
    </Card>
  );
}

function ImagesContent(props: { portal: string }) {
  const { portal } = props;
  const api = useApi(sreportalApiRef);
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [images, setImages] = useState<Image[] | undefined>();
  const [error, setError] = useState<Error | undefined>();
  const [refreshedAt, setRefreshedAt] = useState<Date | undefined>();
  const mounted = useRef(true);
  const latestRequest = useRef(0);

  const applied = useDebounced(filters, FILTER_DEBOUNCE_MS);

  const load = useCallback(async () => {
    const request = ++latestRequest.current;
    try {
      const result = await api.listImages(portal, {
        search: applied.search || undefined,
        tagTypeFilter:
          applied.tagType === ALL_TAG_TYPES ? undefined : applied.tagType,
      });
      if (mounted.current && request === latestRequest.current) {
        setImages(result.images);
        setError(undefined);
        setRefreshedAt(new Date());
      }
    } catch (e) {
      if (mounted.current && request === latestRequest.current) {
        setError(e instanceof Error ? e : new Error(String(e)));
      }
    }
  }, [api, portal, applied]);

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
      {images === undefined && !error && <Progress />}
      {images?.length === 0 && <Text>No images</Text>}
      {groupByRegistry(images ?? []).map(([registry, items]) => (
        <section key={registry} aria-label={`Registry ${registry}`}>
          <Flex direction="column" gap="2">
            <Text as="h3" variant="title-small">
              {registry}
            </Text>
            {items.map(image => (
              <ImageItem key={imageKey(image)} image={image} />
            ))}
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
