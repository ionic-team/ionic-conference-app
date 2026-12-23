// Schedule times are ISO date-times; days are calendar dates (YYYY-MM-DD) in the conference time zone.

const partsOf = (date: Date, options: Intl.DateTimeFormatOptions): Record<string, string> =>
  Object.fromEntries(
    new Intl.DateTimeFormat('en-US', options).formatToParts(date).map((part) => [part.type, part.value]),
  );

// Noon UTC keeps the calendar date the same when it is formatted in UTC.
const calendarDate = (date: string): Date => new Date(`${date}T12:00:00Z`);

const longDate: Intl.DateTimeFormatOptions = { weekday: 'long', month: 'long', day: 'numeric' };

// Formats a date-time as a clock time in the given time zone, for example "9:30 am", or "09:30" on a 24-hour clock.
export const formatTime = (dateTime: string, timeZone: string, hour24 = false): string => {
  if (hour24) {
    const { hour, minute } = partsOf(new Date(dateTime), {
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
      timeZone,
    });
    return `${hour}:${minute}`;
  }

  const { hour, minute, dayPeriod } = partsOf(new Date(dateTime), {
    hour: 'numeric',
    minute: '2-digit',
    timeZone,
  });
  return `${hour}:${minute} ${dayPeriod.toLowerCase()}`;
};

// Formats the day of a date-time in the given time zone, for example "Wednesday, May 15".
export const formatDate = (dateTime: string, timeZone: string): string =>
  new Intl.DateTimeFormat('en-US', { ...longDate, timeZone }).format(new Date(dateTime));

// Splits the day of a date-time into its weekday and the rest of the date, for example "Wednesday" and ", May 15".
export const weekdayAndDate = (dateTime: string, timeZone: string): { weekday: string; rest: string } => {
  const { weekday } = partsOf(new Date(dateTime), { weekday: 'long', timeZone });
  return { weekday, rest: formatDate(dateTime, timeZone).slice(weekday.length) };
};

// Splits a date-time into its short month and day of the month in the given time zone, for example "May" and "15".
export const monthDay = (dateTime: string, timeZone: string): { month: string; day: string } => {
  const { month, day } = partsOf(new Date(dateTime), { month: 'short', day: 'numeric', timeZone });
  return { month, day };
};

// Describes how long a session runs, for example "15-minute session", "1-hour session" or "90-minute session".
export const formatDuration = (start: string, end: string): string => {
  const minutes = Math.round((new Date(end).getTime() - new Date(start).getTime()) / 60000);
  return minutes % 60 === 0 ? `${minutes / 60}-hour session` : `${minutes}-minute session`;
};

// Splits a schedule day into its short weekday and day of the month for the day row, for example "Wed" and "15".
export const dayParts = (date: string): { weekday: string; day: string } => {
  const { weekday, day } = partsOf(calendarDate(date), { weekday: 'short', day: 'numeric', timeZone: 'UTC' });
  return { weekday, day };
};

// Formats the first and last schedule days as one range, for example "October 14–16, 2047".
export const formatDayRange = (first: string, last: string): string => {
  const options: Intl.DateTimeFormatOptions = { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' };
  const start = partsOf(calendarDate(first), options);
  const end = partsOf(calendarDate(last), options);
  if (start.month === end.month && start.year === end.year) {
    return start.day === end.day
      ? `${start.month} ${start.day}, ${start.year}`
      : `${start.month} ${start.day}–${end.day}, ${start.year}`;
  }
  return start.year === end.year
    ? `${start.month} ${start.day} – ${end.month} ${end.day}, ${start.year}`
    : `${start.month} ${start.day}, ${start.year} – ${end.month} ${end.day}, ${end.year}`;
};

// Formats a schedule day in full, for example "Wednesday, May 15".
export const formatDayLong = (date: string): string =>
  new Intl.DateTimeFormat('en-US', { ...longDate, timeZone: 'UTC' }).format(calendarDate(date));
