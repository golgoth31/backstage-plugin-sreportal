import type { JSX, ReactNode } from 'react';

/** Centered column used by the plugin layout and the index page. */
export function PageShell(props: { children: ReactNode }): JSX.Element {
  return (
    <div className="sreportal-page" data-testid="sreportal-page">
      {props.children}
    </div>
  );
}
