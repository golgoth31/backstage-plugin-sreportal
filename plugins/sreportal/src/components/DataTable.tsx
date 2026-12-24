import { Children, type JSX, type ReactNode } from 'react';
import { Text } from '@backstage/ui';
import { NO_VALUE } from '../utils/format';

/**
 * Dense table with column headers. `children` are its `<tbody>` elements. It
 * scrolls sideways when the page is too narrow for its columns.
 */
export function DataTable(props: {
  label: string;
  columns: string[];
  children: ReactNode;
}): JSX.Element {
  const { label, columns, children } = props;
  return (
    <div className="sreportal-table-scroll">
      <table className="sreportal-table" aria-label={label}>
        <thead>
          <tr>
            {columns.map(column => (
              <th key={column} scope="col">
                {column}
              </th>
            ))}
          </tr>
        </thead>
        {children}
      </table>
    </div>
  );
}

/** Cell of a data row. It shows a dash when it has nothing to show. */
export function Cell(props: {
  /** Monospace, for targets and image references. */
  mono?: boolean;
  children?: ReactNode;
}): JSX.Element {
  const { mono, children } = props;
  const isEmpty = Children.toArray(children).every(child => child === '');
  return (
    <td className={mono ? 'sreportal-mono' : undefined}>
      {isEmpty ? NO_VALUE : children}
    </td>
  );
}

/** First row of a `<tbody>`: the heading of the group of rows below it. */
export function GroupRow(props: {
  title: string;
  /** Heading level, one below the heading that introduces the table. */
  as: 'h3' | 'h4';
  colSpan: number;
}): JSX.Element {
  return (
    <tr>
      <th scope="rowgroup" colSpan={props.colSpan}>
        <Text as={props.as} variant="title-small">
          {props.title}
        </Text>
      </th>
    </tr>
  );
}
