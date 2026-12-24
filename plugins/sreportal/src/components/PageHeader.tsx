import type { JSX } from 'react';
import { Button, Text } from '@backstage/ui';

/**
 * Section title on the left, Refresh, optional count, and last refresh time
 * on the right.
 */
export function PageHeader(props: {
  title: string;
  count?: string;
  refreshedAt: Date | undefined;
  onRefresh: () => void;
}): JSX.Element {
  const { title, count, refreshedAt, onRefresh } = props;
  return (
    <div className="sreportal-header">
      <h1>{title}</h1>
      <div className="sreportal-header-actions">
        <Button variant="secondary" onPress={onRefresh}>
          Refresh
        </Button>
        {count && <Text color="secondary">{count}</Text>}
        {refreshedAt && (
          <Text color="secondary">
            Last refreshed {refreshedAt.toLocaleTimeString()}
          </Text>
        )}
      </div>
    </div>
  );
}
