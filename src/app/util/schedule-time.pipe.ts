import type { PipeTransform } from '@angular/core';
import { Pipe } from '@angular/core';

import { formatTime } from './schedule-time';

// Formats a session date-time as a clock time in the given time zone.
@Pipe({ name: 'scheduleTime' })
export class ScheduleTimePipe implements PipeTransform {
  transform(dateTime: string, timeZone: string): string {
    return formatTime(dateTime, timeZone);
  }
}
