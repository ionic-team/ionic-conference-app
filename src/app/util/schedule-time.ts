// Schedule times are ISO date-times; days are calendar dates (YYYY-MM-DD) in the conference time zone.

const partsOf = (date: Date, options: Intl.DateTimeFormatOptions): Record<string, string> =>
  Object.fromEntries(
    new Intl.DateTimeFormat('en-US', options).formatToParts(date).map((part) => [part.type, part.value]),
  );

// Noon UTC keeps the calendar date the same when it is formatted in UTC.
const calendarDate = (date: string): Date => new Date(`${date}T12:00:00Z`);

const longDate: Intl.DateTimeFormatOptions = { weekday: 'long', month: 'long', day: 'numeric' };

// Formats a date-time as a clock time in the given time zone, for example "9:30 am".
export const formatTime = (dateTime: string, timeZone: string): string => {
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

// Formats a schedule day for the day row, for example "Wed 15".
export const formatDayShort = (date: string): string => {
  const { weekday, day } = partsOf(calendarDate(date), { weekday: 'short', day: 'numeric', timeZone: 'UTC' });
  return `${weekday} ${day}`;
};

// Formats a schedule day in full, for example "Wednesday, May 15".
export const formatDayLong = (date: string): string =>
  new Intl.DateTimeFormat('en-US', { ...longDate, timeZone: 'UTC' }).format(calendarDate(date));
