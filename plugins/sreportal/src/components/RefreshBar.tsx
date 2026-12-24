import type { ReactNode } from 'react';

/** Compact filter row under the page header. */
export function RefreshBar(props: { children?: ReactNode }) {
  return <div className="sreportal-filters">{props.children}</div>;
}
