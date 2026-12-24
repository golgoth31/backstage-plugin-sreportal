import { Alert } from '@backstage/ui';

/** Stand-in body of a section whose page is not implemented yet. */
export function PlaceholderPage(props: { title: string }) {
  return <Alert status="info" title={`${props.title} is not available yet`} />;
}
