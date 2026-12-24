import { formatTime, safeLink, orDash, plural } from './format';

describe('formatTime', () => {
  test('is undefined without a timestamp', () => {
    expect(formatTime(undefined)).toBeUndefined();
    expect(formatTime('')).toBeUndefined();
  });

  test('returns an unparsable timestamp as is', () => {
    expect(formatTime('soon')).toBe('soon');
  });

  test('formats a timestamp in the local timezone', () => {
    const timestamp = '2026-12-24T09:30:00Z';
    expect(formatTime(timestamp)).toBe(new Date(timestamp).toLocaleString());
  });

  test('formats a timestamp in the given timezone', () => {
    const timestamp = '2026-12-24T09:30:00Z';
    expect(formatTime(timestamp, 'UTC')).toBe(
      new Date(timestamp).toLocaleString(undefined, { timeZone: 'UTC' }),
    );
  });

  test('falls back to the local timezone for an unknown timezone', () => {
    const timestamp = '2026-12-24T09:30:00Z';
    expect(formatTime(timestamp, 'Not/AZone')).toBe(
      new Date(timestamp).toLocaleString(),
    );
  });
});

describe('safeLink', () => {
  test('keeps http and https URLs', () => {
    expect(safeLink('http://example.com/a')).toBe('http://example.com/a');
    expect(safeLink('https://example.com/a')).toBe('https://example.com/a');
  });

  test('drops other schemes', () => {
    // eslint-disable-next-line no-script-url
    expect(safeLink('javascript:alert(1)')).toBeUndefined();
    expect(safeLink('data:text/html,hello')).toBeUndefined();
    expect(safeLink('ftp://example.com')).toBeUndefined();
  });

  test('drops empty and malformed URLs', () => {
    expect(safeLink(undefined)).toBeUndefined();
    expect(safeLink('')).toBeUndefined();
    expect(safeLink('not a url')).toBeUndefined();
  });
});

describe('plural', () => {
  test.each([
    [0, '0 alerts'],
    [1, '1 alert'],
    [2, '2 alerts'],
  ])('%d', (count, expected) => {
    expect(plural(count, 'alert')).toBe(expected);
  });
});

test('orDash replaces a missing value only', () => {
  expect(orDash('sync')).toBe('sync');
  expect(orDash('')).toBe('—');
  expect(orDash(undefined)).toBe('—');
});
