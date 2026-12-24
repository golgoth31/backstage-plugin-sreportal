import type { ReactNode } from 'react';
import { Button, Flex, Text } from '@backstage/ui';

/**
 * The header row of a page: its filters (`children`), a Refresh button and
 * the time of the last successful refresh.
 */
export function RefreshBar(props: {
  refreshedAt: Date | undefined;
  onRefresh: () => void;
  children?: ReactNode;
}) {
  const { refreshedAt, onRefresh, children } = props;
  return (
    <Flex align="end" gap="3">
      {children}
      <Button variant="secondary" onPress={onRefresh}>
        Refresh
      </Button>
      {refreshedAt && (
        <Text color="secondary">
          Last refreshed {refreshedAt.toLocaleTimeString()}
        </Text>
      )}
    </Flex>
  );
}
