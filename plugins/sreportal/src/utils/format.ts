/** `count` with its noun, with an `s` unless the count is one. */
export function plural(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? '' : 's'}`;
}

/** What a table cell without a value shows. */
export const NO_VALUE = '—';

/** The value, or a dash when there is none. */
export function orDash(value: string | undefined): string {
  return value || NO_VALUE;
}

/** The non-empty `parts` on one line. */
export function joinDetails(...parts: Array<string | undefined>): string {
  return parts.filter(Boolean).join(' · ');
}

/**
 * `timestamp` as a local date and time, shown in `timeZone` (an IANA name)
 * when given. An empty timestamp gives `undefined`, an unparsable one is
 * returned as is, and an unknown timezone falls back to the local one.
 */
export function formatTime(
  timestamp: string | undefined,
  timeZone?: string,
): string | undefined {
  if (!timestamp) {
    return undefined;
  }
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) {
    return timestamp;
  }
  try {
    return date.toLocaleString(undefined, { timeZone });
  } catch {
    return date.toLocaleString();
  }
}

/**
 * `url` when it is an http(s) URL, `undefined` otherwise. URLs come from
 * cluster annotations and release records, so only these are safe to link.
 */
export function safeLink(url: string | undefined): string | undefined {
  if (!url) {
    return undefined;
  }
  try {
    const { protocol } = new URL(url);
    return protocol === 'http:' || protocol === 'https:' ? url : undefined;
  } catch {
    return undefined;
  }
}
