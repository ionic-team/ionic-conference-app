import { formatDate, formatDayLong, formatDayShort, formatTime } from './schedule-time';

const chicago = 'America/Chicago';

describe('formatTime', () => {
  it('formats the clock time in lowercase with a regular space', () => {
    expect(formatTime('2047-05-15T08:00:00-05:00', chicago)).toBe('8:00 am');
    expect(formatTime('2047-05-15T09:45:00-05:00', chicago)).toBe('9:45 am');
    expect(formatTime('2047-05-15T12:00:00-05:00', chicago)).toBe('12:00 pm');
    expect(formatTime('2047-05-15T15:30:00-05:00', chicago)).toBe('3:30 pm');
  });

  it('formats midnight as 12 am', () => {
    expect(formatTime('2047-05-15T00:00:00-05:00', chicago)).toBe('12:00 am');
  });

  it('uses the given time zone, not the offset in the date-time', () => {
    expect(formatTime('2047-05-15T13:00:00Z', chicago)).toBe('8:00 am');
    expect(formatTime('2047-05-15T08:00:00-05:00', 'America/New_York')).toBe('9:00 am');
  });
});

describe('formatDate', () => {
  it('formats the day of the date-time in the given time zone', () => {
    expect(formatDate('2047-05-16T10:00:00-05:00', chicago)).toBe('Thursday, May 16');
    // Late in the evening in Chicago is already the next day in UTC.
    expect(formatDate('2047-05-15T23:30:00-05:00', chicago)).toBe('Wednesday, May 15');
  });
});

describe('formatDayShort', () => {
  it('formats a calendar date as the short weekday and day', () => {
    expect(formatDayShort('2047-05-15')).toBe('Wed 15');
    expect(formatDayShort('2047-05-17')).toBe('Fri 17');
  });
});

describe('formatDayLong', () => {
  it('formats a calendar date as the full weekday, month and day', () => {
    expect(formatDayLong('2047-05-15')).toBe('Wednesday, May 15');
    expect(formatDayLong('2047-05-16')).toBe('Thursday, May 16');
  });
});
