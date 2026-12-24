import type { JSX, ReactNode } from 'react';

/** Centered column around every page of the plugin. */
export function PageShell(props: { children: ReactNode }): JSX.Element {
  return (
    <div className="sreportal-page" data-testid="sreportal-page">
      {props.children}
    </div>
  );
}
