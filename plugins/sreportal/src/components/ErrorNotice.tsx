import { Alert } from '@backstage/ui';

/** Shows a failed request. The message is the backend `error` text. */
export function ErrorNotice(props: { error: Error }) {
  return <Alert status="danger" title={props.error.message} />;
}
